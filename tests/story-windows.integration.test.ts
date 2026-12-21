import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';
import { CatalogWorkerClient } from '../src/main/catalog-worker-client';
import { FolderStudio } from '../src/main/folder-studio';
import { prepareLibrary } from '../src/main/library';
import { ReelFactory } from '../src/main/reel-factory';
import { proposeStories } from '../src/shared/reel-story';

const root = process.env.CUTORA_STORY_TEST_ROOT;
const run = promisify(execFile);
const digest = async (file: string) => createHash('sha256').update(await readFile(file)).digest('hex');

// Opt in with an isolated, provisioned Windows runtime. Keep synthetic evidence for visual QA.
it.skipIf(!root)('tags four videos, edits three stories and delivers only the approved story', async () => {
  if (!root || !path.isAbsolute(root) || path.basename(root).toLowerCase() === 'cutora-reelfactory')
    throw Error('Use an isolated test runtime');
  const dir = await mkdtemp(path.join(root, 'test-'));
  const library = path.join(dir, 'catalog');
  const media = path.join(dir, 'media');
  await mkdir(library);
  await mkdir(media);
  const prepared = await prepareLibrary(library);
  const catalog = new CatalogWorkerClient(path.resolve('.vite/test-worker/catalog-worker.cjs'),
    path.join(library, 'catalog', 'cutora.sqlite'), prepared.marker.libraryId);
  try {
    const studio = new FolderStudio(catalog, () => null, () => undefined);
    const folder = await studio.create('بازسازی', 'mint', media);
    const tags = ['خرید کاشی', 'کاشی‌کاری'];
    const paths = [25, 30, 24, 50].map((rate, i) => ({ rate, file: path.join(media, i + '.mp4') }));
    const ffmpeg = path.resolve('.tools/runtime/ffmpeg/ffmpeg.exe');
    for (const [i, { rate, file }] of paths.entries()) {
      await run(ffmpeg, ['-v', 'error', '-nostdin', '-f', 'lavfi', '-i',
        'color=c=' + ['gray', 'blue', 'green', 'red'][i] + ':s=360x640:r=' + rate + ':d=' + (i ? 5 : 25),
        ...(i ? ['-f', 'lavfi', '-i', 'sine=d=5'] : []), file]);
    }
    const hashes = await Promise.all(paths.map(p => digest(p.file)));
    await studio.scan(folder.id);
    await studio.waitUntilIdle();
    const query = { folderId: folder.id, search: '', offset: 0, limit: 10 };
    for (const item of (await studio.list(query)).items) {
      await catalog.request('add-asset-label', { assetId: item.assetId, kind: 'topic',
        name: tags[Number(item.fileName[0]) < 2 ? 0 : 1] });
    }
    const files = (await Promise.all(tags.map(async tag => (await studio.list({ ...query, tag })).items)))
      .flat().sort((a, b) => a.fileName.localeCompare(b.fileName));
    expect(files).toHaveLength(4);
    const drafts = proposeStories(files, true, true, tags);
    drafts[0].captions = true;
    Object.assign(drafts[0].shots[0], { text: 'کاشی Atlas 60 — نصب', seconds: 12, offset: 0 });
    drafts[1].shots.reverse();
    drafts[2].motion = 'fade';
    const factory = new ReelFactory(root, ffmpeg, path.resolve('scripts/reel-factory/worker.py'));
    const { id } = await factory.enqueue(files.map(({ assetId }) => ({ assetId, folderId: folder.id })),
      studio.location.bind(studio), undefined, 'default', drafts);
    const batch = await factory.directory(id);
    console.log('Story evidence', batch);
    async function wait(states: string[]) {
      for (let i = 0; i < 240; i++) {
        const { items } = await factory.status(id);
        if (items.some(row => ['failed', 'needs-review'].includes(row.state))) throw Error(JSON.stringify(items));
        if (items.every((row, j) => row.state === states[j])) {
          expect(items.map(row => row.modelRequests)).toEqual([0, 0, 0]);
          return;
        }
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      throw Error('Story timeout');
    }
    await wait(['preview-ready', 'preview-ready', 'preview-ready']);
    for (const [i, draft] of drafts.entries()) {
      const { plan } = JSON.parse(await readFile(path.join(batch, 'project-0' + (i + 1) + '.json'), 'utf8'));
      expect(plan.cuts).toHaveLength(draft.shots.length);
      draft.shots.forEach(({ source, part }, j) => {
        const cut = plan.cuts[j];
        expect(cut.sha256).toBe(hashes[source]);
        expect(cut.frames).toBe(Math.round(cut.length * 25));
        const half = Math.floor((source ? 5 : 25) * 25 / 2) / 25;
        if (part === 'first') expect(cut.start + cut.length).toBeLessThanOrEqual(half);
        else expect(cut.start).toBeGreaterThanOrEqual(half);
      });
      await run(ffmpeg, ['-v', 'error', '-xerror', '-i', await factory.preview(id, i), '-f', 'null', '-']);
    }
    expect((await readdir(batch)).filter(n => n.startsWith('deliverable-'))).toEqual([]);
    await factory.approve(id, 0);
    await wait(['delivered', 'preview-ready', 'preview-ready']);
    expect((await readdir(batch)).filter(n => n.startsWith('deliverable-'))).toEqual(['deliverable-01']);
    await run(ffmpeg, ['-v', 'error', '-xerror', '-i', path.join(batch, 'deliverable-01', 'reel.mp4'), '-f', 'null', '-']);
    for (const [kind, file] of [['preview', await factory.preview(id, 0)],
      ['export', path.join(batch, 'deliverable-01', 'reel.mp4')]]) {
      for (const t of ['8.5', '10.5', '12.12']) {
        const image = path.join(dir, kind + '-' + t + '.png');
        await run(ffmpeg, ['-v', 'error', '-ss', t, '-i', file, '-frames:v', '1',
          '-vf', 'scale=360:640,crop=360:160:0:440', image]);
        const { stdout } = await run(ffmpeg, ['-v', 'error', '-i', image, '-pix_fmt', 'gray',
          '-f', 'rawvideo', '-'], { encoding: 'buffer' });
        // Only the label introduces bright pixels on these flat gray and blue sources.
        const bright = stdout.filter(value => value > 205).length;
        if (t === '12.12') expect(bright).toBe(0);
        else expect(bright).toBeGreaterThan(50);
      }
    }
    expect(await Promise.all(paths.map(p => digest(p.file)))).toEqual(hashes);
  } finally {
    await catalog.close();
  }
}, 300000);
