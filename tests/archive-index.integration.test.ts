import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CatalogWorkerClient } from '../src/main/catalog-worker-client';
import { createExternalArchivePreview, relinkExternalArchive, runExternalArchiveIndex } from '../src/main/archive-index';
import { getReplicaAvailability, prepareLibrary } from '../src/main/library';
import { getOrCreateLibraryThumbnail } from '../src/main/thumbnails';
import type { LibraryAssetPage } from '../src/shared/contracts';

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

async function setup() {
  const root = await mkdtemp(path.join(tmpdir(), 'cutora-external-index-'));
  roots.push(root);
  const archiveRoot = path.join(root, 'legacy-archive');
  const libraryRoot = path.join(root, 'library');
  await mkdir(archiveRoot);
  await mkdir(path.join(archiveRoot, 'event one'), { recursive: true });
  await mkdir(libraryRoot);
  const library = await prepareLibrary(libraryRoot);
  const catalog = new CatalogWorkerClient(workerPath, path.join(libraryRoot, 'catalog', 'cutora.sqlite'), library.marker.libraryId);
  clients.push(catalog);
  return { archiveRoot, libraryRoot, catalog };
}

describe('external archive index-only workflow', () => {
  it('scans read-only, rejects a stale preview, then indexes relative paths with unknown external integrity', async () => {
    const { archiveRoot, libraryRoot, catalog } = await setup();
    const mediaPath = path.join(archiveRoot, 'event one', 'clip.mp4');
    const companionPath = path.join(archiveRoot, 'event one', 'clip.thm');
    const originalMedia = Buffer.from('synthetic old archive video bytes');
    const originalCompanion = Buffer.from('synthetic thumbnail companion');
    await writeFile(mediaPath, originalMedia);
    await writeFile(companionPath, originalCompanion);
    const beforeMedia = createHash('sha256').update(await readFile(mediaPath)).digest('hex');
    const beforeCompanion = createHash('sha256').update(await readFile(companionPath)).digest('hex');
    const progress: string[] = [];
    const signal = new AbortController().signal;

    const stale = await createExternalArchivePreview(archiveRoot, libraryRoot, catalog, signal, (item) => progress.push(item.phase), 'synthetic-job');
    expect(stale).toMatchObject({ fileCount: 2, mediaCount: 1, companionCount: 1, sourceName: 'legacy-archive' });
    expect(progress).toContain('scanning');
    expect(createHash('sha256').update(await readFile(mediaPath)).digest('hex')).toBe(beforeMedia);
    expect(createHash('sha256').update(await readFile(companionPath)).digest('hex')).toBe(beforeCompanion);

    await writeFile(mediaPath, Buffer.from('changed synthetic bytes'));
    await expect(runExternalArchiveIndex(libraryRoot, stale.planId, catalog, new AbortController().signal, () => undefined))
      .rejects.toThrow('از زمان پیش‌نمایش تغییر کرده است');
    const empty = await catalog.request<LibraryAssetPage>('list-assets', { search: '', mediaKind: 'all', favoritesOnly: false, labelFilters: [], offset: 0, limit: 20 });
    expect(empty.total).toBe(0);

    const fresh = await createExternalArchivePreview(archiveRoot, libraryRoot, catalog, signal, () => undefined, 'synthetic-job-2');
    const phases: string[] = [];
    await runExternalArchiveIndex(libraryRoot, fresh.planId, catalog, new AbortController().signal, (item) => phases.push(item.phase));
    expect(phases).toContain('completed');
    const page = await catalog.request<LibraryAssetPage>('list-assets', { search: 'clip', mediaKind: 'all', favoritesOnly: false, labelFilters: [], offset: 0, limit: 20 });
    expect(page.total).toBe(1);
    expect((await catalog.snapshot()).assets).toBe(2);
    const video = page.items.find((asset) => asset.fileName === 'clip.mp4');
    expect(video).toMatchObject({ relativePath: path.join('event one', 'clip.mp4'), externalSourceName: 'legacy-archive', availability: 'online' });
    const location = await catalog.request<Record<string, unknown>>('get-asset-location', { assetId: video!.assetId });
    expect(location).toMatchObject({ replicaRole: 'external', integrityState: 'unknown', sourceRoot: await realpath(archiveRoot), storedAvailability: 'online' });
    expect((await readFile(mediaPath)).toString()).toBe('changed synthetic bytes');

    const wrongRoot = path.join(path.dirname(archiveRoot), 'wrong-archive');
    await mkdir(path.join(wrongRoot, 'event one'), { recursive: true });
    const wrongBytes = Buffer.from('changed synthetic bytes');
    wrongBytes[0] ^= 1;
    await writeFile(path.join(wrongRoot, 'event one', 'clip.mp4'), wrongBytes);
    await writeFile(path.join(wrongRoot, 'event one', 'clip.thm'), originalCompanion);
    const sourceId = video!.externalSourceId!;
    await expect(getOrCreateLibraryThumbnail(libraryRoot, video!.assetId, String(location.sha256), path.join('event one', 'clip.mp4'), null, wrongRoot))
      .rejects.toThrow('محتوای مسیر آرشیو با hash ثبت‌شده برابر نیست');
    await expect(relinkExternalArchive(sourceId, wrongRoot, libraryRoot, catalog, new AbortController().signal, () => undefined, 'relink-wrong'))
      .rejects.toThrow('hash فایل آرشیو برای relink برابر نیست');
    expect(await catalog.request('list-external-sources')).toMatchObject([{ rootPath: await realpath(archiveRoot) }]);

    const movedRoot = path.join(path.dirname(archiveRoot), 'moved-archive');
    await rename(archiveRoot, movedRoot);
    expect(await getReplicaAvailability(archiveRoot, path.join('event one', 'clip.mp4'))).toBe('offline');
    const relinkPhases: string[] = [];
    await relinkExternalArchive(sourceId, movedRoot, libraryRoot, catalog, new AbortController().signal, (item) => relinkPhases.push(item.phase), 'relink-valid');
    expect(relinkPhases).toContain('relinking');
    expect(relinkPhases).toContain('relinked');
    const relinkedLocation = await catalog.request<Record<string, unknown>>('get-asset-location', { assetId: video!.assetId });
    expect(relinkedLocation).toMatchObject({ sourceRoot: await realpath(movedRoot), storedAvailability: 'online', integrityState: 'unknown' });
    expect(await getReplicaAvailability(movedRoot, path.join('event one', 'clip.mp4'))).toBe('online');
  });
});
