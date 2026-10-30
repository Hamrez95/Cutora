import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { access, lstat, mkdir, open, readFile, readdir, realpath, rename, stat, statfs, unlink } from 'node:fs/promises';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { assertNoReparsePath } from './library';
import { PauseGate } from './pause-gate';
import type { ImportPreview, ImportProgress, ImportRecovery } from '../shared/contracts';

export interface CatalogPort {
  request<T>(command: string, payload?: Record<string, unknown>): Promise<T>;
}

interface PlannedFile {
  relativePath: string;
  sourcePath: string;
  name: string;
  size: number;
  modifiedMs: number;
  dev: string;
  ino: string;
  sha256: string;
  kind: 'video' | 'image' | 'audio' | 'companion' | 'unknown';
}

interface StoredPlan {
  schemaVersion: 1;
  planId: string;
  revision: string;
  createdAt: string;
  sourceRoot: string;
  libraryRoot: string;
  files: PlannedFile[];
  skippedEntries: number;
  freeBytes: number | null;
}

interface ExistingAsset {
  sha256: string;
  assetId: string;
  hasOriginal: boolean;
  relativePath: string | null;
  checksum: string | null;
}

export interface ImportResult {
  filesDone: number;
  filesTotal: number;
  bytesDone: number;
  totalBytes: number;
  errors: number;
  cancelled: boolean;
}

const reserveBytes = 64 * 1024 * 1024;
const kindByExtension = new Map<string, PlannedFile['kind']>([
  ...['.mp4', '.mov', '.mkv', '.mxf', '.avi', '.mts', '.m2ts', '.webm', '.3gp', '.gpr'].map((item) => [item, 'video'] as const),
  ...['.jpg', '.jpeg', '.png', '.heic', '.tif', '.tiff', '.dng', '.cr2', '.cr3', '.nef', '.arw'].map((item) => [item, 'image'] as const),
  ...['.wav', '.mp3', '.aac', '.m4a', '.flac', '.ogg'].map((item) => [item, 'audio'] as const),
  ...['.lrv', '.thm', '.srt', '.xml', '.json', '.txt'].map((item) => [item, 'companion'] as const),
]);

function isWithin(parent: string, candidate: string): boolean {
  const relative = path.relative(parent, candidate);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

async function hashFile(filePath: string, signal?: AbortSignal, pauseGate?: PauseGate): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(filePath, signal ? { signal } : undefined)) {
    if (signal && pauseGate) await pauseGate.wait(signal);
    hash.update(chunk as Buffer);
  }
  return hash.digest('hex');
}

async function statfsFreeBytes(target: string): Promise<number | null> {
  try {
    const details = await statfs(target, { bigint: true });
    return Number(details.bavail * details.bsize);
  } catch {
    return null;
  }
}

async function isVerifiedOriginal(libraryRoot: string, asset: ExistingAsset, signal?: AbortSignal, pauseGate?: PauseGate): Promise<boolean> {
  if (!asset.hasOriginal || !asset.relativePath || asset.checksum !== asset.sha256 || path.isAbsolute(asset.relativePath)) return false;
  const root = await realpath(libraryRoot);
  const target = path.resolve(root, asset.relativePath);
  if (!isWithin(root, target) || target === root) return false;
  try {
    await assertExistingManagedDirectory(root, path.dirname(target));
    const details = await lstat(target);
    if (!details.isFile() || details.isSymbolicLink() || (await realpath(target)).toLowerCase() !== target.toLowerCase()) return false;
    return (await hashFile(target, signal, pauseGate)) === asset.sha256;
  } catch (error) {
    if (signal?.aborted) throw error;
    return false;
  }
}

function extensionKind(name: string): PlannedFile['kind'] {
  return kindByExtension.get(path.extname(name).toLowerCase()) ?? 'unknown';
}

export async function createImportPreview(sourcePath: string, libraryRoot: string, catalog: CatalogPort): Promise<ImportPreview> {
  const sourceStat = await lstat(sourcePath);
  if (!sourceStat.isDirectory() || sourceStat.isSymbolicLink()) throw new Error('منبع باید پوشهٔ واقعی باشد؛ پیوندها و میان‌بُرها پشتیبانی نمی‌شوند.');
  await assertNoReparsePath(sourcePath);
  const sourceRoot = await realpath(sourcePath);

  const library = await realpath(libraryRoot);
  if (isWithin(sourceRoot, library) || isWithin(library, sourceRoot)) {
    throw new Error('پوشهٔ منبع و کتابخانه نباید داخل یکدیگر باشند.');
  }

  const files: PlannedFile[] = [];
  let skippedEntries = 0;
  const pendingDirectories = [''];
  while (pendingDirectories.length > 0) {
    const relativeDirectory = pendingDirectories.pop()!;
    const absoluteDirectory = path.join(sourceRoot, relativeDirectory);
    const entries = await readdir(absoluteDirectory, { withFileTypes: true });
    for (const entry of entries) {
      const relativePath = path.join(relativeDirectory, entry.name);
      if (entry.isSymbolicLink()) {
        skippedEntries += 1;
        continue;
      }
      if (entry.isDirectory()) {
        if (['system volume information', '$recycle.bin', 'recycler', 'recycle.bin'].includes(entry.name.toLowerCase())) {
          skippedEntries += 1;
          continue;
        }
        pendingDirectories.push(relativePath);
        continue;
      }
      if (!entry.isFile()) {
        skippedEntries += 1;
        continue;
      }
      const absolutePath = path.join(sourceRoot, relativePath);
      const details = await stat(absolutePath, { bigint: true });
      const sha256 = await hashFile(absolutePath);
      const afterHash = await stat(absolutePath, { bigint: true });
      if (details.size !== afterHash.size || details.mtimeNs !== afterHash.mtimeNs || details.ino !== afterHash.ino) {
        throw new Error(`فایل هنگام اسکن تغییر کرد؛ دوباره پیش‌نمایش بگیرید: ${entry.name}`);
      }
      files.push({
        relativePath,
        sourcePath: absolutePath,
        name: entry.name,
        size: Number(details.size),
        modifiedMs: Number(details.mtimeMs),
        dev: String(details.dev),
        ino: String(details.ino),
        sha256,
        kind: extensionKind(entry.name),
      });
    }
  }
  files.sort((a, b) => a.relativePath.localeCompare(b.relativePath, 'en'));
  const totalBytes = files.reduce((total, file) => total + file.size, 0);
  const freeBytes = await statfsFreeBytes(library);
  if (freeBytes !== null && freeBytes < totalBytes + reserveBytes) {
    throw new Error('فضای آزاد کتابخانه برای ورود امن فایل‌ها و حاشیهٔ موقت کافی نیست.');
  }

  const hashes = files.map((file) => file.sha256);
  const existing = hashes.length
    ? await catalog.request<ExistingAsset[]>('get-assets-by-hashes', { hashes: [...new Set(hashes)] })
    : [];
  const verifiedExistingOriginals = new Set<string>();
  for (const asset of existing) if (await isVerifiedOriginal(library, asset)) verifiedExistingOriginals.add(asset.sha256);
  const contentCounts = new Map<string, number>();
  for (const file of files) contentCounts.set(file.sha256, (contentCounts.get(file.sha256) ?? 0) + 1);
  const duplicates = [...contentCounts.values()].reduce((count, occurrences) => count + Math.max(0, occurrences - 1), 0);
  const planId = randomUUID();
  const revision = createHash('sha256').update(JSON.stringify(files)).digest('hex');
  const plan: StoredPlan = {
    schemaVersion: 1,
    planId,
    revision,
    createdAt: new Date().toISOString(),
    sourceRoot,
    libraryRoot: library,
    files,
    skippedEntries,
    freeBytes,
  };
  const planDirectory = path.join(library, 'staging', 'imports');
  await assertManagedDirectory(library, planDirectory);
  const planPath = path.join(planDirectory, `${planId}.json`);
  const temporaryPlan = `${planPath}.tmp`;
  const file = await open(temporaryPlan, 'wx');
  try {
    await file.writeFile(`${JSON.stringify(plan)}\n`, 'utf8');
    await file.sync();
  } finally {
    await file.close();
  }
  await rename(temporaryPlan, planPath);
  await catalog.request('create-import-session', {
    sessionId: planId,
    sourceRoot,
    planPath,
    revision,
    fileCount: files.length,
    totalBytes,
  });

  return {
    planId,
    fileCount: files.length,
    mediaCount: files.filter((file) => file.kind === 'video' || file.kind === 'image' || file.kind === 'audio').length,
    companionCount: files.filter((file) => file.kind === 'companion').length,
    unknownCount: files.filter((file) => file.kind === 'unknown').length,
    totalBytes,
    freeBytes,
    duplicateContentCount: duplicates,
    alreadyInLibraryCount: files.filter((file) => verifiedExistingOriginals.has(file.sha256)).length,
    skippedEntries,
    sourceName: path.basename(sourceRoot),
  };
}

function safeLeafName(name: string): string {
  let result = name.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').replace(/[. ]+$/g, '').trim();
  if (!result || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(result)) result = `media_${result || 'file'}`;
  const extension = path.extname(result);
  const stem = result.slice(0, Math.max(1, result.length - extension.length));
  return `${stem.slice(0, 110)}${extension.slice(0, 24)}`;
}

async function assertManagedDirectory(root: string, target: string): Promise<void> {
  const rootDetails = await lstat(root);
  if (!rootDetails.isDirectory() || rootDetails.isSymbolicLink() || (await realpath(root)).toLowerCase() !== root.toLowerCase()) {
    throw new Error('ریشهٔ کتابخانه دیگر پوشهٔ امنی نیست.');
  }
  if (!isWithin(root, target)) throw new Error('مسیر مقصد از کتابخانه بیرون می‌رود.');
  const relative = path.relative(root, target);
  let current = root;
  for (const segment of relative.split(path.sep).filter(Boolean)) {
    current = path.join(current, segment);
    try {
      const details = await lstat(current);
      if (!details.isDirectory() || details.isSymbolicLink() || (await realpath(current)).toLowerCase() !== current.toLowerCase()) {
        throw new Error('مسیر مقصد دارای پیوند یا پوشهٔ نامطمئن است.');
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      await mkdir(current, { recursive: false });
    }
  }
}

async function assertExistingManagedDirectory(root: string, target: string): Promise<void> {
  if (!isWithin(root, target)) throw new Error('مسیر ثبت‌شده از کتابخانه خارج می‌شود.');
  const relative = path.relative(root, target);
  let current = root;
  for (const segment of relative.split(path.sep).filter(Boolean)) {
    current = path.join(current, segment);
    const details = await lstat(current);
    if (!details.isDirectory() || details.isSymbolicLink() || (await realpath(current)).toLowerCase() !== current.toLowerCase()) {
      throw new Error('مسیر ثبت‌شده دارای پیوند یا پوشهٔ نامطمئن است.');
    }
  }
}

async function copyAndHash(source: string, target: string, signal: AbortSignal, onChunk: (bytes: number) => void, pauseGate?: PauseGate): Promise<string> {
  const hash = createHash('sha256');
  const digesting = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      void (async () => {
        await pauseGate?.wait(signal);
        hash.update(chunk);
        onChunk(chunk.length);
        callback(null, chunk);
      })().catch((error: unknown) => callback(error instanceof Error ? error : new Error('پردازش قطعهٔ فایل انجام نشد.')));
    },
  });
  await pipeline(createReadStream(source), digesting, createWriteStream(target, { flags: 'wx' }), { signal });
  const output = await open(target, 'r+');
  try {
    await output.sync();
  } finally {
    await output.close();
  }
  return hash.digest('hex');
}

async function appendJournal(journalPath: string, event: Record<string, unknown>): Promise<void> {
  const handle = await open(journalPath, 'a');
  try {
    await handle.writeFile(`${JSON.stringify({ at: new Date().toISOString(), ...event })}\n`, 'utf8');
    await handle.sync();
  } finally {
    await handle.close();
  }
}

async function readAndValidatePlan(libraryRoot: string, planId: string): Promise<StoredPlan> {
  if (!/^[0-9a-f-]{36}$/i.test(planId)) throw new Error('شناسهٔ طرح ورود معتبر نیست.');
  const base = await realpath(libraryRoot);
  const planPath = path.join(base, 'staging', 'imports', `${planId}.json`);
  if (!isWithin(base, planPath)) throw new Error('طرح ورود خارج از کتابخانه است.');
  await assertManagedDirectory(base, path.dirname(planPath));
  const details = await lstat(planPath);
  if (!details.isFile() || details.isSymbolicLink()) throw new Error('فایل طرح ورود امن نیست.');
  const plan = JSON.parse(await readFile(planPath, 'utf8')) as StoredPlan;
  const revision = createHash('sha256').update(JSON.stringify(plan.files)).digest('hex');
  if (plan.schemaVersion !== 1 || plan.planId !== planId || plan.revision !== revision || plan.libraryRoot !== base) {
    throw new Error('طرح ورود تغییر کرده یا دیگر با این کتابخانه سازگار نیست.');
  }
  for (const file of plan.files) {
    if (!isWithin(plan.sourceRoot, file.sourcePath) || path.relative(plan.sourceRoot, file.sourcePath) === '') {
      throw new Error('طرح ورود به فایل خارج از منبع اشاره می‌کند.');
    }
  }
  return plan;
}

export async function runImportPlan(
  libraryRoot: string,
  planId: string,
  catalog: CatalogPort,
  signal: AbortSignal,
  report: (progress: ImportProgress) => void,
  afterRename?: (fileIndex: number) => Promise<void>,
  pauseGate: PauseGate = new PauseGate(),
): Promise<ImportResult> {
  const plan = await readAndValidatePlan(libraryRoot, planId);
  const root = plan.libraryRoot;
  const totalBytes = plan.files.reduce((total, file) => total + file.size, 0);
  const journalDirectory = path.join(root, 'manifests', 'imports');
  await assertManagedDirectory(root, journalDirectory);
  const journalPath = path.join(journalDirectory, `${plan.planId}.jsonl`);
  await access(journalPath).catch(async () => {
    const journal = await open(journalPath, 'wx');
    await journal.sync();
    await journal.close();
  });
  const journalStat = await lstat(journalPath);
  if (!journalStat.isFile() || journalStat.isSymbolicLink() || (await realpath(journalPath)).toLowerCase() !== journalPath.toLowerCase()) {
    throw new Error('فایل گزارش ورود امن نیست.');
  }
  await catalog.request('update-import-session', { sessionId: planId, state: 'copying' });
  await appendJournal(journalPath, { type: 'session-started', revision: plan.revision });

  const existing = await catalog.request<ExistingAsset[]>(
    'get-assets-by-hashes',
    { hashes: [...new Set(plan.files.map((file) => file.sha256))] },
  );
  const byHash = new Map(existing.map((asset) => [asset.sha256, asset]));
  let filesDone = 0;
  let bytesDone = 0;
  let errors = 0;

  for (let index = 0; index < plan.files.length; index += 1) {
    const file = plan.files[index];
    try { await pauseGate.wait(signal); }
    catch (error) { if (signal.aborted) break; throw error; }
    if (signal.aborted) break;
    report({ jobId: planId, phase: 'copying', filesDone, filesTotal: plan.files.length, bytesDone, totalBytes, currentName: file.name });
    try {
      const sourceBefore = await stat(file.sourcePath, { bigint: true });
      const sourceLink = await lstat(file.sourcePath);
      if (!sourceLink.isFile() || sourceLink.isSymbolicLink() || (await realpath(file.sourcePath)).toLowerCase() !== file.sourcePath.toLowerCase()) {
        throw new Error('منبع به پیوند یا مسیر دیگری تبدیل شده است.');
      }
      if (
        Number(sourceBefore.size) !== file.size ||
        Number(sourceBefore.mtimeMs) !== file.modifiedMs ||
        String(sourceBefore.dev) !== file.dev ||
        String(sourceBefore.ino) !== file.ino
      ) throw new Error('مشخصات منبع پس از پیش‌نمایش تغییر کرده است.');
      const sourceHash = await hashFile(file.sourcePath, signal, pauseGate);
      if (sourceHash !== file.sha256) throw new Error('محتوای منبع پس از پیش‌نمایش تغییر کرده است.');

      const candidate = byHash.get(file.sha256);
      const prior = candidate && await isVerifiedOriginal(root, candidate, signal, pauseGate) ? candidate : undefined;
      let assetId = prior?.assetId ?? randomUUID();
      let relativePath: string | null = null;
      if (prior?.hasOriginal) {
        relativePath = (await catalog.request<{ relativePath: string | null }>('register-import-file', {
          sessionId: planId, assetId, file, relativePath: null, integrityState: 'copy_verified',
        })).relativePath;
      } else {
        const available = await statfsFreeBytes(root);
        if (available !== null && available < file.size + reserveBytes) {
          errors += 1;
          await appendJournal(journalPath, { type: 'insufficient-space', index, requiredBytes: file.size + reserveBytes, availableBytes: available });
          break;
        }
        const now = new Date();
        const year = String(now.getFullYear());
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const relativeDirectory = path.join('originals', year, month, planId);
        const destinationDirectory = path.join(root, relativeDirectory);
        await assertManagedDirectory(root, destinationDirectory);
        const destinationName = `${String(index + 1).padStart(5, '0')}_${safeLeafName(file.name)}`;
        const destination = path.join(destinationDirectory, destinationName);
        const temporary = `${destination}.cutora-partial`;
        const existingDestination = await lstat(destination).catch(() => null);
        if (existingDestination) {
          if (!existingDestination.isFile() || existingDestination.isSymbolicLink() || (await hashFile(destination)) !== file.sha256) {
            throw new Error('مقصد از قبل با محتوای دیگری وجود دارد؛ چیزی بازنویسی نشد.');
          }
        } else {
          const partial = await lstat(temporary).catch(() => null);
          if (partial) {
            if (!partial.isFile() || partial.isSymbolicLink()) throw new Error('فایل موقت مقصد امن نیست.');
            if ((await hashFile(temporary)) !== file.sha256) await unlink(temporary);
          }
          await appendJournal(journalPath, { type: 'copy-started', index, sourceRelativePath: file.relativePath, sha256: file.sha256, destination: path.join(relativeDirectory, destinationName) });
          if (!(await lstat(temporary).catch(() => null))) {
            let bytesCopiedForFile = 0;
            const copiedHash = await copyAndHash(file.sourcePath, temporary, signal, (chunkBytes) => {
              bytesCopiedForFile += chunkBytes;
              report({ jobId: planId, phase: 'copying', filesDone, filesTotal: plan.files.length, bytesDone: bytesDone + bytesCopiedForFile, totalBytes, currentName: file.name });
            }, pauseGate);
            if (copiedHash !== file.sha256) throw new Error('محتوای منبع هنگام کپی تغییر کرد.');
          }
          const sourceAfter = await stat(file.sourcePath, { bigint: true });
          if (Number(sourceAfter.size) !== file.size || Number(sourceAfter.mtimeMs) !== file.modifiedMs) throw new Error('منبع هنگام کپی تغییر کرد.');
          await pauseGate.wait(signal);
          const readbackHash = await hashFile(temporary, signal, pauseGate);
          if (readbackHash !== file.sha256) throw new Error('بازخوانی مقصد با hash منبع برابر نیست.');
          await appendJournal(journalPath, { type: 'destination-verified', index, sha256: readbackHash });
          await rename(temporary, destination);
          await appendJournal(journalPath, { type: 'destination-committed', index, sha256: readbackHash, destination: path.join(relativeDirectory, destinationName) });
          if (afterRename) await afterRename(index);
        }
        relativePath = path.join(relativeDirectory, destinationName);
        const record = await catalog.request<{ assetId: string }>('register-import-file', {
          sessionId: planId,
          assetId,
          file,
          relativePath,
          integrityState: 'copy_verified',
        });
        assetId = record.assetId;
        byHash.set(file.sha256, { sha256: file.sha256, assetId, hasOriginal: true, relativePath, checksum: file.sha256 });
        await appendJournal(journalPath, { type: 'catalog-committed', index, sha256: file.sha256, assetId, relativePath });
      }
      filesDone += 1;
      bytesDone += file.size;
      report({ jobId: planId, phase: 'copying', filesDone, filesTotal: plan.files.length, bytesDone, totalBytes, currentName: file.name });
    } catch (error) {
      if (signal.aborted) {
        await appendJournal(journalPath, { type: 'file-cancelled', index, sourceRelativePath: file.relativePath });
        break;
      }
      errors += 1;
      await appendJournal(journalPath, { type: 'file-failed', index, sourceRelativePath: file.relativePath, message: error instanceof Error ? error.message : 'خطای ناشناخته' });
    }
  }

  const cancelled = signal.aborted;
  const finalState = cancelled ? 'cancelled' : errors > 0 ? 'completed_with_errors' : 'completed';
  await catalog.request('update-import-session', { sessionId: planId, state: finalState });
  await appendJournal(journalPath, { type: 'session-finished', state: finalState, filesDone, errors });
  const phase: ImportProgress['phase'] = cancelled ? 'cancelled' : errors ? 'completed-with-errors' : 'completed';
  report({ jobId: planId, phase, filesDone, filesTotal: plan.files.length, bytesDone, totalBytes, message: errors ? `${errors} فایل نیاز به بررسی دارد.` : undefined });
  return { filesDone, filesTotal: plan.files.length, bytesDone, totalBytes, errors, cancelled };
}

export async function listRecoverableImports(libraryRoot: string, catalog: CatalogPort): Promise<ImportRecovery[]> {
  const root = await realpath(libraryRoot);
  const sessions = await catalog.request<Array<{
    planId: string;
    state: ImportRecovery['state'];
    fileCount: number;
    totalBytes: number;
    updatedAt: string;
  }>>('list-recoverable-imports');
  const recoverable: ImportRecovery[] = [];
  for (const session of sessions) {
    let sourceName: string | null = null;
    let sourceAvailable = false;
    try {
      const plan = await readAndValidatePlan(root, session.planId);
      sourceName = path.basename(plan.sourceRoot);
      const sourceStat = await lstat(plan.sourceRoot);
      if (sourceStat.isDirectory() && !sourceStat.isSymbolicLink()) {
        await assertNoReparsePath(plan.sourceRoot);
        sourceAvailable = (await realpath(plan.sourceRoot)).toLowerCase() === plan.sourceRoot.toLowerCase();
      }
    } catch {
      // Keep the session visible so the user can see that it needs review or a fresh scan.
    }
    recoverable.push({
      planId: session.planId,
      state: session.state,
      fileCount: session.fileCount,
      totalBytes: session.totalBytes,
      sourceName,
      sourceAvailable,
      updatedAt: session.updatedAt,
    });
  }
  return recoverable;
}
