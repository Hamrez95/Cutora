import { mkdtemp, mkdir, open, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { CatalogWorkerClient } from '../src/main/catalog-worker-client';
import { createImportPreview, runImportPlan } from '../src/main/importer';
import { prepareLibrary } from '../src/main/library';

const workerPath = path.resolve('.vite/test-worker/catalog-worker.cjs');
const testRoots: string[] = [];
const testWorkers: CatalogWorkerClient[] = [];
const largeFixtureSize = 4 * 1024 * 1024 * 1024 + 1;

afterEach(async () => {
  await Promise.all(testWorkers.splice(0).map((worker) => worker.close()));
  await Promise.all(testRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe('large synthetic fixture gate', () => {
  it.runIf(process.env.CUTORA_LARGE_FIXTURE === '1')('imports and verifies a sparse file larger than 4 GiB', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'cutora-large-fixture-'));
    testRoots.push(root);
    const source = path.join(root, 'source');
    const libraryRoot = path.join(root, 'library');
    await mkdir(source);
    await mkdir(libraryRoot);
    const sourceFile = path.join(source, 'synthetic-large.bin');
    const handle = await open(sourceFile, 'w');
    try {
      await handle.truncate(largeFixtureSize);
      await handle.sync();
    } finally {
      await handle.close();
    }
    const library = await prepareLibrary(libraryRoot);
    const catalog = new CatalogWorkerClient(workerPath, path.join(libraryRoot, 'catalog', 'cutora.sqlite'), library.marker.libraryId);
    testWorkers.push(catalog);

    const preview = await createImportPreview(source, libraryRoot, catalog);
    const result = await runImportPlan(libraryRoot, preview.planId, catalog, new AbortController().signal, () => undefined);
    const sourceSize = (await stat(sourceFile)).size;
    const originals = path.join(libraryRoot, 'originals');
    const year = (await readdir(originals))[0];
    const month = (await readdir(path.join(originals, year)))[0];
    const session = (await readdir(path.join(originals, year, month)))[0];
    const name = (await readdir(path.join(originals, year, month, session)))[0];
    const storedSize = (await stat(path.join(originals, year, month, session, name))).size;
    expect(preview.totalBytes).toBe(largeFixtureSize);
    expect(sourceSize).toBe(largeFixtureSize);
    expect(storedSize).toBe(largeFixtureSize);
    expect(result.errors).toBe(0);
    expect(result.filesDone).toBe(1);
    expect(await catalog.snapshot()).toEqual({ assets: 1, occurrences: 1 });
  }, 300_000);
});
