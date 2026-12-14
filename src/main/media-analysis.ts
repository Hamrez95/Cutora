import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import type { MediaAnalysis } from '../shared/analysis';
import type { StudioProgress } from '../shared/studio';
import type { CatalogPort } from './importer';
import { getMediaToolsStatus, probeMediaFile } from './media-tools';
import { resolveMediaLocation } from './media-location';
import { assertLocalVisionModel, describeLocalFrames } from './local-vision';

export function runAnalysisTool(exe: string, args: string[], signal: AbortSignal, line?: (line: string) => void): Promise<Buffer> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const child = spawn(exe, ['-nostdin', ...args], { windowsHide: true, signal, stdio: ['ignore', 'pipe', 'pipe'] });
    const chunks: Buffer[] = []; let size = 0; let tail = ''; let failure: Error | null = null;
    const timer = setTimeout(() => { failure = new Error('بررسی خیلی طول کشید؛ بازهٔ کوتاه‌تری انتخاب کن.'); child.kill(); }, 15 * 60_000);
    child.stdout.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > 8_000_000) { failure = new Error('خروجی بررسی بیش از حد بزرگ است.'); child.kill(); return; }
      chunks.push(chunk);
    });
    child.stderr.on('data', (chunk: Buffer) => {
      tail += chunk.toString(); const rows = tail.split(/\r?\n/); tail = rows.pop()!.slice(-4096);
      for (const row of rows) line?.(row);
    });
    child.once('error', error => { clearTimeout(timer); reject(error); });
    child.once('close', code => {
      clearTimeout(timer); line?.(tail);
      if (failure) reject(failure);
      else if (signal.aborted) reject(new Error('بررسی متوقف شد.'));
      else if (code !== 0) reject(new Error('FFmpeg نتوانست فایل را بررسی کند؛ اصل فایل تغییری نکرد.'));
      else resolve(Buffer.concat(chunks));
    });
  });
}
export function buildSampleTimes(duration: number, cuts: number[]): number[] {
  const count = Math.min(12, Math.max(1, Math.ceil(duration / 5)));
  const times = Array.from({ length: count }, (_, i) => Math.min(duration - .01, (i + .5) * duration / count));
  for (const t of cuts.slice(0, 6)) if (!times.some(s => Math.abs(s - t) < .6)) times.push(Math.min(duration - .01, t + .25));
  return [...new Set(times.map(t => Math.max(0, Math.round(t * 1000) / 1000)))].sort((a,b)=>a-b).slice(0,18);
}
export class MediaAnalysisService {
  private controller: AbortController | null = null;
  private activeId: string | null = null;
  constructor(private catalog: CatalogPort, private probe: () => string | null, private emit: (p: StudioProgress) => void) {}
  get busy() { return this.controller !== null; }
  cancel(id?: string) { if (!id || id === this.activeId) this.controller?.abort(); }
  async analyze(row: { assetId: string; root: string; relativePath: string; sha256: string; mediaKind: string }, model: string | null): Promise<MediaAnalysis> {
    if (this.busy) throw new Error('یک بررسی در حال انجام است؛ صبر کن یا متوقفش کن.');
    if (!['video', 'image'].includes(row.mediaKind)) throw new Error('این بررسی برای ویدئو و تصویر است.');
    const control = new AbortController(); this.controller = control;
    const id = randomUUID(); this.activeId=id; let last: StudioProgress = { id, kind: 'analysis', title: 'بررسی محلی فیلم', phase: 'verifying', bytesDone: 0, totalBytes: null, filesDone: 0, filesTotal: null };
    const journal = (state: string) => this.catalog.request('studio', { action: 'operation-save', id, kind: 'analysis', state, body: last });
    const report = (message: string, done = 0, total: number | null = null) => { last = { ...last, message, filesDone: done, filesTotal: total }; this.emit(last); };
    try {
      await journal('pending'); report('اول هویت فایل را بررسی می‌کنم…');
      const file = await resolveMediaLocation(row.root, row.relativePath); const before = await stat(file);
      const hash = createHash('sha256');
      for await (const chunk of createReadStream(file, { signal: control.signal })) hash.update(chunk as Buffer);
      if (hash.digest('hex') !== row.sha256) throw new Error('فایل با نسخهٔ ثبت‌شده فرق دارد؛ کتابخانه را دوباره بخوان.');
      const tools = await getMediaToolsStatus(this.probe()); if (!tools.ffmpegPath) throw new Error('FFmpeg آماده نیست.');
      const probe = await probeMediaFile(file, this.probe()); control.signal.throwIfAborted();
      const duration = row.mediaKind === 'image' ? 1 : probe.durationSeconds;
      if (!duration || duration <= 0 || duration > 4 * 3600) throw new Error('مدت فایل باید مشخص و کمتر از چهار ساعت باشد.');
      if (model) await assertLocalVisionModel(model, control.signal);
      const cuts: number[] = [];
      if (row.mediaKind === 'video') {
        report('مرز نماها را با نمونه‌برداری نیم‌ثانیه‌ای پیدا می‌کنم…');
        await runAnalysisTool(tools.ffmpegPath, ['-hide_banner', '-loglevel', 'info', '-threads', '2', '-i', file, '-an', '-vf', "fps=2,scale=320:-2,select='gt(scene,0.28)',showinfo", '-f', 'null', '-'], control.signal, line => {
          const t = /pts_time:([\d.]+)/.exec(line);
          if (t && +t[1] > .2 && +t[1] < duration && cuts.length < 500 && (!cuts.length || +t[1] - cuts.at(-1)! >= .5)) { cuts.push(+t[1]); report(`${cuts.length} تغییر نما پیدا شد؛ بررسی ادامه دارد…`); }
        });
      }
      const times = buildSampleTimes(duration, cuts); const samples: MediaAnalysis['samples'] = [];
      for (const seconds of times) {
        report(model ? 'چند فریم شاهد را با مدل محلی می‌بینم…' : 'پیش‌نمایش لحظه‌ها را می‌سازم…', samples.length, times.length);
        const image = await runAnalysisTool(tools.ffmpegPath, ['-hide_banner', '-loglevel', 'error', ...(row.mediaKind === 'video' ? ['-ss', String(seconds)] : []), '-threads', '2', '-i', file, '-frames:v', '1', '-vf', 'scale=512:512:force_original_aspect_ratio=decrease', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-'], control.signal);
        if (!image.length || image.length > 1_000_000) throw new Error('ساخت فریم شاهد انجام نشد.');
        const description = model ? await describeLocalFrames(model, [image.toString('base64')], control.signal) : { description: '', tags: [] };
        samples.push({ seconds, thumbnail: 'data:image/jpeg;base64,' + image.toString('base64'), ...description });
      }
      control.signal.throwIfAborted(); const after = await stat(file);
      if (before.size !== after.size || before.mtimeMs !== after.mtimeMs) throw new Error('فایل هنگام بررسی تغییر کرد؛ نتیجه ذخیره نشد.');
      const result: MediaAnalysis = { schema: 1, assetId: row.assetId, sourceHash: row.sha256, createdAt: new Date().toISOString(), duration, engine: 'ffmpeg-scenes-v1', model, sampleInterval: .5, cuts, samples, transcript: null };
      const saved = await this.catalog.request<MediaAnalysis>('studio', { action: 'analysis-save', value: result });
      last = { ...last, phase: 'completed', filesDone: times.length, filesTotal: times.length, message: 'بررسی ذخیره شد؛ تگ‌های پیشنهادی خودکار اعمال نمی‌شوند.' }; await journal('completed'); this.emit(last); return saved;
    } catch (error) {
      last = { ...last, phase: control.signal.aborted ? 'cancelled' : 'failed', message: control.signal.aborted ? 'بررسی متوقف شد؛ نتیجهٔ قبلی حفظ شد.' : error instanceof Error ? error.message : 'بررسی انجام نشد.' };
      await journal(last.phase).catch(() => undefined); this.emit(last); throw new Error(last.message);
    } finally { this.controller = null; this.activeId=null; }
  }
}
