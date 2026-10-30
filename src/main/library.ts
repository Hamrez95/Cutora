import { randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { access, lstat, mkdir, open, readFile, readdir, realpath, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

const markerName = 'library.json';
const ownedDirectories = ['catalog', 'originals', 'manifests', 'collections', 'projects', 'ready', 'cache', 'staging'];

export async function assertNoReparsePath(candidate: string): Promise<void> {
  const absolute = path.resolve(candidate);
  const parsed = path.parse(absolute);
  let current = parsed.root;
  for (const segment of absolute.slice(parsed.root.length).split(path.sep).filter(Boolean)) {
    current = path.join(current, segment);
    const details = await lstat(current);
    if (details.isSymbolicLink()) throw new Error('مسیر از پیوند یا junction عبور می‌کند.');
  }
}

export async function getReplicaAvailability(rootPath: string, relativePath: string | null): Promise<'online' | 'offline' | 'unknown'> {
  if (!relativePath || path.isAbsolute(relativePath)) return 'unknown';
  const root = path.resolve(rootPath);
  const target = path.resolve(root, relativePath);
  const relative = path.relative(root, target);
  if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) return 'unknown';
  try {
    await assertNoReparsePath(target);
    const details = await lstat(target);
    return details.isFile() && !details.isSymbolicLink() ? 'online' : 'offline';
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code === 'ENOENT' ? 'offline' : 'unknown';
  }
}

export interface LibraryMarker {
  product: 'Cutora';
  schemaVersion: 1;
  libraryId: string;
  createdAt: string;
}

export async function prepareLibrary(candidate: string): Promise<{ root: string; marker: LibraryMarker }> {
  if (!path.isAbsolute(candidate)) throw new Error('مسیر کتابخانه باید یک پوشهٔ محلی باشد.');
  const candidateRoot = path.resolve(candidate);
  if (path.parse(candidateRoot).root.toLowerCase() === candidateRoot.toLowerCase()) {
    throw new Error('برای محافظت از فایل‌های سیستم، خودِ ریشهٔ درایو را انتخاب نکنید.');
  }

  const rootStat = await lstat(candidateRoot);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) {
    throw new Error('مسیر انتخاب‌شده پوشهٔ امنی نیست.');
  }
  await assertNoReparsePath(candidateRoot);
  const root = await realpath(candidateRoot);

  let marker: LibraryMarker;
  const markerPath = path.join(root, markerName);
  try {
    const existing = JSON.parse(await readFile(markerPath, 'utf8')) as Partial<LibraryMarker>;
    if (existing.product !== 'Cutora' || existing.schemaVersion !== 1 || typeof existing.libraryId !== 'string') {
      throw new Error('ساختار فایل شناسنامهٔ کتابخانه شناخته‌شده نیست.');
    }
    marker = existing as LibraryMarker;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    const entries = await readdir(root);
    if (entries.length > 0) {
      throw new Error('این پوشه خالی نیست و کتابخانهٔ Cutora هم نیست؛ برای محافظت از فایل‌ها پوشهٔ دیگری انتخاب کنید.');
    }
    marker = {
      product: 'Cutora',
      schemaVersion: 1,
      libraryId: randomUUID(),
      createdAt: new Date().toISOString(),
    };
    await writeFile(markerPath, `${JSON.stringify(marker, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
  }

  for (const name of ownedDirectories) {
    const target = path.join(root, name);
    try {
      const details = await lstat(target);
      if (!details.isDirectory() || details.isSymbolicLink()) throw new Error(`پوشهٔ داخلی ${name} پیوند یا نوع نامعتبر دارد.`);
      if ((await realpath(target)).toLowerCase() !== target.toLowerCase()) throw new Error(`پوشهٔ داخلی ${name} از کتابخانه خارج می‌شود.`);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      await mkdir(target, { recursive: false });
    }
  }

  const probe = path.join(root, `.cutora-write-check-${randomUUID()}`);
  const file = await open(probe, constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY);
  try {
    await file.sync();
  } finally {
    await file.close();
    await unlink(probe);
  }
  await access(path.join(root, 'catalog'), constants.R_OK | constants.W_OK);
  await stat(markerPath);
  return { root, marker };
}
