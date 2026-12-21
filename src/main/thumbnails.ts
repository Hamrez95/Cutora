import { publishPartial } from './publish-partial';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, mkdir, open, readFile, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import type { LibraryThumbnail } from '../shared/contracts';
import { assertNoReparsePath } from './library';
import { getMediaToolsStatus, probeAndPreviewMedia } from './media-tools';

const maxThumbnailBytes = 2 * 1024 * 1024;

export async function getOrCreateLibraryThumbnail(
  libraryRoot: string,
  assetId: string,
  sha256: string,
  relativePath: string | null,
  ffprobePath: string | null,
  externalRoot: string | null = null,
): Promise<LibraryThumbnail> {
  if (!/^[0-9a-f-]{36}$/i.test(assetId) || !/^[a-f0-9]{64}$/i.test(sha256)) {
    throw new Error('شناسهٔ فایل پیش‌نمایش معتبر نیست.');
  }
  const root = path.resolve(libraryRoot);
  const cacheRoot = path.join(root, 'cache');
  await assertNoReparsePath(root);
  const rootDetails = await lstat(root);
  if (!rootDetails.isDirectory() || rootDetails.isSymbolicLink()) throw new Error('ریشهٔ کتابخانه برای ساخت preview معتبر نیست.');
  await assertNoReparsePath(cacheRoot);
  const cacheDetails = await lstat(cacheRoot);
  if (!cacheDetails.isDirectory() || cacheDetails.isSymbolicLink()) throw new Error('پوشهٔ cache کتابخانه امن نیست.');

  const thumbnailRoot = path.join(cacheRoot, 'thumbnails');
  try {
    await mkdir(thumbnailRoot, { recursive: false });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
  }
  await assertNoReparsePath(thumbnailRoot);
  const thumbnailRootDetails = await lstat(thumbnailRoot);
  if (!thumbnailRootDetails.isDirectory() || thumbnailRootDetails.isSymbolicLink()) throw new Error('پوشهٔ thumbnail کتابخانه امن نیست.');

  const target = path.join(thumbnailRoot, `${sha256.toLowerCase()}.jpg`);
  const readCached = async (): Promise<string | null> => {
    try {
      await assertNoReparsePath(target);
      const details = await lstat(target);
      if (!details.isFile() || details.isSymbolicLink() || details.size < 4 || details.size > maxThumbnailBytes) {
        throw new Error('thumbnail ذخیره‌شده نوع یا اندازهٔ مجاز ندارد.');
      }
      const bytes = await readFile(target);
      if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) {
        throw new Error('thumbnail ذخیره‌شده JPEG معتبر نیست.');
      }
      return `data:image/jpeg;base64,${bytes.toString('base64')}`;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
  };

  const cached = await readCached();
  if (cached) return { state: 'cached', dataUrl: cached };
  if (!relativePath) return { state: 'offline', dataUrl: null, message: 'مسیر نسخهٔ اصلی در کتابخانه ثبت نشده است.' };
  const mediaRoot = path.resolve(externalRoot ?? root);
  const sourcePath = path.resolve(mediaRoot, relativePath);
  const fromRoot = path.relative(mediaRoot, sourcePath);
  if (!fromRoot || fromRoot === '..' || fromRoot.startsWith(`..${path.sep}`) || path.isAbsolute(fromRoot)) {
    throw new Error('مسیر اصلی رسانه از محدودهٔ کتابخانه خارج می‌شود.');
  }
  try {
    await assertNoReparsePath(sourcePath);
    const sourceDetails = await lstat(sourcePath);
    if (!sourceDetails.isFile() || sourceDetails.isSymbolicLink()) return { state: 'offline', dataUrl: null, message: 'نسخهٔ اصلی فایل در دسترس نیست.' };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { state: 'offline', dataUrl: null, message: 'نسخهٔ اصلی فایل در دسترس نیست.' };
    throw error;
  }

  if (externalRoot) {
    const before = await stat(sourcePath, { bigint: true });
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(sourcePath)) hash.update(chunk as Buffer);
    const after = await stat(sourcePath, { bigint: true });
    if (hash.digest('hex') !== sha256 || before.size !== after.size || before.mtimeNs !== after.mtimeNs || before.ino !== after.ino) {
      throw new Error('محتوای مسیر آرشیو با hash ثبت‌شده برابر نیست؛ آرشیو را دوباره پیدا کنید.');
    }
  }

  const tools = await getMediaToolsStatus(ffprobePath);
  if (tools.state !== 'available') return { state: 'unavailable', dataUrl: null, message: tools.message ?? 'FFmpeg برای ساخت thumbnail تنظیم نشده است.' };
  const preview = await probeAndPreviewMedia(sourcePath, ffprobePath);
  if (!preview.thumbnailDataUrl) return { state: 'no-preview', dataUrl: null, message: 'برای این رسانه فریم تصویری ساخته نشد.' };
  const encoded = preview.thumbnailDataUrl.slice('data:image/jpeg;base64,'.length);
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length < 4 || bytes.length > maxThumbnailBytes || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) {
    throw new Error('خروجی thumbnail از اعتبارسنجی نهایی عبور نکرد.');
  }

  const temporary = path.join(thumbnailRoot, `.${sha256}.${randomUUID()}.tmp`);
  const handle = await open(temporary, 'wx');
  try {
    await handle.writeFile(bytes);
    await handle.sync();
  } finally {
    await handle.close();
  }
  let created = false;
  try {
    await publishPartial(temporary, target);
    created = true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
  } finally {
    if (!created) await unlink(temporary).catch(() => undefined);
  }
  const dataUrl = await readCached();
  if (!dataUrl) throw new Error('ذخیرهٔ thumbnail قابل تأیید نیست.');
  return { state: created ? 'created' : 'cached', dataUrl };
}
