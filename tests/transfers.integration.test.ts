import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CatalogWorkerClient } from '../src/main/catalog-worker-client';
import { createImportPreview, runImportPlan } from '../src/main/importer';
import { prepareLibrary } from '../src/main/library';
import { PauseGate } from '../src/main/pause-gate';
import { createTransferPreview, listRecoverableTransfers, relinkManagedPackage, runTransferPlan } from '../src/main/transfers';

const workerPath = path.resolve('.vite/test-worker/catalog-worker.cjs');
const roots: string[] = [];
const clients: CatalogWorkerClient[] = [];

beforeAll(async () => {
  const { access } = await import('node:fs/promises');
  await access(workerPath);
});

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()));
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function createWorkspace() {
  const root = await mkdtemp(path.join(tmpdir(), 'cutora-m4-transfer-'));
  roots.push(root);
  const source = path.join(root, 'source');
  const libraryRoot = path.join(root, 'library');
  const workspaceRoot = path.join(root, 'workspace');
  const archiveRoot = path.join(root, 'archive');
  await Promise.all([mkdir(source), mkdir(libraryRoot), mkdir(workspaceRoot), mkdir(archiveRoot)]);
  const library = await prepareLibrary(libraryRoot);
  const catalog = new CatalogWorkerClient(workerPath, path.join(libraryRoot, 'catalog', 'cutora.sqlite'), library.marker.libraryId);
  clients.push(catalog);
  return { root, source, libraryRoot, workspaceRoot, archiveRoot, libraryId: library.marker.libraryId, catalog };
}

async function hashFile(filePath: string): Promise<string> {
  return createHash('sha256').update(await readFile(filePath)).digest('hex');
}

describe('managed working and archive transfers', () => {
  it('relinks a moved package only after checking marker and whole-file hashes', async () => {
    const { root, source, libraryRoot, workspaceRoot, libraryId, catalog } = await createWorkspace();
    const sourceFile = path.join(source, 'move-test.mp4');
    await writeFile(sourceFile, Buffer.from('synthetic moved package content'));
    const importPlan = await createImportPreview(source, libraryRoot, catalog);
    expect((await runImportPlan(libraryRoot, importPlan.planId, catalog, new AbortController().signal, () => undefined)).errors).toBe(0);
    const asset = (await catalog.request<{ items: Array<{ assetId: string }> }>('list-assets', { search: '', mediaKind: 'all', favoritesOnly: false, labelFilters: [], offset: 0, limit: 10 })).items[0];
    const transferPlan = await createTransferPreview(libraryRoot, workspaceRoot, 'working', [asset.assetId], catalog);
    await runTransferPlan(libraryRoot, transferPlan.planId, catalog, new AbortController().signal, () => undefined);
    const movedParent = path.join(root, 'moved-workspace');
    await mkdir(movedParent);
    const oldPackage = path.join(workspaceRoot, `Cutora-Workspace-${libraryId}`);
    const movedPackage = path.join(movedParent, `Cutora-Workspace-${libraryId}`);
    await rename(oldPackage, movedPackage);
    const movedFile = path.join(movedPackage, 'media', asset.assetId, 'move-test.mp4');
    const originalBytes = await readFile(movedFile);
    await writeFile(movedFile, Buffer.from('corrupt synthetic moved package'));
    const registered = await catalog.request<Array<{ rootPath: string }>>('list-managed-replicas', { role: 'working' });
    const recordedRoot = registered[0].rootPath;
    expect(path.basename(recordedRoot)).toBe(`Cutora-Workspace-${libraryId}`);
    await expect(relinkManagedPackage(libraryRoot, path.dirname(recordedRoot), movedParent, 'working', catalog)).rejects.toThrow('checksum');
    const before = await catalog.request<Array<{ replicas: Array<{ role: string; rootPath: string }> }>>('get-transfer-assets', { assetIds: [asset.assetId] });
    expect(before[0].replicas.find((replica) => replica.role === 'working')?.rootPath).toBe(recordedRoot);
    await writeFile(movedFile, originalBytes);
    expect(await relinkManagedPackage(libraryRoot, path.dirname(recordedRoot), movedParent, 'working', catalog)).toMatchObject({ relinked: 1 });
    const after = await catalog.request<Array<{ replicas: Array<{ role: string; rootPath: string }> }>>('get-transfer-assets', { assetIds: [asset.assetId] });
    expect(after[0].replicas.find((replica) => replica.role === 'working')?.rootPath).toBe(path.join(await import('node:fs/promises').then((fs) => fs.realpath(movedParent)), `Cutora-Workspace-${libraryId}`));
    expect(await relinkManagedPackage(libraryRoot, path.dirname(recordedRoot), movedParent, 'working', catalog)).toMatchObject({ relinked: 1 });
    expect(await readFile(sourceFile)).toEqual(originalBytes);
  });
  it('copies a synthetic asset to workspace and archive, records replicas, and reuses a verified workspace copy', async () => {
    const { source, libraryRoot, workspaceRoot, archiveRoot, libraryId, catalog } = await createWorkspace();
    const sourceFile = path.join(source, 'synthetic-clip.mp4');
    const fixture = Buffer.from('synthetic footage bytes for a managed transfer');
    const fixtureHash = createHash('sha256').update(fixture).digest('hex');
    await writeFile(sourceFile, fixture);
    const importPreview = await createImportPreview(source, libraryRoot, catalog);
    const imported = await runImportPlan(libraryRoot, importPreview.planId, catalog, new AbortController().signal, () => undefined);
    expect(imported.errors).toBe(0);
    const page = await catalog.request<{ items: Array<{ assetId: string; relativePath: string }> }>('list-assets', {
      search: '', mediaKind: 'all', favoritesOnly: false, labelFilters: [], offset: 0, limit: 10,
    });
    const asset = page.items[0];
    await catalog.request('add-asset-label', { assetId: asset.assetId, name: 'بازسازی نمونه', kind: 'event' });

    const workspacePreview = await createTransferPreview(libraryRoot, workspaceRoot, 'working', [asset.assetId], catalog);
    expect(workspacePreview).toMatchObject({ role: 'working', assetCount: 1, copyCount: 1, reuseCount: 0, copyBytes: fixture.length });
    const gate = new PauseGate();
    const controller = new AbortController();
    const progress: Array<{ bytesDone: number; phase: string }> = [];
    let pauseOnce = true;
    let signalPaused!: (bytesDone: number) => void;
    const paused = new Promise<number>((resolve) => { signalPaused = resolve; });
    const running = runTransferPlan(libraryRoot, workspacePreview.planId, catalog, controller.signal, (item) => {
      progress.push({ bytesDone: item.bytesDone, phase: item.phase });
      if (pauseOnce && item.phase === 'copying' && item.bytesDone > 0) {
        pauseOnce = false;
        gate.setPaused(true);
        signalPaused(item.bytesDone);
      }
    }, gate, workspaceRoot);
    const pausedAt = await paused;
    await new Promise((resolve) => setTimeout(resolve, 120));
    expect(gate.isPaused).toBe(true);
    expect(progress.at(-1)?.bytesDone).toBe(pausedAt);
    gate.setPaused(false);
    const workspaceResult = await running;
    expect(workspaceResult).toMatchObject({ filesDone: 1, copiedCount: 1, reusedCount: 0, cancelled: false });

    const workspacePackage = path.join(workspaceRoot, `Cutora-Workspace-${libraryId}`);
    const workspaceFile = path.join(workspacePackage, 'media', asset.assetId, 'synthetic-clip.mp4');
    expect(await hashFile(workspaceFile)).toBe(fixtureHash);
    expect(await hashFile(sourceFile)).toBe(fixtureHash);
    const workspaceManifest = JSON.parse(await readFile(path.join(workspacePackage, 'manifests', `${workspacePreview.planId}.json`), 'utf8')) as { assets: Array<{ labels: Array<{ name: string }> }> };
    expect(workspaceManifest.assets[0].labels).toContainEqual({ name: 'بازسازی نمونه', kind: 'event' });

    const reusePreview = await createTransferPreview(libraryRoot, workspaceRoot, 'working', [asset.assetId], catalog);
    expect(reusePreview).toMatchObject({ copyCount: 0, reuseCount: 1, copyBytes: 0 });
    const reused = await runTransferPlan(libraryRoot, reusePreview.planId, catalog, new AbortController().signal, () => undefined, undefined, workspaceRoot);
    expect(reused).toMatchObject({ copiedCount: 0, reusedCount: 1, cancelled: false });

    const archivePreview = await createTransferPreview(libraryRoot, archiveRoot, 'archive', [asset.assetId], catalog);
    expect(archivePreview.copyCount).toBe(1);
    const archived = await runTransferPlan(libraryRoot, archivePreview.planId, catalog, new AbortController().signal, () => undefined, undefined, archiveRoot);
    expect(archived).toMatchObject({ copiedCount: 1, filesDone: 1, cancelled: false });
    const archivePackage = path.join(archiveRoot, `Cutora-Archive-${libraryId}`);
    expect(await hashFile(path.join(archivePackage, 'media', asset.assetId, 'synthetic-clip.mp4'))).toBe(fixtureHash);
    expect(JSON.parse(await readFile(path.join(archivePackage, 'cutora-package.json'), 'utf8'))).toMatchObject({ product: 'Cutora', role: 'archive', libraryId });

    const transferAssets = await catalog.request<Array<{ assetId: string; replicas: Array<{ role: string; integrityState: string; availabilityState: string }> }>>('get-transfer-assets', { assetIds: [asset.assetId] });
    expect(transferAssets[0].replicas).toEqual(expect.arrayContaining([
      expect.objectContaining({ role: 'working', integrityState: 'copy_verified', availabilityState: 'online' }),
      expect.objectContaining({ role: 'archive', integrityState: 'copy_verified', availabilityState: 'online' }),
    ]));
    expect(await catalog.snapshot()).toEqual({ assets: 1, occurrences: 1 });
    expect(await listRecoverableTransfers(libraryRoot)).toEqual([]);
  });

  it('keeps a cancelled transfer resumable and never changes its source fixture', async () => {
    const { source, libraryRoot, workspaceRoot, catalog } = await createWorkspace();
    const sourceFile = path.join(source, 'synthetic-interruption.mp4');
    const fixture = Buffer.alloc(12 * 1024 * 1024, 0x44);
    const fixtureHash = createHash('sha256').update(fixture).digest('hex');
    await writeFile(sourceFile, fixture);
    const importPreview = await createImportPreview(source, libraryRoot, catalog);
    expect((await runImportPlan(libraryRoot, importPreview.planId, catalog, new AbortController().signal, () => undefined)).errors).toBe(0);
    const asset = (await catalog.request<{ items: Array<{ assetId: string }> }>('list-assets', { search: '', mediaKind: 'all', favoritesOnly: false, labelFilters: [], offset: 0, limit: 10 })).items[0];
    const plan = await createTransferPreview(libraryRoot, workspaceRoot, 'working', [asset.assetId], catalog);
    const controller = new AbortController();
    const cancelled = await runTransferPlan(libraryRoot, plan.planId, catalog, controller.signal, (progress) => {
      if (progress.phase === 'copying' && progress.bytesDone > 0) controller.abort();
    }, undefined, workspaceRoot);
    expect(cancelled.cancelled).toBe(true);
    expect(await listRecoverableTransfers(libraryRoot)).toContainEqual(expect.objectContaining({ planId: plan.planId, state: 'cancelled', destinationAvailable: true }));
    expect(await hashFile(sourceFile)).toBe(fixtureHash);

    const resumed = await runTransferPlan(libraryRoot, plan.planId, catalog, new AbortController().signal, () => undefined, undefined, workspaceRoot);
    expect(resumed).toMatchObject({ filesDone: 1, cancelled: false });
    expect(await hashFile(sourceFile)).toBe(fixtureHash);
    expect(await listRecoverableTransfers(libraryRoot)).toEqual([]);
  });

  it('rejects a destination collision without overwriting either file', async () => {
    const { source, libraryRoot, workspaceRoot, libraryId, catalog } = await createWorkspace();
    const sourceFile = path.join(source, 'collision.mp4');
    const original = Buffer.from('synthetic original for collision');
    const conflict = Buffer.from('different bytes already at destination');
    await writeFile(sourceFile, original);
    const importPreview = await createImportPreview(source, libraryRoot, catalog);
    expect((await runImportPlan(libraryRoot, importPreview.planId, catalog, new AbortController().signal, () => undefined)).errors).toBe(0);
    const asset = (await catalog.request<{ items: Array<{ assetId: string }> }>('list-assets', { search: '', mediaKind: 'all', favoritesOnly: false, labelFilters: [], offset: 0, limit: 10 })).items[0];
    const plan = await createTransferPreview(libraryRoot, workspaceRoot, 'working', [asset.assetId], catalog);
    const packageRoot = path.join(workspaceRoot, `Cutora-Workspace-${libraryId}`);
    const target = path.join(packageRoot, 'media', asset.assetId, 'collision.mp4');
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(path.join(packageRoot, 'cutora-package.json'), JSON.stringify({ product: 'Cutora', schemaVersion: 1, libraryId, role: 'working' }));
    await writeFile(target, conflict);
    await expect(runTransferPlan(libraryRoot, plan.planId, catalog, new AbortController().signal, () => undefined, undefined, workspaceRoot)).rejects.toThrow('محتوای دیگری');
    expect(await readFile(target)).toEqual(conflict);
    expect(await readFile(sourceFile)).toEqual(original);
  });

  it('rejects a changed source after preview and preserves the source', async () => {
    const { source, libraryRoot, workspaceRoot, catalog } = await createWorkspace();
    const sourceFile = path.join(source, 'changed.mp4');
    await writeFile(sourceFile, Buffer.from('synthetic source before preview'));
    const importPreview = await createImportPreview(source, libraryRoot, catalog);
    expect((await runImportPlan(libraryRoot, importPreview.planId, catalog, new AbortController().signal, () => undefined)).errors).toBe(0);
    const asset = (await catalog.request<{ items: Array<{ assetId: string }> }>('list-assets', { search: '', mediaKind: 'all', favoritesOnly: false, labelFilters: [], offset: 0, limit: 10 })).items[0];
    const plan = await createTransferPreview(libraryRoot, workspaceRoot, 'working', [asset.assetId], catalog);
    const originalReplica = (await catalog.request<Array<{ replicas: Array<{ role: string; relativePath: string }> }>>('get-transfer-assets', { assetIds: [asset.assetId] }))[0].replicas.find((replica) => replica.role === 'original')!;
    const managedOriginal = path.join(libraryRoot, originalReplica.relativePath);
    const changed = Buffer.from('synthetic source after preview!');
    await writeFile(managedOriginal, changed);
    await expect(runTransferPlan(libraryRoot, plan.planId, catalog, new AbortController().signal, () => undefined, undefined, workspaceRoot)).rejects.toThrow();
    expect(await readFile(managedOriginal)).toEqual(changed);
  });
});
