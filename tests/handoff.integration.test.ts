import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { CatalogWorkerClient } from '../src/main/catalog-worker-client';
import { prepareProjectHandoff } from '../src/main/handoff';
import { createImportPreview, runImportPlan } from '../src/main/importer';
import { prepareLibrary } from '../src/main/library';

const workerPath = path.resolve('.vite/test-worker/catalog-worker.cjs');
const roots: string[] = [];
const clients: CatalogWorkerClient[] = [];
afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()));
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe('manual DaVinci handoff', () => {
  it('writes only verified paths in project order and refuses changed media', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'cutora-handoff-'));
    roots.push(root);
    const source = path.join(root, 'source');
    const libraryRoot = path.join(root, 'library');
    await Promise.all([mkdir(source), mkdir(libraryRoot)]);
    const fixture = Buffer.from('synthetic clip for project handoff');
    await writeFile(path.join(source, 'clip.mp4'), fixture);
    const library = await prepareLibrary(libraryRoot);
    const catalog = new CatalogWorkerClient(workerPath, path.join(libraryRoot, 'catalog', 'cutora.sqlite'), library.marker.libraryId);
    clients.push(catalog);
    const importPlan = await createImportPreview(source, libraryRoot, catalog);
    expect((await runImportPlan(libraryRoot, importPlan.planId, catalog, new AbortController().signal, () => undefined)).errors).toBe(0);
    const asset = (await catalog.request<{ items: Array<{ assetId: string }> }>('list-assets', { search: '', mediaKind: 'all', favoritesOnly: false, labelFilters: [], offset: 0, limit: 10 })).items[0];
    const project = await catalog.request<{ projectId: string }>('create-project', { name: 'آزمون', pageName: 'صفحهٔ آزمون' });
    await catalog.request('add-project-assets', { projectId: project.projectId, assetIds: [asset.assetId] });
    const result = await prepareProjectHandoff(libraryRoot, project.projectId, catalog);
    expect(result.assetCount).toBe(1);
    const manifest = JSON.parse(await readFile(result.manifestPath, 'utf8')) as { assets: Array<{ path: string; sha256: string; role: string }> };
    expect(manifest.assets).toHaveLength(1);
    expect(manifest.assets[0].sha256).toBe(createHash('sha256').update(fixture).digest('hex'));
    expect(manifest.assets[0].role).toBe('original');
    await writeFile(manifest.assets[0].path, Buffer.from('changed synthetic clip'));
    await expect(prepareProjectHandoff(libraryRoot, project.projectId, catalog)).rejects.toThrow('نسخهٔ آنلاینِ تأییدشده');
    expect(await readFile(path.join(source, 'clip.mp4'))).toEqual(fixture);
  });
});
