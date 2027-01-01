import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reelCaptionStyle, ReelFactory } from '../src/main/reel-factory';
import { streamMedia } from '../src/main/media-stream';

const id = 'a0b1c2d3-0123-4567-89ab-0123456789ab';
const invalid = '00000000-0000-0000-0000-000000000000';
const emptyUsage = { chatgpt: { reserved: 0, unknownItems: 0 }, local: { reserved: 0, unknownItems: 0 } };
let root: string;

async function legacy(dir:string) {
  await mkdir(dir,{recursive:true});
  await writeFile(path.join(dir,'input.json'),JSON.stringify({schema:1,id:path.basename(dir),file:'/private/media.mp4'}));
}

beforeEach(async () => { root = await mkdtemp(path.join(await realpath(tmpdir()), 'cutora-reel-history-')); });
afterEach(async () => { vi.unstubAllEnvs(); await rm(root, { recursive: true, force: true }); });

describe('Reel Factory history', () => {
  it('recovers persisted batches after a fresh service instance, without launching a worker', async () => {
    const dir = path.join(root, 'batches', id);
    await legacy(dir);
    const batch = { id, chatgptModel: 'test-model', items: [{ name: 'synthetic.mp4', state: 'preview-ready' }] };
    await writeFile(path.join(dir, 'status.json'), JSON.stringify(batch));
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
    await legacy(dir);
    await writeFile(path.join(dir, 'status.json'), '{');
    if (process.platform !== 'win32') {
      await symlink(dir, path.join(parent, id), 'dir');
    }
    await mkdir(path.join(parent, 'not-a-batch'));
    expect(await new ReelFactory(root, 'ffmpeg').history()).toEqual({ batches: [], usage: emptyUsage, unreadable: 1, truncated: false });
  });

  it('serves an approved-state preview by index and rejects queued and malformed selections', async () => {
    const dir = path.join(root, 'batches', id);
    await legacy(dir);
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

  it('refuses pasted subtitles across cuts or on a silent cut before starting a revision', async () => {
    const dir = path.join(root, 'batches', id);
    await legacy(dir);
    const factory = new ReelFactory(root, 'ffmpeg');
    const story = JSON.stringify({kind:'story-v1',plan:{spec:{fusion:true,title:'داستان',color:'natural',speech:true},
      cuts:[{frames:50,audio:true},{frames:50,audio:false}],speech:{0:[[0,1000,'سلام']]}}});
    const hash = createHash('sha256').update(story).digest('hex');
    await writeFile(path.join(dir,'project-01.json'),story);
    await writeFile(path.join(dir,'status.json'),JSON.stringify({id,items:[
      {state:'preview-ready',engine:'local-story',fusion:true,hasSpeech:true,storyHash:hash}
    ]}));
    for (const startMs of [1800,2100])
      await expect(factory.reviseStorySpeech(id,0,hash,[{startMs,endMs:2600,text:'سلام'}])).rejects.toThrow('نمای دارای صدا');
    await expect(factory.reviseStorySpeech(id,0,hash,[{startMs:0,endMs:400,text:'<b>'}])).rejects.toThrow('زیرنویس');
  });

  it('persists comments only on the matching preview without changing its hash', async()=>{
    const dir = path.join(root,'batches',id);
    await legacy(dir);
    const story = JSON.stringify({kind:'story-v1',plan:{spec:{title:'نمونه',color:'natural',fusion:true},cuts:[{frames:50}]}});
    const hash = createHash('sha256').update(story).digest('hex');
    const file = path.join(dir,'project-01.json');
    await writeFile(file,story);
    await writeFile(path.join(dir,'status.json'),JSON.stringify({id,items:[
      {state:'preview-ready',engine:'local-story',storyHash:hash}
    ]}));
    const engine = new ReelFactory(root,'ffmpeg');
    const note = {frame:49,text:'اینجا صدای تق بذار'};
    await expect(engine.saveReviewNote(id,0,'stale',note)).rejects.toThrow();
    await expect(engine.saveReviewNote(id,0,hash,{...note,frame:50})).rejects.toThrow();
    await expect(engine.saveReviewNote(id,0,hash,{...note,action:'export'})).rejects.toThrow();
    await engine.saveReviewNote(id,0,hash,note);
    await engine.saveReviewNote(id,0,hash,note);
    expect((await new ReelFactory(root,'ffmpeg').readStorySpeech(id,0)).notes).toEqual([note]);
    expect(await readFile(file,'utf8')).toEqual(story);
  });

  it('requires reviewed speech and refuses changed Resolve commands or story timing', async () => {
    const dir = path.join(root, 'batches', id);
    await legacy(dir);
    const factory = new ReelFactory(root, 'ffmpeg');
    const status = path.join(dir, 'status.json');
    const row = {state:'preview-ready', engine:'local-story', fusion:true, hasSpeech:true};
    await writeFile(status, JSON.stringify({id, items:[row]}));
    await expect(factory.approve(id,0)).rejects.toThrow('بازبینی');
    const folder = path.join(dir,'deliverable-01');
    await mkdir(folder);
    const script = 'return true';
    const story = JSON.stringify({kind:'story-v1',plan:{spec:{fusion:true,title:'داستان',color:'natural'},
      cuts:[{frames:75}]}});
    const digest = (data:string) => createHash('sha256').update(data).digest('hex');
    const approved = {...row, hasSpeech:false, state:'resolve-ready', resolveFrames:75,
      resolveScriptHash:digest(script), storyHash:digest(story)};
    await writeFile(status, JSON.stringify({id, items:[approved]}));
    await writeFile(path.join(dir,'project-01.json'),story);
    await writeFile(path.join(folder,'story.json'),story);
    await writeFile(path.join(folder,'Build.lua'),script);
    expect(await factory.resolveProject(id,0,'copy')).toBe('dofile(' +
      JSON.stringify(path.join(folder,'Build.lua').replaceAll('\\','/')) + ')');
    await expect(factory.resolveProject(id,0,'verify')).rejects.toThrow();
    await expect(factory.resolveProject(id,0,'../')).rejects.toThrow();
    await writeFile(status, JSON.stringify({id, items:[{...approved,resolveFrames:76}]}));
    await expect(factory.resolveProject(id,0,'copy')).rejects.toThrow();
    await writeFile(status, JSON.stringify({id, items:[approved]}));
    await writeFile(path.join(folder,'Build.lua'),script+'\n');
    await expect(factory.resolveProject(id,0,'copy')).rejects.toThrow();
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
  await legacy(dir);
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
    await legacy(dir);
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
    await legacy(dir);
    await writeFile(path.join(dir, 'status.json'), JSON.stringify({
      id: batchId, items: [{ name: 'synthetic.mp4', state: 'failed', modelRequests: 1 }],
    }));
  }
  const history = await new ReelFactory(root, 'ffmpeg').history();
  expect(history.truncated).toBe(true);
  expect(history.batches).toHaveLength(50);
  expect(history.usage.local).toEqual({ reserved: 50, unknownItems: 0 });
});

it('filters foreign projects before listing or opening any batch, including after restart', async()=>{
  const dir=path.join(root,'batches',id);
  await legacy(dir);
  const manifest=path.join(dir,'input.json');
  await writeFile(path.join(dir,'status.json'),JSON.stringify({id,items:[{state:'preview-ready',name:'private'}]}));
  await writeFile(path.join(dir,'preview-01.mp4'),'private');
  vi.stubEnv('CUTORA_PROJECT_ID','studio-a');
  const a=new ReelFactory(root,'ffmpeg');
  await expect(a.status(id)).rejects.toThrow();
  await writeFile(manifest,JSON.stringify({schema:1,id,project:{id:'studio-a'}}));
  expect((await a.history()).batches).toHaveLength(1);
  vi.stubEnv('CUTORA_PROJECT_ID','studio-b');
  const b=new ReelFactory(root,'ffmpeg');
  expect(await b.history()).toEqual({batches:[],usage:emptyUsage,unreadable:0,truncated:false});
  for(const action of [()=>b.status(id),()=>b.directory(id),()=>b.preview(id,0),()=>b.approve(id,0),
      ()=>b.control(id,'cancel'),()=>b.readStorySpeech(id,0)])
    await expect(action()).rejects.toThrow('دسته متعلق');
  expect(await a.preview(id,0)).toBe(path.join(dir,'preview-01.mp4'));
  await writeFile(manifest,JSON.stringify({schema:1,id:invalid,project:{id:'studio-a'}}));
  await expect(a.status(id)).rejects.toThrow();
});

it('opens only an existing local delivery by validated batch and index',async()=>{
  const dir = path.join(root,'batches',id);
  await legacy(dir);
  const factory = new ReelFactory(root,'ffmpeg');
  const payload = {id,index:0};
  const status = (state:string)=>writeFile(path.join(dir,'status.json'),JSON.stringify({
    id, items:[{state,engine:'local-story',name:'fixture'}],
  }));
  await status('preview-ready');
  await expect(factory.deliveryFolder(payload)).rejects.toThrow();
  await status('delivered');
  await expect(factory.deliveryFolder(payload)).rejects.toThrow();
  const folder = path.join(dir,'deliverable-01');
  await mkdir(folder);
  await writeFile(path.join(folder,'reel.mp4'),'fixture');
  expect(await factory.deliveryFolder(payload)).toBe(folder);
  await expect(factory.deliveryFolder({...payload,path:root})).rejects.toThrow();
  await expect(factory.deliveryFolder({id,index:'../'})).rejects.toThrow();
  await expect(factory.deliveryFolder({id:'../',index:0})).rejects.toThrow();
});
