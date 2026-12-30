import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { checkDirector } from '../src/main/codex-session';
import { ReelApproval } from '../src/main/reel-approval';
import { ReelFactory } from '../src/main/reel-factory';

const id = 'a0b1c2d3-0123-4567-89ab-0123456789ab';
const source = { folderId: id, assetId: 'a0b1c2d3-0123-4567-89ab-0123456789ac' };
const hash = (text: string) => createHash('sha256').update(text).digest('hex');
let root: string;
let dir: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(await realpath(tmpdir()), 'cutora-session-'));
  dir = path.join(root, 'batches', id);
  await mkdir(dir, { recursive: true });
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(root, { recursive: true, force: true });
});

it('does not execute a configured substitute or expose an account', async () => {
  vi.stubEnv('CUTORA_CODEX_BINARY', '');
  expect(await checkDirector(root)).toBe('unconfigured');
  const binary = path.join(root, 'codex.exe');
  await writeFile(binary, 'synthetic');
  vi.stubEnv('CUTORA_CODEX_BINARY', binary);
  expect(await checkDirector(root)).toBe('unavailable');
});

it('binds a single approval to the exact preview and caption version', () => {
  const grant = new ReelApproval(id, 0, 'clean', 'version', 'destination', 'preview');
  expect(() => grant.take(id, 1, 'clean', 'preview')).toThrow();
  expect(() => grant.take(id, 0, undefined, 'preview')).toThrow();
  expect(() => grant.take(id, 0, 'clean', 'old')).toThrow();
  grant.take(id, 0, 'clean', 'preview');
  expect(() => grant.take(id, 0, 'clean', 'preview')).toThrow();
  grant.cancel();
  grant.take(id, 0, 'clean', 'preview');
});

it('rejects a changed preview or plan before launching a final', async () => {
  const factory = new ReelFactory(root, 'ffmpeg');
  const plan = JSON.stringify({ kind: 'story-v1', previewHash: hash('fixture') });
  const preview = path.join(dir, 'preview-01.mp4');
  await writeFile(path.join(dir, 'input.json'), JSON.stringify({ schema: 1, id }));
  await writeFile(path.join(dir, 'status.json'), JSON.stringify({ id, items: [
    { engine: 'local-story', state: 'preview-ready', storyHash: hash(plan) },
  ] }));
  await writeFile(path.join(dir, 'project-01.json'), plan);
  await writeFile(preview, 'fixture');
  const { version } = await factory.reviewVersion(id, 0);
  await writeFile(preview, 'changed');
  await expect(factory.approve(id, 0, undefined, undefined, version)).rejects.toThrow('تغییر');
  await writeFile(preview, 'fixture');
  await writeFile(path.join(dir, 'project-01.json'), plan + ' ');
  await expect(factory.approve(id, 0, undefined, undefined, version)).rejects.toThrow('تغییر');
});

it('recovers a local draft after restart and refuses a changed source at the same path', async () => {
  vi.stubEnv('CUTORA_PROJECT_ID', 'one');
  const file = path.join(root, 'test.mp4');
  const story = { title: 'تدوین', pace: 'normal', color: 'natural', motion: 'cut', captions: false,
    shots: [{ source: 0, part: 'all', text: '', offset: 1, seconds: 4 }] };
  const row = { root, relativePath: 'test.mp4', assetId: source.assetId, mediaKind: 'video',
    sha256: hash('fixture'), sizeBytes: 7, modifiedMs: 1, duration: 7, captureMs: null };
  await writeFile(file, 'fixture');
  await writeFile(path.join(dir, 'input.json'), JSON.stringify({ schema: 1, id, project: { id: 'one' },
    inputs: [{ file, source, sha256: row.sha256, bytes: row.sizeBytes }], stories: [story],
    messages: [{story:0, brief:'نور گرم', summary:'رنگ گرم'}] }));
  const locate = vi.fn(async () => row);
  const factory = new ReelFactory(root, 'ffmpeg');
  const saved = await factory.reopenStory(id, locate);
  expect(saved.stories).toEqual([story]);
  expect(saved.messages).toEqual([{story:0, brief:'نور گرم', summary:'رنگ گرم'}]);
  expect(JSON.stringify(saved)).not.toContain(root);
  expect(locate).toHaveBeenCalledWith(source.folderId, source.assetId);
  await writeFile(file, 'changed');
  await expect(factory.reopenStory(id, locate)).rejects.toThrow();
  vi.stubEnv('CUTORA_PROJECT_ID', 'two');
  await expect(new ReelFactory(root, 'ffmpeg').reopenStory(id, locate)).rejects.toThrow();
});

it('reads a silent story for cover review and bounds edits to the rendered duration', async () => {
  const factory = new ReelFactory(root, 'ffmpeg');
  const plan = JSON.stringify({ kind: 'story-v1', plan: {
    spec: { title: 'نما', color: 'natural', captions: false }, cuts: [{frames: 50}, {frames: 75}],
  } });
  await writeFile(path.join(dir, 'input.json'), JSON.stringify({ schema: 1, id, project: {id:'personal'}, inputs: [] }));
  await writeFile(path.join(dir, 'status.json'), JSON.stringify({ id, items: [
    { engine: 'local-story', state: 'preview-ready', storyHash: hash(plan) },
  ] }));
  await writeFile(path.join(dir, 'project-01.json'), plan);
  const review = await factory.readStorySpeech(id, 0);
  expect(review).toMatchObject({ title: 'نما', frames: 125, cues: [] });
  const social = { caption: '', hashtags: '', description: '', coverFrame: 125 };
  await expect(factory.reviseStorySpeech(id, 0, review.hash, [], undefined, { social })).rejects.toThrow('کاور');
  await expect(factory.reviseStorySpeech(id, 0, review.hash, [], undefined, { shots: [] })).rejects.toThrow();
  await expect(factory.reviseStorySpeech(id, 0, review.hash, [], 'clean')).rejects.toThrow();
});
