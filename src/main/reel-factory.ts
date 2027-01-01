import { proposeLocalStory } from './local-vision';
import { runAnalysisTool } from './media-analysis';
import { getMediaToolsStatus, probeMediaFile } from './media-tools';
import { publishPartial } from './publish-partial';
import { localMessages } from '../shared/director-local';
import { storyStyles } from '../shared/studio';
import { reelUsage } from '../shared/reel-usage';
import { maxFusionShots, presentation, validateStories, shotWarning, storyDuration } from '../shared/reel-story';
import { createReadStream } from 'node:fs';
import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { lstat, mkdir, open, readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { FolderMedia, ReelBatch, ReelCaptionStyle, ReelHistory, ReelSource, SpeechReview, ReviewNote } from '../shared/studio';
import type { FolderStudio } from './folder-studio';
import { assertNoReparsePath } from './library';
import { resolveMediaLocation } from './media-location';
import { verifyResolveAssets } from './resolve-assets';

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export function reelSelection(payload: unknown): ReelSource[] {
  if (!Array.isArray(payload) || !payload.length || payload.length > 50) {
    throw new Error('برای هر دسته ۱ تا ۵۰ ویدیو انتخاب کن.');
  }
  const sources = new Map<string, ReelSource>();
  for (const value of payload) {
    if (!value || typeof value !== 'object' ||
      typeof value.folderId !== 'string' || !uuid.test(value.folderId) ||
      typeof value.assetId !== 'string' || !uuid.test(value.assetId)) {
      throw new Error('شناسهٔ فایل یا کتابخانه معتبر نیست.');
    }
    const { folderId, assetId } = value;
    sources.set(`${folderId}:${assetId}`, { folderId, assetId });
  }
  return [...sources.values()];
}

export function reelCaptionStyle(value: unknown): ReelCaptionStyle {
  if (value === undefined || value === 'default') return 'default';
  if (value === 'plain' || value === 'color' || value === 'fill') return value;
  throw new Error('سبک زیرنویس معتبر نیست.');
}

class ForeignProject extends Error {}

export class ReelFactory {
  private readonly owner = process.env.CUTORA_PROJECT_ID ?? 'personal';
  constructor(private readonly root: string, private readonly ffmpegPath: string,
    private readonly bundledWorker?: string) {}

  private batch(id: unknown) {
    if (typeof id !== 'string' || !uuid.test(id)) throw new Error('شناسهٔ دسته معتبر نیست.');
    return path.join(this.root, 'batches', id);
  }

  async tinyAsrInstalled() {
    const folder = path.join(this.root, 'tinyasr');
    const worker = this.bundledWorker ?? path.join(this.root, 'cutora-worker.py');
    try {
      for (const file of [path.join(path.dirname(worker), 'tinyasr.mjs'),
        ...['tinyasr.wasm', 'fa.tzf.gz', 'silero_vad.onnx.gz'].map(name => path.join(folder, name))]) {
        await assertNoReparsePath(file);
        const info = await lstat(file);
        if (!info.isFile() || info.nlink !== 1 || !info.size || info.size > 60 * 1024 * 1024) return false;
      }
      return true;
    } catch { return false; }
  }

  private async runtime() {
    const python = path.join(this.root, 'win-venv', 'Scripts', 'python.exe');
    const worker = this.bundledWorker ?? path.join(this.root, 'cutora-worker.py');
    try {
      // These imports run before the worker can update status.json. Missing files
      // would otherwise strand a newly created batch in the queue.
      const rf = path.join(this.root, 'rf-win', 'rf', 'common.py');
      const ghost = path.join(this.root, 'ghost-native', 'scripts', 'lib', 'facereel.py');
      await Promise.all([python, worker, rf, ghost].map(async (file) => {
        await assertNoReparsePath(file);
        if (!(await lstat(file)).isFile()) throw new Error('Runtime missing');
      }));
    } catch {
      throw new Error('محیط محلی ریل فکتوری آماده نیست. راهنمای راه‌اندازی ویندوز را ببین.');
    }
    return { python, worker };
  }

  async status(id: unknown): Promise<ReelBatch> {
    const file = path.join(await this.directory(id), 'status.json');
    await assertNoReparsePath(file);
    const status = JSON.parse(await readFile(file, 'utf8')) as ReelBatch;
    if (status.id !== id) throw Error('شناسهٔ دسته مطابقت ندارد.');
    return status;
  }

  async control(id: unknown, command: unknown) {
    if (command !== 'pause' && command !== 'resume' && command !== 'cancel') throw Error('فرمان نامعتبر است.');
    const dir = await this.directory(id);
    const batch = await this.status(id);
    if (batch.id !== id || batch.chatgptModel) throw Error('این عملیات فقط برای صف محلی است.');
    const eligible = batch.items.some(row => command === 'resume' ? row.state === 'paused' :
      row.state === 'queued' || (command === 'cancel' && row.state === 'paused'));
    if (!eligible) return;
    await this.launch(await this.runtime(), dir, undefined, batch.id, command);
  }

  async history(): Promise<ReelHistory> {
    const parent = path.join(this.root, 'batches');
    const entries = await (async () => {
      try {
        await assertNoReparsePath(parent);
        return await readdir(parent, { withFileTypes: true });
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
        throw error;
      }
    })();
    const candidates = entries.filter(entry => entry.isDirectory() && uuid.test(entry.name));
    const dated = [];
    let unreadable = 0;
    for (const entry of candidates) {
      try {
        const dir = await this.directory(entry.name);
        dated.push({ id: entry.name, createdAt: (await lstat(dir)).birthtimeMs });
      } catch (error) {
        if (!(error instanceof ForeignProject)) unreadable++;
      }
    }
    dated.sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
    const batches: ReelHistory['batches'] = [];
    const usage = { chatgpt: reelUsage([]), local: reelUsage([]) };
    for (const entry of dated.slice(0, 50)) {
      try {
        const batch = await this.status(entry.id);
        if (batch.id !== entry.id || !Array.isArray(batch.items) ||
            !batch.items.length || batch.items.length > 50 ||
            batch.items.some(item => !item || typeof item.name !== 'string' || typeof item.state !== 'string')) {
          throw new Error('Invalid batch');
        }
        const batchUsage = reelUsage(batch.items);
        const provider = batch.chatgptModel ? usage.chatgpt : usage.local;
        provider.reserved += batchUsage.reserved;
        provider.unknownItems += batchUsage.unknownItems;
        // Return only display metadata; never expose the input manifest or source paths.
        batches.push({
          id: batch.id, createdAt: entry.createdAt, chatgptModel: batch.chatgptModel, ...(batch.items[0]?.engine === 'local-story' ? { story: true } : {}),
          items: batch.items.length, usage: batchUsage,
        });
      } catch {
        unreadable++;
      }
    }
    return { batches, usage, unreadable, truncated: dated.length > 50 };
  }

  async directory(id: unknown) {
    const dir = this.batch(id);
    await assertNoReparsePath(dir);
    if (!(await lstat(dir)).isDirectory()) throw new Error('پوشهٔ دسته پیدا نشد.');
    // Check ownership before returning paths, display metadata, or launching a job.
    const input = path.join(dir,'input.json');
    await assertNoReparsePath(input);
    const stat = await lstat(input);
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > 4*1024*1024)
      throw Error('پروندهٔ دسته معتبر نیست.');
    const manifest = JSON.parse(await readFile(input,'utf8'));
    if (manifest?.schema !== 1 || manifest.id !== id) throw Error('شناسهٔ دسته مطابقت ندارد.');
    // Pre-ownership manifests belong only to the original personal workspace.
    const owner = Object.hasOwn(manifest,'project') ? manifest.project?.id : 'personal';
    if (!/^[a-z0-9_-]{1,64}$/.test(this.owner) || owner !== this.owner)
      throw new ForeignProject('دسته متعلق به این پروژه نیست.');
    return dir;
  }

  private async item(id: unknown, index: unknown) {
    const batch = await this.status(id);
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || !batch.items[index]) {
      throw new Error('شمارهٔ ویدیو معتبر نیست.');
    }
    return { dir: await this.directory(id), batch, index };
  }

  // Drafts are separate from render batches. Only main supplies the profile and
  // library identity. An interrupted write cannot replace an earlier snapshot.
  private async draftFolder(profile: string, library: string) {
    if (!uuid.test(library) || !/^[a-z0-9_-]{1,64}$/.test(this.owner)) throw Error('پروژه معتبر نیست.');
    const scope = createHash('sha256').update(JSON.stringify([library, this.owner])).digest('hex');
    const dir = path.join(profile, 'director-drafts', scope);
    await assertNoReparsePath(profile);
    for (const folder of [path.dirname(dir), dir]) {
      await mkdir(folder, {mode: 0o700}).catch(error => {
        if (error.code !== 'EEXIST') throw error;
      });
      await assertNoReparsePath(folder);
    }
    return dir;
  }

  async suggestStory(payload: unknown, locate: FolderStudio['location'], signal: AbortSignal) {
    const fail = () => { throw Error('درخواست روایت معتبر نیست.'); };
    if (!payload || typeof payload !== 'object' || Array.isArray(payload) || Object.keys(payload).length !== 3 ||
        !('sources' in payload) || !('story' in payload) || !('brief' in payload) ||
        typeof payload.brief !== 'string' || !payload.brief.trim() || payload.brief.length > 300 ||
        !Array.isArray(payload.sources) || payload.sources.length > 12 ||
        payload.sources.some(s => !s || typeof s !== 'object' || Object.keys(s).length !== 2)) return fail();
    const sources = reelSelection(payload.sources);
    if (sources.length !== payload.sources.length || sources.length < 3) return fail();
    const story = validateStories([payload.story], sources.length)[0];
    if (story.audioSource !== undefined) return fail();
    const {ffmpegPath} = await getMediaToolsStatus(this.ffmpegPath);
    if (!ffmpegPath) return fail();
    const rows = await Promise.all(sources.map(s=>locate(s.folderId,s.assetId)));
    const duration = storyDuration(story, rows);
    if (!duration || duration.total > duration.max) return fail();
    const images: string[] = [];
    for (const shot of story.shots) {
      const row = rows[shot.source];
      if (row.mediaKind !== 'video' || !row.duration || shotWarning(shot, row.duration)) return fail();
      const file = await resolveMediaLocation(row.root, row.relativePath);
      const before = await lstat(file);
      const hash = createHash('sha256');
      for await (const chunk of createReadStream(file, {signal})) hash.update(chunk);
      if (hash.digest('hex') !== row.sha256 || before.size !== row.sizeBytes) return fail();
      const length = shot.seconds ?? Math.min(row.duration, {quick:2.4, normal:4, slow:6}[story.pace]);
      const middle = shot.offset === undefined ? row.duration / 2 : shot.offset + length / 2;
      const image = await runAnalysisTool(ffmpegPath, ['-v','error','-ss',String(middle),'-i',file,
        '-frames:v','1','-vf','scale=384:384:force_original_aspect_ratio=decrease','-f','image2pipe','-vcodec','mjpeg','-'],signal);
      const after = await lstat(file);
      if (!image.length || before.size !== after.size || before.mtimeMs !== after.mtimeMs) return fail();
      images.push(image.toString('base64'));
    }
    return proposeLocalStory(images,payload.brief,duration.total,signal);
  }

  async saveDraft(profile: string, library: string, payload: unknown, locate: FolderStudio['location']) {
    const fail = () => { throw Error('پیش‌نویس معتبر نیست.'); };
    if (!payload || typeof payload !== 'object' || Array.isArray(payload) ||
        Object.keys(payload).length !== 3 || !('sources' in payload) || !('stories' in payload) ||
        !('messages' in payload) || !Array.isArray(payload.sources) ||
        payload.sources.some(s => !s || typeof s !== 'object' || Object.keys(s).length !== 2 ||
          !Object.hasOwn(s, 'assetId') || !Object.hasOwn(s, 'folderId'))) return fail();
    if (payload.sources.length > 12 || !Array.isArray(payload.messages)) return fail();
    const sources = reelSelection(payload.sources);
    if (sources.length !== payload.sources.length) return fail();
    const stories = validateStories(payload.stories, sources.length);
    const messages = localMessages(payload.messages, stories.length);
    const inputs = await Promise.all(sources.map(async source => {
      const row = await locate(source.folderId, source.assetId);
      return {source, bytes: row.sizeBytes, sha256: row.sha256};
    }));
    const manifest = {schema: 1, library, project: {id: this.owner}, inputs, stories, messages};
    await this.recoverLocal(manifest, locate, true);
    const data = JSON.stringify(manifest);
    if (Buffer.byteLength(data) > 256 * 1024) return fail();
    const digest = createHash('sha256').update(data).digest('hex');
    const dir = await this.draftFolder(profile, library);
    const target = path.join(dir, digest + '.json');
    const exists = await lstat(target).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    });
    if (!exists) {
      const partial = path.join(dir, `.${digest}.${randomUUID()}.tmp`);
      const handle = await open(partial, 'wx', 0o600);
      try {
        await handle.writeFile(data);
        await handle.sync();
      } finally {
        await handle.close();
      }
      await assertNoReparsePath(partial);
      if (await this.readDraft(partial, digest) !== data) return fail();
      await publishPartial(partial, target);
    }
    if (await this.readDraft(target, digest) !== data) return fail();
    return digest;
  }

  private async readDraft(file: string, digest: string) {
    await assertNoReparsePath(file);
    const info = await lstat(file);
    if (!info.isFile() || info.nlink !== 1 || info.size > 256 * 1024) throw Error('پروندهٔ پیش‌نویس معتبر نیست.');
    const bytes = await readFile(file);
    if (createHash('sha256').update(bytes).digest('hex') !== digest) throw Error('پیش‌نویس تغییر کرده است.');
    return bytes.toString('utf8');
  }

  async listDrafts(profile: string, library: string) {
    const dir = await this.draftFolder(profile, library);
    const entries = await readdir(dir);
    if (entries.length > 4096) throw Error('تعداد پرونده‌های پیش‌نویس بیش از حد مجاز است.');
    const drafts = [];
    for (const name of entries) {
      if (!/^[a-f0-9]{64}\.json$/.test(name)) continue;
      const file = path.join(dir, name);
      const id = name.slice(0, 64);
      const info = await lstat(file);
      if (!info.isFile() || info.nlink !== 1) continue;
      drafts.push({id, createdAt: info.birthtimeMs});
    }
    drafts.sort((a,b) => b.createdAt - a.createdAt);
    const result = [];
    let unreadable = 0;
    for (const draft of drafts.slice(0, 12)) {
      try {
        const data = await this.readDraft(path.join(dir, draft.id + '.json'), draft.id);
        const manifest = JSON.parse(data);
        if (manifest.schema !== 1 || manifest.library !== library || manifest.project?.id !== this.owner ||
            !Array.isArray(manifest.inputs)) throw Error('پروژه مطابقت ندارد.');
        const stories = validateStories(manifest.stories, manifest.inputs.length);
        result.push({...draft, title: stories[0].title, count: stories.length});
      } catch {
        unreadable++;
      }
    }
    return {drafts: result, unreadable};
  }

  async loadDraft(profile: string, library: string, id: unknown, locate: FolderStudio['location']) {
    if (typeof id !== 'string' || !/^[a-f0-9]{64}$/.test(id)) throw Error('شناسهٔ پیش‌نویس معتبر نیست.');
    const dir = await this.draftFolder(profile, library);
    const manifest = JSON.parse(await this.readDraft(path.join(dir, id + '.json'), id));
    if (manifest.schema !== 1 || manifest.library !== library) throw Error('کتابخانه مطابقت ندارد.');
    return this.recoverLocal(manifest, locate, true);
  }

  // Recover a submitted draft only through the current project's catalog.
  async reopenStory(id: unknown, locate: FolderStudio['location']) {
    const dir = await this.directory(id);
    const manifest = JSON.parse(await readFile(path.join(dir, 'input.json'), 'utf8'));
    if (manifest.revision) {
      const { plan } = await this.storyReview(id,0);
      if (manifest.stories?.length !== 1 || !plan.spec || plan.cuts.length !== plan.spec.shots?.length)
        throw Error('بازبینی به این روایت تعلق ندارد.');
      return this.recoverLocal({...manifest,revision:undefined,stories:[plan.spec]},locate,false);
    }
    return this.recoverLocal(manifest, locate, false);
  }

  private async recoverLocal(manifest: Record<string, any>, locate: FolderStudio['location'], snapshot: boolean) {
    const fail = () => { throw Error('پیش‌نویس این دسته یا منبع آن قابل بازیابی نیست.'); };
    if (manifest.chatgptModel || manifest.revision || manifest.project?.id !== this.owner ||
        !Array.isArray(manifest.inputs) || manifest.inputs.length > 12) return fail();
    const sources = reelSelection(manifest.inputs.map((input: { source: ReelSource }) => input.source));
    if (sources.length !== manifest.inputs.length) return fail();
    const stories = validateStories(manifest.stories, sources.length);
    const files: FolderMedia[] = [];
    for (const [i, source] of sources.entries()) {
      const row = await locate(source.folderId, source.assetId);
      const input = manifest.inputs[i];
      if (row.mediaKind !== 'video' || input.sha256 !== row.sha256 || input.bytes !== row.sizeBytes ||
          !/^[a-f0-9]{64}$/.test(row.sha256)) return fail();
      const file = await resolveMediaLocation(row.root, row.relativePath);
      if (row.assetId !== source.assetId || (!snapshot && file !== input.file) ||
          (await lstat(file)).size !== row.sizeBytes) return fail();
      const hash = createHash('sha256');
      for await (const chunk of createReadStream(file)) hash.update(chunk);
      if (hash.digest('hex') !== row.sha256) return fail();
      files.push({ ...source, fileName: path.basename(file), duration: row.duration, sizeBytes: row.sizeBytes,
        mediaKind: 'video', availability: 'online' as const, modifiedMs: row.modifiedMs, captureMs: row.captureMs,
        folderName: '', mediaHealth: 'unknown', relativePath: null, labels: [], favorite: false,
        externalSourceName: null, externalSourceId: null });
    }
    if (snapshot && stories.some(story => story.shots.some(shot => shotWarning(shot, files[shot.source].duration))))
      return fail();
    return { files, stories, messages: localMessages(manifest.messages, stories.length) };
  }

  async resolveProject(id: unknown, index: unknown, action: unknown) {
    const item = await this.item(id,index);
    const row = item.batch.items[item.index];
    const fail = () => { throw Error('پروژه یا خروجی داوینچی هنوز آماده نیست یا تغییر کرده است.'); };
    if (row.state !== 'resolve-ready' || row.engine !== 'local-story' || !row.fusion ||
        !row.resolveFrames || !Number.isInteger(row.resolveFrames) || row.resolveFrames > 4500) return fail();
    const folder = path.join(item.dir,'deliverable-'+String(item.index+1).padStart(2,'0'));
    const verify = async (name: string) => {
      const file = path.join(folder,name);
      await assertNoReparsePath(file);
      const info = await lstat(file);
      if (!info.isFile() || info.nlink !== 1 || !info.size) return fail();
      return file;
    };
    const script = await verify('Build.lua');
    if ((await lstat(script)).size > 128*1024 ||
        createHash('sha256').update(await readFile(script)).digest('hex') !== row.resolveScriptHash) return fail();
    const story = await verify('story.json');
    if ((await lstat(story)).size > 4*1024*1024) return fail();
    const bytes = await readFile(story);
    if (createHash('sha256').update(bytes).digest('hex') !== row.storyHash) return fail();
    const { review, plan } = await this.storyReview(id,index);
    if (review.hash !== row.storyHash || !review.fusion || review.frames !== row.resolveFrames) return fail();
    const aspect = plan.spec.aspect ?? 'portrait';
    const sizes: Record<string, [number, number]> = {portrait:[1080,1920],landscape:[1920,1080],square:[1080,1080]};
    if (typeof aspect !== 'string' || !Object.hasOwn(sizes,aspect)) return fail();
    const [width,height] = sizes[aspect];
    if (row.resolveAssetsHash) await verifyResolveAssets(folder,row.resolveAssetsHash,aspect,review.frames);
    if (action === 'copy') return 'dofile(' + JSON.stringify(script.replaceAll('\\','/')) + ')';
    if (action !== 'verify') return fail();
    const project = await verify('Project.drp');
    const file = await verify('Resolve.mp4');
    const header = Buffer.alloc(4);
    const handle = await open(project,'r');
    try { await handle.read(header); } finally { await handle.close(); }
    if (!header.equals(Buffer.from([80,75,3,4]))) return fail();
    const media = await probeMediaFile(file,this.ffmpegPath);
    if (!media.streams.some(s=>s.type==='video' && s.width===width && s.height===height) ||
        !media.streams.some(s=>s.type==='audio') || media.durationSeconds === null ||
        Math.abs(media.durationSeconds-row.resolveFrames/25) > 0.09) return fail();
    const {ffmpegPath} = await getMediaToolsStatus(this.ffmpegPath);
    if (!ffmpegPath) return fail();
    await runAnalysisTool(ffmpegPath,['-v','error','-xerror','-i',file,'-map','0:v:0','-map','0:a:0','-f','null','-'],
      AbortSignal.timeout(180_000));
    const digest = async (asset: string) => {
      const hash = createHash('sha256');
      for await (const chunk of createReadStream(asset)) hash.update(chunk);
      return hash.digest('hex');
    };
    const receipt = JSON.stringify({
      schema: 1, batch: item.batch.id, index: item.index, storyHash: review.hash,
      preset: 'amber-' + aspect, frames: review.frames, fps: 25,
      ...(row.resolveAssetsHash ? {assets:{file:'resolve-assets.json',sha256:row.resolveAssetsHash}} : {}),
      project: {file:'Project.drp', sha256:await digest(project)},
      video: {file:'Resolve.mp4', sha256:await digest(file)},
    }, null, 2);
    const target = path.join(folder, 'verified.json');
    try {
      await writeFile(target, receipt, {flag:'wx'});
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      await verify('verified.json');
      if ((await lstat(target)).size > 4096 || await readFile(target,'utf8') !== receipt) return fail();
    }
    return folder;
  }

  async exportResolveVersion(id: unknown, index: unknown, preset: unknown, active: () => boolean) {
    const sizes = { square:[1080,1080], landscape:[1920,1080], vertical:[720,1280] } as const;
    if (typeof preset !== 'string' || !Object.hasOwn(sizes,preset)) throw Error('قاب خروجی معتبر نیست.');
    const [width,height] = sizes[preset as keyof typeof sizes];
    const folder = await this.resolveProject(id,index,'verify');
    if (!active()) throw Error('کتابخانه تغییر کرد.');
    const source = path.join(folder,'Resolve.mp4');
    const dest = path.join(folder,preset+'-'+width+'x'+height+'.mp4');
    const temp = path.join(folder,randomUUID()+'.partial.mp4');
    const {ffmpegPath} = await getMediaToolsStatus(this.ffmpegPath);
    if (!ffmpegPath) throw Error('ابزار خروجی آماده نیست.');
    const original = await probeMediaFile(source,this.ffmpegPath);
    if (await lstat(dest).catch(error=>{
      if (error.code !== 'ENOENT') throw error;
      return null;
    })) throw Error('این نسخه قبلاً ساخته شده است. پوشهٔ خروجی را باز کن.');
    const scale = `scale=${width}:${height}:force_original_aspect_ratio=decrease`;
    const filter = `${scale},pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1`;
    try {
      await runAnalysisTool(ffmpegPath,['-v','error','-n','-i',source,'-map','0:v:0','-map','0:a:0',
      '-vf',filter,'-c:v','libx264','-pix_fmt','yuv420p','-crf','19','-preset','fast','-c:a','copy',
      '-movflags','+faststart',temp],AbortSignal.timeout(300_000));
      const result = await probeMediaFile(temp,this.ffmpegPath);
      if (!result.streams.some(s=>s.type==='video' && s.width===width && s.height===height) ||
          !result.streams.some(s=>s.type==='audio') || result.durationSeconds === null || original.durationSeconds===null ||
          Math.abs(result.durationSeconds-original.durationSeconds)>.09) throw Error('خروجی قابل تأیید نیست.');
      await runAnalysisTool(ffmpegPath,['-v','error','-xerror','-i',temp,'-map','0:v:0','-map','0:a:0','-f','null','-'],
        AbortSignal.timeout(180_000));
      if (!active()) throw Error('کتابخانه تغییر کرد.');
      await publishPartial(temp,dest);
    } catch (error) {
      await unlink(temp).catch(()=>{});
      throw error;
    }
    return dest;
  }

  async deliveryFolder(payload: unknown) {
    if (!payload || typeof payload !== 'object' || Object.keys(payload).length !== 2 ||
        !('id' in payload) || !('index' in payload)) throw Error('شناسهٔ خروجی معتبر نیست.');
    const {dir, index, batch} = await this.item(payload.id, payload.index);
    if (!['delivered','resolve-ready'].includes(batch.items[index].state) || batch.items[index].engine !== 'local-story')
      throw Error('خروجی نهایی آماده نیست.');
    const folder = path.join(dir, 'deliverable-' + String(index + 1).padStart(2, '0'));
    const file = path.join(folder, batch.items[index].state === 'resolve-ready' ? 'Build.lua' : 'reel.mp4');
    await assertNoReparsePath(file);
    const info = await lstat(file);
    if (!info.isFile() || info.nlink !== 1 || !info.size) throw Error('ویدیوی نهایی در دسترس نیست.');
    return folder;
  }

  async preview(id: unknown, index: unknown, style?: unknown) {
    const item = await this.item(id, index);
    if (!['preview-ready', 'finalizing', 'resolve-ready', 'delivered'].includes(item.batch.items[item.index].state)) {
      throw new Error('پیش‌نمایش آماده نیست.');
    }
    const variant = style === undefined || style === 'clean' ? style : reelCaptionStyle(style);
    if (variant !== undefined && (variant === 'default' || item.batch.items[item.index].captionComparisons?.[variant]?.state !== 'ready')) {
      throw new Error('نسخهٔ مقایسه هنوز آماده نیست.');
    }
    const suffix = variant ? `-caption-${variant}` : '';
    const file = path.join(item.dir, `preview-${String(item.index + 1).padStart(2, '0')}${suffix}.mp4`);
    await assertNoReparsePath(file);
    if (!(await lstat(file)).isFile()) throw new Error('پیش‌نمایش پیدا نشد.');
    return file;
  }

  async reviewVersion(id: unknown, index: unknown, style?: unknown) {
    const file = await this.preview(id, index, style);
    const { dir, batch, index: position } = await this.item(id, index);
    const row = batch.items[position];
    const fail = () => { throw Error('پیش‌نمایش تغییر کرده است. دوباره آن را باز کن.'); };
    if ((await lstat(file)).nlink !== 1) return fail();
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(file)) hash.update(chunk);
    const previewHash = hash.digest('hex');
    const number = String(position + 1).padStart(2, '0');
    const project = path.join(dir, 'project-' + number + '.json');
    await assertNoReparsePath(project);
    const info = await lstat(project);
    if (!info.isFile() || info.nlink !== 1 || info.size > 4 * 1024 * 1024) return fail();
    const bytes = await readFile(project);
    const projectHash = createHash('sha256').update(bytes).digest('hex');
    const plan = JSON.parse(bytes.toString('utf8'));
    const variant = style === 'clean' ? style : style === undefined ? undefined : reelCaptionStyle(style);
    if (variant === 'default') return fail();
    if (variant) {
      if (row.captionComparisons?.[variant]?.renderHash !== previewHash) return fail();
    } else if (plan.previewHash !== previewHash ||
        (row.engine === 'local-story' && (plan.kind !== 'story-v1' || row.storyHash !== projectHash))) return fail();
    const manifest = await readFile(path.join(dir, 'input.json'));
    const version = createHash('sha256').update(previewHash).update(projectHash).update(manifest)
      .update(JSON.stringify([id, index, variant, variant && row.captionComparisons?.[variant]?.snapshotHash]))
      .digest('hex');
    return { file, version, previewHash, destination: path.join(dir, 'deliverable-' + number + (variant ? '-caption-' + variant : '')) };
  }

  async compareCaptions(id: unknown, index: unknown, style: unknown) {
    const variant = style === 'clean' ? style : reelCaptionStyle(style);
    const item = await this.item(id, index);
    const row = item.batch.items[item.index];
    if (variant === 'default' || row.engine !== undefined ||
        !['preview-ready', 'delivered'].includes(row.state)) throw new Error('مقایسهٔ زیرنویس این ویدیو در دسترس نیست.');
    await this.launch(await this.runtime(), item.dir, undefined, item.batch.id,
      'caption-comparison', String(item.index + 1), variant);
  }

  async approve(id: unknown, index: unknown, style?: unknown, hash?: unknown, version?: string,
    stillActive: () => boolean = () => true) {
    if (version && (await this.reviewVersion(id, index, style)).version !== version)
      throw Error('نسخهٔ تأییدشده تغییر کرده است. پیش‌نمایش را دوباره باز کن.');
    const item = await this.item(id, index);
    if (style !== undefined) {
      const key = style === 'clean' ? style : reelCaptionStyle(style);
      const row = item.batch.items[item.index];
      const entry = key === 'default' ? undefined : row.captionComparisons?.[key];
      if (key === 'default' || !['preview-ready', 'delivered'].includes(row.state) || row.engine !== undefined
          || entry?.state !== 'ready' || !entry.snapshotHash || typeof hash !== 'string'
          || !/^[a-f0-9]{64}$/.test(hash) || hash !== entry.renderHash
          || entry.exportState === 'delivered' || entry.exportState === 'finalizing') {
        throw new Error('نسخهٔ انتخابی آمادهٔ تأیید نیست.');
      }
      await this.preview(id, index, key);
      const runtime = await this.runtime();
      if (!stillActive()) throw Error('پیش‌نمایش دیگر فعال نیست.');
      return this.launch(runtime, item.dir, undefined, item.batch.id,
        'export-comparison', String(item.index + 1), key, hash);
    }
    const row = item.batch.items[item.index];
    if (row.fusion && row.hasSpeech && !row.reviewed) throw Error('ابتدا زیرنویس را بازبینی کن.');
    if (item.batch.items[item.index].state !== 'preview-ready') throw new Error('پیش‌نمایش آمادهٔ تأیید نیست.');
    const runtime = await this.runtime();
    if (!stillActive()) throw Error('پیش‌نمایش دیگر فعال نیست.');
    await this.launch(runtime, item.dir, undefined, item.batch.id, String(item.index + 1));
  }

  private async storyReview(id: unknown, index: unknown) {
    const item = await this.item(id, index);
    const row = item.batch.items[item.index];
    const fail = () => { throw Error('متن یا زمان‌بندی این پیش‌نمایش قابل تأیید نیست.'); };
    if (row.engine !== 'local-story' || !['preview-ready', 'delivered', 'resolve-ready'].includes(row.state)) return fail();
    const file = path.join(item.dir, 'project-' + String(item.index + 1).padStart(2, '0') + '.json');
    await assertNoReparsePath(file);
    const details = await lstat(file);
    if (!details.isFile() || details.nlink !== 1 || details.size > 4 * 1024 * 1024) return fail();
    const bytes = await readFile(file);
    const hash = createHash('sha256').update(bytes).digest('hex');
    if (!('storyHash' in row) || hash !== row.storyHash) return fail();
    const { kind, plan } = JSON.parse(bytes.toString('utf8'));
    if (kind !== 'story-v1' || !Array.isArray(plan?.cuts) || !plan.cuts.length || plan.cuts.length > (plan.spec?.fusion ? maxFusionShots : 12) ||
        !plan.spec || (plan.spec.speech && !plan.speech)) return fail();
    if (typeof plan.spec.title !== 'string' || plan.spec.title.length > 90 || !plan.spec.title.trim() ||
        (!plan.spec.speech && plan.speech !== undefined)) return fail();
    const cues: SpeechReview['cues'] = [];
    let offset = 0;
    for (const [i, cut] of plan.cuts.entries()) {
      if (!Number.isInteger(cut.frames) || cut.frames < 38 || cut.frames > 375) return fail();
      for (const [start, end, text] of plan.speech?.[i] ?? []) {
        if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 ||
            start >= end || end > cut.frames * 40 || typeof text !== 'string') return fail();
        cues.push({ startMs: offset + start, endMs: offset + end, text });
      }
      if (plan.spec.audioSource === undefined) offset += cut.frames * 40;
    }
    if ((plan.spec.speech && !cues.length) || cues.length > 1024) return fail();
    const review: SpeechReview = {
      fusion:plan.spec.fusion, clicks:plan.spec.clicks, covers:plan.spec.covers, coverDesign:plan.spec.coverDesign,
      hash, cues, frames: plan.spec.audioSource === undefined ? offset / 40 : plan.cuts[0].frames, title: plan.spec.title, presentation: presentation(plan.spec),
      style: plan.spec.speech ? plan.spec.style ?? 'standard' : undefined,
    };
    return { review, plan, dir: item.dir };
  }

  private async reviewNotes(dir: string, index: unknown, review: SpeechReview, note?: unknown) {
    const folder = path.join(dir, 'notes-' + index + '-' + review.hash);
    const check = (value: unknown): ReviewNote => {
      if (!value || typeof value !== 'object' || Object.keys(value).length !== 2 ||
          !('frame' in value) || !('text' in value) || typeof value.frame !== 'number' ||
          !Number.isInteger(value.frame) || value.frame < 0 || value.frame >= review.frames ||
          typeof value.text !== 'string' || !value.text.trim() || value.text.length > 400 ||
          /[\x00-\x1f\u202a-\u202e]/.test(value.text)) throw Error('زمان یا متن نظر معتبر نیست.');
      return {frame:value.frame, text:value.text.trim()};
    };
    await assertNoReparsePath(folder).catch(error=>{
      if (error.code !== 'ENOENT') throw error;
    });
    const files = await readdir(folder).catch(error=>{
      if (error.code !== 'ENOENT') throw error;
      return [];
    });
    if (files.length > 100) throw Error('تعداد نظرها از حد مجاز بیشتر است.');
    const notes: ReviewNote[] = [];
    if (files.length) await assertNoReparsePath(folder);
    for (const file of files.sort()) {
      if (!/^\d{3}\.json$/.test(file)) continue;
      const target = path.join(folder,file);
      await assertNoReparsePath(target);
      const info = await lstat(target);
      if (!info.isFile() || info.nlink !== 1 || info.size > 4096) throw Error('فایل نظر معتبر نیست.');
      notes.push(check(JSON.parse(await readFile(target,'utf8'))));
    }
    if (note !== undefined) {
      const item = check(note);
      if (notes.length >= 100) throw Error('حداکثر ۱۰۰ نظر برای هر نسخه مجاز است.');
      if (notes.some(n=>n.frame===item.frame && n.text===item.text)) return notes;
      await mkdir(folder,{recursive:true});
      await assertNoReparsePath(folder);
      const temp = path.join(folder,'.cutora-note.partial-'+randomUUID());
      await writeFile(temp,JSON.stringify(item),{flag:'wx'});
      await publishPartial(temp,path.join(folder,String(notes.length).padStart(3,'0')+'.json'));
      notes.push(item);
    }
    return notes;
  }

  async saveReviewNote(id: unknown, index: unknown, hash: unknown, note: unknown) {
    const {review,dir} = await this.storyReview(id,index);
    if (review.hash !== hash || !note) throw Error('نسخهٔ پیش‌نمایش تغییر کرده است.');
    return this.reviewNotes(dir,index,review,note);
  }

  async readStorySpeech(id: unknown, index: unknown): Promise<SpeechReview> {
    const {review,dir} = await this.storyReview(id, index);
    return {...review, notes:await this.reviewNotes(dir,index,review)};
  }

  async reviseStorySpeech(id: unknown, index: unknown, hash: unknown, texts: unknown, style?: unknown, edits?: unknown): Promise<ReelBatch> {
    const { review, plan, dir } = await this.storyReview(id, index);
    if (style!==undefined) {
      if (!plan.spec.speech || (review.fusion && style === 'clean') || !storyStyles.some(value=>value===style)) throw Error('سبک زیرنویس معتبر نیست.');
      plan.spec.style=style;
    }
    if (hash !== review.hash || !Array.isArray(texts)) throw Error('پیش‌نمایش تغییر کرده است.');
    const timed = review.fusion && review.cues.length > 0 && typeof texts[0] === 'object';
    if (timed) {
      if (texts.length > 240) throw Error('تعداد زیرنویس‌ها زیاد است.');
      let last = 0;
      plan.speech = {};
      for (const cue of texts) {
        if (!cue || Object.keys(cue).length !== 3 || !Number.isInteger(cue.startMs) || !Number.isInteger(cue.endMs) ||
            cue.startMs < last || cue.endMs - cue.startMs < 160 || cue.endMs > review.frames*40 ||
            typeof cue.text !== 'string' || !cue.text.trim() || cue.text.length > 80 ||
            /[{}<>\\\x00-\x1f\u202a-\u202e]/.test(cue.text)) throw Error('زمان یا متن زیرنویس معتبر نیست.');
        let offset = 0;
        const index = plan.cuts.findIndex((cut: {frames:number}) => {
          if (cue.startMs < offset + cut.frames * 40) return true;
          offset += cut.frames * 40;
          return false;
        });
        if (!plan.cuts[index]?.audio || cue.endMs > offset + plan.cuts[index].frames*40)
          throw Error('هر عبارت باید داخل یک نمای دارای صدا باشد.');
        (plan.speech[index] ??= []).push([cue.startMs-offset, cue.endMs-offset, cue.text.trim()]);
        last = cue.endMs;
      }
    } else if (texts.length !== review.cues.length ||
        !review.cues.every((_, i) => typeof texts[i] === 'string' && texts[i].trim() &&
          texts[i].length <= 80 && !/[{}<>\\\x00-\x1f]/.test(texts[i])))
      throw Error('متن معتبر نیست یا پیش‌نمایش تغییر کرده است.');
    const file = path.join(dir, 'input.json');
    await assertNoReparsePath(file);
    const original = JSON.parse(await readFile(file, 'utf8'));
    if (original.id !== id || original.chatgptModel || !Array.isArray(original.inputs) ||
        original.project?.id !== this.owner)
      throw Error('پروژهٔ مبدأ قابل تأیید نیست.');
    let n = 0;
    for (let i = 0; !timed && i < plan.cuts.length; i++) {
      for (const cue of plan.speech?.[i] ?? []) cue[2] = texts[n++].trim();
    }
    if (edits !== undefined) {
      if (!edits || typeof edits !== 'object' || Array.isArray(edits) ||
          Object.keys(edits).some(k=>!['grade','captionPosition','social','title','coverDesign','clicks'].includes(k)))
        throw Error('فقط تغییر ظاهر مجاز است.');
      const updated = {...plan.spec,...edits};
      if (typeof updated.title !== 'string' || !updated.title.trim() || updated.title.length > 90 ||
          /[\x00-\x1f]/.test(updated.title) || (updated.social && updated.social.coverFrame >= review.frames))
        throw Error('عنوان یا فریم کاور معتبر نیست.');
      if (updated.coverDesign !== undefined && (!plan.spec.covers || !Number.isInteger(updated.coverDesign) ||
          updated.coverDesign < 0 || updated.coverDesign > 2)) throw Error('طرح کاور معتبر نیست.');
      if ('clicks' in edits) {
        if (!review.fusion || !Array.isArray(updated.clicks) || updated.clicks.length > 64 ||
            updated.clicks.some((frame: number,i: number)=>!Number.isInteger(frame) || frame < 0 ||
              frame > review.frames-5 || (i && frame < updated.clicks[i-1]+5)))
          throw Error('زمان افکت صوتی معتبر نیست.');
        plan.spec.clicks = updated.clicks;
      }
      Object.assign(plan.spec, presentation(updated), { title: updated.title,coverDesign:updated.coverDesign });
    }
    if (!review.cues.length && edits === undefined) throw Error('تغییری برای بازبینی ثبت نشده است.');
    const messages = localMessages(original.messages, original.stories?.length ?? 0)
      .filter(message => message.story === index).map(message => ({ ...message, story: 0 }));
    const runtime = await this.runtime();
    const next = randomUUID();
    const target = this.batch(next);
    await mkdir(target);
    const batch: ReelBatch = { id: next, canReopen:true, items: [{ name: plan.spec.title + ' · بازبینی',
      state: 'queued', engine: 'local-story', modelRequests: 0 }] };
    await writeFile(path.join(target, 'input.json'), JSON.stringify({
      schema: 1, id: next, project: original.project, inputs: original.inputs, stories: [plan.spec], messages,
      revision: { parent: id, hash, cuts: plan.cuts, speech: plan.speech },
    }), { flag: 'wx' });
    await writeFile(path.join(target, 'status.json'), JSON.stringify(batch), { flag: 'wx' });
    try {
      await this.launch(runtime, target, undefined, next);
    } catch (error) {
      batch.items[0].state = 'failed';
      await writeFile(path.join(target, 'status.json'), JSON.stringify(batch));
      throw error;
    }
    return batch;
  }

  async enqueue(payload: unknown, locate: FolderStudio['location'],
    authorize?: (names: string[]) => Promise<{ model: string; token: string }>, style?: unknown, drafts?: unknown, history?: unknown): Promise<ReelBatch> {
    const selection = reelSelection(payload);
    const stories = drafts === undefined ? undefined : validateStories(drafts, selection.length);
    if (stories && (authorize || selection.length !== (payload as unknown[]).length)) throw Error('روایت محلی به فایل‌های مجزا نیاز دارد.');
    const messages = history === undefined ? undefined : localMessages(history, stories?.length ?? 0);
    const captionStyle = reelCaptionStyle(style);
    const runtime = await this.runtime();
    if (stories?.some(story => story.speechEngine === 'tinyasr-fa') && !(await this.tinyAsrInstalled()))
      throw Error('فایل‌های TinyASR در دسترس نیستند. مدل را نصب کن یا Whisper را انتخاب کن.');
    const inputs = [];
    const hashes = new Set<string>();
    for (const source of selection) {
      const location = await locate(source.folderId, source.assetId);
      if (location.mediaKind !== 'video') throw new Error('ریل فکتوری فقط ویدیو را می‌پذیرد.');
      if (hashes.has(location.sha256)) {
        if (stories) throw Error('دو فایل محتوای یکسان دارند. برای روایت از نماهای متفاوت استفاده کن.');
        continue;
      }
      const file = await resolveMediaLocation(location.root, location.relativePath);
      hashes.add(location.sha256);
      inputs.push({ ...(stories ? { source } : {}), file, sha256: location.sha256, bytes: location.sizeBytes, name: path.basename(file) });
    }
    if (authorize) {
      const code = (await readFile(runtime.worker, 'utf8')).replace(/\r\n/g, '\n');
      if (createHash('sha256').update(code).digest('hex') !==
          'b4f8145b30a7870476a67a1eac8748ff20a520b0cdd9cb1360f64a1980fd9943') {
        throw new Error('نسخهٔ پردازشگر با اتصال ChatGPT سازگار نیست. پردازشگر کاتورا را به‌روز کنید.');
      }
    }
    const owner = this.owner;
    const limit = process.env.CUTORA_PROJECT_ATTEMPTS;
    if (!/^[a-z0-9_-]{1,64}$/.test(owner) ||
        (limit !== undefined && !/^(?:0|[1-9]\d{0,5}|1000000)$/.test(limit))) {
      throw new Error('شناسه یا سقف تلاش پروژه معتبر نیست.');
    }
    const project = { id: owner, cap: limit === undefined ? null : Number(limit) };
    const access = await authorize?.(inputs.map(item => item.name));
    const id = randomUUID();
    const dir = this.batch(id);
    const parent = path.dirname(dir);
    await assertNoReparsePath(this.root);
    await mkdir(parent, { recursive: true });
    await assertNoReparsePath(parent);
    await mkdir(dir);
    await writeFile(path.join(dir, 'input.json'), JSON.stringify({ schema: 1, id, project, inputs, stories, messages, chatgptModel: access?.model, captionStyle }), { flag: 'wx' });
    const batch: ReelBatch = { id, canReopen: stories ? true : undefined, chatgptModel: access?.model, captionStyle, items: stories
      ? stories.map(({title}) => ({ name: title, state: 'queued', engine: 'local-story', modelRequests: 0 }))
      : inputs.map(({ name }) => ({ name, state: 'queued', modelRequests: 0 })) };
    await writeFile(path.join(dir, 'status.json'), JSON.stringify(batch), { flag: 'wx' });
    try {
      await this.launch(runtime, dir, access && JSON.stringify({ ...access, hashes: [...hashes] }), id);
    } catch (error) {
      await writeFile(path.join(dir, 'status.json'), JSON.stringify({
        id, captionStyle, chatgptModel: access?.model, items: batch.items.map(({ name }) => ({ name, state: 'failed' })),
      }));
      throw error;
    }
    return batch;
  }

  private async launch(runtime: Awaited<ReturnType<ReelFactory['runtime']>>, dir: string, credentials: string | undefined, ...args: string[]) {
    const logPath = path.join(dir, 'worker.log');
    const log = await open(logPath, 'ax').catch(async (error: NodeJS.ErrnoException) => {
      if (error.code !== 'EEXIST') throw error;
      await assertNoReparsePath(logPath);
      return open(logPath, 'a');
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const child = spawn(runtime.python, ['-X', 'utf8', '-u', runtime.worker, ...args], {
          cwd: this.root,
          detached: true,
          windowsHide: true,
          stdio: [credentials ? 'pipe' : 'ignore', log.fd, log.fd],
          env: {
            ...process.env,
            CUTORA_REEL_ROOT: this.root,
            PATH: [path.isAbsolute(this.ffmpegPath) ? path.dirname(this.ffmpegPath) : '', process.env.PATH]
              .filter(Boolean).join(path.delimiter),
          },
        });
        child.once('error', reject);
        child.stdin?.once('error', reject);
        child.once('spawn', () => {
          child.unref();
          if (credentials && child.stdin) child.stdin.end(credentials + '\n', resolve);
          else resolve();
        });
      });
    } finally {
      await log.close();
    }
  }
}
