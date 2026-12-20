import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { reelCaptionStyle, ReelFactory } from '../src/main/reel-factory';
import { streamMedia } from '../src/main/media-stream';

const id = 'a0b1c2d3-0123-4567-89ab-0123456789ab';
const invalid = '00000000-0000-0000-0000-000000000000';
const emptyUsage = { chatgpt: { reserved: 0, unknownItems: 0 }, local: { reserved: 0, unknownItems: 0 } };
let root: string;

beforeEach(async () => { root = await mkdtemp(path.join(await realpath(tmpdir()), 'cutora-reel-history-')); });
afterEach(async () => { await rm(root, { recursive: true, force: true }); });

describe('Reel Factory history', () => {
  it('recovers persisted batches after a fresh service instance, without launching a worker', async () => {
    const dir = path.join(root, 'batches', id);
    await mkdir(dir, { recursive: true });
    const batch = { id, chatgptModel: 'test-model', items: [{ name: 'synthetic.mp4', state: 'preview-ready' }] };
    await writeFile(path.join(dir, 'status.json'), JSON.stringify(batch));
    await writeFile(path.join(dir, 'input.json'), '{"file":"/private/media.mp4"}');
    const history = await new ReelFactory(root, 'ffmpeg').history();
    expect(history.batches).toEqual([{ id, createdAt: expect.any(Number), chatgptModel: 'test-model', items: 1,
      usage: { reserved: 0, unknownItems: 1 } }]);
    expect(history.usage.chatgpt).toEqual({ reserved: 0, unknownItems: 1 });
    expect(JSON.stringify(history)).not.toContain('private');
    expect(await new ReelFactory(root, 'ffmpeg').status(id)).toEqual(batch);
  });

  it('returns an empty result for a new installation', async () => {
    expect(await new ReelFactory(root, 'ffmpeg').history()).toEqual({ batches: [], usage: emptyUsage, unreadable: 0, truncated: false });
  });

  it('counts malformed status as unreadable and ignores external directories', async () => {
    const parent = path.join(root, 'batches');
    const dir = path.join(parent, invalid);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'status.json'), '{');
    if (process.platform !== 'win32') {
      await symlink(dir, path.join(parent, id), 'dir');
    }
    await mkdir(path.join(parent, 'not-a-batch'));
    expect(await new ReelFactory(root, 'ffmpeg').history()).toEqual({ batches: [], usage: emptyUsage, unreadable: 1, truncated: false });
  });

  it('serves an approved-state preview by index and rejects queued and malformed selections', async () => {
    const dir = path.join(root, 'batches', id);
    await mkdir(dir, { recursive: true });
    const status = path.join(dir, 'status.json');
    await writeFile(path.join(dir, 'preview-01.mp4'), '0123456789');
    const factory = new ReelFactory(root, 'ffmpeg');
    await writeFile(status, JSON.stringify({ id, items: [{ name: 'synthetic.mp4', state: 'queued' }] }));
    await expect(factory.preview(id, 0)).rejects.toThrow('پیش‌نمایش آماده نیست');
    await writeFile(status, JSON.stringify({ id, items: [{ name: 'synthetic.mp4', state: 'preview-ready' }] }));
    for (const index of [-1, 0.5, 1, '0', '../']) await expect(factory.preview(id, index)).rejects.toThrow();
    await expect(factory.preview('../', 0)).rejects.toThrow();
    const response = await streamMedia(await factory.preview(id, 0), 'video/mp4',
      new Request('https://fixture.invalid/media', { headers: { Range: 'bytes=3-5' } }));
    expect(response.status).toBe(206);
    expect(await response.text()).toBe('345');
  });

  it('only accepts renderer and upstream-supported caption styles', () => {
    expect(reelCaptionStyle(undefined)).toBe('default');
    for (const style of ['plain', 'color', 'fill']) expect(reelCaptionStyle(style)).toBe(style);
    for (const style of [null, '{}', '../', {}, 'extra']) expect(() => reelCaptionStyle(style)).toThrow();
  });

  it('pins the packaged cloud worker to the exact reviewed script', async () => {
    const worker = await readFile(new URL('../scripts/reel-factory/worker.py', import.meta.url), 'utf8');
    const factory = await readFile(new URL('../src/main/reel-factory.ts', import.meta.url), 'utf8');
    expect(factory).toContain(createHash('sha256').update(worker.replace(/\r\n/g, '\n')).digest('hex'));
  });
});

it('identifies local stories without exposing source names or cuts', async () => {
  const dir = path.join(root, 'batches', id);
  await mkdir(dir, {recursive:true});
  await writeFile(path.join(dir, 'status.json'), JSON.stringify({id,items:[{
    name:'private', state:'preview-ready', engine:'local-story', cuts:[{name:'private.mp4'}],
  }]}));
  const history = await new ReelFactory(root, 'ffmpeg').history();
  expect(history.batches[0]?.story).toBe(true);
  expect(JSON.stringify(history)).not.toContain('private');
});

it('sums known reservations by provider without counting invalid, missing, or comparison records', async () => {
  for (const [batchId, chatgptModel, counts] of [
    [id, 'test-model', [1, null, 0]],
    [invalid, undefined, [2, 1, 0, undefined, -1, 1.5, '2', 4]],
  ] as const) {
    const dir = path.join(root, 'batches', batchId);
    await mkdir(dir, { recursive: true });
    const items = counts.map(modelRequests => ({ name: 'private.mp4', state: 'delivered', modelRequests,
      captionComparisons: { clean: { state: 'ready' }, fill: { state: 'ready' } } }));
    await writeFile(path.join(dir, 'status.json'), JSON.stringify({ id: batchId, chatgptModel, items }));
  }
  const factory = new ReelFactory(root, 'ffmpeg');
  const first = await factory.history();
  expect(first.usage).toEqual({
    chatgpt: { reserved: 1, unknownItems: 1 },
    local: { reserved: 3, unknownItems: 5 },
  });
  expect(first.batches.find(row => row.id === id)?.usage).toEqual(first.usage.chatgpt);
  expect(await factory.history()).toEqual(first);
  expect(JSON.stringify(first)).not.toContain('private.mp4');
});

it('only totals the entries actually read when history is truncated', async () => {
  for (let index = 0; index < 51; index++) {
    const batchId = `abcdef01-0000-0000-0000-${String(index).padStart(12, '0')}`;
    const dir = path.join(root, 'batches', batchId);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'status.json'), JSON.stringify({
      id: batchId, items: [{ name: 'synthetic.mp4', state: 'failed', modelRequests: 1 }],
    }));
  }
  const history = await new ReelFactory(root, 'ffmpeg').history();
  expect(history.truncated).toBe(true);
  expect(history.batches).toHaveLength(50);
  expect(history.usage.local).toEqual({ reserved: 50, unknownItems: 0 });
});
