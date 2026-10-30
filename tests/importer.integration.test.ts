import { chmod, mkdtemp, mkdir, readFile, readdir, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CatalogWorkerClient } from '../src/main/catalog-worker-client';
import { createImportPreview, listRecoverableImports, runImportPlan, type CatalogPort } from '../src/main/importer';
import { prepareLibrary } from '../src/main/library';
import { PauseGate } from '../src/main/pause-gate';

const workerPath = path.resolve('.vite/test-worker/catalog-worker.cjs');
const temporaryRoots: string[] = [];
const clients: CatalogWorkerClient[] = [];

beforeAll(async () => {
  const { access } = await import('node:fs/promises');
  await access(workerPath);
});

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()));
  await Promise.all(temporaryRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function createWorkspace(): Promise<{ root: string; source: string; libraryRoot: string; catalog: CatalogWorkerClient }> {
  const root = await mkdtemp(path.join(tmpdir(), 'cutora-m1-'));
  temporaryRoots.push(root);
  const source = path.join(root, 'source');
  const libraryRoot = path.join(root, 'library');
  await mkdir(source);
  await mkdir(libraryRoot);
  const library = await prepareLibrary(libraryRoot);
  const catalog = new CatalogWorkerClient(workerPath, path.join(libraryRoot, 'catalog', 'cutora.sqlite'), library.marker.libraryId);
  clients.push(catalog);
  return { root, source, libraryRoot, catalog };
}

async function importOnce(source: string, libraryRoot: string, catalog: CatalogPort, planId?: string) {
  const preview = planId ? null : await createImportPreview(source, libraryRoot, catalog);
  const id = planId ?? preview!.planId;
  const controller = new AbortController();
  const reports: Array<{ phase: string; filesDone: number }> = [];
  const result = await runImportPlan(libraryRoot, id, catalog, controller.signal, (progress) => {
    reports.push({ phase: progress.phase, filesDone: progress.filesDone });
  });
  return { result, reports, preview };
}

describe('local import vertical slice', () => {
  it('re-imports the same 20 files three times without duplicate assets or occurrences', async () => {
    const { source, libraryRoot, catalog } = await createWorkspace();
    for (let index = 0; index < 20; index += 1) {
      const contentId = index === 1 ? 0 : index;
      await writeFile(path.join(source, `clip-${String(index).padStart(2, '0')}.mp4`), Buffer.from(`synthetic-fixture-${contentId}-pixels-and-audio`));
    }
    for (let iteration = 0; iteration < 3; iteration += 1) {
      const { result } = await importOnce(source, libraryRoot, catalog);
      expect(result.errors).toBe(0);
      expect(result.filesDone).toBe(20);
    }

    expect(await catalog.snapshot()).toEqual({ assets: 19, occurrences: 20 });
    const originalsRoot = path.join(libraryRoot, 'originals');
    const years = await readdir(originalsRoot);
    const monthFolders = await Promise.all(years.map((year) => readdir(path.join(originalsRoot, year))));
    expect(monthFolders.flat().length).toBe(1);
    const monthPath = path.join(originalsRoot, years[0], monthFolders[0][0]);
    const session = (await readdir(monthPath))[0];
    expect(await readdir(path.join(monthPath, session))).toHaveLength(19);
  });

  it('preserves same-name, same-size files with different bytes', async () => {
    const { source, libraryRoot, catalog } = await createWorkspace();
    await mkdir(path.join(source, 'A'));
    await mkdir(path.join(source, 'B'));
    await writeFile(path.join(source, 'A', 'same.mp4'), Buffer.from('AAAA'));
    await writeFile(path.join(source, 'B', 'same.mp4'), Buffer.from('BBBB'));
    const preview = await createImportPreview(source, libraryRoot, catalog);
    const { result } = await importOnce(source, libraryRoot, catalog, preview.planId);

    expect(result.errors).toBe(0);
    expect(await catalog.snapshot()).toEqual({ assets: 2, occurrences: 2 });
    const year = (await readdir(path.join(libraryRoot, 'originals')))[0];
    const month = (await readdir(path.join(libraryRoot, 'originals', year)))[0];
    const session = (await readdir(path.join(libraryRoot, 'originals', year, month)))[0];
    const names = await readdir(path.join(libraryRoot, 'originals', year, month, session));
    expect(names).toHaveLength(2);
    expect(names[0]).not.toBe(names[1]);
    const bytes = await Promise.all(names.map((name) => readFile(path.join(libraryRoot, 'originals', year, month, session, name), 'utf8')));
    expect(new Set(bytes)).toEqual(new Set(['AAAA', 'BBBB']));
  });

  it('reconciles a crash after destination rename by verifying the existing file on retry', async () => {
    const { source, libraryRoot, catalog } = await createWorkspace();
    await writeFile(path.join(source, 'fixture.mov'), Buffer.from('synthetic interruption fixture'));
    const preview = await createImportPreview(source, libraryRoot, catalog);
    let snapshotBeforeWorkerClose: { assets: number; occurrences: number } | null = null;
    await expect(runImportPlan(
      libraryRoot,
      preview.planId,
      catalog,
      new AbortController().signal,
      () => undefined,
      async () => {
        snapshotBeforeWorkerClose = await catalog.snapshot();
        clients.splice(clients.indexOf(catalog), 1);
        await catalog.close();
        throw new Error('synthetic process interruption after rename');
      },
    )).rejects.toThrow();
    expect(snapshotBeforeWorkerClose).toEqual({ assets: 0, occurrences: 0 });

    const reopened = new CatalogWorkerClient(workerPath, path.join(libraryRoot, 'catalog', 'cutora.sqlite'), 'fixture-library');
    clients.push(reopened);
    const recoverable = await listRecoverableImports(libraryRoot, reopened);
    expect(recoverable).toContainEqual({
      planId: preview.planId,
      state: 'copying',
      fileCount: 1,
      totalBytes: Buffer.byteLength('synthetic interruption fixture'),
      sourceName: 'source',
      sourceAvailable: true,
      updatedAt: expect.any(String),
    });

    const recovered = await importOnce(source, libraryRoot, reopened, preview.planId);
    expect(recovered.result.errors).toBe(0);
    expect(await reopened.snapshot()).toEqual({ assets: 1, occurrences: 1 });
  });

  it('cancels between files while retaining the original source and the verified copy', async () => {
    const { source, libraryRoot, catalog } = await createWorkspace();
    await writeFile(path.join(source, 'first.mp4'), Buffer.from('synthetic first clip'));
    await writeFile(path.join(source, 'second.mp4'), Buffer.from('synthetic second clip'));
    const preview = await createImportPreview(source, libraryRoot, catalog);
    const controller = new AbortController();
    const result = await runImportPlan(libraryRoot, preview.planId, catalog, controller.signal, () => undefined, async () => controller.abort());

    expect(result.cancelled).toBe(true);
    expect(result.filesDone).toBe(1);
    expect(await catalog.snapshot()).toEqual({ assets: 1, occurrences: 1 });
    expect(await readFile(path.join(source, 'first.mp4'), 'utf8')).toBe('synthetic first clip');
    expect(await readFile(path.join(source, 'second.mp4'), 'utf8')).toBe('synthetic second clip');
  });

  it('pauses a chunked import at the observed byte count and resumes to a verified copy', async () => {
    const { source, libraryRoot, catalog } = await createWorkspace();
    const sourceFile = path.join(source, 'synthetic-pause-fixture.mp4');
    const fixture = Buffer.alloc(16 * 1024 * 1024, 0x5a);
    const fixtureHash = createHash('sha256').update(fixture).digest('hex');
    await writeFile(sourceFile, fixture);
    const preview = await createImportPreview(source, libraryRoot, catalog);
    const controller = new AbortController();
    const pauseGate = new PauseGate();
    const progress: Array<{ phase: string; bytesDone: number; paused?: boolean }> = [];
    let pauseOnFirstChunk = true;
    let signalPaused!: (bytesDone: number) => void;
    const paused = new Promise<number>((resolve) => { signalPaused = resolve; });
    const running = runImportPlan(libraryRoot, preview.planId, catalog, controller.signal, (item) => {
      progress.push({ phase: item.phase, bytesDone: item.bytesDone, paused: item.paused });
      if (pauseOnFirstChunk && item.phase === 'copying' && item.bytesDone > 0) {
        pauseOnFirstChunk = false;
        pauseGate.setPaused(true);
        signalPaused(item.bytesDone);
      }
    }, undefined, pauseGate);

    const pausedAt = await paused;
    await new Promise((resolve) => setTimeout(resolve, 120));
    const bytesWhilePaused = progress.filter((item) => item.phase === 'copying').at(-1)?.bytesDone;
    expect(pauseGate.isPaused).toBe(true);
    expect(bytesWhilePaused).toBe(pausedAt);
    expect(progress.at(-1)?.bytesDone).toBe(pausedAt);

    pauseGate.setPaused(false);
    const result = await running;
    expect(result).toMatchObject({ filesDone: 1, errors: 0, cancelled: false, bytesDone: fixture.length });
    expect(progress.at(-1)).toMatchObject({ phase: 'completed', bytesDone: fixture.length });
    expect(createHash('sha256').update(await readFile(sourceFile)).digest('hex')).toBe(fixtureHash);
    const stored = (await catalog.request<{ items: Array<{ relativePath: string }> }>('list-assets', { search: '', mediaKind: 'all', favoritesOnly: false, labelFilters: [], offset: 0, limit: 10 })).items[0];
    expect(createHash('sha256').update(await readFile(path.join(libraryRoot, stored.relativePath))).digest('hex')).toBe(fixtureHash);
  });

  it('cancels a job waiting at the pause gate without changing the source', async () => {
    const { source, libraryRoot, catalog } = await createWorkspace();
    const sourceFile = path.join(source, 'synthetic-cancel-paused.mp4');
    const fixture = Buffer.alloc(8 * 1024 * 1024, 0x35);
    const fixtureHash = createHash('sha256').update(fixture).digest('hex');
    await writeFile(sourceFile, fixture);
    const preview = await createImportPreview(source, libraryRoot, catalog);
    const controller = new AbortController();
    const pauseGate = new PauseGate();
    let cancelOnFirstChunk = true;
    let signalPaused!: () => void;
    const paused = new Promise<void>((resolve) => { signalPaused = resolve; });
    const running = runImportPlan(libraryRoot, preview.planId, catalog, controller.signal, (item) => {
      if (cancelOnFirstChunk && item.phase === 'copying' && item.bytesDone > 0) {
        cancelOnFirstChunk = false;
        pauseGate.setPaused(true);
        signalPaused();
      }
    }, undefined, pauseGate);

    await paused;
    controller.abort();
    const result = await running;
    expect(result).toMatchObject({ filesDone: 0, errors: 0, cancelled: true });
    expect(await catalog.snapshot()).toEqual({ assets: 0, occurrences: 0 });
    expect(createHash('sha256').update(await readFile(sourceFile)).digest('hex')).toBe(fixtureHash);
  });

  it('records byte integrity separately from media decode health', async () => {
    const { source, libraryRoot, catalog } = await createWorkspace();
    const bytes = Buffer.from('intentionally non-decodable synthetic video fixture');
    await writeFile(path.join(source, 'not-a-real-video.mp4'), bytes);
    const preview = await createImportPreview(source, libraryRoot, catalog);
    const result = await runImportPlan(libraryRoot, preview.planId, catalog, new AbortController().signal, () => undefined);
    const status = await catalog.request<{ mediaHealth: string; integrityState: string; availabilityState: string } | null>('get-asset-status', {
      sha256: createHash('sha256').update(bytes).digest('hex'),
    });

    expect(result.errors).toBe(0);
    expect(status).toMatchObject({ mediaHealth: 'not-probed', integrityState: 'copy_verified', availabilityState: 'online' });
  });

  it('preserves camera companion files and reports them separately from gallery media', async () => {
    const { source, libraryRoot, catalog } = await createWorkspace();
    await writeFile(path.join(source, 'GX010001.MP4'), Buffer.from('synthetic original clip bytes'));
    await writeFile(path.join(source, 'GX010001.LRV'), Buffer.from('synthetic companion low-resolution bytes'));
    await writeFile(path.join(source, 'GX010001.THM'), Buffer.from('synthetic thumbnail companion bytes'));
    const preview = await createImportPreview(source, libraryRoot, catalog);

    expect(preview).toMatchObject({ fileCount: 3, mediaCount: 1, companionCount: 2, unknownCount: 0 });
    const result = await runImportPlan(libraryRoot, preview.planId, catalog, new AbortController().signal, () => undefined);
    expect(result.errors).toBe(0);
    expect(await catalog.snapshot()).toEqual({ assets: 3, occurrences: 3 });
  });

  it('refuses a source revision change after the user reviewed the plan', async () => {
    const { source, libraryRoot, catalog } = await createWorkspace();
    const sourceFile = path.join(source, 'revision.mp4');
    await writeFile(sourceFile, Buffer.from('before review'));
    const preview = await createImportPreview(source, libraryRoot, catalog);
    await writeFile(sourceFile, Buffer.from('changed after review with different bytes'));
    const result = await runImportPlan(libraryRoot, preview.planId, catalog, new AbortController().signal, () => undefined);

    expect(result.errors).toBe(1);
    expect(result.filesDone).toBe(0);
    expect(await catalog.snapshot()).toEqual({ assets: 0, occurrences: 0 });
    expect(await readFile(sourceFile, 'utf8')).toBe('changed after review with different bytes');
  });

  it('imports Persian paths without changing the source path or filename', async () => {
    const { source, libraryRoot, catalog } = await createWorkspace();
    const persianSource = path.join(source, 'پروژهٔ بازسازی');
    const persianName = 'کلیپ اول.mp4';
    await mkdir(persianSource);
    await writeFile(path.join(persianSource, persianName), Buffer.from('synthetic Persian path fixture'));
    const preview = await createImportPreview(persianSource, libraryRoot, catalog);
    const result = await runImportPlan(libraryRoot, preview.planId, catalog, new AbortController().signal, () => undefined);

    expect(preview.sourceName).toBe('پروژهٔ بازسازی');
    expect(result.errors).toBe(0);
    expect(await catalog.snapshot()).toEqual({ assets: 1, occurrences: 1 });
    expect(await readFile(path.join(persianSource, persianName), 'utf8')).toBe('synthetic Persian path fixture');
  });

  it('reads a read-only source file without modifying it', async () => {
    const { source, libraryRoot, catalog } = await createWorkspace();
    const sourceFile = path.join(source, 'read-only.mp4');
    const originalBytes = Buffer.from('synthetic read-only source fixture');
    await writeFile(sourceFile, originalBytes);
    await chmod(sourceFile, 0o444);
    try {
      const preview = await createImportPreview(source, libraryRoot, catalog);
      const result = await runImportPlan(libraryRoot, preview.planId, catalog, new AbortController().signal, () => undefined);
      expect(result.errors).toBe(0);
      expect(await readFile(sourceFile)).toEqual(originalBytes);
      expect((await stat(sourceFile)).mode & 0o222).toBe(0);
      expect(await catalog.snapshot()).toEqual({ assets: 1, occurrences: 1 });
    } finally {
      await chmod(sourceFile, 0o644);
    }
  });

  it('rejects a junction that redirects the managed destination outside the library', async () => {
    const { root, source, libraryRoot, catalog } = await createWorkspace();
    await writeFile(path.join(source, 'outside-check.mp4'), Buffer.from('synthetic junction fixture'));
    const preview = await createImportPreview(source, libraryRoot, catalog);
    const now = new Date();
    const sessionParent = path.join(libraryRoot, 'originals', String(now.getFullYear()), String(now.getMonth() + 1).padStart(2, '0'));
    const sessionPath = path.join(sessionParent, preview.planId);
    const outside = path.join(root, 'outside-target');
    await mkdir(sessionParent, { recursive: true });
    await mkdir(outside);
    await symlink(outside, sessionPath, 'junction');

    const result = await runImportPlan(libraryRoot, preview.planId, catalog, new AbortController().signal, () => undefined);
    expect(result.errors).toBe(1);
    expect(await readdir(outside)).toEqual([]);
    expect(await catalog.snapshot()).toEqual({ assets: 0, occurrences: 0 });
  });
});
