import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { link, lstat, open, readdir, realpath, statfs, unlink } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import type { CatalogPort } from './importer';
import { assertNoReparsePath } from './library';
import { resolveMediaLocation } from './media-location';
import { probeMediaFile } from './media-tools';
import { validateSeparateStorage } from './backup';
import type {
  FolderColor,
  FolderLibrary,
  FolderMedia,
  FolderQuery,
  FolderTransferPlan,
  StudioProgress,
} from '../shared/studio';

interface Location {
  assetId: string;
  root: string;
  relativePath: string;
  sha256: string;
  sizeBytes: number;
  mediaKind: string;
  modifiedMs: number;
  captureMs: number | null;
  duration: number | null;
}
interface PlannedFile extends Location {
  destinationName: string;
  done?: boolean;
  released?: boolean;
}
interface Plan extends FolderTransferPlan {
  files: PlannedFile[];
  retainedRoot?: string;
}
const extensions: Record<string, string> = Object.fromEntries([
  ...['mp4', 'mov', 'mkv', 'webm', 'avi', 'mxf', 'mts'].map((e) => [`.${e}`, 'video']),
  ...['jpg', 'jpeg', 'png', 'heic', 'dng', 'tif', 'tiff'].map((e) => [`.${e}`, 'image']),
  ...['wav', 'mp3', 'm4a', 'aac', 'flac', 'ogg'].map((e) => [`.${e}`, 'audio']),
  ...['lrv', 'thm', 'srt', 'xmp', 'xml', 'json'].map((e) => [`.${e}`, 'companion']),
]);
export function validateFileName(name: unknown): string {
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    name !== name.trim() ||
    name.length > 180 ||
    /[<>:"/\\|?*\u0000-\u001f]/u.test(name) ||
    /[. ]$/.test(name) ||
    /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name) ||
    name === '.' ||
    name === '..'
  )
    throw new Error('اسم فایل معتبر نیست؛ از حروف، عدد و خط تیره استفاده کن.');
  return name;
}
// Publish only an app-created, verified partial. Never use this for renaming originals:
// that workflow keeps both names until the catalog transaction has committed.
export async function publishPartial(temp: string, destination: string) {
  const parent = path.dirname(temp);
  if (!path.isAbsolute(temp) || parent !== path.dirname(destination) ||
      !/^\.cutora-.+\.partial-[a-f0-9-]{36}$/i.test(path.basename(temp)))
    throw new Error('مسیر فایل موقت معتبر نیست.');
  try {
    await link(temp, destination);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (process.platform !== 'win32' || !code || !['EPERM', 'ENOTSUP', 'ENOSYS'].includes(code)) throw error;
    const windows = process.env.SystemRoot;
    if (!windows || !path.isAbsolute(windows)) throw error;
    await assertNoReparsePath(temp);
    // Two-argument File.Move fails if the destination appeared in the meantime.
    // Pass paths as data, including any shell metacharacters in external names.
    const shell = path.join(windows, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    await promisify(execFile)(shell, ['-NoProfile', '-NonInteractive', '-Command',
      "$ErrorActionPreference='Stop'; [IO.File]::Move($env:CUTORA_PARTIAL, $env:CUTORA_TARGET)"],
    { windowsHide: true, timeout: 30000, env: { ...process.env, CUTORA_PARTIAL: temp, CUTORA_TARGET: destination } });
    return;
  }
  await unlink(temp);
}

export async function folderHash(
  file: string,
  signal?: AbortSignal,
  tick?: (n: number) => void,
): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file, { signal })) {
    hash.update(chunk as Buffer);
    tick?.((chunk as Buffer).length);
  }
  return hash.digest('hex');
}
function within(root: string, file: string) {
  const r = path.relative(root, file);
  return !r || (r !== '..' && !r.startsWith(`..${path.sep}`) && !path.isAbsolute(r));
}
export async function validateFolderRoot(candidate: string): Promise<string> {
  await assertNoReparsePath(candidate);
  const root = await realpath(candidate);
  const s = await lstat(root);
  if (!s.isDirectory() || root === path.parse(root).root)
    throw new Error('یک پوشهٔ مشخص انتخاب کن، نه خود درایو.');
  return root;
}

export class FolderStudio {
  private controllers = new Map<string, AbortController>();
  private progress = new Map<string, StudioProgress>();
  private writeBusy = false;
  constructor(
    private catalog: CatalogPort,
    private ffprobe: () => string | null,
    private report: (p: StudioProgress) => void,
  ) {}
  get busy() {
    return this.writeBusy || this.controllers.size > 0;
  }
  stop() {
    for (const controller of this.controllers.values()) controller.abort();
  }
  async waitUntilIdle() {
    while (this.busy) await new Promise((resolve) => setTimeout(resolve, 40));
  }
  private request<T>(action: string, p: Record<string, unknown> = {}) {
    return this.catalog.request<T>('studio', { action, ...p });
  }
  async folders() {
    await this.request('sync-originals');
    return this.request<FolderLibrary[]>('folders');
  }
  async jobs() {
    const plans = await this.request<Plan[]>('operations');
    const trash = await this.request<Array<{ id: string; state: string; relativePath: string }>>('trash-operations');
    return [
      ...trash.map(op => ({ id: op.id, title: 'حذف فایل', phase: (op.state === 'completed' ? 'completed' : 'needs-review') as StudioProgress['phase'], bytesDone: 0, totalBytes: null, filesDone: op.state === 'completed' ? 1 : 0, filesTotal: 1, message: op.state === 'completed' ? 'فایل به سطل زبالهٔ ویندوز رفت.' : 'نتیجهٔ حذف نیاز به بررسی دارد؛ مسیر فایل و سطل زباله را بررسی کن. عملیات خودکار تکرار نمی‌شود.' })),
      ...this.progress.values(),
      ...plans
        .filter((p) => !this.progress.has(p.id))
        .map((p) => ({
          kind: 'transfer' as const,
          canResume: ['planned', 'cancelled', 'failed', 'copying'].includes(p.state),
          canRelease: p.mode === 'move' && ['awaiting-release', 'releasing'].includes(p.state),
          id: p.id,
          title: p.mode === 'move' ? 'انتقال ویدئوها' : 'کپی ویدئوها',
          phase: (p.state === 'completed'
            ? 'completed'
            : 'needs-review') as StudioProgress['phase'],
          bytesDone: p.files.filter((f) => f.done).reduce((n, f) => n + f.sizeBytes, 0),
          totalBytes: p.totalBytes,
          filesDone: p.files.filter((f) => f.done).length,
          filesTotal: p.count,
          message:
            p.state === 'awaiting-release'
              ? 'کپی سالم است؛ برداشتن مبدأ منتظر بکاپ جدا و تأیید توست.'
              : 'این کار ثبت شده؛ نتیجه را بررسی یا دوباره ادامه بده.',
        })),
    ];
  }
  private emit(p: StudioProgress) {
    this.progress.set(p.id, p);
    this.report(p);
  }
  private async save(plan: Plan) {
    await this.request('operation-save', {
      id: plan.id,
      kind: 'transfer',
      state: plan.state,
      body: plan,
    });
  }
  async create(name: unknown, color: unknown, rootPath: string) {
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      name.trim().length > 64 ||
      /[\u0000-\u001f]/.test(name) ||
      !['lavender', 'mint', 'peach'].includes(String(color))
    )
      throw new Error('اسم یا رنگ کتابخانه معتبر نیست.');
    const root = await validateFolderRoot(rootPath);
    for (const folder of await this.folders())
      if (within(folder.root, root) || within(root, folder.root))
        throw new Error('این پوشه یا یکی از پوشه‌های داخلش قبلاً کتابخانه شده.');
    return this.request<FolderLibrary>('create-folder', {
      name: name.trim(),
      color: color as FolderColor,
      root,
    });
  }
  async location(folderId: string | null, assetId: string): Promise<Location> {
    const row = await this.request<Location | undefined>('location', { folderId, assetId });
    if (!row) throw new Error('ویدئو در این کتابخانه پیدا نشد.');
    return row;
  }
  async update(folderId: string, name: unknown, color: unknown, rootPath?: unknown): Promise<boolean> {
    if (this.busy) throw new Error('اول صبر کن کپی یا بررسی فعلی تموم بشه.');
    this.writeBusy = true;
    try {
      if (typeof name !== 'string' || !name.trim() || name.trim().length > 64 || /[\u0000-\u001f]/.test(name) || !['lavender','mint','peach'].includes(String(color)))
        throw new Error('اسم یا رنگ کتابخانه معتبر نیست.');
      const folder = await this.request<FolderLibrary | undefined>('folder', {id:folderId});
      if (!folder) throw new Error('کتابخانه پیدا نشد.');
      let root=folder.root;
      if (rootPath !== undefined) {
        if (typeof rootPath !== 'string' || rootPath.length>4096 || !path.isAbsolute(rootPath)) throw new Error('آدرس کامل یک پوشه را وارد کن.');
        try {root=await validateFolderRoot(rootPath);} catch {throw new Error('این پوشه در دسترس نیست یا مسیرش معتبر نیست؛ یک پوشهٔ موجود و قابل دسترسی انتخاب کن.');}
      }
      const changed=path.resolve(root).toLowerCase()!==path.resolve(folder.root).toLowerCase();
      if(changed) for(const other of await this.folders()) {
        if(other.id!==folderId&&(within(other.root,root)||within(root,other.root))) throw new Error('این پوشه یا یکی از پوشه‌های داخلش قبلاً کتابخانه شده.');
      }
      await this.request('update-folder',{id:folderId,name:name.trim(),color,root:changed?root:folder.root});
      if(changed) await this.beginScan(folderId);
      return changed;
    } finally {this.writeBusy=false;}
  }
  async list(query: FolderQuery) {
    if (
      !query ||
      typeof query.search !== 'string' ||
      query.search.length > 120 ||
      !Number.isInteger(query.offset) ||
      query.offset < 0 ||
      !Number.isInteger(query.limit) ||
      query.limit < 1 ||
      query.limit > 100 ||
      (query.folderId !== undefined && typeof query.folderId !== 'string') ||
      (query.tags !== undefined && (!Array.isArray(query.tags) || query.tags.length > 12 ||
        query.tags.some(t => typeof t !== 'string' || !t.length || t.length > 64))) ||
      (query.tag !== undefined && (typeof query.tag !== 'string' || query.tag.length > 64)) ||
      (query.date && !/^\d{4}-\d{2}-\d{2}$/.test(query.date)) ||
      [query.fromTime, query.toTime].some((v) => v && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v))
    )
      throw new Error('فیلترها معتبر نیستند.');
    const page = await this.request<{
      items: FolderMedia[];
      total: number;
      offset: number;
      limit: number;
    }>('files', { query });
    const folders = await this.folders();
    for (const item of page.items) {
      const f = folders.find((f) => f.id === item.folderId);
      try {
        if (!f) throw new Error();
        await resolveMediaLocation(f.root, item.relativePath!);
        item.availability = 'online';
      } catch {
        item.availability = 'offline';
      }
    }
    return page;
  }
  async scan(folderId: string) {
    if (this.busy) throw new Error('اول صبر کن کار فعلی تموم بشه.');
    this.writeBusy = true;
    try {
      return await this.beginScan(folderId);
    } finally {
      this.writeBusy = false;
    }
  }
  private async beginScan(folderId: string) {
    const folder = await this.request<FolderLibrary>('folder', { id: folderId });
    if (!folder) throw new Error('کتابخانه پیدا نشد.');
    const root = await validateFolderRoot(folder.root);
    const id = randomUUID();
    const control = new AbortController();
    const p: StudioProgress = {
      kind: 'scan',
      id,
      title: `خواندن ${folder.name}`,
      phase: 'scanning',
      bytesDone: 0,
      totalBytes: null,
      filesDone: 0,
      filesTotal: null,
    };
    await this.request('folder-state', { id: folderId, state: 'scanning' });
    this.controllers.set(id, control);
    this.emit(p);
    void (async () => {
      try {
        const files: string[] = [];
        const visit = async (relative: string, depth: number): Promise<void> => {
          if (depth > 32) throw new Error('پوشه‌ها بیش از حد تو‌در‌تو هستند.');
          for (const entry of await readdir(path.join(root, relative), { withFileTypes: true })) {
            control.signal.throwIfAborted();
            if (entry.isSymbolicLink() || entry.name.startsWith('.cutora-')) continue;
            const rel = path.join(relative, entry.name);
            if (entry.isDirectory()) {
              await assertNoReparsePath(path.join(root, rel));
              await visit(rel, depth + 1);
            } else if (entry.isFile() && extensions[path.extname(rel).toLowerCase()])
              files.push(rel);
            if (files.length > 100000)
              throw new Error(
                'تعداد فایل‌ها بیشتر از ظرفیت این نوبته؛ یک پوشهٔ کوچک‌تر انتخاب کن.',
              );
          }
        };
        await visit('', 0);
        p.filesTotal = files.length;
        p.totalBytes = 0;
        for (const file of files) {
          control.signal.throwIfAborted();
          p.totalBytes += (await lstat(path.join(root, file))).size;
        }
        this.emit({ ...p });
        for (let i = 0; i < files.length; i++) {
          const relativePath = files[i];
          const file = await resolveMediaLocation(root, relativePath);
          const before = await lstat(file);
          let last = 0;
          const sha256 = await folderHash(file, control.signal, (n) => {
            p.bytesDone += n;
            if (Date.now() - last > 100) {
              last = Date.now();
              this.emit({ ...p });
            }
          });
          const after = await lstat(file);
          if (
            before.size !== after.size ||
            before.mtimeMs !== after.mtimeMs ||
            before.ino !== after.ino
          )
            throw new Error('یک فایل موقع خواندن تغییر کرد؛ دوباره بررسی کن.');
          let captureMs: number | null = null;
          let duration: number | null = null;
          if (['video', 'audio'].includes(extensions[path.extname(file).toLowerCase()])) {
            try {
              const m = await probeMediaFile(file, this.ffprobe());
              captureMs = m.recordedAtMs ?? null;
              duration = m.durationSeconds;
            } catch {
              /* unavailable metadata stays explicitly unknown */
            }
          }
          await this.request('register-file', {
            folderId,
            relativePath,
            sha256,
            sizeBytes: before.size,
            modifiedMs: before.mtimeMs,
            captureMs,
            duration,
            mediaKind: extensions[path.extname(file).toLowerCase()],
          });
          p.filesDone++;
          this.emit({ ...p });
        }
        await this.request('folder-state', { id: folderId, state: 'ready' });
        this.emit({
          ...p,
          phase: 'completed',
          message: 'ویدئوها خوانده شدند؛ فایل‌ها سر جاشون موندن.',
        });
      } catch (e) {
        await this.request('folder-state', { id: folderId, state: 'needs-review' });
        this.emit({
          ...p,
          phase: control.signal.aborted ? 'cancelled' : 'failed',
          message: e instanceof Error ? e.message : String(e),
        });
      } finally {
        this.controllers.delete(id);
      }
    })();
  }
  cancel(id: string) {
    this.controllers.get(id)?.abort();
  }
  async previewCamera(sourcePath: string, destinationId: string) {
    if (this.busy) throw new Error('اول کار فعلی رو تموم کن.');
    this.writeBusy = true;
    const id = randomUUID();
    const controller = new AbortController();
    this.controllers.set(id, controller);
    const progress: StudioProgress = {
      id,
      kind: 'scan',
      title: 'بررسی فیلم‌های دوربین',
      phase: 'scanning',
      bytesDone: 0,
      totalBytes: null,
      filesDone: 0,
      filesTotal: null,
    };
    this.emit({ ...progress });
    try {
      const source = await validateFolderRoot(sourcePath);
      const target = (await this.folders()).find((f) => f.id === destinationId);
      if (!target) throw new Error('کتابخانهٔ مقصد رو انتخاب کن.');
      const destination = await validateFolderRoot(target.root);
      if (within(source, destination) || within(destination, source))
        throw new Error('پوشهٔ دوربین و مقصد باید جدا باشن.');
      const paths: string[] = [];
      const visit = async (dir: string, depth: number): Promise<void> => {
        if (depth > 32) throw new Error('پوشه‌ها بیش از حد تو‌در‌تو هستند.');
        for (const e of await readdir(dir, { withFileTypes: true })) {
          controller.signal.throwIfAborted();
          if (e.isSymbolicLink() || e.name.startsWith('.cutora-')) continue;
          const file = path.join(dir, e.name);
          await assertNoReparsePath(file);
          if (e.isDirectory()) await visit(file, depth + 1);
          else if (e.isFile()) paths.push(file);
          if (paths.length > 5000)
            throw new Error('برای هر ورود، یک پوشه با حداکثر ۵۰۰۰ فایل انتخاب کن.');
        }
      };
      await visit(source, 0);
      progress.filesTotal = paths.length;
      progress.totalBytes = 0;
      for (const p of paths) progress.totalBytes += (await lstat(p)).size;
      this.emit({ ...progress });
      if (!paths.length) throw new Error('این پوشه خالیه؛ پوشهٔ فیلم‌ها رو انتخاب کن.');
      const files: PlannedFile[] = [];
      const names = new Set<string>();
      for (const file of paths) {
        const before = await lstat(file);
        let last = 0;
        const sha256 = await folderHash(file, controller.signal, (n) => {
          progress.bytesDone += n;
          if (Date.now() - last > 120) {
            last = Date.now();
            this.emit({ ...progress });
          }
        });
        const after = await lstat(file);
        if (before.size !== after.size || before.mtimeMs !== after.mtimeMs)
          throw new Error('فایل دوربین موقع بررسی تغییر کرد.');
        let name = path.basename(file);
        if (names.has(name.toLowerCase()))
          name = `${path.parse(name).name}-${sha256.slice(0, 10)}-${files.length}${path.extname(name)}`;
        names.add(name.toLowerCase());
        validateFileName(name);
        const dest = path.join(destination, name);
        try {
          await assertNoReparsePath(dest);
          if ((await folderHash(dest, controller.signal)) !== sha256)
            throw new Error(
              `اسم ${name} در مقصد هست ولی محتوایش فرق داره؛ از پوشهٔ تازه استفاده کن.`,
            );
        } catch (e) {
          if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
        }
        const mediaKind = extensions[path.extname(file).toLowerCase()] || 'unknown';
        let captureMs: number | null = null;
        let duration: number | null = null;
        if (['video', 'audio'].includes(mediaKind)) {
          try {
            const m = await probeMediaFile(file, this.ffprobe());
            captureMs = m.recordedAtMs ?? null;
            duration = m.durationSeconds;
          } catch {}
        }
        files.push({
          assetId: randomUUID(),
          root: source,
          relativePath: path.relative(source, file),
          sha256,
          sizeBytes: before.size,
          modifiedMs: before.mtimeMs,
          mediaKind,
          captureMs,
          duration,
          destinationName: name,
        });
        progress.filesDone++;
        this.emit({ ...progress });
      }
      const disk = await statfs(destination, { bigint: true });
      if (Number(disk.bavail * disk.bsize) < progress.totalBytes + 64 * 1024 * 1024)
        throw new Error('فضای کافی برای این ورود نداریم.');
      const plan: Plan = {
        id: randomUUID(),
        count: files.length,
        totalBytes: progress.totalBytes,
        destination,
        mode: 'copy',
        sourceFolderId: null,
        destinationFolderId: destinationId,
        state: 'planned',
        files,
      };
      await this.save(plan);
      this.emit({
        ...progress,
        phase: 'completed',
        message: 'بررسی تموم شد؛ برای شروع کپی تأیید کن.',
      });
      return plan;
    } catch (e) {
      this.emit({
        ...progress,
        phase: controller.signal.aborted ? 'cancelled' : 'failed',
        message: e instanceof Error ? e.message : String(e),
      });
      throw e;
    } finally {
      this.controllers.delete(id);
      this.writeBusy = false;
    }
  }
  async trash(folderId: string, assetId: string, confirm: (file: string) => Promise<boolean>, trashItem: (file: string) => Promise<void>): Promise<boolean> {
    if (this.busy) throw new Error('اول صبر کن کپی یا بررسی فعلی تموم بشه.');
    this.writeBusy = true;
    let operation: Record<string, unknown> | undefined;
    let id: string | undefined;
    try {
      const row = await this.location(folderId, assetId);
      await validateFolderRoot(row.root);
      const file = await resolveMediaLocation(row.root, row.relativePath);
      const before = await lstat(file);
      if (!await confirm(file)) return false;
      const current = await resolveMediaLocation(row.root, row.relativePath);
      const after = await lstat(current);
      if (current !== file || before.dev !== after.dev || before.ino !== after.ino || before.size !== after.size || before.mtimeMs !== after.mtimeMs)
        throw new Error('فایل هنگام تأیید تغییر کرده؛ دوباره بررسی کن.');
      id = randomUUID();
      operation = { id, folderId, assetId, root: row.root, relativePath: row.relativePath, state: 'pending' };
      await this.request('operation-save', { id, kind: 'trash', state: 'pending', body: operation });
      await trashItem(file); // OS Recycle Bin only; never fall back to permanent unlink.
      try { await lstat(file); throw new Error('فایل هنوز در مسیر قبلی است؛ نتیجهٔ حذف نیاز به بررسی دارد.'); }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
      await this.request('trash-complete', { ...operation, body: { ...operation, state: 'completed' } });
      return true;
    } catch (error) {
      if (id && operation) await this.request('operation-save', { id, kind: 'trash', state: 'needs-review', body: { ...operation, state: 'needs-review' } }).catch(() => undefined);
      throw error;
    } finally { this.writeBusy = false; }
  }
  async rename(folderId: string, assetId: string, newName: unknown) {
    if (this.busy) throw new Error('بعد از تمام شدن کپی یا بررسی، اسم رو عوض کن.');
    const name = validateFileName(newName);
    this.writeBusy = true;
    try {
      const row = await this.location(folderId, assetId);
      const canonicalRoot = await validateFolderRoot(row.root);
      const source = await resolveMediaLocation(row.root, row.relativePath);
      if (path.extname(name).toLowerCase() !== path.extname(source).toLowerCase())
        throw new Error('پسوند فایل رو نگه دار؛ فقط اسمش رو عوض کن.');
      if (path.basename(source) === name) return;
      const dest = path.join(path.dirname(source), name);
      if (dest.toLowerCase() === source.toLowerCase())
        throw new Error('برای تغییر حروف کوچک و بزرگ، اول یک اسم متفاوت انتخاب کن.');
      await assertNoReparsePath(path.dirname(dest));
      const before = await lstat(source);
      if ((await folderHash(source)) !== row.sha256)
        throw new Error('فایل از زمان ثبت تغییر کرده؛ اول دوباره بخونش.');
      const id = randomUUID();
      const body = {
        id,
        folderId,
        assetId,
        oldPath: row.relativePath,
        newPath: path.relative(canonicalRoot, dest),
        sha256: row.sha256,
        sourceDev: before.dev,
        sourceIno: before.ino,
      };
      await this.request('operation-save', { id, kind: 'rename', state: 'pending', body });
      // Hard-link is exclusive: it cannot replace an existing file. Original remains until catalog commit.
      await link(source, dest);
      await this.request('path-update', body);
      const current = await lstat(source);
      if (
        current.ino !== before.ino ||
        current.dev !== before.dev ||
        current.mtimeMs !== before.mtimeMs
      )
        throw new Error('فایل تغییر کرد؛ هر دو نام نگه داشته شدند تا بررسی کنی.');
      await unlink(source);
      await this.request('operation-save', {
        id,
        kind: 'rename',
        state: 'completed',
        body: { ...body, state: 'completed' },
      });
    } finally {
      this.writeBusy = false;
    }
  }
  async preview(
    sourceFolderId: string | null,
    destinationFolderId: string | null,
    assetIds: string[],
    mode: 'copy' | 'move' | 'export',
    exportRoot?: string,
  ) {
    if (this.busy) throw new Error('اول کار فعلی رو تموم کن.');
    if (
      !Array.isArray(assetIds) ||
      !assetIds.length ||
      assetIds.length > 5000 ||
      assetIds.some((id) => typeof id !== 'string' || !/^[a-f0-9-]{36}$/i.test(id)) ||
      !['copy', 'move', 'export'].includes(mode)
    )
      throw new Error('انتخاب ویدئوها معتبر نیست.');
    if (mode === 'move' && !sourceFolderId)
      throw new Error('برای انتقال، اول وارد کتابخانهٔ مبدأ شو.');
    const folders = await this.folders();
    const target = folders.find((f) => f.id === destinationFolderId);
    const destination = await validateFolderRoot(
      mode === 'export' ? exportRoot! : (target?.root ?? ''),
    );
    const files: PlannedFile[] = [];
    const names = new Set<string>();
    for (const assetId of new Set(assetIds)) {
      const row = await this.location(sourceFolderId, assetId);
      if (within(row.root, destination) || within(destination, row.root))
        throw new Error('مبدأ و مقصد باید دو پوشهٔ جدا باشن.');
      const file = await resolveMediaLocation(row.root, row.relativePath);
      const details = await lstat(file);
      if (details.size !== row.sizeBytes)
        throw new Error('اندازهٔ فایل تغییر کرده؛ دوباره کتابخانه رو بخون.');
      const base = path.basename(file);
      let destinationName = base;
      if (names.has(base.toLowerCase()))
        destinationName = `${path.parse(base).name}-${row.sha256.slice(0, 10)}${path.extname(base)}`;
      names.add(destinationName.toLowerCase());
      const dest = path.join(destination, destinationName);
      try {
        await assertNoReparsePath(dest);
        if ((await folderHash(dest)) !== row.sha256)
          throw new Error(`فایل هم‌نام متفاوت در مقصد هست: ${destinationName}`);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
      }
      files.push({ ...row, destinationName });
    }
    const totalBytes = files.reduce((n, f) => n + f.sizeBytes, 0);
    const disk = await statfs(destination, { bigint: true });
    if (Number(disk.bavail * disk.bsize) < totalBytes + 64 * 1024 * 1024)
      throw new Error('فضای مقصد کافی نیست؛ پوشهٔ دیگری انتخاب کن.');
    const plan: Plan = {
      id: randomUUID(),
      count: files.length,
      totalBytes,
      destination,
      mode,
      sourceFolderId,
      destinationFolderId,
      state: 'planned',
      files,
    };
    await this.save(plan);
    return plan;
  }
  async run(id: string) {
    if (this.busy) throw new Error('یک کپی در حال انجامه؛ بعدش این یکی رو ادامه بده.');
    this.writeBusy = true;
    try {
      return await this.beginRun(id);
    } finally {
      this.writeBusy = false;
    }
  }
  private async beginRun(id: string) {
    const plan = await this.request<Plan>('operation', { id });
    if (
      !plan?.files ||
      !['planned', 'failed', 'cancelled', 'copying', 'awaiting-release'].includes(plan.state)
    )
      throw new Error('این کار قابل ادامه نیست.');
    const root = await validateFolderRoot(plan.destination);
    if (root !== plan.destination) throw new Error('مسیر مقصد تغییر کرده.');
    const control = new AbortController();
    const p: StudioProgress = {
      kind: 'transfer',
      id,
      title: plan.mode === 'move' ? 'انتقال ویدئوها' : 'کپی ویدئوها',
      phase: 'copying',
      bytesDone: 0,
      totalBytes: plan.totalBytes,
      filesDone: 0,
      filesTotal: plan.count,
    };
    plan.state = 'copying';
    await this.save(plan);
    this.controllers.set(id, control);
    this.emit({ ...p });
    void (async () => {
      try {
        for (const file of plan.files) {
          control.signal.throwIfAborted();
          const source = await resolveMediaLocation(file.root, file.relativePath);
          const before = await lstat(source);
          const destination = path.join(root, file.destinationName);
          await assertNoReparsePath(root);
          let reused = false;
          try {
            await assertNoReparsePath(destination);
            reused = (await folderHash(destination, control.signal)) === file.sha256;
            if (!reused) throw new Error('فایل هم‌نام مقصد فرق کرده؛ چیزی بازنویسی نشد.');
          } catch (e) {
            if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
          }
          if (!reused) {
            if ((await folderHash(source, control.signal)) !== file.sha256)
              throw new Error('فایل مبدأ تغییر کرده؛ کپی متوقف شد.');
            const temporary = path.join(root, `.cutora-${id}-${file.assetId}.partial`);
            // A previous incomplete copy is deliberately retained; a new unique file avoids guessing ownership.
            const temp = `${temporary}-${randomUUID()}`;
            let last = 0;
            await pipeline(
              createReadStream(source),
              new Transform({
                transform: (chunk: Buffer, _encoding, callback) => {
                  p.bytesDone += chunk.length;
                  if (Date.now() - last > 100) {
                    last = Date.now();
                    this.emit({ ...p, phase: 'copying' });
                  }
                  callback(null, chunk);
                },
              }),
              createWriteStream(temp, { flags: 'wx' }),
              { signal: control.signal },
            );
            const handle = await open(temp, 'r+');
            try {
              await handle.sync();
            } finally {
              await handle.close();
            }
            this.emit({ ...p, phase: 'verifying' });
            if ((await folderHash(temp, control.signal)) !== file.sha256)
              throw new Error('کپی سالم نبود؛ فایل مبدأ حفظ شد.');
            const after = await lstat(source);
            if (
              before.size !== after.size ||
              before.mtimeMs !== after.mtimeMs ||
              before.ino !== after.ino
            )
              throw new Error('فایل مبدأ حین کپی تغییر کرد.');
            await assertNoReparsePath(root);
            await publishPartial(temp, destination);
          } else p.bytesDone += file.sizeBytes;
          if (plan.destinationFolderId)
            await this.request('register-file', {
              folderId: plan.destinationFolderId,
              relativePath: file.destinationName,
              sha256: file.sha256,
              sizeBytes: file.sizeBytes,
              modifiedMs: file.modifiedMs,
              captureMs: file.captureMs,
              duration: file.duration,
              mediaKind: file.mediaKind,
            });
          file.done = true;
          await this.save(plan);
          p.filesDone++;
          this.emit({ ...p, phase: 'copying' });
        }
        plan.state = plan.mode === 'move' ? 'awaiting-release' : 'completed';
        await this.save(plan);
        this.emit({
          ...p,
          canRelease: plan.mode === 'move',
          phase: plan.mode === 'move' ? 'needs-review' : 'completed',
          message:
            plan.mode === 'move'
              ? 'کپی مقصد سالمه. برای برداشتن فایل‌های مبدأ، بکاپ جدا و تأیید نهایی لازمه.'
              : 'کپی تموم شد و سالم بودن فایل‌ها بررسی شد.',
        });
      } catch (e) {
        plan.state = control.signal.aborted ? 'cancelled' : 'failed';
        await this.save(plan);
        this.emit({
          ...p,
          canResume: true,
          phase: plan.state as 'cancelled' | 'failed',
          message: e instanceof Error ? e.message : String(e),
        });
      } finally {
        this.controllers.delete(id);
      }
    })();
  }
  async checkRelease(id: string, retainedRoot: string, locked = false) {
    if (!locked && this.busy) throw new Error('اول کار در حال انجام رو تموم کن.');
    const plan = await this.request<Plan>('operation', { id });
    if (
      !plan ||
      plan.mode !== 'move' ||
      !['awaiting-release', 'releasing'].includes(plan.state) ||
      !plan.sourceFolderId ||
      !plan.files.every((f) => f.done)
    )
      throw new Error('این انتقال هنوز آمادهٔ برداشتن مبدأ نیست.');
    const retained = await validateFolderRoot(retainedRoot);
    for (const file of plan.files)
      if (within(file.root, retained) || within(retained, file.root))
        throw new Error('پوشهٔ مبدأ خودش بکاپ جدا نیست؛ یک نسخهٔ مستقل بیرون از مبدأ انتخاب کن.');
    await validateSeparateStorage(plan.destination, retained);
    for (const file of plan.files) {
      const destination = await resolveMediaLocation(plan.destination, file.destinationName);
      const backup = await resolveMediaLocation(retained, file.destinationName);
      if (
        (await folderHash(destination)) !== file.sha256 ||
        (await folderHash(backup)) !== file.sha256
      )
        throw new Error(
          `کپی مقصد یا بکاپ جدا برای ${file.destinationName} سالم نیست؛ مبدأ حفظ شد.`,
        );
    }
    return plan;
  }
  async release(id: string, retainedRoot: string) {
    if (this.busy) throw new Error('اول کار فعلی رو تموم کن.');
    this.writeBusy = true;
    try {
      const plan = await this.checkRelease(id, retainedRoot, true);
      plan.state = 'releasing';
      plan.retainedRoot = retainedRoot;
      await this.save(plan);
      for (const file of plan.files) {
        if (file.released) continue;
        const original = path.resolve(file.root, file.relativePath);
        let exists = true;
        try {
          await resolveMediaLocation(file.root, file.relativePath);
        } catch (e) {
          if ((e as NodeJS.ErrnoException).code === 'ENOENT') exists = false;
          else throw e;
        }
        if (exists) {
          const details = await lstat(original);
          if ((await folderHash(original)) !== file.sha256)
            throw new Error('فایل مبدأ عوض شده؛ چیزی برداشته نشد.');
          const now = await lstat(original);
          if (now.ino !== details.ino || now.dev !== details.dev || now.mtimeMs !== details.mtimeMs)
            throw new Error('فایل حین بررسی عوض شد؛ مبدأ حفظ شد.');
          await assertNoReparsePath(original);
          await unlink(original);
        }
        await this.request('file-release', {
          folderId: plan.sourceFolderId,
          assetId: file.assetId,
          relativePath: file.relativePath,
          root: file.root,
        });
        file.released = true;
        await this.save(plan);
      }
      plan.state = 'completed';
      await this.save(plan);
      this.emit({
        id,
        title: 'انتقال ویدئوها',
        phase: 'completed',
        bytesDone: plan.totalBytes,
        totalBytes: plan.totalBytes,
        filesDone: plan.count,
        filesTotal: plan.count,
        message: 'انتقال کامل شد؛ نسخهٔ مقصد و بکاپ جدا حفظ شدن.',
      });
    } finally {
      this.writeBusy = false;
    }
  }
  async recoverRenames() {
    const operations = await this.request<
      Array<{
        id: string;
        folderId: string;
        assetId: string;
        oldPath: string;
        newPath: string;
        sha256: string;
        sourceDev: number;
        sourceIno: number;
      }>
    >('pending-renames');
    for (const op of operations) {
      const folder = await this.request<FolderLibrary>('folder', { id: op.folderId });
      if (!folder) continue;
      try {
        const next = await resolveMediaLocation(folder.root, op.newPath);
        if ((await folderHash(next)) !== op.sha256) continue;
        let old: string | null = null;
        try {
          old = await resolveMediaLocation(folder.root, op.oldPath);
        } catch (e) {
          if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
        }
        if (old) {
          const [source, target] = await Promise.all([lstat(old), lstat(next)]);
          if (
            source.ino !== target.ino ||
            source.dev !== target.dev ||
            source.ino !== op.sourceIno ||
            source.dev !== op.sourceDev ||
            (await folderHash(old)) !== op.sha256
          )
            continue;
        }
        await this.request('path-update', op);
        if (old) {
          await assertNoReparsePath(old);
          const s = await lstat(old);
          if (s.ino !== op.sourceIno || s.dev !== op.sourceDev) continue;
          await unlink(old);
        }
        await this.request('operation-save', {
          id: op.id,
          kind: 'rename',
          state: 'completed',
          body: { ...op, state: 'completed' },
        });
      } catch {
        /* Leave both names untouched if identity cannot be reconciled. */
      }
    }
  }
}
