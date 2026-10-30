import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, mkdir, open, readFile, readdir, realpath, rename, stat } from 'node:fs/promises';
import path from 'node:path';
import { assertNoReparsePath } from './library';
import { PauseGate } from './pause-gate';
import type { ExternalArchivePreview, ExternalArchiveProgress } from '../shared/contracts';
import type { CatalogPort } from './importer';

interface IndexedFile {
  relativePath: string;
  name: string;
  size: number;
  modifiedMs: number;
  mtimeNs: string;
  dev: string;
  ino: string;
  sha256: string;
  kind: 'video' | 'image' | 'audio' | 'companion' | 'unknown';
}

interface StoredArchivePlan {
  schemaVersion: 1;
  planId: string;
  revision: string;
  createdAt: string;
  sourceRoot: string;
  libraryRoot: string;
  files: IndexedFile[];
  skippedEntries: number;
}

const supportedExtensions = new Map<string, IndexedFile['kind']>([
  ...['.mp4', '.mov', '.mkv', '.mxf', '.avi', '.mts', '.m2ts', '.webm', '.3gp', '.gpr'].map((ext) => [ext, 'video'] as const),
  ...['.jpg', '.jpeg', '.png', '.heic', '.tif', '.tiff', '.dng', '.cr2', '.cr3', '.nef', '.arw'].map((ext) => [ext, 'image'] as const),
  ...['.wav', '.mp3', '.aac', '.m4a', '.flac', '.ogg'].map((ext) => [ext, 'audio'] as const),
  ...['.lrv', '.thm', '.srt', '.xml', '.json', '.txt'].map((ext) => [ext, 'companion'] as const),
]);

function isWithin(parent: string, candidate: string): boolean {
  const relative = path.relative(parent, candidate);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

function mediaKind(file: IndexedFile['kind']): string {
  return file === 'companion' || file === 'unknown' ? file : file;
}

async function hashFile(filePath: string, signal?: AbortSignal, pauseGate?: PauseGate): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(filePath, signal ? { signal } : undefined)) {
    if (signal && pauseGate) await pauseGate.wait(signal);
    hash.update(chunk as Buffer);
  }
  return hash.digest('hex');
}

function assertNotAborted(signal: AbortSignal): void {
  if (signal.aborted) throw new DOMException('لغو شد.', 'AbortError');
}

async function scanFiles(sourceRoot: string, signal: AbortSignal, report: (progress: ExternalArchiveProgress) => void, jobId: string, pauseGate?: PauseGate): Promise<{ files: IndexedFile[]; skippedEntries: number }> {
  const files: IndexedFile[] = [];
  let skippedEntries = 0;
  let bytesDone = 0;
  const directories = [''];
  while (directories.length) {
    if (pauseGate) await pauseGate.wait(signal);
    assertNotAborted(signal);
    const relativeDirectory = directories.pop()!;
    const absoluteDirectory = path.join(sourceRoot, relativeDirectory);
    await assertNoReparsePath(absoluteDirectory);
    const entries = await readdir(absoluteDirectory, { withFileTypes: true });
    for (const entry of entries) {
      if (pauseGate) await pauseGate.wait(signal);
      assertNotAborted(signal);
      if (['system volume information', '$recycle.bin', 'recycler', 'recycle.bin'].includes(entry.name.toLowerCase())) {
        skippedEntries += 1;
        continue;
      }
      const relativePath = path.join(relativeDirectory, entry.name);
      const absolutePath = path.join(sourceRoot, relativePath);
      const link = await lstat(absolutePath);
      if (entry.isSymbolicLink() || link.isSymbolicLink()) {
        skippedEntries += 1;
        continue;
      }
      if (link.isDirectory()) {
        directories.push(relativePath);
        continue;
      }
      if (!link.isFile()) {
        skippedEntries += 1;
        continue;
      }
      const before = await stat(absolutePath, { bigint: true });
      const sha256 = await hashFile(absolutePath, signal, pauseGate);
      const after = await stat(absolutePath, { bigint: true });
      if (before.size !== after.size || before.mtimeNs !== after.mtimeNs || before.ino !== after.ino || before.dev !== after.dev) {
        throw new Error(`فایل هنگام index تغییر کرد؛ پوشه را دوباره بررسی کنید: ${entry.name}`);
      }
      const kind = supportedExtensions.get(path.extname(entry.name).toLowerCase()) ?? 'unknown';
      files.push({
        relativePath,
        name: entry.name,
        size: Number(before.size),
        modifiedMs: Number(before.mtimeMs),
        mtimeNs: String(before.mtimeNs),
        dev: String(before.dev),
        ino: String(before.ino),
        sha256,
        kind,
      });
      bytesDone += Number(before.size);
      report({ jobId, phase: 'scanning', filesDone: files.length, filesTotal: null, bytesDone, totalBytes: null, currentName: entry.name });
    }
  }
  files.sort((a, b) => a.relativePath.localeCompare(b.relativePath, 'en'));
  return { files, skippedEntries };
}

export async function createExternalArchivePreview(
  sourcePath: string,
  libraryRoot: string,
  catalog: CatalogPort,
  signal: AbortSignal,
  report: (progress: ExternalArchiveProgress) => void,
  jobId: string,
  pauseGate?: PauseGate,
): Promise<ExternalArchivePreview> {
  const selected = path.resolve(sourcePath);
  const sourceStat = await lstat(selected);
  if (!sourceStat.isDirectory() || sourceStat.isSymbolicLink()) throw new Error('آرشیو باید یک پوشهٔ واقعی باشد؛ پیوندها پشتیبانی نمی‌شوند.');
  await assertNoReparsePath(selected);
  const sourceRoot = await realpath(selected);
  if (path.parse(sourceRoot).root.toLowerCase() === sourceRoot.toLowerCase()) throw new Error('برای جلوگیری از اسکن ناخواستهٔ کل دیسک، یک پوشهٔ آرشیو داخل آن را انتخاب کنید.');
  const library = await realpath(libraryRoot);
  if (isWithin(sourceRoot, library) || isWithin(library, sourceRoot)) throw new Error('آرشیو خارجی و کتابخانه نباید داخل یکدیگر باشند.');

  const { files, skippedEntries } = await scanFiles(sourceRoot, signal, report, jobId, pauseGate);
  assertNotAborted(signal);
  const planId = randomUUID();
  const revision = createHash('sha256').update(JSON.stringify(files)).digest('hex');
  const plan: StoredArchivePlan = { schemaVersion: 1, planId, revision, createdAt: new Date().toISOString(), sourceRoot, libraryRoot: library, files, skippedEntries };
  const staging = path.join(library, 'staging');
  const planDirectory = path.join(staging, 'external-index');
  await assertNoReparsePath(staging);
  try { await mkdir(planDirectory, { recursive: false }); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error; }
  await assertNoReparsePath(planDirectory);
  const directoryStat = await lstat(planDirectory);
  if (!directoryStat.isDirectory() || directoryStat.isSymbolicLink()) throw new Error('پوشهٔ طرح index خارجی امن نیست.');
  const planPath = path.join(planDirectory, `${planId}.json`);
  const temporary = `${planPath}.tmp`;
  const handle = await open(temporary, 'wx');
  try { await handle.writeFile(`${JSON.stringify(plan)}\n`, 'utf8'); await handle.sync(); }
  finally { await handle.close(); }
  await rename(temporary, planPath);
  await catalog.request('create-external-index-session', {
    sessionId: planId, sourceRoot, planPath, revision, fileCount: files.length,
    totalBytes: files.reduce((sum, file) => sum + file.size, 0),
  });

  const counts = new Map<IndexedFile['kind'], number>();
  const uniqueContent = new Set<string>();
  let duplicateContentCount = 0;
  for (const file of files) {
    counts.set(file.kind, (counts.get(file.kind) ?? 0) + 1);
    if (uniqueContent.has(file.sha256)) duplicateContentCount += 1;
    uniqueContent.add(file.sha256);
  }
  return {
    planId,
    fileCount: files.length,
    mediaCount: files.filter((file) => ['video', 'image', 'audio'].includes(file.kind)).length,
    companionCount: counts.get('companion') ?? 0,
    unknownCount: counts.get('unknown') ?? 0,
    totalBytes: files.reduce((sum, file) => sum + file.size, 0),
    duplicateContentCount,
    skippedEntries,
    sourceName: path.basename(sourceRoot),
  };
}

async function readPlan(libraryRoot: string, planId: string): Promise<StoredArchivePlan> {
  if (!/^[0-9a-f-]{36}$/i.test(planId)) throw new Error('شناسهٔ طرح آرشیو معتبر نیست.');
  const root = await realpath(libraryRoot);
  const planPath = path.join(root, 'staging', 'external-index', `${planId}.json`);
  if (!isWithin(root, planPath)) throw new Error('طرح آرشیو خارج از محدودهٔ کتابخانه است.');
  await assertNoReparsePath(planPath);
  const details = await lstat(planPath);
  if (!details.isFile() || details.isSymbolicLink()) throw new Error('فایل طرح آرشیو امن نیست.');
  const plan = JSON.parse(await readFile(planPath, 'utf8')) as StoredArchivePlan;
  const revision = createHash('sha256').update(JSON.stringify(plan.files)).digest('hex');
  if (plan.schemaVersion !== 1 || plan.planId !== planId || plan.revision !== revision || plan.libraryRoot !== root) throw new Error('طرح آرشیو تغییر کرده یا با این کتابخانه سازگار نیست.');
  for (const file of plan.files) {
    const absolute = path.resolve(plan.sourceRoot, file.relativePath);
    if (!isWithin(plan.sourceRoot, absolute) || absolute === plan.sourceRoot) throw new Error('طرح آرشیو به بیرون از منبع اشاره می‌کند.');
  }
  return plan;
}

export async function runExternalArchiveIndex(
  libraryRoot: string,
  planId: string,
  catalog: CatalogPort,
  signal: AbortSignal,
  report: (progress: ExternalArchiveProgress) => void,
  pauseGate?: PauseGate,
): Promise<void> {
  const plan = await readPlan(libraryRoot, planId);
  await catalog.request('update-external-index-session', { sessionId: planId, state: 'indexing' });
  let filesDone = 0;
  let bytesDone = 0;
  const totalBytes = plan.files.reduce((sum, file) => sum + file.size, 0);
  try {
    for (const file of plan.files) {
      if (pauseGate) await pauseGate.wait(signal);
      assertNotAborted(signal);
      const sourcePath = path.resolve(plan.sourceRoot, file.relativePath);
      await assertNoReparsePath(sourcePath);
      const link = await lstat(sourcePath);
      if (!link.isFile() || link.isSymbolicLink()) throw new Error(`فایل آرشیو دیگر فایل معمولی نیست: ${file.name}`);
      const before = await stat(sourcePath, { bigint: true });
      const sha256 = await hashFile(sourcePath, signal, pauseGate);
      const after = await stat(sourcePath, { bigint: true });
      if (sha256 !== file.sha256 || before.size !== after.size || before.mtimeNs !== after.mtimeNs || String(after.mtimeNs) !== file.mtimeNs || String(after.ino) !== file.ino || String(after.dev) !== file.dev) {
        throw new Error(`فایل از زمان پیش‌نمایش تغییر کرده است؛ فهرست چیزی را ثبت نکرد: ${file.name}`);
      }
      await catalog.request('register-external-index-file', {
        sessionId: planId,
        sourceRoot: plan.sourceRoot,
        relativePath: file.relativePath,
        file: { name: file.name, size: file.size, modifiedMs: file.modifiedMs, sha256, kind: mediaKind(file.kind), sourcePath },
      });
      filesDone += 1;
      bytesDone += file.size;
      report({ jobId: planId, planId, phase: 'indexing', filesDone, filesTotal: plan.files.length, bytesDone, totalBytes, currentName: file.name });
    }
    await catalog.request('update-external-index-session', { sessionId: planId, state: 'completed' });
    report({ jobId: planId, planId, phase: 'completed', filesDone, filesTotal: plan.files.length, bytesDone, totalBytes, message: 'فهرست آرشیو ثبت شد؛ فایل‌های منبع جابه‌جا یا کپی نشدند.' });
  } catch (error) {
    const cancelled = signal.aborted || (error as NodeJS.ErrnoException).name === 'AbortError';
    await catalog.request('update-external-index-session', { sessionId: planId, state: cancelled ? 'cancelled' : 'failed' }).catch(() => undefined);
    report({ jobId: planId, planId, phase: cancelled ? 'cancelled' : 'failed', filesDone, filesTotal: plan.files.length, bytesDone, totalBytes, message: error instanceof Error ? error.message : 'ثبت فهرست آرشیو انجام نشد.' });
    if (!cancelled) throw error;
  }
}

export async function relinkExternalArchive(
  sourceId: string,
  selectedRoot: string,
  libraryRoot: string,
  catalog: CatalogPort,
  signal: AbortSignal,
  report: (progress: ExternalArchiveProgress) => void,
  jobId: string,
  pauseGate?: PauseGate,
): Promise<void> {
  if (!/^[0-9a-f-]{36}$/i.test(sourceId)) throw new Error('شناسهٔ آرشیو معتبر نیست.');
  const selected = path.resolve(selectedRoot);
  const rootDetails = await lstat(selected);
  if (!rootDetails.isDirectory() || rootDetails.isSymbolicLink()) throw new Error('پوشهٔ جدید آرشیو باید پوشهٔ واقعی باشد.');
  await assertNoReparsePath(selected);
  const newRoot = await realpath(selected);
  if (path.parse(newRoot).root.toLowerCase() === newRoot.toLowerCase()) throw new Error('ریشهٔ کامل درایو را به‌عنوان آرشیو معرفی نکنید.');
  const library = await realpath(libraryRoot);
  if (isWithin(newRoot, library) || isWithin(library, newRoot)) throw new Error('آرشیو و کتابخانه نباید داخل یکدیگر باشند.');
  const sources = await catalog.request<Array<{ sourceId: string; rootPath: string; displayName: string }>>('list-external-sources');
  const source = sources.find((item) => item.sourceId === sourceId);
  if (!source) throw new Error('آرشیو خارجی در کتابخانه پیدا نشد.');
  const indexedFiles = await catalog.request<Array<{ assetId: string; relativePath: string; checksum: string; sizeBytes: number }>>('list-external-source-files', { sourceId });
  if (indexedFiles.length === 0) throw new Error('آرشیو هیچ فایل شناخته‌شده‌ای برای تطبیق ندارد.');
  const totalBytes = indexedFiles.reduce((total, file) => total + file.sizeBytes, 0);
  let filesDone = 0;
  let bytesDone = 0;
  for (const file of indexedFiles) {
    if (pauseGate) await pauseGate.wait(signal);
    assertNotAborted(signal);
    const sourcePath = path.resolve(newRoot, file.relativePath);
    if (!isWithin(newRoot, sourcePath) || sourcePath === newRoot) throw new Error('مسیر ثبت‌شده از ریشهٔ آرشیو بیرون می‌رود.');
    await assertNoReparsePath(sourcePath);
    const fileLink = await lstat(sourcePath);
    if (!fileLink.isFile() || fileLink.isSymbolicLink()) throw new Error(`فایل آرشیو برای تطبیق پیدا نشد: ${file.relativePath}`);
    const before = await stat(sourcePath, { bigint: true });
    if (Number(before.size) !== file.sizeBytes) throw new Error(`اندازهٔ فایل آرشیو با نسخهٔ ثبت‌شده برابر نیست: ${file.relativePath}`);
    const sha256 = await hashFile(sourcePath, signal, pauseGate);
    const after = await stat(sourcePath, { bigint: true });
    if (sha256 !== file.checksum || before.size !== after.size || before.mtimeNs !== after.mtimeNs || before.ino !== after.ino || before.dev !== after.dev) {
      throw new Error(`hash فایل آرشیو برای relink برابر نیست: ${file.relativePath}`);
    }
    filesDone += 1;
    bytesDone += file.sizeBytes;
    report({ jobId, phase: 'relinking', filesDone, filesTotal: indexedFiles.length, bytesDone, totalBytes, currentName: file.relativePath });
  }
  assertNotAborted(signal);
  await catalog.request('complete-external-source-relink', {
    sourceId,
    expectedRoot: source.rootPath,
    newRoot,
    displayName: path.basename(newRoot),
  });
  report({ jobId, phase: 'relinked', filesDone, filesTotal: indexedFiles.length, bytesDone, totalBytes, message: 'آرشیو پس از تطبیق کامل hashها دوباره متصل شد.' });
}
