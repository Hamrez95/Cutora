import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, realpath, rm, writeFile, readdir, readFile } from 'node:fs/promises';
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

it('observes only signed-out availability and requests no refresh or entitlement', async () => {
  const {observeOfflineProvider} = await import('../src/main/codex-session');
  const {CodexProtocol} = await import('../src/main/codex-protocol');
  for (const account of [null, {type:'chatgpt',email:'private@example.invalid'}, {type:'apiKey'}]) {
    const methods: string[] = [];
    const rpc = new CodexProtocol({sendLine: line => {
      const request = JSON.parse(line);
      methods.push(request.method);
      if (request.method === 'account/read') expect(request.params).toEqual({refreshToken:false});
      if (request.id) {
        const result = request.method === 'initialize' ? {userAgent:'fixture'} : {account,requiresOpenaiAuth:true};
        rpc.receive(Buffer.from(JSON.stringify({id:request.id,result})+'\n'));
      }
    }});
    const observation = observeOfflineProvider(rpc);
    if (account === null) await expect(observation).resolves.toEqual({account:'signed-out',entitlement:'unknown',consent:'none'});
    else await expect(observation).rejects.toThrow('could not be verified');
    expect(methods).toEqual(['initialize','initialized','account/read']);
    rpc.close();
  }
});

it('stores a project draft without a job, restores after restart and rejects stale or foreign sources', async () => {
  vi.stubEnv('CUTORA_PROJECT_ID', 'one');
  const file = path.join(root, 'fixture.mp4');
  await writeFile(file, 'fixture');
  const row = { root, relativePath: 'fixture.mp4', assetId: source.assetId, mediaKind: 'video',
    sha256: hash('fixture'), sizeBytes: 7, modifiedMs: 1, duration: 7, captureMs: null };
  const locate = vi.fn(async () => row);
  const payload = {sources:[source], stories:[{title:'خرید کاشی', pace:'normal', color:'natural', motion:'fade',
    captions:false, shots:[{source:0, part:'all', text:'', offset:1, seconds:4}]}],
    messages:[{story:0, brief:'گذار محو',summary:'محو'}]};
  const factory = new ReelFactory(root, 'ffmpeg');
  const saved = await factory.saveDraft(root, id, payload, locate);
  expect(await factory.saveDraft(root, id, payload, locate)).toBe(saved);
  expect(await readdir(path.join(root, 'batches'))).toEqual([id]);
  const restarted = new ReelFactory(root, 'ffmpeg');
  expect(await restarted.listDrafts(root,id)).toMatchObject({drafts:[{id:saved,title:'خرید کاشی',count:1}],unreadable:0});
  const restored = await restarted.loadDraft(root,id,saved,locate);
  expect(restored.stories).toEqual(payload.stories);
  expect(restored.messages).toEqual(payload.messages);
  expect(JSON.stringify(restored)).not.toContain(root);
  await expect(restarted.loadDraft(root,source.assetId,saved,locate)).rejects.toThrow();
  await expect(restarted.loadDraft(root,id,'../fixture',locate)).rejects.toThrow();
  await expect(factory.saveDraft(root,id,{...payload,command:'export'},locate)).rejects.toThrow();
  await expect(factory.saveDraft(root,id,{...payload,sources:[{...source,path:file}]},locate)).rejects.toThrow();
  vi.stubEnv('CUTORA_PROJECT_ID','two');
  await expect(new ReelFactory(root,'ffmpeg').loadDraft(root,id,saved,locate)).rejects.toThrow();
  expect(await readFile(file,'utf8')).toBe('fixture');
  await writeFile(file,'changed');
  await expect(restarted.loadDraft(root,id,saved,locate)).rejects.toThrow();
  await expect(factory.saveDraft(root,id,payload,locate)).rejects.toThrow();
  const parent = path.join(root,'director-drafts',hash(JSON.stringify([id,'one'])));
  const snapshot = path.join(parent,saved+'.json');
  expect(await readFile(snapshot,'utf8')).not.toContain(root);
  await writeFile(snapshot,'{}');
  expect(await restarted.listDrafts(root,id)).toEqual({drafts:[], unreadable:1});
  await expect(restarted.loadDraft(root,id,saved,locate)).rejects.toThrow();
});

it('cancels a shared probe on revocation without starting a second check', async () => {
  const {directorService} = await import('../src/main/director-service');
  const binary = path.join(root,'codex.exe');
  await writeFile(binary,'synthetic');
  vi.stubEnv('CUTORA_CODEX_BINARY',binary);
  const a = directorService.checkOffline(root);
  const b = directorService.checkOffline(root);
  const stopped = directorService.revoke();
  expect(stopped).toBeDefined();
  expect(await Promise.all([a,b,stopped])).toEqual(['unavailable','unavailable','unavailable']);
  expect(directorService.revoke()).toBeUndefined();
});
