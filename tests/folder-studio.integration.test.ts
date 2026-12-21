import { randomUUID } from 'node:crypto';
import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  lstat,
  rm,
  copyFile,
  realpath,
  rename,
} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as backupStorage from '../src/main/backup';
import { BoundedTaskQueue } from '../src/main/bounded-task-queue';
import { publishPartial } from '../src/main/publish-partial';
import { FolderStudio, validateFileName } from '../src/main/folder-studio';
import { CatalogWorkerClient } from '../src/main/catalog-worker-client';
import { prepareLibrary } from '../src/main/library';
import type { StudioProgress } from '../src/shared/studio';

const clients: CatalogWorkerClient[] = [];
const roots: string[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const c of clients.splice(0)) await c.close();
  for (const root of roots.splice(0)) {
    if (!root.startsWith(path.join(os.tmpdir(), 'cutora-studio-test-')))
      throw new Error('Fixture boundary');
    await rm(root, { recursive: true, force: true });
  }
});
async function setup() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'cutora-studio-test-'));
  roots.push(root);
  const internal = path.join(root, 'catalog-store');
  await mkdir(internal);
  const prepared = await prepareLibrary(internal);
  const catalog = new CatalogWorkerClient(
    path.resolve('.vite/test-worker/catalog-worker.cjs'),
    path.join(internal, 'catalog', 'cutora.sqlite'),
    prepared.marker.libraryId,
  );
  clients.push(catalog);
  const events: StudioProgress[] = [];
  const studio = new FolderStudio(
    catalog,
    () => null,
    (p) => events.push(p),
  );
  const base = path.join(root, 'پایه');
  const other = path.join(root, 'بازسازی');
  await mkdir(base);
  await mkdir(other);
  const a = await studio.create('پایه', 'lavender', base);
  const b = await studio.create('بازسازی', 'mint', other);
  return { root, base, other, catalog, studio, a, b, events };
}
describe('real folder libraries', () => {
  it('changes a library root without moving files, preserves identical-file tags and rejects stale transfer plans',async()=>{
    const {root,studio,catalog,a,b,base}=await setup();
    await writeFile(path.join(base,'same.mp4'),'original fixture');
    await studio.scan(a.id);await studio.waitUntilIdle();
    const original=(await studio.list({folderId:a.id,search:'',offset:0,limit:10})).items[0];
    await catalog.request('add-asset-label',{assetId:original.assetId,name:'کاشی',kind:'topic'});
    const plan=await studio.preview(a.id,b.id,[original.assetId],'copy');
    const next=path.join(root,'new location');await mkdir(next);
    await copyFile(path.join(base,'same.mp4'),path.join(next,'renamed.mp4'));
    await writeFile(path.join(next,'same.mp4'),'different content, same filename');
    expect(await studio.update(a.id,'مسیر تازه','peach',next)).toBe(true);await studio.waitUntilIdle();
    const files=(await studio.list({folderId:a.id,search:'',offset:0,limit:10})).items;
    expect(files).toHaveLength(2);
    expect(files.find(f=>f.fileName==='renamed.mp4')?.assetId).toBe(original.assetId);
    expect(files.find(f=>f.fileName==='renamed.mp4')?.labels.some(l=>l.name==='کاشی')).toBe(true);
    expect(files.find(f=>f.fileName==='same.mp4')?.assetId).not.toBe(original.assetId);
    expect(files.find(f=>f.fileName==='same.mp4')?.labels).toHaveLength(0);
    expect(await readFile(path.join(base,'same.mp4'),'utf8')).toBe('original fixture');
    expect((await studio.folders()).find(f=>f.id===a.id)?.root).toBe(await realpath(next));
    await expect(studio.run(plan.id)).rejects.toThrow('قابل ادامه');
    const job=(await studio.jobs()).find(j=>j.id===plan.id);
    expect(job&&'canResume' in job&&job.canResume).toBe(false);
    expect(await studio.update(a.id,'تغییر نام','mint',next)).toBe(false);
    expect((await studio.list({folderId:a.id,search:'',offset:0,limit:10})).total).toBe(2);
  });
  it('keeps the old root and index when a replacement is invalid or overlaps another library',async()=>{
    const {root,studio,a,b,base,other}=await setup();
    await writeFile(path.join(base,'keep.jpg'),'disposable image');await studio.scan(a.id);await studio.waitUntilIdle();
    for(const invalid of [path.join(root,'missing'),other,root,path.parse(root).root,'relative/path']){
      await expect(studio.update(a.id,'تغییر','mint',invalid)).rejects.toThrow();
      expect((await studio.folders()).find(f=>f.id===a.id)?.root).toBe(await realpath(base));
      expect((await studio.list({folderId:a.id,search:'',offset:0,limit:10})).total).toBe(1);
    }
    await rename(base,path.join(root,'offline-fixture'));
    expect(await studio.update(a.id,'نام تازه در حالت آفلاین','peach')).toBe(false);
    expect((await studio.folders()).find(f=>f.id===a.id)?.name).toBe('نام تازه در حالت آفلاین');
  });
  it('confirms exact-file trash, protects changed files, retains other copies and journals failures', async () => {
    const { root, studio, a, b, base, other } = await setup();
    const source = path.join(base, 'trash-fixture.mp4');
    await writeFile(source, 'disposable trash fixture');
    await copyFile(source, path.join(other, 'trash-fixture.mp4'));
    await writeFile(path.join(base, 'keep.THM'), 'companion');
    await studio.scan(a.id); await studio.waitUntilIdle();
    await studio.scan(b.id); await studio.waitUntilIdle();
    const item = (await studio.list({folderId:a.id,search:'trash-fixture',offset:0,limit:10})).items[0];
    const trash = vi.fn(async (file: string) => { await rename(file, path.join(root, 'recycled-fixture')); });
    expect(await studio.trash(a.id,item.assetId,async()=>false,trash)).toBe(false);
    expect(trash).not.toHaveBeenCalled();
    await expect(studio.trash(a.id,item.assetId,async()=>true,async()=>{throw new Error('OS trash unavailable')})).rejects.toThrow('OS trash unavailable');
    expect(await readFile(source,'utf8')).toBe('disposable trash fixture');
    expect((await studio.jobs()).some(j=>j.phase==='needs-review')).toBe(true);
    expect(await studio.trash(a.id,item.assetId,async file=>{expect(file).toBe(await realpath(source));return true},trash)).toBe(true);
    expect((await studio.list({folderId:a.id,search:'trash-fixture',offset:0,limit:10})).total).toBe(0);
    expect((await studio.list({folderId:b.id,search:'trash-fixture',offset:0,limit:10})).total).toBe(1);
    expect(await readFile(path.join(other,'trash-fixture.mp4'),'utf8')).toBe('disposable trash fixture');
    expect(await readFile(path.join(base,'keep.THM'),'utf8')).toBe('companion');
    const remaining=(await studio.list({folderId:b.id,search:'trash-fixture',offset:0,limit:10})).items[0];
    await expect(studio.trash(b.id,remaining.assetId,async file=>{await writeFile(file,'replacement of different size');return true},trash)).rejects.toThrow('تغییر');
    expect(trash).toHaveBeenCalledTimes(1);
    expect(studio.busy).toBe(false);
  });
  it.skipIf(!process.env.CUTORA_STUDIO_SECOND_DISK)(
    'finishes a disposable move with real independent physical storage',
    async () => {
      const destinationParent = process.env.CUTORA_STUDIO_SECOND_DISK!;
      const canonicalParent = await realpath(destinationParent);
      const diskRoot = await mkdtemp(path.join(canonicalParent, '.cutora-studio-test-'));
      try {
        const { root, studio, a, base } = await setup();
        const dest = await studio.create('hardware fixture', 'mint', diskRoot);
        await writeFile(path.join(base, 'hardware-fixture.mp4'), Buffer.alloc(1024 * 1024, 71));
        await writeFile(path.join(base, 'untouched.txt'), 'keep');
        await studio.scan(a.id);
        await studio.waitUntilIdle();
        const item = (
          await studio.list({ folderId: a.id, search: 'hardware', offset: 0, limit: 10 })
        ).items[0];
        const plan = await studio.preview(a.id, dest.id, [item.assetId], 'move');
        await studio.run(plan.id);
        await studio.waitUntilIdle();
        const retained = path.join(root, 'retained-hardware-fixture');
        await mkdir(retained);
        await copyFile(
          path.join(base, 'hardware-fixture.mp4'),
          path.join(retained, 'hardware-fixture.mp4'),
        );
        await studio.checkRelease(plan.id, retained);
        await studio.release(plan.id, retained);
        await expect(lstat(path.join(base, 'hardware-fixture.mp4'))).rejects.toThrow();
        expect((await readFile(path.join(diskRoot, 'hardware-fixture.mp4'))).length).toBe(
          1024 * 1024,
        );
        expect((await readFile(path.join(retained, 'hardware-fixture.mp4'))).length).toBe(
          1024 * 1024,
        );
        expect(await readFile(path.join(base, 'untouched.txt'), 'utf8')).toBe('keep');
        expect((await studio.jobs()).find((j) => j.id === plan.id)?.phase).toBe('completed');
      } finally {
        const resolved = await realpath(diskRoot);
        if (
          path.dirname(resolved).toLowerCase() !== canonicalParent.toLowerCase() ||
          !path.basename(resolved).startsWith('.cutora-studio-test-') ||
          (await lstat(resolved)).isSymbolicLink()
        )
          throw new Error('Hardware fixture cleanup boundary');
        await rm(resolved, { recursive: true, force: true });
      }
    },
    30_000,
  );
  it('reserves the media queue before async work and bounds preview processing', async () => {
    const { studio, a, b } = await setup();
    const first = studio.scan(a.id);
    await expect(studio.scan(b.id)).rejects.toThrow();
    await first;
    await studio.waitUntilIdle();
    const queue = new BoundedTaskQueue(1, 1);
    let release!: () => void;
    const gate = new Promise<void>((r) => {
      release = r;
    });
    const order: number[] = [];
    const one = queue.run(async () => {
      order.push(1);
      await gate;
      order.push(2);
    });
    const two = queue.run(async () => {
      order.push(3);
    });
    await expect(queue.run(async () => undefined)).rejects.toThrow();
    expect(order).toEqual([1]);
    release();
    await Promise.all([one, two]);
    expect(order).toEqual([1, 2, 3]);
  });
  it('canonicalizes legacy Windows folder aliases before storing renamed relative paths', async () => {
    const { studio, a, base, catalog } = await setup();
    await writeFile(path.join(base, 'alias.mp4'), 'synthetic aliased root');
    await studio.scan(a.id);
    await studio.waitUntilIdle();
    const item = (await studio.list({ folderId: a.id, search: '', offset: 0, limit: 10 })).items[0];
    const aliased = new FolderStudio(
      {
        request: async <T>(command: string, p?: Record<string, unknown>) => {
          const result = await catalog.request<T>(command, p);
          if (p?.action === 'location') return { ...result, root: base } as T;
          return result;
        },
      },
      () => null,
      () => undefined,
    );
    await aliased.rename(a.id, item.assetId, 'نام جدید.mp4');
    const row = (await studio.list({ folderId: a.id, search: '', offset: 0, limit: 10 })).items[0];
    expect(row.relativePath).toBe('نام جدید.mp4');
    expect(row.availability).toBe('online');
  });
  it('indexes read-only, preserves tags and projects through actual rename and copy, rejects collisions and overlapping folders', async () => {
    const { studio, a, b, base, other, catalog } = await setup();
    await writeFile(path.join(base, 'raw.mp4'), 'synthetic footage one');
    await studio.scan(a.id);
    await studio.waitUntilIdle();
    const query = { folderId: a.id, search: '', offset: 0, limit: 100 };
    const page = await studio.list(query);
    expect(page.total).toBe(1);
    const item = page.items[0];
    expect(item.captureMs).toBeNull();
    expect(item.availability).toBe('online');
    await catalog.request('add-asset-label', {
      assetId: item.assetId,
      name: 'لوله‌کشی',
      kind: 'topic',
    });
    const project = await catalog.request<{ projectId: string }>('create-project', {
      name: 'fixture',
      pageName: 'fixture',
    });
    await catalog.request('add-project-assets', {
      projectId: project.projectId,
      assetIds: [item.assetId],
    });
    await studio.rename(a.id, item.assetId, 'لوله جدید.mp4');
    await expect(lstat(path.join(base, 'raw.mp4'))).rejects.toThrow();
    expect(await readFile(path.join(base, 'لوله جدید.mp4'), 'utf8')).toBe('synthetic footage one');
    const renamed = (await studio.list({ ...query, tag: 'لوله‌کشی' })).items[0];
    expect(renamed.fileName).toBe('لوله جدید.mp4');
    expect(renamed.assetId).toBe(item.assetId);
    expect(
      await catalog.request('list-project-assets', { projectId: project.projectId }),
    ).toMatchObject([{ assetId: item.assetId }]);
    const plan = await studio.preview(a.id, b.id, [item.assetId], 'copy');
    await studio.run(plan.id);
    await studio.waitUntilIdle();
    expect(await readFile(path.join(other, 'لوله جدید.mp4'), 'utf8')).toBe('synthetic footage one');
    expect(await readFile(path.join(base, 'لوله جدید.mp4'), 'utf8')).toBe('synthetic footage one');
    const copies = await studio.list({
      folderId: b.id,
      search: '',
      tag: 'لوله‌کشی',
      offset: 0,
      limit: 100,
    });
    expect(copies.total).toBe(1);
    expect(copies.items[0].assetId).toBe(item.assetId);
    const reused = await studio.preview(a.id, b.id, [item.assetId], 'copy');
    await studio.run(reused.id);
    await studio.waitUntilIdle();
    expect((await studio.list({ ...query, folderId: b.id })).total).toBe(1);
    await writeFile(path.join(base, 'exists.mp4'), 'different');
    await expect(studio.rename(a.id, item.assetId, 'exists.mp4')).rejects.toThrow();
    expect(await readFile(path.join(base, 'exists.mp4'), 'utf8')).toBe('different');
    await expect(studio.rename(a.id, item.assetId, 'wrong.mov')).rejects.toThrow();
    const nested = path.join(base, 'nested');
    await mkdir(nested);
    await expect(studio.create('nested', 'mint', nested)).rejects.toThrow();
    await writeFile(path.join(other, 'لوله جدید.mp4'), 'different destination');
    await expect(studio.preview(a.id, b.id, [item.assetId], 'copy')).rejects.toThrow();
  });
  it('retains source for move until independent backup and per-operation confirmation; resumes durable plans and rejects changed sources', async () => {
    const { root, studio, a, b, base, other, catalog, events } = await setup();
    await writeFile(path.join(base, 'clip.mp4'), Buffer.alloc(1024 * 1024, 42));
    await studio.scan(a.id);
    await studio.waitUntilIdle();
    const item = (await studio.list({ folderId: a.id, search: '', offset: 0, limit: 10 })).items[0];
    const plan = await studio.preview(a.id, b.id, [item.assetId], 'move');
    const restored = new FolderStudio(
      catalog,
      () => null,
      (p) => events.push(p),
    );
    await restored.run(plan.id);
    await restored.waitUntilIdle();
    expect((await restored.jobs()).find((j) => j.id === plan.id)?.phase).toBe('needs-review');
    expect(await lstat(path.join(base, 'clip.mp4'))).toBeTruthy();
    const sameDiskBackup = path.join(root, 'same-disk-backup');
    await mkdir(sameDiskBackup);
    await writeFile(path.join(sameDiskBackup, 'clip.mp4'), Buffer.alloc(1024 * 1024, 42));
    // Separate folders on the same physical disk must never authorize cleanup.
    await expect(restored.checkRelease(plan.id, sameDiskBackup)).rejects.toThrow();
    expect(await lstat(path.join(base, 'clip.mp4'))).toBeTruthy();
    const exportDir = path.join(path.dirname(other), 'export');
    await mkdir(exportDir);
    const next = await restored.preview(a.id, null, [item.assetId], 'export', exportDir);
    await writeFile(path.join(base, 'clip.mp4'), Buffer.alloc(1024 * 1024, 43));
    await restored.run(next.id);
    await restored.waitUntilIdle();
    expect((await restored.jobs()).find((j) => j.id === next.id)?.phase).toBe('failed');
    await expect(lstat(path.join(exportDir, 'clip.mp4'))).rejects.toThrow();
    expect(events.some((e) => e.bytesDone > 0)).toBe(true);
  });
  it('rejects unsafe names and filters by recording time with an explicit file-date fallback', async () => {
    for (const name of [
      '../a.mp4',
      'CON.mp4',
      'x:stream.mp4',
      'x.mp4.',
      ' bad.mp4',
      'NUL',
      'a\\b.mp4',
    ])
      expect(() => validateFileName(name)).toThrow();
    const { studio, a, base, catalog } = await setup();
    await writeFile(path.join(base, 'clip.mp4'), 'capture fixture');
    await studio.scan(a.id);
    await studio.waitUntilIdle();
    const item = (await studio.list({ folderId: a.id, search: '', offset: 0, limit: 10 })).items[0];
    const fileDate = new Date(item.modifiedMs!).toLocaleDateString('en-CA');
    expect(item.captureMs).toBeNull();
    expect(
      (
        await studio.list({
          folderId: a.id,
          search: '',
          date: fileDate,
          offset: 0,
          limit: 10,
        })
      ).total,
    ).toBe(1);
    expect(await catalog.request('studio', { action: 'days', folderId: a.id })).toContainEqual({
      date: fileDate,
      count: 1,
    });
    const loc = await studio.location(a.id, item.assetId);
    const captureMs = new Date(2026, 10, 2, 11, 30).getTime();
    await catalog.request('studio', {
      action: 'register-file',
      folderId: a.id,
      relativePath: loc.relativePath,
      sha256: loc.sha256,
      sizeBytes: loc.sizeBytes,
      mediaKind: loc.mediaKind,
      modifiedMs: loc.modifiedMs,
      captureMs,
    });
    expect(
      (
        await studio.list({
          folderId: a.id,
          search: '',
          date: '2026-11-02',
          fromTime: '11:00',
          toTime: '12:00',
          offset: 0,
          limit: 10,
        })
      ).total,
    ).toBe(1);
    expect(
      (
        await studio.list({
          folderId: a.id,
          search: '',
          fromTime: '12:00',
          offset: 0,
          limit: 10,
        })
      ).total,
    ).toBe(0);
  });
  it('copies camera sidecars with verified bytes, reuses repeated imports, and reconciles a rename interrupted before catalog commit', async () => {
    const { root, studio, a, base, catalog } = await setup();
    const camera = path.join(root, 'disposable-camera');
    await mkdir(camera);
    await writeFile(path.join(camera, 'take.mp4'), 'synthetic camera clip');
    await writeFile(path.join(camera, 'take.LRV'), 'synthetic camera proxy');
    await writeFile(path.join(camera, 'take.THM'), 'synthetic camera thumbnail');
    const plan = await studio.previewCamera(camera, a.id);
    expect(plan.count).toBe(3);
    await studio.run(plan.id);
    await studio.waitUntilIdle();
    expect(await readFile(path.join(base, 'take.LRV'), 'utf8')).toBe('synthetic camera proxy');
    expect(await readFile(path.join(camera, 'take.mp4'), 'utf8')).toBe('synthetic camera clip');
    const page = await studio.list({ folderId: a.id, search: '', offset: 0, limit: 100 });
    expect(page.total).toBe(1);
    const again = await studio.previewCamera(camera, a.id);
    await studio.run(again.id);
    await studio.waitUntilIdle();
    expect((await studio.list({ folderId: a.id, search: '', offset: 0, limit: 100 })).total).toBe(
      1,
    );
    let fail = true;
    const interrupted = new FolderStudio(
      {
        request: async <T>(command: string, payload?: Record<string, unknown>) => {
          if (fail && payload?.action === 'path-update') {
            fail = false;
            throw new Error('synthetic interruption');
          }
          return catalog.request<T>(command, payload);
        },
      },
      () => null,
      () => undefined,
    );
    await expect(interrupted.rename(a.id, page.items[0].assetId, 'renamed.mp4')).rejects.toThrow(
      'synthetic interruption',
    );
    expect(await lstat(path.join(base, 'take.mp4'))).toBeTruthy();
    expect(await lstat(path.join(base, 'renamed.mp4'))).toBeTruthy();
    await studio.recoverRenames();
    await expect(lstat(path.join(base, 'take.mp4'))).rejects.toThrow();
    expect(
      (await studio.list({ folderId: a.id, search: 'renamed', offset: 0, limit: 100 })).total,
    ).toBe(1);
    expect(await readFile(path.join(base, 'renamed.mp4'), 'utf8')).toBe('synthetic camera clip');
  });
  it('releases only selected disposable sources after the independent-storage gate, retaining target, backup and tags', async () => {
    const { root, studio, a, b, base, other, catalog } = await setup();
    await writeFile(path.join(base, 'selected.mp4'), 'selected fixture');
    await writeFile(path.join(base, 'keep.mp4'), 'unselected fixture');
    await studio.scan(a.id);
    await studio.waitUntilIdle();
    const asset = (await studio.list({ folderId: a.id, search: 'selected', offset: 0, limit: 10 }))
      .items[0];
    await catalog.request('add-asset-label', {
      assetId: asset.assetId,
      name: 'fixture tag',
      kind: 'topic',
    });
    const plan = await studio.preview(a.id, b.id, [asset.assetId], 'move');
    await studio.run(plan.id);
    await studio.waitUntilIdle();
    const retained = path.join(root, 'disposable-retained');
    await mkdir(retained);
    await writeFile(path.join(retained, 'selected.mp4'), 'selected fixture');
    // Physical-disk detection is stubbed only for this disposable-filesystem flow.
    // The production same-disk rejection is exercised by the preceding test.
    vi.spyOn(backupStorage, 'validateSeparateStorage').mockResolvedValue();
    await expect(studio.release(plan.id, base)).rejects.toThrow();
    await studio.release(plan.id, retained);
    await expect(lstat(path.join(base, 'selected.mp4'))).rejects.toThrow();
    expect(await readFile(path.join(base, 'keep.mp4'), 'utf8')).toBe('unselected fixture');
    expect(await readFile(path.join(other, 'selected.mp4'), 'utf8')).toBe('selected fixture');
    expect(await readFile(path.join(retained, 'selected.mp4'), 'utf8')).toBe('selected fixture');
    expect(
      (await studio.list({ folderId: b.id, search: '', tag: 'fixture tag', offset: 0, limit: 10 }))
        .total,
    ).toBe(1);
  });
});

it('unions Persian tags without duplicating assets and rejects malformed tag lists', async () => {
  const {studio, a, base, catalog} = await setup();
  const tags = ['خرید کاشی', 'کاشی‌کاری'];
  for (const n of [1,2,3,4]) await writeFile(path.join(base, n+'.mp4'), 'fixture '+n);
  await studio.scan(a.id);
  await studio.waitUntilIdle();
  const q = {folderId:a.id, search:'', offset:0, limit:10};
  const page = await studio.list(q);
  for (const i of [0,1]) for (const j of [i,2])
    await catalog.request('add-asset-label', {assetId:page.items[j].assetId, name:tags[i], kind:'topic'});
  expect((await studio.list({...q,tags})).total).toBe(3);
  expect((await studio.list({...q,tag:tags[0]})).total).toBe(2);
  await expect(studio.list({...q,tags:['']})).rejects.toThrow();
});

it.skipIf(!process.env.CUTORA_STORY_TEST_ROOT)('scans four generated clips, proposes three reels and only exports the approved one', async () => {
  const {execFileSync} = await import('node:child_process');
  const {createHash} = await import('node:crypto');
  const {ReelFactory} = await import('../src/main/reel-factory');
  const {proposeStories} = await import('../src/shared/reel-story');
  const {studio,a,base,catalog} = await setup();
  const tags = ['خرید کاشی','کاشی‌کاری'];
  const digests = [];
  for (const [i,rate] of [24,30,25,60].entries()) {
    const file = path.join(base,i+'.mp4');
    execFileSync('ffmpeg',['-v','error','-f','lavfi','-i',`testsrc2=s=${i%2?'270x480':'480x270'}:r=${rate}:d=4`,
      ...(i===1 ? [] : ['-f','lavfi','-i',`sine=f=${(i+1)*220}:r=${i===2?44100:48000}:d=4`]),
      '-threads','2','-t','4',file]);
    digests.push(createHash('sha256').update(await readFile(file)).digest('hex'));
  }
  await studio.scan(a.id);
  await studio.waitUntilIdle();
  const q = {folderId:a.id,search:'',offset:0,limit:10,sort:'name' as const};
  for (const [i,f] of (await studio.list(q)).items.entries())
    await catalog.request('add-asset-label',{assetId:f.assetId,name:tags[Math.floor(i/2)],kind:'topic'});
  const files=(await studio.list({...q,tags})).items;
  expect(files).toHaveLength(4);
  const factory=new ReelFactory(process.env.CUTORA_STORY_TEST_ROOT!, 'ffprobe',path.resolve('scripts/reel-factory/worker.py'));
  const stories=proposeStories(files,true,true,tags);
  stories[0].captions=true;
  stories[0].shots[0].text='کاشی Atlas 60';
  stories[1].color='mono';
  stories[1].aspect='square';
  stories[2].aspect='landscape';
  stories[2].shots[0].offset=0.16;
  stories[2].shots[0].seconds=1.6;
  stories[2].motion='fade';
  const {id}=await factory.enqueue(files,studio.location.bind(studio),undefined,'default',stories);
  const folder=await factory.directory(id);
  await vi.waitFor(async()=>expect((await factory.status(id)).items.map(r=>r.state)).toEqual(Array(3).fill('preview-ready')),{timeout:90000,interval:500});
  for(let i=0;i<3;i++) expect((await lstat(await factory.preview(id,i))).size).toBeGreaterThan(0);
  await expect(lstat(path.join(folder,'deliverable-03'))).rejects.toThrow();
  await factory.approve(id,2);
  await vi.waitFor(async()=>expect((await factory.status(id)).items[2].state).toBe('delivered'),{timeout:150000,interval:500});
  const rows=(await factory.status(id)).items;
  expect(rows.map(r=>r.state)).toEqual(['preview-ready','preview-ready','delivered']);
  expect(rows.map(r=>r.modelRequests)).toEqual([0,0,0]);
  const story=JSON.parse(await readFile(path.join(folder,'deliverable-03','story.json'),'utf8'));
  expect(story.plan.cuts[0]).toMatchObject({start:2.16,length:1.6});
  const dimensions=execFileSync("ffprobe",["-v","error","-select_streams","v:0","-show_entries","stream=width,height","-of","csv=p=0",path.join(folder,"deliverable-03","reel.mp4")]);
  expect(dimensions.toString().trim()).toBe("1920,1080");
  expect(story.plan.cuts.map((c:{sha256:string})=>c.sha256)).toEqual(digests);
  for (const [i,hash] of digests.entries())
    expect(createHash('sha256').update(await readFile(path.join(base,i+'.mp4'))).digest('hex')).toBe(hash);
},260000);

describe('verified partial publication', () => {
  it('preserves both files on collision and treats path characters as data', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'cutora-studio-test-'));
    roots.push(root);
    const temp = path.join(root, '.cutora-test.partial-' + randomUUID());
    const target = path.join(root, "کاشی & ' $test.mp4");
    const occupied = path.join(root, 'existing.mp4');
    await writeFile(temp, 'verified');
    await writeFile(occupied, 'unrelated');
    await expect(publishPartial(temp, occupied)).rejects.toThrow();
    expect(await readFile(occupied, 'utf8')).toBe('unrelated');
    expect(await readFile(temp, 'utf8')).toBe('verified');
    await expect(publishPartial(occupied, target)).rejects.toThrow();
    await expect(publishPartial(temp, path.join(root, 'nested', 'target'))).rejects.toThrow();
    await publishPartial(temp, target);
    expect(await readFile(target, 'utf8')).toBe('verified');
    await expect(lstat(temp)).rejects.toMatchObject({ code: 'ENOENT' });
  });
});
