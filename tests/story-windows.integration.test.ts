import { referencePaths } from '../src/shared/referenceMotion';
import { chooseAsset } from '../src/shared/creative';
import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';
import { CatalogWorkerClient } from '../src/main/catalog-worker-client';
import { FolderStudio } from '../src/main/folder-studio';
import { prepareLibrary } from '../src/main/library';
import { ReelFactory } from '../src/main/reel-factory';
import { preset } from '../src/shared/story-look';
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
    const lengths = [25, synthetic ? 14 : 5, 5, 5];
    for (const [i, { rate, file }] of paths.entries()) {
      await run(ffmpeg, ['-v', 'error', '-nostdin', '-f', 'lavfi', '-i',
        'color=c=' + ['gray', 'blue', 'green', 'red'][i] + ':s=360x640:r=' + rate + ':d=' + lengths[i],
        ...(i === 1 && synthetic
          ? ['-i', synthetic, '-map', '0:v', '-map', '1:a', '-af', 'apad', '-t', String(lengths[i])]
          : i ? ['-f', 'lavfi', '-i', 'sine=d=5'] : []),
        ...(i===0?['-vf','scale=in_range=tv:out_range=pc,format=yuvj420p','-color_range','pc']:[]),
        '-c:v','libx264','-bsf:v','h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag='+(i===0?1:0), file]);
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
    expect(files.map(file => file.labels.map(label => label.name))).toEqual([
      [tags[0]], [tags[0]], [tags[1]], [tags[1]],
    ]);
    const drafts = proposeStories(files, true, true, tags);
    drafts[0].captions = true;
    drafts[0].smart = true;
    drafts[0].grade = preset('warm-home');
    drafts[0].social = {caption:'خرید کاشی Atlas 60',hashtags:'#کاشی',description:'تست',coverFrame:25};
    drafts[1].grade = {...preset('clean-product'),assumeSDR:true,deflicker:true};
    drafts[2].grade = {...preset('low-light-soft'),assumeSDR:true};
    if (process.env.CUTORA_TEST_OVERLAY) drafts[0].overlay = chooseAsset('Miso-wave');
    Object.assign(drafts[0].shots[0], { text: 'کاشی Atlas 60 — نصب', seconds: 12, offset: 0 });
    if (synthetic) Object.assign(drafts[0].shots[1], { seconds: 6.4, offset: 0 });
    if (process.env.CUTORA_TEST_LAYERS) {
      delete drafts[0].overlay;
      drafts[0].layers = [
        {...chooseAsset('programmer-wave'),x:.05,y:.08,size:.5,end:4},
        {...chooseAsset('robot-rig-wave'),x:.92,y:.08,size:.42,start:.5,end:2,
          path:referencePaths(JSON.stringify({w:100,h:100,layers:[{ks:{p:{a:1,k:[
            {t:0,s:[100,8]},{t:25,s:[70,8]},
          ]}}}]}))[0].path},
        {...chooseAsset('Miso-wave'),x:.5,y:.39,size:.28,start:1,end:3,speed:1.5},
      ];
    }
    drafts[1].shots.reverse();
    drafts[2].motion = 'fade';
    const factory = new ReelFactory(root, ffmpeg, path.resolve('scripts/reel-factory/worker.py'));
    const { id } = await factory.enqueue(files.map(({ assetId }) => ({ assetId, folderId: folder.id })),
      studio.location.bind(studio), undefined, 'default', drafts);
    const batch = await factory.directory(id);
    const restored = await new ReelFactory(root, ffmpeg).reopenStory(id, studio.location.bind(studio));
    expect(restored.stories).toEqual(drafts);
    expect(restored.files.map(file => file.assetId)).toEqual(files.map(file => file.assetId));
    console.log('Story evidence', batch);
    async function wait(states: string[]) {
      for (let i = 0; i < 240; i++) {
        const { items } = await factory.status(id);
        if (items.some(row => ['failed', 'needs-review'].includes(row.state))) throw Error(JSON.stringify(items));
        if (items.every((row, j) => row.state === states[j])) {
          for (const row of items) expect(row.gradeComparison).toMatch(/^\/9j\//);
          expect(items.map(row => row.modelRequests)).toEqual([0, 0, 0]);
          return;
        }
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      throw Error('Story timeout');
    }
    await wait(['preview-ready', 'preview-ready', 'preview-ready']);
    expect((await factory.status(id)).items[0].cuts?.map(c => c.pick)).toEqual(['manual', synthetic ? 'manual' : 'whole']);
    expect(new Set(drafts.map(draft => JSON.stringify(draft.shots))).size).toBe(3);
    for (const [i, draft] of drafts.entries()) {
      const { plan } = JSON.parse(await readFile(path.join(batch, 'project-0' + (i + 1) + '.json'), 'utf8'));
      expect(plan.cuts).toHaveLength(draft.shots.length);
      draft.shots.forEach(({ source, part }, j) => {
        const cut = plan.cuts[j];
        expect(cut.sha256).toBe(hashes[source]);
        expect(cut.frames).toBe(Math.round(cut.length * 25));
        const half = Math.floor(lengths[source] * 25 / 2) / 25;
        if (part === 'first') expect(cut.start + cut.length).toBeLessThanOrEqual(half);
        else expect(cut.start).toBeGreaterThanOrEqual(half);
      });
      await run(ffmpeg, ['-v', 'error', '-xerror', '-i', await factory.preview(id, i), '-f', 'null', '-']);
    }
    expect((await readdir(batch)).filter(n => n.startsWith('deliverable-'))).toEqual([]);
    const reviewed=JSON.parse(await readFile(path.join(batch,'project-01.json'),'utf8'));
    expect(reviewed.plan.cuts[0].rangeConversion).toBe('pc-to-tv');
    expect(reviewed.plan.cuts[1].rangeConversion).toBeUndefined();
    const reviewedVersion = await factory.reviewVersion(id, 0);
    await expect(factory.approve(id, 0, undefined, undefined, 'stale')).rejects.toThrow();
    await factory.approve(id, 0, undefined, undefined, reviewedVersion.version);
    await wait(['delivered', 'preview-ready', 'preview-ready']);
    expect(JSON.parse(await readFile(path.join(batch, 'deliverable-01', 'social.json'),'utf8')))
      .toEqual({title:drafts[0].title,...drafts[0].social});
    expect((await readdir(batch)).filter(n => n.startsWith('deliverable-'))).toEqual(['deliverable-01']);
    await run(ffmpeg, ['-v', 'error', '-xerror', '-i', path.join(batch, 'deliverable-01', 'reel.mp4'), '-f', 'null', '-']);
    const pcm = async (file: string) => (await run(ffmpeg, ['-v','error','-xerror','-i',file,
      '-map','0:a:0','-f','s16le','-'], { encoding:'buffer',maxBuffer:8*1024*1024 })).stdout;
    const audio = await pcm(await factory.preview(id, 0));
    expect(audio.some(value => value !== 0)).toBe(true);
    expect(audio.equals(await pcm(path.join(batch,'deliverable-01','reel.mp4')))).toBe(true);
    for (const [kind, file] of [['preview', await factory.preview(id, 0)],
      ['export', path.join(batch, 'deliverable-01', 'reel.mp4')]]) {
      if (drafts[0].layers) {
        const centers = [];
        for (const time of ['0.6','1.88']) {
          const {stdout}=await run(ffmpeg,['-v','error','-ss',time,'-i',file,'-frames:v','1',
            '-vf','scale=360:640','-pix_fmt','gray','-f','rawvideo','-'],{encoding:'buffer'});
          const pixels=[];
          for(let y=44;y<176;y++)for(let x=175;x<360;x++)
            if(stdout[y*360+x]>206)pixels.push(x);
          expect(pixels.length).toBeGreaterThan(100);
          centers.push(pixels.reduce((a,b)=>a+b,0)/pixels.length);
        }
        expect(centers[0]-centers[1]).toBeGreaterThan(35);
        for (const [t,expected] of [['0.2',[true,false,false]],['1.5',[true,true,true]],['3.5',[true,false,false]],['5',[false,false,false]]] as const) {
          const {stdout}=await run(ffmpeg,['-v','error','-ss',t,'-i',file,'-frames:v','1','-vf','scale=360:640','-pix_fmt','gray','-f','rawvideo','-'],{encoding:'buffer'});
          const regions=[[20,38,172,212],[205,40,343,186],[130,213,231,316]];
          expect(regions.map(([x,y,r,b])=>stdout.some((v,i)=>v>206 && i%360>=x && i%360<r && i>=y*360 && i<b*360))).toEqual(expected);
        }
      }
      if (drafts[0].overlay) {
        for (const time of ['1','3']) {
          const { stdout } = await run(ffmpeg, ['-v','error','-ss',time,'-i',file,'-frames:v','1',
            '-vf','scale=360:640,crop=160:200:200:0','-pix_fmt','gray','-f','rawvideo','-'], {encoding:'buffer'});
          expect(stdout.some(v => v > 210)).toBe(time === '1');
        }
      }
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
    if (synthetic) {
      // Reuse the exact two-tag selection. Only the first story switches from
      // manual labels to local speech. The approved batch remains untouched.
      const speechDrafts = drafts.map((draft, i) => i ? draft : {
        ...draft, captions: false, speech: true, captionPosition: 'top' as const,
      });
      const spoken = await factory.enqueue(files.map(({assetId}) => ({assetId, folderId:folder.id})),
        studio.location.bind(studio), undefined, 'default', speechDrafts);
      console.log('Tagged speech evidence', spoken.id);
      for (let i=0; i<240; i++) {
        const rows = (await factory.status(spoken.id)).items;
        if (rows.some(row => ['failed','needs-review'].includes(row.state))) throw Error(JSON.stringify(rows));
        if (rows.every(row => row.state === 'preview-ready')) break;
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      const rows = (await factory.status(spoken.id)).items;
      expect(rows.map(row => row.state)).toEqual(['preview-ready','preview-ready','preview-ready']);
      expect(rows.map(row => row.modelRequests)).toEqual([0,0,0]);
      const speech = await factory.readStorySpeech(spoken.id, 0);
      expect(speech.cues[0].startMs).toBeGreaterThanOrEqual(12000);
      expect(speech.cues.map(cue => cue.text).join(' ')).toMatch(/[\u0600-\u06ff]/);
      expect(speech.cues.every(cue => cue.endMs <= speech.frames * 40)).toBe(true);
      const video = await factory.preview(spoken.id, 0);
      await run(ffmpeg, ['-v','error','-xerror','-i',video,'-f','null','-']);
      const first = speech.cues[0];
      const { stdout } = await run(ffmpeg, ['-v','error','-ss',String((first.startMs+first.endMs)/2000),
        '-i',video,'-frames:v','1','-vf','scale=360:640,crop=360:220:0:0','-pix_fmt','gray','-f','rawvideo','-'],
        { encoding:'buffer' });
      expect(stdout.filter(value => value > 210).length).toBeGreaterThan(50);
      expect((await readdir(await factory.directory(spoken.id))).filter(n => n.startsWith('deliverable-'))).toEqual([]);
    }
    expect(await Promise.all(paths.map(p => digest(p.file)))).toEqual(hashes);
  } finally {
    await catalog.close();
  }
}, 300000);

const synthetic = process.env.CUTORA_SYNTHETIC_SPEECH;
it.skipIf(!root || !synthetic)('corrects recognized speech without changing the prior preview or cut', async () => {
  if (!root || !synthetic || !path.isAbsolute(root) || path.basename(root).toLowerCase() === 'cutora-reelfactory')
    throw Error('Use an isolated test runtime and a synthetic speech clip');
  const dir = await mkdtemp(path.join(root, 'speech-'));
  const ffmpeg = path.resolve('.tools/runtime/ffmpeg/ffmpeg.exe');
  const tiny = process.env.CUTORA_TINYASR_TEST === '1';
  if (tiny) expect(await digest(synthetic)).toBe('7a5b5086c137e49c40dee944aee500f8ffc2ee53434eb0d6c9c8cee4a6fdbb92');
  await copyFile(synthetic, path.join(dir, 'speech.mp4'));
  await run(ffmpeg, ['-v', 'error', '-f', 'lavfi', '-i', 'color=blue:s=360x640:r=25:d=2', path.join(dir, 'silent.mp4')]);
  const folderId = randomUUID();
  const inputs = await Promise.all(['silent.mp4', 'speech.mp4'].map(async relativePath => ({
    root: dir, relativePath, assetId: randomUUID(), mediaKind: 'video', modifiedMs: 0, captureMs: null, duration: null,
    sha256: await digest(path.join(dir, relativePath)), sizeBytes: (await readFile(path.join(dir, relativePath))).length,
  })));
  const factory = new ReelFactory(root, ffmpeg, path.resolve('scripts/reel-factory/worker.py'));
  const batch = await factory.enqueue(inputs.map(({ assetId }) => ({ folderId, assetId })),
    async (_, id) => inputs.find(input => input.assetId === id)!, undefined, 'default', [{
      title: 'کاشی', pace: 'normal', color: 'natural', motion: 'fade', captions: false, speech: true, smart: true,
      ...(tiny ? {speechEngine:'tinyasr-fa',style:'cinema'} : {}),
      shots: [0, 1].map(source => ({ source, part: 'all', text: '', seconds: source ? 6 : 2 })),
    }]);
  async function wait(id: string, state: string) {
    for (let i = 0; i < 180; i++) {
      const row = (await factory.status(id)).items[0];
      if (row.state === state) return row;
      if (['failed', 'needs-review'].includes(row.state)) throw Error(JSON.stringify(row));
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    throw Error('Speech timeout');
  }
  const first = await wait(batch.id, 'preview-ready');
  expect(first.hasSpeech).toBe(true);
  const original = await factory.preview(batch.id, 0);
  const hash = await digest(original);
  const { cues, hash: source } = await factory.readStorySpeech(batch.id, 0);
  expect(cues[0].startMs).toBeGreaterThanOrEqual(2000);
  if (tiny) {
    expect((await factory.readStorySpeech(batch.id, 0)).style).toBe('cinema');
    expect(cues.length).toBe(2);
    expect(cues.every(cue=>cue.endMs-cue.startMs>=320)).toBe(true);
    console.log('TinyASR fixture', batch.id, cues);
  }
  const phrases = tiny ? ['کاشی Atlas 60 رو انتخاب کردیم', 'بعد نوبت نصب رسید']
    : ['کاشی Atlas 60 رو انتخاب', 'کردیم', 'بعد نوبت نصب رسید'];
  const texts = cues.map((cue, i) => phrases[i] ?? cue.text);
  await expect(factory.reviseStorySpeech(batch.id, 0, 'old', texts)).rejects.toThrow();
  await expect(factory.reviseStorySpeech(batch.id, 0, source, [])).rejects.toThrow();
  await expect(factory.reviseStorySpeech(batch.id, 0, source, texts.map(() => '{override}'))).rejects.toThrow();
  await expect(factory.reviseStorySpeech(batch.id,0,source,texts,'bad')).rejects.toThrow();
  await expect(factory.reviseStorySpeech(batch.id,0,source,texts,'box',{shots:[]})).rejects.toThrow();
  const edits = {grade:{...preset('cool-cinematic'),assumeSDR:true},captionPosition:'top',
    social:{caption:'تست',description:'',hashtags:'',coverFrame:20}};
  const revised = await factory.reviseStorySpeech(batch.id, 0, source, texts,'box',edits);
  const next = await wait(revised.id, 'preview-ready');
  expect(next.cuts).toEqual(first.cuts);
  const review = await factory.readStorySpeech(revised.id,0);
  expect(review.style).toBe('box');
  expect(review.presentation).toEqual(edits);
  const clean = await factory.reviseStorySpeech(revised.id,0,review.hash,texts,'clean');
  const cleanRow = await wait(clean.id,'preview-ready');
  expect(cleanRow.cuts).toEqual(next.cuts);
  expect(cleanRow.modelRequests).toBe(0);
  expect((await factory.readStorySpeech(clean.id,0)).cues).toEqual(review.cues);
  expect(next.modelRequests).toBe(0);
  expect((await factory.readStorySpeech(revised.id, 0)).cues).toEqual(cues.map((cue, i) => ({ ...cue, text: texts[i] })));
  expect(await digest(await factory.preview(revised.id, 0))).not.toBe(hash);
  expect(await digest(original)).toBe(hash);
  const version = await factory.reviewVersion(revised.id, 0);
  await factory.approve(revised.id, 0, undefined, undefined, version.version);
  if (tiny) console.log('Reviewed TinyASR batch', revised.id);
  await wait(revised.id, 'delivered');
  expect((await factory.status(batch.id)).items[0].state).toBe('preview-ready');
  const output = path.join(await factory.directory(revised.id), 'deliverable-01', 'reel.mp4');
  expect(await factory.deliveryFolder({id:revised.id,index:0})).toBe(path.dirname(output));
  await run(ffmpeg, ['-v', 'error', '-xerror', '-i', output, '-f', 'null', '-']);
  const pcm = async (file: string) => (await run(ffmpeg, ['-v', 'error', '-xerror', '-i', file,
    '-map', '0:a:0', '-f', 's16le', '-'], { encoding: 'buffer', maxBuffer: 4 * 1024 * 1024 })).stdout;
  // Check real libass placement, including the first mixed Persian/Latin corrected cue.
  for (const ext of ['srt','vtt']) {
    const file=path.join(path.dirname(output),'captions.'+ext);
    const raw=await readFile(file,'utf8');
    expect(raw.startsWith('WEBVTT')).toBe(ext==='vtt');
    const stamp=(ms:number)=>new Date(ms).toISOString().slice(11,23).replace('.',ext==='srt'?',':'.');
    for(const cue of review.cues)
      expect(raw).toContain(stamp(cue.startMs)+' --> '+stamp(cue.endMs)+'\n'+cue.text+'\n');
    await run(ffmpeg,['-v','error','-xerror','-i',file,'-f','srt','-']);
  }
  const time = String((review.cues[0].startMs+review.cues[0].endMs)/2000);
  for (const file of [await factory.preview(revised.id,0), output]) {
    const {stdout}=await run(ffmpeg,['-v','error','-ss',time,'-i',file,'-frames:v','1',
      '-vf','scale=360:640','-pix_fmt','gray','-f','rawvideo','-'],{encoding:'buffer'});
    const bright = Array.from(stdout.keys()).filter(i=>stdout[i]>210);
    expect(bright.length).toBeGreaterThan(50);
    expect(bright.every(i=>i<220*360)).toBe(true);
    const xs=bright.map(i=>i%360);
    expect(Math.abs((Math.min(...xs)+Math.max(...xs))/2-180)).toBeLessThan(12);
  }
  const before = await pcm(original);
  expect(before.length).toBeGreaterThan(0);
  expect(before.equals(await pcm(await factory.preview(revised.id, 0)))).toBe(true);
  expect(before.equals(await pcm(output))).toBe(true);
  expect(before.equals(await pcm(await factory.preview(clean.id,0)))).toBe(true);
  for (const input of inputs) expect(await digest(path.join(dir, input.relativePath))).toBe(input.sha256);
}, 240000);
