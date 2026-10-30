import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { access, lstat, mkdir, open, readFile, readdir, realpath, rename, stat, statfs, unlink } from 'node:fs/promises';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { assertNoReparsePath } from './library';
import { PauseGate } from './pause-gate';
import type { TransferPreview, TransferProgress, TransferRecovery, TransferRole } from '../shared/contracts';
import type { CatalogPort } from './importer';

interface TransferReplica {
  role: string;
  rootPath: string | null;
  relativePath: string | null;
  checksum: string;
  integrityState: string;
  availabilityState: string;
  externalSourceId: string | null;
  externalRoot: string | null;
}

interface TransferAsset {
  assetId: string;
  sha256: string;
  sizeBytes: number;
  mediaKind: string;
  fileName: string | null;
  modifiedMs: number | null;
  labels: Array<{ name: string; kind: 'event' | 'topic' }>;
  replicas: TransferReplica[];
}

interface TransferFile {
  assetId: string;
  sha256: string;
  sizeBytes: number;
  mediaKind: string;
  fileName: string;
  modifiedMs: number | null;
  labels: Array<{ name: string; kind: 'event' | 'topic' }>;
  relativePath: string;
  sourceRoot: string | null;
  sourceRelativePath: string | null;
  sourceSize: number | null;
  sourceMtimeNs: string | null;
  sourceDev: string | null;
  sourceIno: string | null;
  reuseTarget: boolean;
}

interface TransferPlan {
  schemaVersion: 1;
  planId: string;
  role: TransferRole;
  libraryRoot: string;
  libraryId: string;
  destinationParent: string;
  packageRoot: string;
  createdAt: string;
  revision: string;
  state: 'planned' | 'copying' | 'cancelled' | 'failed' | 'completed';
  filesDone: number;
  files: TransferFile[];
}

export interface TransferResult {
  filesDone: number;
  filesTotal: number;
  bytesDone: number;
  totalBytes: number;
  copiedCount: number;
  reusedCount: number;
  cancelled: boolean;
}

interface ManagedReplicaRow {
  replicaId: string;
  rootPath: string;
  relativePath: string;
  checksum: string;
  assetId: string;
}

export async function relinkManagedPackage(
  libraryRoot: string,
  oldParent: string,
  newParent: string,
  role: TransferRole,
  catalog: CatalogPort,
): Promise<{ relinked: number; parent: string }> {
  const { parent, libraryId } = await getSafeTargetRoot(newParent, libraryRoot);
  const oldRoot = path.join(oldParent, packageFolder(role, libraryId));
  const packageRoot = path.join(parent, packageFolder(role, libraryId));
  if (oldRoot.toLowerCase() === packageRoot.toLowerCase()) throw new Error('محل انتخاب‌شده همان مسیر فعلی است.');
  const markerPath = path.join(packageRoot, 'cutora-package.json');
  await assertNoReparsePath(markerPath);
  const marker = JSON.parse(await readFile(markerPath, 'utf8')) as { product?: string; schemaVersion?: number; role?: string; libraryId?: string };
  if (marker.product !== 'Cutora' || marker.schemaVersion !== 1 || marker.role !== role || marker.libraryId !== libraryId) {
    throw new Error('شناسنامهٔ بسته با کتابخانه و نوع انتخاب‌شده سازگار نیست.');
  }
  const registered = await catalog.request<ManagedReplicaRow[]>('list-managed-replicas', { role });
  const rows = registered.filter((row) => row.rootPath.toLowerCase() === oldRoot.toLowerCase());
  const alreadyRelinked = rows.length === 0;
  if (alreadyRelinked) rows.push(...registered.filter((row) => row.rootPath.toLowerCase() === packageRoot.toLowerCase()));
  if (rows.length === 0) throw new Error('هیچ نسخهٔ ثبت‌شده‌ای برای مسیر قبلی پیدا نشد.');
  if (rows.length > 5000) throw new Error('تعداد نسخه‌ها برای یک بار اتصال بیش از حد است.');
  for (const row of rows) {
    if (!safeRelativePath(row.relativePath) || !/^[a-f0-9]{64}$/i.test(row.checksum)) {
      throw new Error('مشخصات نسخهٔ ثبت‌شده معتبر نیست.');
    }
    const candidate = path.resolve(packageRoot, row.relativePath);
    if (!isWithin(packageRoot, candidate) || candidate === packageRoot) throw new Error('مسیر فایل از بسته خارج می‌شود.');
    await assertNoReparsePath(candidate);
    const details = await lstat(candidate);
    if (!details.isFile() || details.isSymbolicLink() || await hashFile(candidate) !== row.checksum) {
      throw new Error('دست‌کم یک فایل بسته با checksum ثبت‌شده برابر نیست؛ هیچ مسیری تغییر نکرد.');
    }
  }
  if (alreadyRelinked) return { relinked: rows.length, parent };
  const result = await catalog.request<{ relinked: number }>('complete-managed-relink', {
    role, oldRoot, newRoot: packageRoot, replicaIds: rows.map((row) => row.replicaId),
  });
  return { relinked: result.relinked, parent };
}

const reserveBytes = 64 * 1024 * 1024;

function isWithin(parent: string, candidate: string): boolean {
  const relative = path.relative(parent, candidate);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

function safeRelativePath(value: string): boolean {
  return Boolean(value) && !path.isAbsolute(value) && !/^[a-z]:/i.test(value)
    && value.split(/[\\/]/).every((segment) => segment && segment !== '.' && segment !== '..');
}

function safeLeafName(value: string): string {
  const normalized = path.basename(value).normalize('NFC').replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, '_').replace(/[ .]+$/g, '').trim();
  const extension = path.extname(normalized).slice(0, 16);
  let stem = path.basename(normalized, path.extname(normalized)).slice(0, 84).replace(/[ .]+$/g, '');
  if (!stem || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(stem)) stem = 'رسانه';
  return `${stem}${extension}`;
}

function packageFolder(role: TransferRole, libraryId: string): string {
  return `Cutora-${role === 'working' ? 'Workspace' : 'Archive'}-${libraryId}`;
}

async function hashFile(filePath: string, signal?: AbortSignal, pauseGate?: PauseGate, onChunk?: (bytes: number) => void): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(filePath, signal ? { signal } : undefined)) {
    if (signal && pauseGate) await pauseGate.wait(signal);
    hash.update(chunk as Buffer);
    onChunk?.((chunk as Buffer).length);
  }
  return hash.digest('hex');
}

function revisionFor(plan: TransferPlan): string {
  const { revision: _revision, state: _state, filesDone: _filesDone, ...body } = plan;
  return createHash('sha256').update(JSON.stringify(body)).digest('hex');
}

async function getFreeBytes(target: string): Promise<number | null> {
  try {
    const details = await statfs(target, { bigint: true });
    return Number(details.bavail * details.bsize);
  } catch { return null; }
}

async function getLibraryId(libraryRoot: string): Promise<string> {
  const markerPath = path.join(libraryRoot, 'library.json');
  await assertNoReparsePath(markerPath);
  const marker = JSON.parse(await readFile(markerPath, 'utf8')) as { product?: string; schemaVersion?: number; libraryId?: string };
  if (marker.product !== 'Cutora' || marker.schemaVersion !== 1 || typeof marker.libraryId !== 'string' || !/^[0-9a-f-]{36}$/i.test(marker.libraryId)) {
    throw new Error('شناسنامهٔ کتابخانه معتبر نیست.');
  }
  return marker.libraryId;
}

async function getSafeTargetRoot(candidate: string, libraryRoot: string): Promise<{ parent: string; libraryId: string }> {
  if (!path.isAbsolute(candidate)) throw new Error('مسیر مقصد باید مطلق باشد.');
  const parentLink = await lstat(candidate);
  if (!parentLink.isDirectory() || parentLink.isSymbolicLink()) throw new Error('مقصد انتقال باید پوشهٔ واقعی و موجود باشد.');
  await assertNoReparsePath(candidate);
  const parent = await realpath(candidate);
  if (path.parse(parent).root.toLowerCase() === parent.toLowerCase()) throw new Error('ریشهٔ درایو را به‌عنوان مقصد انتقال انتخاب نکنید.');
  const library = await realpath(libraryRoot);
  if (isWithin(library, parent) || isWithin(parent, library)) throw new Error('مقصد انتقال و کتابخانه نباید داخل یکدیگر باشند.');
  const libraryId = await getLibraryId(library);
  return { parent, libraryId };
}

async function chooseSource(asset: TransferAsset, libraryRoot: string): Promise<{
  root: string; relativePath: string; size: number; mtimeNs: string; dev: string; ino: string;
}> {
  const candidates = asset.replicas
    .filter((replica) => replica.availabilityState !== 'offline' && replica.checksum === asset.sha256 && replica.relativePath && safeRelativePath(replica.relativePath))
    .map((replica) => ({
      replica,
      root: replica.role === 'original' ? libraryRoot : replica.role === 'external' ? replica.externalRoot : replica.rootPath,
    }))
    .filter((candidate): candidate is { replica: TransferReplica; root: string } => typeof candidate.root === 'string');
  for (const candidate of candidates) {
    const sourcePath = path.resolve(candidate.root, candidate.replica.relativePath!);
    if (!isWithin(candidate.root, sourcePath) || sourcePath === candidate.root) continue;
    try {
      await assertNoReparsePath(sourcePath);
      const link = await lstat(sourcePath);
      if (!link.isFile() || link.isSymbolicLink()) continue;
      const root = await realpath(candidate.root);
      const actual = await realpath(sourcePath);
      if (!isWithin(root, actual)) continue;
      const before = await stat(actual, { bigint: true });
      if (Number(before.size) !== asset.sizeBytes || await hashFile(actual) !== asset.sha256) continue;
      return { root, relativePath: path.relative(root, actual), size: Number(before.size), mtimeNs: String(before.mtimeNs), dev: String(before.dev), ino: String(before.ino) };
    } catch {
      // Try another verified replica without changing any candidate source.
    }
  }
  throw new Error(`هیچ نسخهٔ آنلاین و هم‌هشی برای «${asset.fileName ?? asset.assetId}» پیدا نشد.`);
}

async function inspectPackageRoot(packageRoot: string, libraryId: string, role: TransferRole): Promise<void> {
  const existing = await lstat(packageRoot).catch((error) => {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  });
  if (!existing) return;
  if (!existing.isDirectory() || existing.isSymbolicLink()) throw new Error('پوشهٔ مقصد موجود پیوند یا نوع نامعتبر دارد.');
  await assertNoReparsePath(packageRoot);
  const markerPath = path.join(packageRoot, 'cutora-package.json');
  try {
    await assertNoReparsePath(markerPath);
    const marker = JSON.parse(await readFile(markerPath, 'utf8')) as { product?: string; schemaVersion?: number; libraryId?: string; role?: string };
    if (marker.product !== 'Cutora' || marker.schemaVersion !== 1 || marker.libraryId !== libraryId || marker.role !== role) {
      throw new Error('پوشهٔ مقصد متعلق به یک کتابخانه یا نوع انتقال دیگر است.');
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    if ((await readdir(packageRoot)).length > 0) throw new Error('پوشهٔ مقصد خالی نیست و شناسنامهٔ Cutora ندارد؛ فایل‌ها دست‌نخورده ماندند.');
  }
}

export async function createTransferPreview(
  libraryRoot: string,
  destinationRoot: string,
  role: TransferRole,
  assetIds: string[],
  catalog: CatalogPort,
): Promise<TransferPreview> {
  if (!['working', 'archive'].includes(role)) throw new Error('نقش انتقال پشتیبانی نمی‌شود.');
  if (!Array.isArray(assetIds) || assetIds.length < 1 || assetIds.length > 5000
    || assetIds.some((id) => typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id))) {
    throw new Error('انتقال باید شامل ۱ تا ۵۰۰۰ رسانهٔ معتبر باشد.');
  }
  const ids = [...new Set(assetIds)];
  if (ids.length !== assetIds.length) throw new Error('فهرست انتخاب‌شده رسانهٔ تکراری دارد؛ انتخاب را تازه کنید.');
  const library = await realpath(libraryRoot);
  const parentDetails = await getSafeTargetRoot(destinationRoot, library);
  const root = parentDetails.parent;
  const libraryId = parentDetails.libraryId;
  const packageRoot = path.join(root, packageFolder(role, libraryId));
  await inspectPackageRoot(packageRoot, libraryId, role);
  const assets = await catalog.request<TransferAsset[]>('get-transfer-assets', { assetIds: ids });
  const files: TransferFile[] = [];
  let totalBytes = 0;
  let copyBytes = 0;
  let copyCount = 0;
  let reuseCount = 0;
  for (const asset of assets) {
    if (!asset.fileName || !/^[a-f0-9]{64}$/i.test(asset.sha256) || !Number.isSafeInteger(asset.sizeBytes) || asset.sizeBytes < 0) {
      throw new Error('مشخصات یکی از رسانه‌های انتخاب‌شده ناقص است.');
    }
    const relativePath = path.join('media', asset.assetId, safeLeafName(asset.fileName));
    const target = path.resolve(packageRoot, relativePath);
    if (!safeRelativePath(relativePath) || !isWithin(packageRoot, target)) throw new Error('مسیر مقصد رسانه معتبر نیست.');
    await assertNoReparsePath(target).catch((error) => { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; });
    let reuseTarget = false;
    const targetLink = await lstat(target).catch((error) => {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    });
    if (targetLink) {
      if (!targetLink.isFile() || targetLink.isSymbolicLink()) throw new Error(`مقصد «${asset.fileName}» فایل عادی نیست؛ چیزی بازنویسی نشد.`);
      if (await hashFile(target) !== asset.sha256) throw new Error(`مقصد «${asset.fileName}» محتوای دیگری دارد؛ چیزی بازنویسی نشد.`);
      reuseTarget = true;
    }
    let source: Awaited<ReturnType<typeof chooseSource>> | null = null;
    if (!reuseTarget) source = await chooseSource(asset, library);
    files.push({
      assetId: asset.assetId, sha256: asset.sha256, sizeBytes: asset.sizeBytes, mediaKind: asset.mediaKind,
      fileName: asset.fileName, modifiedMs: asset.modifiedMs, labels: asset.labels, relativePath,
      sourceRoot: source?.root ?? null, sourceRelativePath: source?.relativePath ?? null,
      sourceSize: source?.size ?? null, sourceMtimeNs: source?.mtimeNs ?? null,
      sourceDev: source?.dev ?? null, sourceIno: source?.ino ?? null, reuseTarget,
    });
    totalBytes += asset.sizeBytes;
    if (reuseTarget) reuseCount += 1;
    else { copyCount += 1; copyBytes += asset.sizeBytes; }
  }
  const freeBytes = await getFreeBytes(root);
  if (freeBytes !== null && freeBytes < copyBytes + reserveBytes) throw new Error('فضای مقصد برای کپی کامل و حاشیهٔ امن کافی نیست.');
  const planId = randomUUID();
  const plan: TransferPlan = {
    schemaVersion: 1, planId, role, libraryRoot: library, libraryId,
    destinationParent: root, packageRoot, createdAt: new Date().toISOString(), revision: '', state: 'planned', filesDone: 0, files,
  };
  plan.revision = revisionFor(plan);
  const plansRoot = path.join(library, 'staging', 'transfers');
  await access(path.join(library, 'staging'));
  await assertNoReparsePath(plansRoot).catch(async (error) => {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    await mkdir(plansRoot, { recursive: false });
  });
  await assertNoReparsePath(plansRoot);
  const planPath = path.join(plansRoot, `${planId}.json`);
  const planHandle = await open(planPath, 'wx');
  try { await planHandle.writeFile(`${JSON.stringify(plan)}\n`, 'utf8'); await planHandle.sync(); }
  finally { await planHandle.close(); }
  return { planId, role, assetCount: files.length, copyCount, reuseCount, totalBytes, copyBytes, freeBytes, destinationName: path.basename(root) };
}

async function readTransferPlan(libraryRoot: string, planId: string): Promise<TransferPlan> {
  if (!/^[0-9a-f-]{36}$/i.test(planId)) throw new Error('شناسهٔ طرح انتقال معتبر نیست.');
  const library = await realpath(libraryRoot);
  const planPath = path.join(library, 'staging', 'transfers', `${planId}.json`);
  if (!isWithin(library, planPath)) throw new Error('طرح انتقال از کتابخانه خارج است.');
  await assertNoReparsePath(planPath);
  const link = await lstat(planPath);
  if (!link.isFile() || link.isSymbolicLink()) throw new Error('فایل طرح انتقال امن نیست.');
  const plan = JSON.parse(await readFile(planPath, 'utf8')) as TransferPlan;
  if (plan.schemaVersion !== 1 || plan.planId !== planId || plan.libraryRoot !== library || plan.revision !== revisionFor(plan)
    || !['working', 'archive'].includes(plan.role) || !Array.isArray(plan.files) || plan.files.length < 1 || plan.files.length > 5000
    || !Number.isSafeInteger(plan.filesDone) || plan.filesDone < 0 || plan.filesDone > plan.files.length
    || plan.libraryId !== await getLibraryId(library)
    || !path.isAbsolute(plan.destinationParent)
    || plan.packageRoot !== path.join(plan.destinationParent, packageFolder(plan.role, plan.libraryId))) {
    throw new Error('طرح انتقال تغییر کرده یا با این کتابخانه سازگار نیست.');
  }
  for (const file of plan.files) {
    const target = path.resolve(plan.packageRoot, file.relativePath);
    if (!/^[0-9a-f-]{36}$/i.test(file.assetId) || !safeRelativePath(file.relativePath)
      || !isWithin(plan.packageRoot, target) || !/^[a-f0-9]{64}$/i.test(file.sha256)
      || !Number.isSafeInteger(file.sizeBytes) || file.sizeBytes < 0) {
      throw new Error('یکی از مسیرهای طرح انتقال معتبر نیست.');
    }
  }
  return plan;
}

export async function getTransferPlanDetails(libraryRoot: string, planId: string): Promise<{ role: TransferRole; destinationParent: string }> {
  const plan = await readTransferPlan(libraryRoot, planId);
  return { role: plan.role, destinationParent: plan.destinationParent };
}

async function ensureDirectory(root: string, target: string): Promise<void> {
  const absoluteRoot = path.resolve(root);
  const absoluteTarget = path.resolve(target);
  if (!isWithin(absoluteRoot, absoluteTarget)) throw new Error('پوشهٔ انتقال از بستهٔ مدیریت‌شده خارج می‌شود.');
  let current = absoluteRoot;
  const relative = path.relative(absoluteRoot, absoluteTarget);
  for (const segment of relative.split(path.sep).filter(Boolean)) {
    current = path.join(current, segment);
    const existing = await lstat(current).catch((error) => {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    });
    if (existing) {
      if (!existing.isDirectory() || existing.isSymbolicLink()) throw new Error('یکی از پوشه‌های انتقال پیوند یا نوع نامعتبر دارد.');
      await assertNoReparsePath(current);
    } else await mkdir(current);
  }
}

async function ensurePackage(plan: TransferPlan): Promise<string> {
  const parent = await realpath(plan.destinationParent);
  if (parent !== plan.destinationParent) throw new Error('مقصد انتقال پس از پیش‌نمایش تغییر کرده است.');
  if (isWithin(plan.libraryRoot, parent) || isWithin(parent, plan.libraryRoot)) throw new Error('مقصد انتقال با کتابخانه تداخل دارد.');
  const existing = await lstat(plan.packageRoot).catch((error) => {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  });
  if (!existing) await mkdir(plan.packageRoot);
  else if (!existing.isDirectory() || existing.isSymbolicLink()) throw new Error('بستهٔ مقصد پوشهٔ امنی نیست.');
  const root = await realpath(plan.packageRoot);
  if (root !== plan.packageRoot) throw new Error('بستهٔ مقصد به مسیر دیگری هدایت می‌شود.');
  const markerPath = path.join(root, 'cutora-package.json');
  const markerLink = await lstat(markerPath).catch((error) => {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  });
  if (!markerLink) {
    if ((await readdir(root)).some((name) => name !== 'cutora-package.json')) throw new Error('بستهٔ مقصد بدون شناسنامه خالی نیست؛ چیزی تغییر نکرد.');
    const markerHandle = await open(markerPath, 'wx');
    try {
      await markerHandle.writeFile(`${JSON.stringify({ product: 'Cutora', schemaVersion: 1, libraryId: plan.libraryId, role: plan.role, createdAt: new Date().toISOString() }, null, 2)}\n`, 'utf8');
      await markerHandle.sync();
    } finally { await markerHandle.close(); }
  } else {
    if (!markerLink.isFile() || markerLink.isSymbolicLink()) throw new Error('شناسنامهٔ بستهٔ مقصد نوع نامعتبر دارد.');
    const marker = JSON.parse(await readFile(markerPath, 'utf8')) as { product?: string; schemaVersion?: number; libraryId?: string; role?: string };
    if (marker.product !== 'Cutora' || marker.schemaVersion !== 1 || marker.libraryId !== plan.libraryId || marker.role !== plan.role) {
      throw new Error('بستهٔ مقصد با این کتابخانه یا کار سازگار نیست.');
    }
  }
  return root;
}

async function writePlanState(libraryRoot: string, plan: TransferPlan, state: TransferPlan['state'], filesDone = plan.filesDone): Promise<void> {
  plan.state = state;
  plan.filesDone = filesDone;
  const planPath = path.join(libraryRoot, 'staging', 'transfers', `${plan.planId}.json`);
  const temporary = `${planPath}.${randomUUID()}.tmp`;
  const handle = await open(temporary, 'wx');
  try { await handle.writeFile(`${JSON.stringify(plan)}\n`, 'utf8'); await handle.sync(); }
  finally { await handle.close(); }
  await rename(temporary, planPath);
}

async function copyToManagedTarget(
  plan: TransferPlan,
  file: TransferFile,
  catalog: CatalogPort,
  signal: AbortSignal,
  pauseGate: PauseGate,
  report: (progress: TransferProgress) => void,
  baseBytes: number,
  filesDone: number,
  copiedCount: number,
  reusedCount: number,
): Promise<'copied' | 'reused'> {
  const target = path.resolve(plan.packageRoot, file.relativePath);
  await ensureDirectory(plan.packageRoot, path.dirname(target));
  const existing = await lstat(target).catch((error) => {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  });
  if (existing) {
    if (!existing.isFile() || existing.isSymbolicLink() || await hashFile(target, signal, pauseGate) !== file.sha256) {
      throw new Error(`مقصد «${file.fileName}» محتوای دیگری دارد؛ چیزی بازنویسی نشد.`);
    }
    await registerReplica(plan, file, catalog);
    return 'reused';
  }
  if (!file.sourceRoot || !file.sourceRelativePath || file.sourceSize === null || file.sourceMtimeNs === null || file.sourceDev === null || file.sourceIno === null) {
    throw new Error(`منبع معتبر «${file.fileName}» در طرح ذخیره نشده است.`);
  }
  const sourcePath = path.resolve(file.sourceRoot, file.sourceRelativePath);
  if (!safeRelativePath(file.sourceRelativePath) || !isWithin(file.sourceRoot, sourcePath)) throw new Error('مسیر منبع از ریشهٔ نسخهٔ ثبت‌شده خارج است.');
  await assertNoReparsePath(sourcePath);
  const sourceLink = await lstat(sourcePath);
  if (!sourceLink.isFile() || sourceLink.isSymbolicLink()) throw new Error(`نسخهٔ منبع «${file.fileName}» دیگر فایل معمولی نیست.`);
  const before = await stat(sourcePath, { bigint: true });
  if (Number(before.size) !== file.sourceSize || String(before.mtimeNs) !== file.sourceMtimeNs
    || String(before.dev) !== file.sourceDev || String(before.ino) !== file.sourceIno) {
    throw new Error(`نسخهٔ منبع «${file.fileName}» پس از پیش‌نمایش تغییر کرده است.`);
  }
  if (await hashFile(sourcePath, signal, pauseGate) !== file.sha256) throw new Error(`محتوای منبع «${file.fileName}» پس از پیش‌نمایش تغییر کرده است.`);
  const temporary = `${target}.cutora-partial`;
  const partial = await lstat(temporary).catch((error) => {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  });
  if (partial) {
    if (!partial.isFile() || partial.isSymbolicLink()) throw new Error('فایل موقت انتقال امن نیست.');
    if (partial.size === file.sizeBytes && await hashFile(temporary, signal, pauseGate) === file.sha256) {
      await rename(temporary, target);
      await registerReplica(plan, file, catalog);
      return 'copied';
    }
    await unlink(temporary);
  }
  const hash = createHash('sha256');
  let bytesCopied = 0;
  const digesting = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      void (async () => {
        await pauseGate.wait(signal);
        hash.update(chunk);
        bytesCopied += chunk.length;
        report({ jobId: plan.planId, role: plan.role, phase: 'copying', filesDone, filesTotal: plan.files.length, bytesDone: baseBytes + bytesCopied, totalBytes: plan.files.reduce((sum, item) => sum + item.sizeBytes, 0), copiedCount, reusedCount, currentName: file.fileName, paused: pauseGate.isPaused });
        callback(null, chunk);
      })().catch((error: unknown) => callback(error instanceof Error ? error : new Error('پردازش قطعهٔ انتقال انجام نشد.')));
    },
  });
  await pipeline(createReadStream(sourcePath, { signal }), digesting, createWriteStream(temporary, { flags: 'wx' }), { signal });
  const output = await open(temporary, 'r+');
  try { await output.sync(); } finally { await output.close(); }
  if (hash.digest('hex') !== file.sha256 || bytesCopied !== file.sizeBytes) throw new Error(`کپی «${file.fileName}» با checksum مورد انتظار برابر نیست.`);
  const after = await stat(sourcePath, { bigint: true });
  if (before.size !== after.size || before.mtimeNs !== after.mtimeNs || before.dev !== after.dev || before.ino !== after.ino) {
    throw new Error(`منبع «${file.fileName}» هنگام انتقال تغییر کرد.`);
  }
  if (await hashFile(temporary, signal, pauseGate) !== file.sha256) throw new Error(`بازخوانی مقصد «${file.fileName}» تأیید نشد.`);
  await rename(temporary, target);
  await registerReplica(plan, file, catalog);
  return 'copied';
}

async function registerReplica(plan: TransferPlan, file: TransferFile, catalog: CatalogPort): Promise<void> {
  await catalog.request('register-managed-replica', {
    assetId: file.assetId, role: plan.role, rootPath: plan.packageRoot, relativePath: file.relativePath, checksum: file.sha256,
  });
}

export async function runTransferPlan(
  libraryRoot: string,
  planId: string,
  catalog: CatalogPort,
  signal: AbortSignal,
  report: (progress: TransferProgress) => void,
  pauseGate: PauseGate = new PauseGate(),
  expectedDestinationRoot?: string,
): Promise<TransferResult> {
  const plan = await readTransferPlan(libraryRoot, planId);
  if (expectedDestinationRoot && (await realpath(expectedDestinationRoot)).toLowerCase() !== plan.destinationParent.toLowerCase()) {
    throw new Error('محل ذخیره پس از پیش‌نمایش تغییر کرده است؛ انتقال را دوباره پیش‌نمایش کنید.');
  }
  const packageRoot = await ensurePackage(plan);
  if (packageRoot !== plan.packageRoot) throw new Error('بستهٔ مقصد پس از پیش‌نمایش تغییر کرده است.');
  const pendingBytes = plan.files.filter((file) => !file.reuseTarget).reduce((sum, file) => sum + file.sizeBytes, 0);
  const freeBytes = await getFreeBytes(plan.destinationParent);
  if (freeBytes !== null && freeBytes < pendingBytes + reserveBytes) throw new Error('فضای مقصد پس از پیش‌نمایش کم شده است؛ انتقال را دوباره پیش‌نمایش کنید.');
  const totalBytes = plan.files.reduce((sum, file) => sum + file.sizeBytes, 0);
  let filesDone = 0;
  let bytesDone = 0;
  let copiedCount = 0;
  let reusedCount = 0;
  await writePlanState(plan.libraryRoot, plan, 'copying', plan.filesDone);
  report({ jobId: planId, role: plan.role, phase: 'copying', filesDone, filesTotal: plan.files.length, bytesDone, totalBytes, copiedCount, reusedCount, message: 'کپی تأییدشده آغاز شد؛ نسخهٔ مبدأ حفظ می‌شود.' });
  try {
    for (const file of plan.files) {
      if (signal.aborted) break;
      await pauseGate.wait(signal);
      const outcome = await copyToManagedTarget(plan, file, catalog, signal, pauseGate, report, bytesDone, filesDone, copiedCount, reusedCount);
      filesDone += 1;
      bytesDone += file.sizeBytes;
      if (outcome === 'copied') copiedCount += 1;
      else reusedCount += 1;
      await writePlanState(plan.libraryRoot, plan, 'copying', filesDone);
      report({ jobId: planId, role: plan.role, phase: 'copying', filesDone, filesTotal: plan.files.length, bytesDone, totalBytes, copiedCount, reusedCount, currentName: file.fileName });
    }
    if (signal.aborted) {
      await writePlanState(plan.libraryRoot, plan, 'cancelled', filesDone);
      report({ jobId: planId, role: plan.role, phase: 'cancelled', filesDone, filesTotal: plan.files.length, bytesDone, totalBytes, copiedCount, reusedCount, message: 'انتقال لغو شد؛ نسخه‌های کامل تأییدشده برای ادامه نگه داشته شدند.' });
      return { filesDone, filesTotal: plan.files.length, bytesDone, totalBytes, copiedCount, reusedCount, cancelled: true };
    }
    const manifestPath = path.join(packageRoot, 'manifests', `${planId}.json`);
    await ensureDirectory(packageRoot, path.dirname(manifestPath));
    const manifest = {
      product: 'Cutora', schemaVersion: 1, role: plan.role, libraryId: plan.libraryId, planId,
      createdAt: plan.createdAt,
      assets: plan.files.map((file) => ({ assetId: file.assetId, fileName: file.fileName, mediaKind: file.mediaKind,
        sizeBytes: file.sizeBytes, sha256: file.sha256, relativePath: file.relativePath, labels: file.labels })),
    };
    const manifestText = `${JSON.stringify(manifest, null, 2)}\n`;
    const priorManifest = await readFile(manifestPath, 'utf8').catch((error) => {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    });
    if (priorManifest !== null && priorManifest !== manifestText) throw new Error('manifest مقصد با همین طرح متفاوت است؛ چیزی بازنویسی نشد.');
    if (priorManifest === null) {
      const temporary = `${manifestPath}.${randomUUID()}.tmp`;
      const handle = await open(temporary, 'wx');
      try { await handle.writeFile(manifestText, 'utf8'); await handle.sync(); } finally { await handle.close(); }
      await rename(temporary, manifestPath);
    }
    await writePlanState(plan.libraryRoot, plan, 'completed', filesDone);
    report({ jobId: planId, role: plan.role, phase: 'completed', filesDone, filesTotal: plan.files.length, bytesDone, totalBytes, copiedCount, reusedCount, message: plan.role === 'working' ? 'نسخهٔ کاری روی فضای انتخاب‌شده تأیید شد؛ اصل‌ها حفظ شدند.' : 'آرشیو روی مقصد تأیید شد؛ هیچ نسخه‌ای از SSD یا کتابخانه حذف نشد.' });
    return { filesDone, filesTotal: plan.files.length, bytesDone, totalBytes, copiedCount, reusedCount, cancelled: false };
  } catch (error) {
    const cancelled = signal.aborted || (error as NodeJS.ErrnoException).name === 'AbortError';
    await writePlanState(plan.libraryRoot, plan, cancelled ? 'cancelled' : 'failed', filesDone).catch(() => undefined);
    report({ jobId: planId, role: plan.role, phase: cancelled ? 'cancelled' : 'failed', filesDone, filesTotal: plan.files.length, bytesDone, totalBytes, copiedCount, reusedCount, message: error instanceof Error ? error.message : 'انتقال انجام نشد.' });
    if (cancelled) return { filesDone, filesTotal: plan.files.length, bytesDone, totalBytes, copiedCount, reusedCount, cancelled: true };
    throw error;
  }
}

export async function listRecoverableTransfers(libraryRoot: string): Promise<TransferRecovery[]> {
  const library = await realpath(libraryRoot);
  const plansRoot = path.join(library, 'staging', 'transfers');
  const entries = await readdir(plansRoot).catch((error) => {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  });
  const recoverable: TransferRecovery[] = [];
  for (const entry of entries) {
    if (!/^[0-9a-f-]{36}\.json$/i.test(entry)) continue;
    try {
      const plan = await readTransferPlan(library, entry.slice(0, -5));
      if (!['planned', 'copying', 'cancelled', 'failed'].includes(plan.state)) continue;
      const destinationAvailable = await lstat(plan.destinationParent).then((details) => details.isDirectory() && !details.isSymbolicLink()).catch(() => false);
      recoverable.push({ planId: plan.planId, role: plan.role, state: plan.state as TransferRecovery['state'], assetCount: plan.files.length,
        totalBytes: plan.files.reduce((sum, file) => sum + file.sizeBytes, 0), destinationName: path.basename(plan.destinationParent), destinationAvailable });
    } catch {
      // Keep malformed plans out of the resume list; the original files remain untouched.
    }
  }
  return recoverable.sort((left, right) => left.planId.localeCompare(right.planId));
}
