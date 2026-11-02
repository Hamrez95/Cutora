import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { execFile as execFileCallback } from 'node:child_process';
import { access, lstat, mkdir, open, readFile, readdir, realpath, rename, stat, statfs, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';
import { assertNoReparsePath } from './library';
import type { BackupPreview, BackupProgress, BackupRecovery, RestorePreview } from '../shared/contracts';
import { PauseGate } from './pause-gate';

export interface BackupCatalogPort {
  request<T>(command: string, payload?: Record<string, unknown>): Promise<T>;
}

interface CatalogAsset {
  assetId: string;
  sha256: string;
  sizeBytes: number;
  mediaKind: string;
  relativePath: string | null;
  checksum: string | null;
}

interface BackupAsset extends Omit<CatalogAsset, 'relativePath' | 'checksum'> {
  relativePath: string;
}

interface BackupManifest {
  product: 'Cutora';
  schemaVersion: 1;
  state: 'verified';
  libraryId: string;
  revision?: string;
  createdAt: string;
  assetCount: number;
  totalBytes: number;
  catalogSha256: string;
  libraryMarkerSha256: string;
  assets: BackupAsset[];
}

interface BackupPointer {
  product: 'Cutora';
  schemaVersion: 1;
  libraryId: string;
  currentRevision: string;
  manifestSha256: string;
  updatedAt: string;
}

interface BackupPlan {
  schemaVersion: 1;
  planId: string;
  revision: string;
  libraryId: string;
  libraryRoot: string;
  destinationRoot: string;
  createdAt: string;
  assets: BackupAsset[];
  totalBytes: number;
  copyBytes: number;
  missingCount: number;
  changedCount: number;
}

interface RestorePlan {
  planId: string;
  backupRoot: string;
  destinationRoot: string;
  outputRoot: string;
  manifest: BackupManifest;
  catalogPath: string;
}

const activeRestorePlans = new Map<string, RestorePlan>();
const reserveBytes = 64 * 1024 * 1024;
const execFile = promisify(execFileCallback);

function isWithin(parent: string, candidate: string): boolean {
  const relative = path.relative(parent, candidate);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

function safeRelativePath(relativePath: string): boolean {
  return Boolean(relativePath) && !path.isAbsolute(relativePath) && !/^[a-z]:/i.test(relativePath)
    && relativePath.split(/[\\/]/).every((segment) => segment && segment !== '.' && segment !== '..');
}

async function hashFile(filePath: string, signal?: AbortSignal, pauseGate?: PauseGate): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(filePath, signal ? { signal } : undefined)) {
    if (signal && pauseGate) await pauseGate.wait(signal);
    hash.update(chunk as Buffer);
  }
  return hash.digest('hex');
}

async function assertRegularFile(filePath: string): Promise<void> {
  await assertNoReparsePath(filePath);
  const details = await lstat(filePath);
  if (!details.isFile() || details.isSymbolicLink()) throw new Error(`فایل مورد انتظار معمولی نیست: ${path.basename(filePath)}`);
}

async function freeBytes(target: string): Promise<number | null> {
  try {
    const details = await statfs(target, { bigint: true });
    return Number(details.bavail * details.bsize);
  } catch {
    return null;
  }
}

async function validateDirectory(candidate: string): Promise<string> {
  if (!path.isAbsolute(candidate)) throw new Error('مسیر مقصد باید مطلق باشد.');
  await assertNoReparsePath(candidate);
  const details = await lstat(candidate);
  if (!details.isDirectory() || details.isSymbolicLink()) throw new Error('مسیر انتخاب‌شده پوشهٔ واقعی نیست.');
  const root = await realpath(candidate);
  return root;
}

async function storageIdentity(root: string): Promise<string> {
  if (process.platform !== 'win32') return `device:${(await stat(root)).dev}`;
  const driveRoot = path.parse(root).root;
  const drive = /^([a-z]):[\\/]$/i.exec(driveRoot)?.[1]?.toUpperCase();
  if (!drive) throw new Error('شناسهٔ دیسک فیزیکی این مسیر را نمی‌توان تعیین کرد.');
  const powershell = path.join(process.env.SystemRoot ?? '', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const command = `$partition = Get-Partition -DriveLetter '${drive}' -ErrorAction Stop; $numbers = @($partition | Select-Object -ExpandProperty DiskNumber -Unique); if ($numbers.Count -ne 1) { exit 5 }; [Console]::Out.Write($numbers[0])`;
  try {
    const result = await execFile(powershell, ['-NoProfile', '-NonInteractive', '-Command', command], { windowsHide: true, timeout: 10_000, encoding: 'utf8' });
    const number = result.stdout.trim();
    if (!/^\d+$/.test(number)) throw new Error('شناسهٔ دیسک فیزیکی معتبر نبود.');
    return `physical-disk:${number}`;
  } catch {
    throw new Error('شناسهٔ دیسک فیزیکی از ویندوز دریافت نشد؛ برای جلوگیری از بکاپ روی همان دیسک، مقصد تأیید نشد.');
  }
}

export async function validateSeparateStorage(libraryRoot: string, destinationRoot: string): Promise<void> {
  const [source, destination] = await Promise.all([validateDirectory(libraryRoot), validateDirectory(destinationRoot)]);
  const [sourceIdentity, destinationIdentity] = await Promise.all([storageIdentity(source), storageIdentity(destination)]);
  if (sourceIdentity === destinationIdentity) throw new Error('این مقصد روی همان دیسک کتابخانه است و بکاپ مستقل محسوب نمی‌شود.');
  if (isWithin(source, destination) || isWithin(destination, source)) {
    throw new Error('پوشهٔ مقصد بکاپ نباید داخل کتابخانه یا دورِ آن باشد.');
  }
}

async function validateReplica(libraryRoot: string, item: CatalogAsset): Promise<'valid' | 'missing' | 'changed'> {
  if (!item.relativePath || !item.checksum || item.checksum !== item.sha256 || !safeRelativePath(item.relativePath)) return 'missing';
  const absolute = path.resolve(libraryRoot, item.relativePath);
  if (!isWithin(libraryRoot, absolute) || absolute === libraryRoot) return 'changed';
  try {
    await assertNoReparsePath(absolute);
    const details = await lstat(absolute);
    if (!details.isFile() || details.isSymbolicLink() || details.size !== item.sizeBytes || (await realpath(absolute)).toLowerCase() !== absolute.toLowerCase()) return 'changed';
    return (await hashFile(absolute)) === item.sha256 ? 'valid' : 'changed';
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return 'missing';
    return 'changed';
  }
}

async function savePlan(libraryRoot: string, plan: BackupPlan): Promise<void> {
  const staging = path.join(libraryRoot, 'staging');
  const directory = path.join(libraryRoot, 'staging', 'backups');
  await assertNoReparsePath(staging);
  const stagingDetails = await lstat(staging);
  if (!stagingDetails.isDirectory() || stagingDetails.isSymbolicLink()) throw new Error('پوشهٔ staging کتابخانه معتبر نیست.');
  try { await mkdir(directory); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error; }
  await assertNoReparsePath(directory);
  const details = await lstat(directory);
  if (!details.isDirectory() || details.isSymbolicLink()) throw new Error('پوشهٔ طرح بکاپ معتبر نیست.');
  const target = path.join(directory, `${plan.planId}.json`);
  const temporary = `${target}.tmp`;
  const handle = await open(temporary, 'wx');
  try {
    await handle.writeFile(`${JSON.stringify(plan)}\n`, 'utf8');
    await handle.sync();
  } finally {
    await handle.close();
  }
  await rename(temporary, target);
}

export async function createBackupPreview(libraryRoot: string, destinationRoot: string, catalog: BackupCatalogPort): Promise<BackupPreview> {
  const library = await validateDirectory(libraryRoot);
  const destination = await validateDirectory(destinationRoot);
  await validateSeparateStorage(library, destination);
  const marker = JSON.parse(await readFile(path.join(library, 'library.json'), 'utf8')) as { product?: string; schemaVersion?: number; libraryId?: string };
  if (marker.product !== 'Cutora' || marker.schemaVersion !== 1 || typeof marker.libraryId !== 'string') throw new Error('شناسنامهٔ کتابخانه معتبر نیست.');
  const rows = await catalog.request<CatalogAsset[]>('list-original-replicas');
  const assets: BackupAsset[] = [];
  let missingCount = 0;
  let changedCount = 0;
  for (const row of rows) {
    const check = await validateReplica(library, row);
    if (check === 'missing') missingCount += 1;
    else if (check === 'changed') changedCount += 1;
    if (row.relativePath && safeRelativePath(row.relativePath)) {
      assets.push({ assetId: row.assetId, sha256: row.sha256, sizeBytes: row.sizeBytes, mediaKind: row.mediaKind, relativePath: row.relativePath });
    }
  }
  const totalBytes = assets.reduce((sum, asset) => sum + asset.sizeBytes, 0);
  const packageRoot = path.join(destination, `Cutora-Backup-${marker.libraryId}`);
  const packageEntry = await lstat(packageRoot).catch(() => null);
  if (packageEntry && (!packageEntry.isDirectory() || packageEntry.isSymbolicLink())) throw new Error('پوشهٔ بکاپ مقصد پیوند یا نوع نامعتبر دارد.');
  if (packageEntry) await validateDirectory(packageRoot);
  const inProgress = await readFile(path.join(packageRoot, 'backup.inprogress.json'), 'utf8').catch((error) => {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  });
  if (inProgress) throw new Error('یک بکاپ نیمه‌تمام برای این کتابخانه وجود دارد؛ از فهرست کارهای ذخیره‌شده ادامه دهید.');
  let previousManifest: BackupManifest | null = null;
  try {
    const previous = await readVerifiedManifest(packageRoot);
    if (previous.manifest.libraryId !== marker.libraryId) throw new Error('مقصد بکاپ متعلق به کتابخانهٔ دیگری است.');
    previousManifest = previous.manifest;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  const previousFiles = new Map((previousManifest?.assets ?? []).map((asset) => [asset.relativePath, asset.sha256]));
  let copyBytes = 0;
  for (const asset of assets) {
    const target = path.resolve(packageRoot, asset.relativePath);
    if (previousFiles.get(asset.relativePath) === asset.sha256) {
      const details = await lstat(target).catch(() => null);
      if (details?.isFile() && !details.isSymbolicLink() && details.size === asset.sizeBytes) continue;
      if (details) { changedCount += 1; continue; }
    }
    copyBytes += asset.sizeBytes;
  }
  const available = await freeBytes(destination);
  if (available !== null && available < copyBytes + reserveBytes) throw new Error('فضای مقصد برای فایل‌های تازه و حاشیهٔ امن کافی نیست.');
  const planId = randomUUID();
  const createdAt = new Date().toISOString();
  const planBody = { schemaVersion: 1 as const, planId, libraryId: marker.libraryId, libraryRoot: library, destinationRoot: destination, createdAt, assets, totalBytes, copyBytes, missingCount, changedCount };
  const revision = createHash('sha256').update(JSON.stringify(planBody)).digest('hex');
  await savePlan(library, { ...planBody, revision });
  return { planId, assetCount: assets.length, totalBytes, copyBytes, freeBytes: available, destinationName: path.basename(destination), missingCount, changedCount };
}

async function readBackupPlan(libraryRoot: string, planId: string): Promise<BackupPlan> {
  if (!/^[0-9a-f-]{36}$/i.test(planId)) throw new Error('شناسهٔ طرح بکاپ معتبر نیست.');
  const base = await validateDirectory(libraryRoot);
  const planPath = path.join(base, 'staging', 'backups', `${planId}.json`);
  await assertNoReparsePath(planPath);
  const plan = JSON.parse(await readFile(planPath, 'utf8')) as BackupPlan;
  const { revision, ...body } = plan;
  if (plan.schemaVersion !== 1 || plan.planId !== planId || plan.libraryRoot !== base
    || !Number.isSafeInteger(plan.copyBytes) || plan.copyBytes < 0
    || createHash('sha256').update(JSON.stringify(body)).digest('hex') !== revision) {
    throw new Error('طرح بکاپ دست‌کاری شده یا ناقص است.');
  }
  await validateSeparateStorage(base, plan.destinationRoot);
  return plan;
}

async function ensureDirectory(root: string, target: string): Promise<void> {
  if (!isWithin(root, target)) throw new Error('مسیر بکاپ از مقصد انتخاب‌شده خارج می‌شود.');
  const relative = path.relative(root, target);
  let current = root;
  for (const segment of relative.split(path.sep).filter(Boolean)) {
    current = path.join(current, segment);
    try {
      const details = await lstat(current);
      if (!details.isDirectory() || details.isSymbolicLink() || (await realpath(current)).toLowerCase() !== current.toLowerCase()) {
        throw new Error('مسیر بکاپ شامل پیوند یا پوشهٔ ناامن است.');
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      await mkdir(current);
    }
  }
}

async function copyExpected(source: string, target: string, expectedHash: string, expectedSize?: number, signal?: AbortSignal, pauseGate?: PauseGate, onChunk?: (bytes: number) => void): Promise<void> {
  const temporary = `${target}.cutora-partial`;
  const existing = await lstat(target).catch(() => null);
  if (existing) {
    if (!existing.isFile() || existing.isSymbolicLink() || await hashFile(target, signal, pauseGate) !== expectedHash) throw new Error(`مقصد از قبل فایل متفاوتی دارد: ${path.basename(target)}`);
    return;
  }
  const partial = await lstat(temporary).catch(() => null);
  if (partial) {
    if (!partial.isFile() || partial.isSymbolicLink()) throw new Error('فایل موقت بکاپ پیوند یا نوع نامعتبر دارد.');
    await unlink(temporary);
  }
  const hash = createHash('sha256');
  let size = 0;
  const digesting = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      void (async () => {
        if (signal && pauseGate) await pauseGate.wait(signal);
        hash.update(chunk);
        size += chunk.length;
        onChunk?.(chunk.length);
        callback(null, chunk);
      })().catch((error: unknown) => callback(error instanceof Error ? error : new Error('پردازش قطعهٔ فایل بکاپ انجام نشد.')));
    },
  });
  await pipeline(createReadStream(source, signal ? { signal } : undefined), digesting, createWriteStream(temporary, { flags: 'wx' }), ...(signal ? [{ signal }] : []));
  const handle = await open(temporary, 'r+');
  try { await handle.sync(); } finally { await handle.close(); }
  if (hash.digest('hex') !== expectedHash || (expectedSize !== undefined && size !== expectedSize)) {
    throw new Error(`محتوای منبع در زمان بکاپ تغییر کرده است: ${path.basename(source)}`);
  }
  if (await hashFile(temporary, signal, pauseGate) !== expectedHash) throw new Error(`بررسی نوشتن فایل بکاپ ناموفق بود: ${path.basename(source)}`);
  await rename(temporary, target);
}

async function appendJournal(journalPath: string, event: Record<string, unknown>): Promise<void> {
  await assertNoReparsePath(journalPath).catch((error) => { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; });
  const existing = await lstat(journalPath).catch((error) => { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw error; });
  if (existing && (!existing.isFile() || existing.isSymbolicLink())) throw new Error('فایل journal بکاپ پیوند یا نوع نامعتبر دارد.');
  const handle = await open(journalPath, 'a');
  try { await handle.writeFile(`${JSON.stringify({ at: new Date().toISOString(), ...event })}\n`, 'utf8'); await handle.sync(); }
  finally { await handle.close(); }
}

async function writeJsonAtomically(target: string, value: unknown): Promise<void> {
  const existing = await lstat(target).catch(() => null);
  if (existing && (!existing.isFile() || existing.isSymbolicLink())) throw new Error('فایل نشانگر نسخهٔ بکاپ پیوند یا نوع نامعتبر دارد.');
  const temporary = `${target}.${randomUUID()}.tmp`;
  const handle = await open(temporary, 'wx');
  try { await handle.writeFile(`${JSON.stringify(value, null, 2)}\n`, 'utf8'); await handle.sync(); }
  finally { await handle.close(); }
  await rename(temporary, target);
}

export async function runBackupPlan(libraryRoot: string, planId: string, catalog: BackupCatalogPort, signal: AbortSignal, report: (progress: BackupProgress) => void, pauseGate: PauseGate = new PauseGate()): Promise<string> {
  const plan = await readBackupPlan(libraryRoot, planId);
  if (plan.missingCount || plan.changedCount) throw new Error('پیش‌نمایش نشان می‌دهد یک یا چند اصل در کتابخانه غایب یا تغییرکرده‌اند.');
  const backupRoot = path.join(plan.destinationRoot, `Cutora-Backup-${plan.libraryId}`);
  await validateSeparateStorage(plan.libraryRoot, plan.destinationRoot);
  const existingRoot = await lstat(backupRoot).catch(() => null);
  if (!existingRoot) await mkdir(backupRoot);
  else if (!existingRoot.isDirectory() || existingRoot.isSymbolicLink()) throw new Error('پوشهٔ بکاپ مقصد پیوند یا نوع نامعتبر دارد.');
  const validatedRoot = await validateDirectory(backupRoot);
  let currentManifest: BackupManifest | null = null;
  try {
    const current = await readVerifiedManifest(validatedRoot);
    if (current.manifest.libraryId !== plan.libraryId) throw new Error('کتابخانهٔ مقصد بکاپ با این طرح یکی نیست.');
    currentManifest = current.manifest;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  if (currentManifest?.revision === plan.revision) {
    const markerPath = path.join(validatedRoot, 'backup.inprogress.json');
    const existingMarker = await readFile(markerPath, 'utf8').then((content) => JSON.parse(content) as { planId?: string }).catch(() => null);
    if (existingMarker?.planId === planId) await unlink(markerPath).catch(() => undefined);
    report({ jobId: planId, phase: 'completed', filesDone: plan.assets.length, filesTotal: plan.assets.length, bytesDone: plan.totalBytes, totalBytes: plan.totalBytes, message: 'این snapshot قبلاً کامل و تأیید شده است.' });
    return validatedRoot;
  }
  let marker: { planId?: string; libraryId?: string } | null = null;
  try { marker = JSON.parse(await readFile(path.join(validatedRoot, 'backup.inprogress.json'), 'utf8')); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  if (!marker) {
    const markerPath = path.join(validatedRoot, 'backup.inprogress.json');
    const handle = await open(markerPath, 'wx');
    try { await handle.writeFile(`${JSON.stringify({ product: 'Cutora', schemaVersion: 1, planId, libraryId: plan.libraryId })}\n`, 'utf8'); await handle.sync(); }
    finally { await handle.close(); }
  } else if (marker.planId !== planId || marker.libraryId !== plan.libraryId) {
    throw new Error('یک بکاپ نیمه‌تمام وجود دارد؛ همان کار را از فهرست بازیابی ادامه دهید.');
  }
  const journalPath = path.join(validatedRoot, 'backup.journal.jsonl');
  const totalBytes = plan.totalBytes;
  let filesDone = 0;
  let bytesDone = 0;
  report({ jobId: planId, phase: 'copying', filesDone, filesTotal: plan.assets.length, bytesDone, totalBytes, message: 'ساخت snapshot سازگار از فهرست کتابخانه…' });

  const catalogDirectory = path.join(validatedRoot, 'catalog');
  const originalsDirectory = path.join(validatedRoot, 'originals');
  await ensureDirectory(validatedRoot, catalogDirectory);
  await ensureDirectory(validatedRoot, originalsDirectory);
  const snapshotsDirectory = path.join(catalogDirectory, 'snapshots');
  await ensureDirectory(validatedRoot, snapshotsDirectory);
  const snapshotDirectory = path.join(snapshotsDirectory, plan.revision);
  await ensureDirectory(validatedRoot, snapshotDirectory);
  const catalogPath = path.join(snapshotDirectory, 'cutora.sqlite');
  const catalogTemp = `${catalogPath}.${plan.planId}.cutora-partial`;
  const oldTemp = await lstat(catalogTemp).catch(() => null);
  if (oldTemp) { if (!oldTemp.isFile() || oldTemp.isSymbolicLink()) throw new Error('snapshot موقت نوع نامعتبر دارد.'); await unlink(catalogTemp); }
  await catalog.request('backup-catalog', { destination: catalogTemp });
    await pauseGate.wait(signal);
    const catalogHash = await hashFile(catalogTemp, signal, pauseGate);
  const existingCatalog = await lstat(catalogPath).catch(() => null);
  if (existingCatalog) { if (!existingCatalog.isFile() || existingCatalog.isSymbolicLink()) throw new Error('snapshot مقصد نوع نامعتبر دارد.'); await unlink(catalogPath); }
  await rename(catalogTemp, catalogPath);

  const libraryMarker = path.join(plan.libraryRoot, 'library.json');
  await assertRegularFile(libraryMarker);
  const markerHash = await hashFile(libraryMarker, signal, pauseGate);
  await pauseGate.wait(signal);
  await copyExpected(libraryMarker, path.join(validatedRoot, 'library.json'), markerHash, undefined, signal, pauseGate);
  await appendJournal(journalPath, { event: 'catalog_snapshot', catalogSha256: catalogHash, libraryMarkerSha256: markerHash });
  for (const asset of plan.assets) {
    await pauseGate.wait(signal);
    if (signal.aborted) {
      report({ jobId: planId, phase: 'cancelled', filesDone, filesTotal: plan.assets.length, bytesDone, totalBytes, message: 'بکاپ لغو شد؛ فایل‌های تأییدشده و دفتر ثبت برای ادامه نگه داشته شدند.' });
      throw new DOMException('Backup cancelled', 'AbortError');
    }
    const source = path.resolve(plan.libraryRoot, asset.relativePath);
    const target = path.resolve(validatedRoot, asset.relativePath);
    if (!isWithin(plan.libraryRoot, source) || !isWithin(validatedRoot, target)) throw new Error('مسیر فایل از ریشهٔ مجاز خارج می‌شود.');
    await assertNoReparsePath(source);
    await ensureDirectory(validatedRoot, path.dirname(target));
    let copiedBytes = 0;
    await copyExpected(source, target, asset.sha256, asset.sizeBytes, signal, pauseGate, (chunkBytes) => {
      copiedBytes += chunkBytes;
      report({ jobId: planId, phase: 'copying', filesDone, filesTotal: plan.assets.length, bytesDone: bytesDone + copiedBytes, totalBytes, currentName: path.basename(source) });
    });
    filesDone += 1;
    bytesDone += asset.sizeBytes;
    await appendJournal(journalPath, { event: 'asset_verified', assetId: asset.assetId, relativePath: asset.relativePath, sha256: asset.sha256, sizeBytes: asset.sizeBytes });
    report({ jobId: planId, phase: 'copying', filesDone, filesTotal: plan.assets.length, bytesDone, totalBytes, currentName: path.basename(source) });
  }
  if (signal.aborted) {
    report({ jobId: planId, phase: 'cancelled', filesDone, filesTotal: plan.assets.length, bytesDone, totalBytes, message: 'بکاپ لغو شد؛ snapshot قبلی معتبر باقی ماند.' });
    throw new DOMException('Backup cancelled', 'AbortError');
  }
  const manifest: BackupManifest = {
    product: 'Cutora', schemaVersion: 1, state: 'verified', libraryId: plan.libraryId, revision: plan.revision, createdAt: new Date().toISOString(),
    assetCount: plan.assets.length, totalBytes, catalogSha256: catalogHash, libraryMarkerSha256: markerHash, assets: plan.assets,
  };
  const manifestPath = path.join(snapshotDirectory, 'backup.json');
  const manifestTemp = `${manifestPath}.${plan.planId}.tmp`;
  const staleManifest = await lstat(manifestTemp).catch(() => null);
  if (staleManifest) { if (!staleManifest.isFile() || staleManifest.isSymbolicLink()) throw new Error('manifest موقت نوع نامعتبر دارد.'); await unlink(manifestTemp); }
  const manifestHandle = await open(manifestTemp, 'wx');
  try { await manifestHandle.writeFile(`${JSON.stringify(manifest, null, 2)}\n`, 'utf8'); await manifestHandle.sync(); }
  finally { await manifestHandle.close(); }
  await rename(manifestTemp, manifestPath);
  const pointer: BackupPointer = {
    product: 'Cutora', schemaVersion: 1, libraryId: plan.libraryId, currentRevision: plan.revision,
    manifestSha256: await hashFile(manifestPath), updatedAt: manifest.createdAt,
  };
  await writeJsonAtomically(path.join(validatedRoot, 'current.json'), pointer);
  await unlink(path.join(validatedRoot, 'backup.inprogress.json')).catch(() => undefined);
  await appendJournal(journalPath, { event: 'backup_verified', assetCount: manifest.assetCount, totalBytes });
  report({ jobId: planId, phase: 'completed', filesDone, filesTotal: plan.assets.length, bytesDone, totalBytes, message: 'بکاپ مستقل با checksum تأیید شد.' });
  return validatedRoot;
}

export async function listRecoverableBackups(libraryRoot: string): Promise<BackupRecovery[]> {
  const library = await validateDirectory(libraryRoot);
  const directory = path.join(library, 'staging', 'backups');
  try { await assertNoReparsePath(directory); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []; throw error; }
  const files = await readdir(directory, { withFileTypes: true });
  const results: BackupRecovery[] = [];
  for (const entry of files) {
    if (!entry.isFile() || !/^[0-9a-f-]{36}\.json$/i.test(entry.name)) continue;
    const planId = entry.name.slice(0, -5);
    const plan = JSON.parse(await readFile(path.join(directory, entry.name), 'utf8')) as BackupPlan;
    if (plan.schemaVersion !== 1 || plan.planId !== planId || plan.libraryRoot !== library || !/^[0-9a-f]{64}$/i.test(plan.revision)) continue;
    const { revision, ...body } = plan;
    if (createHash('sha256').update(JSON.stringify(body)).digest('hex') !== revision) continue;
    const backupRoot = path.join(plan.destinationRoot, `Cutora-Backup-${plan.libraryId}`);
    const complete = await readVerifiedManifest(backupRoot).then((backup) => {
      if (backup.manifest.libraryId !== plan.libraryId) return false;
      const covered = new Set(backup.manifest.assets.map((asset) => `${asset.sha256}:${asset.relativePath}`));
      return plan.assets.every((asset) => covered.has(`${asset.sha256}:${asset.relativePath}`));
    }).catch(() => false);
    if (complete) continue;
    const marker = await readFile(path.join(backupRoot, 'backup.inprogress.json'), 'utf8').then((content) => {
      const value = JSON.parse(content) as { planId?: string };
      return value.planId === planId;
    }).catch(() => false);
    let destinationAvailable = false;
    try { await validateSeparateStorage(library, plan.destinationRoot); destinationAvailable = true; }
    catch { destinationAvailable = false; }
    results.push({
      planId, state: marker ? 'copying' : 'planned', assetCount: plan.assets.length,
      totalBytes: plan.totalBytes, destinationName: path.basename(plan.destinationRoot), destinationAvailable,
    });
  }
  return results.sort((left, right) => left.planId.localeCompare(right.planId));
}

async function readVerifiedManifest(backupRoot: string): Promise<{ root: string; manifest: BackupManifest; catalogPath: string }> {
  const root = await validateDirectory(backupRoot);
  let manifest: BackupManifest;
  let catalogPath: string;
  let pointer: BackupPointer | null = null;
  const pointerPath = path.join(root, 'current.json');
  try {
    await assertRegularFile(pointerPath);
    pointer = JSON.parse(await readFile(pointerPath, 'utf8')) as BackupPointer;
    if (pointer.product !== 'Cutora' || pointer.schemaVersion !== 1 || !/^[a-f0-9]{64}$/i.test(pointer.currentRevision)
      || !/^[a-f0-9]{64}$/i.test(pointer.manifestSha256)) throw new Error('نشانگر نسخهٔ فعلی بکاپ معتبر نیست.');
    const snapshotDirectory = path.join(root, 'catalog', 'snapshots', pointer.currentRevision);
    const manifestPath = path.join(snapshotDirectory, 'backup.json');
    await assertRegularFile(manifestPath);
    if (await hashFile(manifestPath) !== pointer.manifestSha256) throw new Error('manifest نسخهٔ فعلی با نشانگر بکاپ برابر نیست.');
    manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as BackupManifest;
    catalogPath = path.join(snapshotDirectory, 'cutora.sqlite');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    // Read backups produced by the first private 0.1.1 build.
    const legacyManifestPath = path.join(root, 'backup.json');
    await assertRegularFile(legacyManifestPath);
    manifest = JSON.parse(await readFile(legacyManifestPath, 'utf8')) as BackupManifest;
    catalogPath = path.join(root, 'catalog', 'cutora.sqlite');
  }
  if (manifest.product !== 'Cutora' || manifest.schemaVersion !== 1 || manifest.state !== 'verified'
    || typeof manifest.libraryId !== 'string' || !Array.isArray(manifest.assets)
    || manifest.assetCount !== manifest.assets.length) throw new Error('manifest بکاپ معتبر یا کامل نیست.');
  const markerPath = path.join(root, 'library.json');
  await assertRegularFile(markerPath);
  await assertRegularFile(catalogPath);
  if (await hashFile(markerPath) !== manifest.libraryMarkerSha256 || await hashFile(catalogPath) !== manifest.catalogSha256) {
    throw new Error('snapshot کتابخانه یا شناسنامهٔ بکاپ با manifest برابر نیست.');
  }
  if (pointer && (pointer.libraryId !== manifest.libraryId || pointer.currentRevision !== manifest.revision)) throw new Error('شناسهٔ snapshot با نشانگر نسخهٔ فعلی یکسان نیست.');
  for (const asset of manifest.assets) {
    if (!safeRelativePath(asset.relativePath) || !/^[a-f0-9]{64}$/i.test(asset.sha256) || !Number.isSafeInteger(asset.sizeBytes) || asset.sizeBytes < 0) {
      throw new Error('یکی از سطرهای manifest بکاپ نامعتبر است.');
    }
  }
  return { root, manifest, catalogPath };
}

export async function createRestorePreview(backupRoot: string, destinationRoot: string): Promise<RestorePreview> {
  const { root: backup, manifest, catalogPath } = await readVerifiedManifest(backupRoot);
  const destination = await validateDirectory(destinationRoot);
  if (isWithin(backup, destination) || isWithin(destination, backup)) throw new Error('مقصد بازیابی نباید همان پوشهٔ بکاپ یا پوشهٔ داخل آن باشد.');
  const entries = await readdir(destination);
  const conflicts = entries.length;
  const outputRoot = path.join(destination, `Cutora-Restored-${manifest.libraryId}`);
  if (await lstat(outputRoot).catch(() => null)) throw new Error('پوشهٔ کتابخانهٔ بازیابی‌شده از قبل وجود دارد؛ برای محافظت از فایل‌ها مقصد تازه‌ای انتخاب کنید.');
  let missingCount = 0;
  let changedCount = 0;
  for (const asset of manifest.assets) {
    const source = path.resolve(backup, asset.relativePath);
    if (!isWithin(backup, source)) { changedCount += 1; continue; }
    try {
      await assertNoReparsePath(source);
      const details = await lstat(source);
      if (!details.isFile() || details.isSymbolicLink() || details.size !== asset.sizeBytes || await hashFile(source) !== asset.sha256) changedCount += 1;
    } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') missingCount += 1; else changedCount += 1; }
  }
  const totalBytes = manifest.assets.reduce((sum, asset) => sum + asset.sizeBytes, 0);
  const available = await freeBytes(destination);
  if (available !== null && available < totalBytes + reserveBytes) throw new Error('فضای مقصد برای بازیابی کامل و حاشیهٔ امن کافی نیست.');
  const planId = randomUUID();
  activeRestorePlans.set(planId, { planId, backupRoot: backup, destinationRoot: destination, outputRoot, manifest, catalogPath });
  return { planId, assetCount: manifest.assets.length, totalBytes, freeBytes: available, backupName: path.basename(backup), destinationName: path.basename(destination), missingCount, changedCount, conflicts };
}

export async function runRestorePlan(planId: string, signal: AbortSignal, report: (progress: BackupProgress) => void, pauseGate: PauseGate = new PauseGate()): Promise<{ libraryRoot: string; libraryId: string; backupRoot: string | null }> {
  const plan = activeRestorePlans.get(planId);
  if (!plan) throw new Error('طرح بازیابی پیدا نشد؛ بکاپ و مقصد را دوباره انتخاب کنید.');
  if (plan.manifest.assetCount !== plan.manifest.assets.length) throw new Error('تعداد رسانه‌های طرح بازیابی تغییر کرده است.');
  const { root: backup, manifest, catalogPath } = await readVerifiedManifest(plan.backupRoot);
  const destination = await validateDirectory(plan.destinationRoot);
  if (backup !== plan.backupRoot || destination !== plan.destinationRoot) throw new Error('هویت مقصد پس از پیش‌نمایش تغییر کرده است.');
  if (manifest.revision !== plan.manifest.revision || catalogPath !== plan.catalogPath) throw new Error('نسخهٔ بکاپ پس از پیش‌نمایش تغییر کرده است؛ بازیابی را دوباره پیش‌نمایش کنید.');
  if (await lstat(plan.outputRoot).catch(() => null)) throw new Error('پوشهٔ مقصد بازیابی دیگر خالی نیست.');
  await mkdir(plan.outputRoot);
  const outputRoot = await validateDirectory(plan.outputRoot);
  const markerPath = path.join(outputRoot, 'restore.inprogress.json');
  const markerHandle = await open(markerPath, 'wx');
  try { await markerHandle.writeFile(`${JSON.stringify({ product: 'Cutora', schemaVersion: 1, libraryId: manifest.libraryId, backupCreatedAt: manifest.createdAt })}\n`, 'utf8'); await markerHandle.sync(); }
  finally { await markerHandle.close(); }
  const dirs = ['catalog', 'originals', 'manifests', 'collections', 'projects', 'ready', 'cache', 'staging'];
  for (const dir of dirs) await ensureDirectory(outputRoot, path.join(outputRoot, dir));
  const filesTotal = manifest.assets.length + 1;
  const totalBytes = manifest.totalBytes;
  let filesDone = 0;
  let bytesDone = 0;
  report({ jobId: planId, phase: 'copying', filesDone, filesTotal, bytesDone, totalBytes, message: 'بازیابی در یک پوشهٔ تازه آغاز شد…' });
  await pauseGate.wait(signal);
  await copyExpected(catalogPath, path.join(outputRoot, 'catalog', 'cutora.sqlite'), manifest.catalogSha256, undefined, signal, pauseGate);
  filesDone += 1;
  for (const asset of manifest.assets) {
    await pauseGate.wait(signal);
    if (signal.aborted) {
      report({ jobId: planId, phase: 'cancelled', filesDone, filesTotal, bytesDone, totalBytes, message: 'بازیابی لغو شد؛ مقصد نیمه‌کاره باقی ماند و فایل دیگری بازنویسی نشد.' });
      throw new DOMException('Restore cancelled', 'AbortError');
    }
    const source = path.resolve(backup, asset.relativePath);
    const target = path.resolve(outputRoot, asset.relativePath);
    if (!isWithin(backup, source) || !isWithin(outputRoot, target)) throw new Error('مسیر رسانه از ریشهٔ مجاز خارج می‌شود.');
    await assertRegularFile(source);
    await ensureDirectory(outputRoot, path.dirname(target));
    let copiedBytes = 0;
    await copyExpected(source, target, asset.sha256, asset.sizeBytes, signal, pauseGate, (chunkBytes) => {
      copiedBytes += chunkBytes;
      report({ jobId: planId, phase: 'copying', filesDone, filesTotal, bytesDone: bytesDone + copiedBytes, totalBytes, currentName: path.basename(source) });
    });
    filesDone += 1;
    bytesDone += asset.sizeBytes;
    report({ jobId: planId, phase: 'copying', filesDone, filesTotal, bytesDone, totalBytes, currentName: path.basename(source) });
  }
  await pauseGate.wait(signal);
  await copyExpected(path.join(backup, 'library.json'), path.join(outputRoot, 'library.json'), manifest.libraryMarkerSha256, undefined, signal, pauseGate);
  await unlink(markerPath);
  activeRestorePlans.delete(planId);
  report({ jobId: planId, phase: 'completed', filesDone, filesTotal, bytesDone, totalBytes, message: 'فایل‌ها و فهرست کتابخانه در مقصد تازه تأیید شدند.' });
  let independentBackupRoot: string | null = null;
  try { await validateSeparateStorage(outputRoot, backup); independentBackupRoot = backup; }
  catch { independentBackupRoot = null; }
  return { libraryRoot: outputRoot, libraryId: manifest.libraryId, backupRoot: independentBackupRoot };
}

export async function readBackupStatus(backupRoot: string | null, libraryId: string | null, currentHashes: string[] = []): Promise<{ state: 'not-configured' | 'pending' | 'verified' | 'offline' | 'needs-review'; root: string | null; verifiedAt: string | null; assetCount: number; pendingCount: number; message: string | null }> {
  if (!backupRoot) return {
    state: currentHashes.length ? 'pending' : 'not-configured', root: null, verifiedAt: null, assetCount: 0,
    pendingCount: currentHashes.length, message: currentHashes.length ? 'برای این کتابخانه مقصد بکاپ مستقل انتخاب نشده است.' : null,
  };
  let canonicalRoot: string;
  try { canonicalRoot = await validateDirectory(backupRoot); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { state: 'offline', root: backupRoot, verifiedAt: null, assetCount: 0, pendingCount: currentHashes.length, message: 'مقصد بکاپ در دسترس نیست؛ دیسک بکاپ را وصل کنید.' };
    return { state: 'needs-review', root: backupRoot, verifiedAt: null, assetCount: 0, pendingCount: currentHashes.length, message: error instanceof Error ? error.message : 'مقصد بکاپ نیاز به بررسی دارد.' };
  }
  try {
    const { root, manifest } = await readVerifiedManifest(canonicalRoot);
    if (libraryId && manifest.libraryId !== libraryId) return { state: 'needs-review', root: backupRoot, verifiedAt: manifest.createdAt, assetCount: manifest.assetCount, pendingCount: currentHashes.length, message: 'این بکاپ متعلق به کتابخانهٔ فعال دیگری است.' };
    for (const asset of manifest.assets) {
      const target = path.resolve(root, asset.relativePath);
      if (!isWithin(root, target) || target === root) throw new Error('مسیر رسانه در بکاپ از ریشه بیرون می‌رود.');
      await assertNoReparsePath(target);
      const details = await lstat(target);
      if (!details.isFile() || details.isSymbolicLink() || details.size !== asset.sizeBytes) throw new Error(`فایل ثبت‌شده در بکاپ مفقود یا تغییراندازه‌داده است: ${path.basename(target)}`);
    }
    const backedUp = new Set(manifest.assets.map((asset) => asset.sha256));
    const pendingCount = [...new Set(currentHashes)].filter((sha256) => !backedUp.has(sha256)).length;
    return {
      state: pendingCount ? 'pending' : 'verified', root: backupRoot, verifiedAt: manifest.createdAt,
      assetCount: manifest.assetCount, pendingCount,
      message: pendingCount ? `${pendingCount.toLocaleString('fa-IR')} فایل تازه در انتظار بکاپ است.` : null,
    };
  } catch (error) {
    return { state: 'needs-review', root: backupRoot, verifiedAt: null, assetCount: 0, pendingCount: currentHashes.length, message: error instanceof Error ? error.message : 'بکاپ نیاز به بررسی دارد.' };
  }
}
