import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ReelFactory } from '../src/main/reel-factory';

const id = 'a0b1c2d3-0123-4567-89ab-0123456789ab';
const invalid = '00000000-0000-0000-0000-000000000000';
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
    expect(history.batches).toEqual([{ id, createdAt: expect.any(Number), chatgptModel: 'test-model', items: 1 }]);
    expect(JSON.stringify(history)).not.toContain('private');
    expect(await new ReelFactory(root, 'ffmpeg').status(id)).toEqual(batch);
  });

  it('returns an empty result for a new installation', async () => {
    expect(await new ReelFactory(root, 'ffmpeg').history()).toEqual({ batches: [], unreadable: 0, truncated: false });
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
    expect(await new ReelFactory(root, 'ffmpeg').history()).toEqual({ batches: [], unreadable: 1, truncated: false });
  });

  it('pins the packaged cloud worker to the exact reviewed script', async () => {
    const worker = await readFile(new URL('../scripts/reel-factory/worker.py', import.meta.url), 'utf8');
    const factory = await readFile(new URL('../src/main/reel-factory.ts', import.meta.url), 'utf8');
    expect(factory).toContain(createHash('sha256').update(worker.replace(/\r\n/g, '\n')).digest('hex'));
  });
});
