import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createBackupPreview, createRestorePreview, listRecoverableBackups, readBackupStatus, runBackupPlan, runRestorePlan } from '../src/main/backup';
import { CatalogWorkerClient } from '../src/main/catalog-worker-client';
import { createImportPreview, runImportPlan } from '../src/main/importer';
import { prepareLibrary } from '../src/main/library';

const workerPath = path.resolve('.vite/test-worker/catalog-worker.cjs');
const fixtureRoots: string[] = [];
const backupRoots: string[] = [];
const clients: CatalogWorkerClient[] = [];
const hardwareRoot = process.env.CUTORA_BACKUP_TEST_ROOT;
const sameDiskRoot = process.env.CUTORA_BACKUP_SAME_DISK_TEST_ROOT;

beforeAll(async () => {
  const { access } = await import('node:fs/promises');
  await access(workerPath);
});

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()));
  await Promise.all([...fixtureRoots.splice(0), ...backupRoots.splice(0)].map((root) => rm(root, { recursive: true, force: true })));
});

async function createLibrary() {
  const root = await mkdtemp(path.join(tmpdir(), 'cutora-m2-fixture-'));
  fixtureRoots.push(root);
  const source = path.join(root, 'source');
  const libraryRoot = path.join(root, 'library');
  await mkdir(source);
  await mkdir(libraryRoot);
  const library = await prepareLibrary(libraryRoot);
  const catalog = new CatalogWorkerClient(workerPath, path.join(libraryRoot, 'catalog', 'cutora.sqlite'), library.marker.libraryId);
  clients.push(catalog);
  return { root, source, libraryRoot, catalog, libraryId: library.marker.libraryId };
}

describe('backup and restore', () => {
  it('rejects a second folder on the library disk as an independent backup', async () => {
    const { root, libraryRoot, catalog } = await createLibrary();
    await expect(createBackupPreview(libraryRoot, root, catalog)).rejects.toThrow('همان دیسک');
  });

  it.runIf(Boolean(sameDiskRoot))('rejects two different partitions on the same physical disk', async () => {
    const { libraryRoot, catalog } = await createLibrary();
    const sameDiskDestination = await mkdtemp(path.join(sameDiskRoot!, 'cutora-m2-same-disk-'));
    backupRoots.push(sameDiskDestination);
    await expect(createBackupPreview(libraryRoot, sameDiskDestination, catalog)).rejects.toThrow('همان دیسک');
  });

  it.runIf(Boolean(hardwareRoot))('copies originals and catalog to a different physical disk, then restores to a fresh path', async () => {
    const { root, source, libraryRoot, catalog, libraryId } = await createLibrary();
    const media = Buffer.from('synthetic independently backed up clip bytes');
    const secondMedia = Buffer.from('second independent media fixture');
    const thirdMedia = Buffer.from('incremental reconnect fixture');
    const secondary = await mkdtemp(path.join(hardwareRoot!, 'cutora-m2-backup-fixture-'));
    backupRoots.push(secondary);
    await writeFile(path.join(source, 'clip.mp4'), media);
    await writeFile(path.join(source, 'second.mp4'), secondMedia);
    const importPlan = await createImportPreview(source, libraryRoot, catalog);
    const imported = await runImportPlan(libraryRoot, importPlan.planId, catalog, new AbortController().signal, () => undefined);
    expect(imported.errors).toBe(0);
    expect(imported.filesDone).toBe(2);
    const initialHashes = (await catalog.request<Array<{ sha256: string }>>('list-original-replicas')).map((row) => row.sha256);
    expect(await readBackupStatus(null, libraryId, initialHashes)).toMatchObject({ state: 'pending', pendingCount: 2 });
    expect(await readBackupStatus(path.join(root, 'offline-backup'), libraryId, initialHashes)).toMatchObject({ state: 'offline', pendingCount: 2 });

    const preview = await createBackupPreview(libraryRoot, secondary, catalog);
    expect(preview).toMatchObject({ assetCount: 2, totalBytes: media.length + secondMedia.length, copyBytes: media.length + secondMedia.length, missingCount: 0, changedCount: 0 });
    const interruption = new AbortController();
    await expect(runBackupPlan(libraryRoot, preview.planId, catalog, interruption.signal, (progress) => {
      if (progress.filesDone === 1) interruption.abort();
    })).rejects.toMatchObject({ name: 'AbortError' });
    expect(await listRecoverableBackups(libraryRoot)).toMatchObject([{ planId: preview.planId, state: 'copying', destinationAvailable: true }]);
    const backupPath = await runBackupPlan(libraryRoot, preview.planId, catalog, new AbortController().signal, () => undefined);
    expect(await listRecoverableBackups(libraryRoot)).toEqual([]);
    const backupStatus = await readBackupStatus(backupPath, libraryId);
    expect(backupStatus).toMatchObject({ state: 'verified', assetCount: 2 });

    await writeFile(path.join(source, 'third.mp4'), thirdMedia);
    const incrementalImport = await createImportPreview(source, libraryRoot, catalog);
    expect((await runImportPlan(libraryRoot, incrementalImport.planId, catalog, new AbortController().signal, () => undefined)).errors).toBe(0);
    const allHashes = (await catalog.request<Array<{ sha256: string }>>('list-original-replicas')).map((row) => row.sha256);
    expect(await readBackupStatus(backupPath, libraryId, allHashes)).toMatchObject({ state: 'pending', pendingCount: 1, assetCount: 2 });
    const incremental = await createBackupPreview(libraryRoot, secondary, catalog);
    expect(incremental).toMatchObject({ assetCount: 3, copyBytes: thirdMedia.length, totalBytes: media.length + secondMedia.length + thirdMedia.length });
    const incrementalInterruption = new AbortController();
    await expect(runBackupPlan(libraryRoot, incremental.planId, catalog, incrementalInterruption.signal, (progress) => {
      if (progress.filesDone === 1) incrementalInterruption.abort();
    })).rejects.toMatchObject({ name: 'AbortError' });
    expect(await readBackupStatus(backupPath, libraryId, allHashes)).toMatchObject({ state: 'pending', pendingCount: 1, assetCount: 2 });
    await runBackupPlan(libraryRoot, incremental.planId, catalog, new AbortController().signal, () => undefined);
    expect(await readBackupStatus(backupPath, libraryId, allHashes)).toMatchObject({ state: 'verified', pendingCount: 0, assetCount: 3 });
    expect(await listRecoverableBackups(libraryRoot)).toEqual([]);

    const restoreParent = path.join(root, 'restored-parent');
    await mkdir(restoreParent);
    const restorePreview = await createRestorePreview(backupPath, restoreParent);
    expect(restorePreview).toMatchObject({ assetCount: 3, missingCount: 0, changedCount: 0, conflicts: 0 });
    const restore = await runRestorePlan(restorePreview.planId, new AbortController().signal, () => undefined);
    expect(restore.libraryId).toBe(libraryId);
    expect(await readFile(path.join(restore.libraryRoot, 'library.json'), 'utf8')).toContain(libraryId);
    const restoredFiles = await readdirDeep(path.join(restore.libraryRoot, 'originals'));
    expect(restoredFiles).toHaveLength(3);
    expect(new Set(await Promise.all(restoredFiles.map((file) => readFile(file).then((content) => content.toString()))))).toEqual(new Set([media.toString(), secondMedia.toString(), thirdMedia.toString()]));

    const restoredCatalog = new CatalogWorkerClient(workerPath, path.join(restore.libraryRoot, 'catalog', 'cutora.sqlite'), libraryId);
    clients.push(restoredCatalog);
    expect(await restoredCatalog.snapshot()).toEqual({ assets: 3, occurrences: 3 });
  }, 120_000);
});

async function readdirDeep(directory: string): Promise<string[]> {
  const { readdir, lstat } = await import('node:fs/promises');
  const result: string[] = [];
  for (const entry of await readdir(directory)) {
    const child = path.join(directory, entry);
    if ((await lstat(child)).isDirectory()) result.push(...await readdirDeep(child));
    else result.push(child);
  }
  return result;
}
