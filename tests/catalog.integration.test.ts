import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CatalogWorkerClient } from '../src/main/catalog-worker-client';
import { createImportPreview, runImportPlan } from '../src/main/importer';
import { prepareLibrary } from '../src/main/library';
import type { LibraryAssetPage, LibraryAssetQuery } from '../src/shared/contracts';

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

async function fixtureCatalog() {
  const root = await mkdtemp(path.join(tmpdir(), 'cutora-catalog-'));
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

describe('catalog library search and favorites', () => {
  it('keeps reusable empty categories, deduplicates names and renames memberships across videos', async () => {
    const { source, libraryRoot, catalog } = await fixtureCatalog();
    await catalog.request('create-library-label', { name: 'بازسازی', kind: 'topic' });
    await catalog.request('create-library-label', { name: '  بازسازی  ', kind: 'topic' });
    expect(await catalog.request('list-library-labels')).toEqual([{ name: 'بازسازی', kind: 'topic', assetCount: 0 }]);
    await catalog.request('rename-library-label', { name: 'بازسازی', newName: 'خانه', kind: 'topic' });
    await catalog.request('create-library-label', { name: 'رویداد مستقل', kind: 'event' });
    await expect(catalog.request('create-library-label', { name: ' ', kind: 'topic' })).rejects.toThrow();
    await writeFile(path.join(source, 'one.mp4'), 'synthetic category fixture one');
    await writeFile(path.join(source, 'two.mp4'), 'synthetic category fixture two');
    const preview = await createImportPreview(source, libraryRoot, catalog);
    await runImportPlan(libraryRoot, preview.planId, catalog, new AbortController().signal, () => undefined);
    const page = await catalog.request<LibraryAssetPage>('list-assets', { search: '', mediaKind: 'all', favoritesOnly: false, labelFilters: [], offset: 0, limit: 20 });
    for (const item of page.items) await catalog.request('add-asset-label', { assetId: item.assetId, name: 'خانه', kind: 'topic' });
    await catalog.request('rename-library-label', { name: 'خانه', newName: 'خانه جدید', kind: 'topic' });
    const filtered = await catalog.request<LibraryAssetPage>('list-assets', { search: '', mediaKind: 'all', favoritesOnly: false, labelFilters: [{ name: 'خانه جدید', kind: 'topic' }], offset: 0, limit: 20 });
    expect(filtered.total).toBe(2);
    for (const item of filtered.items) await catalog.request('remove-asset-label', { assetId: item.assetId, name: 'خانه جدید', kind: 'topic' });
    expect(await catalog.request('list-library-labels')).toContainEqual({ name: 'خانه جدید', kind: 'topic', assetCount: 0 });
    const marker = JSON.parse(await readFile(path.join(libraryRoot, 'library.json'), 'utf8'));
    await catalog.close();
    const reopened = new CatalogWorkerClient(workerPath, path.join(libraryRoot, 'catalog', 'cutora.sqlite'), marker.libraryId);
    clients.push(reopened);
    expect(await reopened.request('list-library-labels')).toContainEqual({ name: 'رویداد مستقل', kind: 'event', assetCount: 0 });
  });
  it('keeps media selections separate across projects and pages without copying or deleting assets', async () => {
    const { source, libraryRoot, catalog } = await fixtureCatalog();
    await writeFile(path.join(source, 'project-one.mp4'), Buffer.from('synthetic project one'));
    await writeFile(path.join(source, 'project-two.mp4'), Buffer.from('synthetic project two'));
    const preview = await createImportPreview(source, libraryRoot, catalog);
    expect((await runImportPlan(libraryRoot, preview.planId, catalog, new AbortController().signal, () => undefined)).errors).toBe(0);
    const page = await catalog.request<LibraryAssetPage>('list-assets', { search: '', mediaKind: 'all', favoritesOnly: false, labelFilters: [], offset: 0, limit: 20 });
    const [first, second] = page.items;
    const projectA = await catalog.request<{ projectId: string }>('create-project', { name: 'بازسازی', pageName: 'پیج خانه' });
    const projectB = await catalog.request<{ projectId: string }>('create-project', { name: 'ولاگ', pageName: 'پیج سفر' });
    expect(await catalog.request('add-project-assets', { projectId: projectA.projectId, assetIds: [first.assetId, second.assetId] })).toEqual({ added: 2, total: 2 });
    expect(await catalog.request('add-project-assets', { projectId: projectA.projectId, assetIds: [first.assetId] })).toEqual({ added: 0, total: 2 });
    expect(await catalog.request('add-project-assets', { projectId: projectB.projectId, assetIds: [second.assetId] })).toEqual({ added: 1, total: 1 });
    expect(await catalog.request<Array<{ assetId: string }>>('list-project-assets', { projectId: projectA.projectId })).toHaveLength(2);
    expect((await catalog.request<Array<{ assetId: string }>>('list-project-assets', { projectId: projectB.projectId })).map((item) => item.assetId)).toEqual([second.assetId]);
    await catalog.request('remove-project-asset', { projectId: projectA.projectId, assetId: first.assetId });
    expect(await catalog.request('list-projects')).toEqual(expect.arrayContaining([
      expect.objectContaining({ projectId: projectA.projectId, pageName: 'پیج خانه', assetCount: 1 }),
      expect.objectContaining({ projectId: projectB.projectId, pageName: 'پیج سفر', assetCount: 1 }),
    ]));
    expect(await catalog.snapshot()).toEqual({ assets: 2, occurrences: 2 });
    await expect(catalog.request('add-project-assets', { projectId: projectA.projectId, assetIds: [randomUUID()] })).rejects.toThrow();
  });
  it('searches and filters one row per asset, persists favorites, and leaves source bytes unchanged', async () => {
    const { source, libraryRoot, catalog } = await fixtureCatalog();
    const fixtures = [
      ['ولاگ سفر.mp4', 'video', Buffer.from('synthetic-video-fixture')],
      ['تصویر کیک.jpg', 'image', Buffer.from('synthetic-image-fixture')],
      ['موسیقی روزمره.wav', 'audio', Buffer.from('synthetic-audio-fixture')],
    ] as const;
    const originalHashes = new Map<string, string>();
    for (const [name, , contents] of fixtures) {
      const sourcePath = path.join(source, name);
      await writeFile(sourcePath, contents);
      originalHashes.set(name, createHash('sha256').update(contents).digest('hex'));
    }

    const preview = await createImportPreview(source, libraryRoot, catalog);
    const imported = await runImportPlan(libraryRoot, preview.planId, catalog, new AbortController().signal, () => undefined);
    expect(imported.errors).toBe(0);
    expect(imported.filesDone).toBe(3);

    const query = (overrides: Partial<LibraryAssetQuery> = {}): LibraryAssetQuery => ({
      search: '', mediaKind: 'all', favoritesOnly: false, labelFilters: [], offset: 0, limit: 20, ...overrides,
    });
    const all = await catalog.request<LibraryAssetPage>('list-assets', { ...query() });
    expect(all.total).toBe(3);
    expect(all.items.map((item) => item.fileName)).toContain('ولاگ سفر.mp4');
    expect(all.items.every((item) => item.relativePath && item.availability === 'online')).toBe(true);

    const searched = await catalog.request<LibraryAssetPage>('list-assets', { ...query({ search: 'سفر' }) });
    expect(searched.total).toBe(1);
    expect(searched.items[0].mediaKind).toBe('video');
    const images = await catalog.request<LibraryAssetPage>('list-assets', { ...query({ mediaKind: 'image' }) });
    expect(images.total).toBe(1);
    expect(images.items[0].fileName).toBe('تصویر کیک.jpg');
    const audio = await catalog.request<LibraryAssetPage>('list-assets', { ...query({ mediaKind: 'audio' }) });
    expect(audio.total).toBe(1);

    const target = searched.items[0];
    await catalog.request('set-asset-favorite', { assetId: target.assetId, favorite: true });
    await catalog.request('set-asset-favorite', { assetId: target.assetId, favorite: true });
    const favorites = await catalog.request<LibraryAssetPage>('list-assets', { ...query({ favoritesOnly: true }) });
    expect(favorites.total).toBe(1);
    expect(favorites.items[0]).toMatchObject({ assetId: target.assetId, favorite: true });
    await catalog.request('set-asset-favorite', { assetId: target.assetId, favorite: false });
    expect((await catalog.request<LibraryAssetPage>('list-assets', { ...query({ favoritesOnly: true }) })).total).toBe(0);

    await catalog.request('add-asset-label', { assetId: target.assetId, name: 'بازسازی آشپزخانه', kind: 'topic' });
    await catalog.request('add-asset-label', { assetId: target.assetId, name: 'روز فیلم‌برداری', kind: 'event' });
    await catalog.request('add-asset-label', { assetId: target.assetId, name: '  بازسازی آشپزخانه  ', kind: 'topic' });
    let labeled = await catalog.request<LibraryAssetPage>('list-assets', { ...query({ search: 'سفر' }) });
    expect(labeled.items[0].labels).toEqual([
      { name: 'روز فیلم‌برداری', kind: 'event' }, { name: 'بازسازی آشپزخانه', kind: 'topic' },
    ]);
    expect(await catalog.request('list-library-labels')).toEqual([
      { name: 'روز فیلم‌برداری', kind: 'event', assetCount: 1 }, { name: 'بازسازی آشپزخانه', kind: 'topic', assetCount: 1 },
    ]);
    const combinedLabels = await catalog.request<LibraryAssetPage>('list-assets', {
      ...query({ labelFilters: [{ name: 'روز فیلم‌برداری', kind: 'event' }, { name: 'بازسازی آشپزخانه', kind: 'topic' }] }),
    });
    expect(combinedLabels.total).toBe(1);
    const missingCombinedLabel = await catalog.request<LibraryAssetPage>('list-assets', {
      ...query({ labelFilters: [{ name: 'روز فیلم‌برداری', kind: 'event' }, { name: 'خیابان', kind: 'topic' }] }),
    });
    expect(missingCombinedLabel.total).toBe(0);
    const image = images.items[0];
    await catalog.request('add-asset-label', { assetId: image.assetId, name: 'بازسازی آشپزخانه', kind: 'topic' });
    await catalog.request('add-asset-label', { assetId: target.assetId, name: 'قسمت تدوین', kind: 'topic' });

    await catalog.request('rename-library-label', { name: 'بازسازی آشپزخانه', newName: 'بازسازی خانه', kind: 'topic' });
    expect(await catalog.request('get-last-label-change')).toMatchObject({ action: 'renamed', previousName: 'بازسازی آشپزخانه', name: 'بازسازی خانه', affectedAssetCount: 2 });
    expect(await catalog.request<LibraryAssetPage>('list-assets', { ...query({ labelFilters: [{ name: 'بازسازی خانه', kind: 'topic' }] }) })).toMatchObject({ total: 2 });
    await expect(catalog.request('rename-library-label', { name: 'بازسازی خانه', newName: 'قسمت تدوین', kind: 'topic' })).rejects.toThrow('دسته‌بندی دیگری');
    await catalog.request('undo-last-label-change');
    expect(await catalog.request('list-library-labels')).toEqual([
      { name: 'روز فیلم‌برداری', kind: 'event', assetCount: 1 },
      { name: 'بازسازی آشپزخانه', kind: 'topic', assetCount: 2 },
      { name: 'قسمت تدوین', kind: 'topic', assetCount: 1 },
    ]);

    await catalog.request('merge-library-labels', { sourceName: 'بازسازی آشپزخانه', targetName: 'قسمت تدوین', kind: 'topic' });
    expect(await catalog.request('get-last-label-change')).toMatchObject({ action: 'merged', previousName: 'بازسازی آشپزخانه', name: 'قسمت تدوین', affectedAssetCount: 2 });
    expect(await catalog.request<LibraryAssetPage>('list-assets', { ...query({ labelFilters: [{ name: 'قسمت تدوین', kind: 'topic' }] }) })).toMatchObject({ total: 2 });
    await catalog.request('undo-last-label-change');
    expect(await catalog.request('list-library-labels')).toEqual(expect.arrayContaining([
      { name: 'بازسازی آشپزخانه', kind: 'topic', assetCount: 2 },
      { name: 'قسمت تدوین', kind: 'topic', assetCount: 1 },
    ]));
    expect((await catalog.request<LibraryAssetPage>('list-assets', { ...query({ labelFilters: [{ name: 'قسمت تدوین', kind: 'topic' }] }) })).total).toBe(1);

    await catalog.request('split-library-label', { name: 'بازسازی آشپزخانه', newName: 'چیدمان نهایی', kind: 'topic', assetIds: [image.assetId] });
    expect(await catalog.request('get-last-label-change')).toMatchObject({ action: 'split', previousName: 'بازسازی آشپزخانه', name: 'چیدمان نهایی', affectedAssetCount: 1 });
    expect((await catalog.request<LibraryAssetPage>('list-assets', { ...query({ labelFilters: [{ name: 'بازسازی آشپزخانه', kind: 'topic' }] }) })).total).toBe(1);
    expect((await catalog.request<LibraryAssetPage>('list-assets', { ...query({ labelFilters: [{ name: 'چیدمان نهایی', kind: 'topic' }] }) })).total).toBe(1);
    await expect(catalog.request('split-library-label', { name: 'بازسازی آشپزخانه', newName: 'نباید ساخته شود', kind: 'topic', assetIds: [image.assetId] })).rejects.toThrow('عضو این دسته‌بندی نیست');
    await catalog.request('undo-last-label-change');
    expect((await catalog.request<LibraryAssetPage>('list-assets', { ...query({ labelFilters: [{ name: 'بازسازی آشپزخانه', kind: 'topic' }] }) })).total).toBe(2);

    await catalog.request('remove-asset-label', { assetId: target.assetId, name: 'بازسازی آشپزخانه', kind: 'topic' });
    expect(await catalog.request('get-last-label-change')).toMatchObject({ name: 'بازسازی آشپزخانه', kind: 'topic', action: 'removed' });
    expect(await catalog.request('undo-last-label-change')).toMatchObject({ name: 'بازسازی آشپزخانه', action: 'removed' });
    labeled = await catalog.request<LibraryAssetPage>('list-assets', { ...query({ search: 'سفر' }) });
    expect(labeled.items[0].labels).toHaveLength(3);
    await catalog.request('add-asset-label', { assetId: audio.items[0].assetId, name: 'موقت برای واگرد', kind: 'topic' });
    await catalog.request('undo-last-label-change');
    expect(await catalog.request('list-library-labels')).not.toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'موقت برای واگرد', kind: 'topic' }),
    ]));
    await expect(catalog.request('add-asset-label', { assetId: target.assetId, name: 'موضوع\nنامعتبر', kind: 'topic' })).rejects.toThrow('نام رویداد');

    const literalSearch = await catalog.request<LibraryAssetPage>('list-assets', { ...query({ search: "' OR 1=1 --" }) });
    expect(literalSearch.total).toBe(0);
    await expect(catalog.request('list-assets', { ...query({ limit: 101 }) })).rejects.toThrow('اندازهٔ صفحه');
    await expect(catalog.request('list-assets', { ...query({ labelFilters: [{ name: 'x', kind: 'invalid' }] as never }) })).rejects.toThrow('فیلتر رویداد');

    for (const [name] of fixtures) {
      const contents = await readFile(path.join(source, name));
      expect(createHash('sha256').update(contents).digest('hex')).toBe(originalHashes.get(name));
    }
  });

  it('migrates the previous per-asset undo ledger into durable label history', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'cutora-label-migration-'));
    temporaryRoots.push(root);
    const dbPath = path.join(root, 'legacy.sqlite');
    const legacy = new Database(dbPath);
    legacy.exec(`
      CREATE TABLE assets (asset_id TEXT PRIMARY KEY,sha256 TEXT NOT NULL UNIQUE CHECK(length(sha256)=64),size_bytes INTEGER NOT NULL CHECK(size_bytes>=0),media_kind TEXT NOT NULL,created_at TEXT NOT NULL);
      CREATE TABLE library_labels (label_id TEXT PRIMARY KEY,name TEXT NOT NULL,normalized_name TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('event','topic')),created_at TEXT NOT NULL,UNIQUE(kind,normalized_name));
      CREATE TABLE asset_labels (asset_id TEXT NOT NULL REFERENCES assets(asset_id) ON DELETE CASCADE,label_id TEXT NOT NULL REFERENCES library_labels(label_id) ON DELETE CASCADE,created_at TEXT NOT NULL,PRIMARY KEY(asset_id,label_id));
      CREATE TABLE label_changes (change_id TEXT PRIMARY KEY,asset_id TEXT NOT NULL REFERENCES assets(asset_id) ON DELETE CASCADE,label_id TEXT NOT NULL REFERENCES library_labels(label_id) ON DELETE CASCADE,action TEXT NOT NULL CHECK(action IN ('added','removed')),changed_at TEXT NOT NULL,undone_at TEXT);
      INSERT INTO assets(asset_id,sha256,size_bytes,media_kind,created_at) VALUES('00000000-0000-4000-8000-000000000001','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',12,'video','2026-01-01T00:00:00.000Z');
      INSERT INTO library_labels(label_id,name,normalized_name,kind,created_at) VALUES('00000000-0000-4000-8000-000000000002','برچسب قدیمی','برچسب قدیمی','topic','2026-01-01T00:00:00.000Z');
      INSERT INTO asset_labels(asset_id,label_id,created_at) VALUES('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','2026-01-01T00:00:00.000Z');
      INSERT INTO label_changes(change_id,asset_id,label_id,action,changed_at) VALUES('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','added','2026-01-01T00:00:01.000Z');
    `);
    legacy.close();

    const catalog = new CatalogWorkerClient(workerPath, dbPath, 'legacy-library');
    clients.push(catalog);
    expect(await catalog.request('get-last-label-change')).toMatchObject({ name: 'برچسب قدیمی', kind: 'topic', action: 'added', affectedAssetCount: 1 });
    await catalog.request('undo-last-label-change');
    expect(await catalog.request('get-last-label-change')).toBeNull();
    expect(await catalog.request('list-library-labels')).toEqual([{ name: 'برچسب قدیمی', kind: 'topic', assetCount: 0 }]);
  });
});
