import { execFile as execFileCallback } from 'node:child_process';
import { constants } from 'node:fs';
import { access, lstat, realpath, mkdtemp, readFile, rmdir, stat, unlink } from 'node:fs/promises';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { MediaSamplePreview } from '../shared/contracts';

const execFile = promisify(execFileCallback);

export interface MediaToolsStatus {
  state: 'available' | 'unavailable';
  ffmpegPath: string | null;
  ffprobePath: string | null;
  version: string | null;
  license: string | null;
  message: string | null;
}

export interface MediaProbeSummary {
  recordedAtMs?: number | null;
  fileName: string;
  format: string | null;
  durationSeconds: number | null;
  streams: Array<{
    type: string;
    codec: string;
    width?: number;
    height?: number;
    channels?: number;
    sampleRate?: number;
  }>;
}

async function isExecutable(candidate: string): Promise<boolean> {
  try {
    const details = await lstat(candidate);
    return details.isFile() && !details.isSymbolicLink();
  } catch {
    return false;
  }
}

async function locateToolPair(configuredFfprobePath?: string | null): Promise<{ ffmpegPath: string; ffprobePath: string } | null> {
  if (configuredFfprobePath) {
    const ffprobePath = path.resolve(configuredFfprobePath);
    const ffmpegPath = path.join(path.dirname(ffprobePath), process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');
    if (await isExecutable(ffprobePath) && await isExecutable(ffmpegPath)) return { ffmpegPath, ffprobePath };
    // A moved development tool must not disable the installed runtime fallback.
  }

  const executable = (name: string) => process.platform === 'win32' ? `${name}.exe` : name;
  const candidates: string[] = [];
  if (process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, 'ffmpeg', 'bin'));
    candidates.push(path.join(process.resourcesPath, 'ffmpeg'));
  }
  candidates.push(...(process.env.PATH ?? '').split(path.delimiter).filter(Boolean));
  for (const directory of candidates) {
    const ffmpegPath = path.join(directory, executable('ffmpeg'));
    const ffprobePath = path.join(directory, executable('ffprobe'));
    if (await isExecutable(ffmpegPath) && await isExecutable(ffprobePath)) return { ffmpegPath, ffprobePath };
  }
  return null;
}

async function run(executable: string, args: string[], timeout = 8000): Promise<{ stdout: string; stderr: string }> {
  return execFile(executable, args, {
    windowsHide: true,
    timeout,
    maxBuffer: 32 * 1024 * 1024,
    encoding: 'utf8',
  });
}

export async function probeAndPreviewMedia(filePath: string, configuredFfprobePath?: string | null): Promise<MediaSamplePreview> {
  const metadata = await probeMediaFile(filePath, configuredFfprobePath);
  if (!metadata.streams.some((stream) => stream.type === 'video')) return { metadata, thumbnailDataUrl: null };
  const status = await getMediaToolsStatus(configuredFfprobePath);
  if (!status.ffmpegPath || status.state !== 'available') throw new Error(status.message ?? 'FFmpeg در دسترس نیست.');
  const tempDirectory = await mkdtemp(path.join(tmpdir(), 'cutora-preview-'));
  const thumbnailPath = path.join(tempDirectory, `${randomUUID()}.jpg`);
  try {
    const imageInput = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.tif', '.tiff'].includes(path.extname(filePath).toLowerCase());
    const args = ['-hide_banner', '-loglevel', 'error'];
    if (!imageInput) args.push('-ss', '0.25');
    args.push('-i', filePath, '-frames:v', '1', '-vf', 'scale=640:360:force_original_aspect_ratio=decrease', '-q:v', '4', '-y', thumbnailPath);
    await run(status.ffmpegPath, args, 60_000);
    const thumbnailStat = await stat(thumbnailPath);
    if (!thumbnailStat.isFile() || thumbnailStat.size > 2 * 1024 * 1024) throw new Error('پیش‌نمایش تصویری از حد مجاز بزرگ‌تر است.');
    const thumbnail = await readFile(thumbnailPath);
    return { metadata, thumbnailDataUrl: `data:image/jpeg;base64,${thumbnail.toString('base64')}` };
  } finally {
    await unlink(thumbnailPath).catch(() => undefined);
    await rmdir(tempDirectory).catch(() => undefined);
  }
}

export async function getMediaToolsStatus(configuredFfprobePath?: string | null): Promise<MediaToolsStatus> {
  const tools = await locateToolPair(configuredFfprobePath);
  if (!tools) {
    return {
      state: 'unavailable', ffmpegPath: null, ffprobePath: null, version: null, license: null,
      message: 'FFmpeg و FFprobe پیدا نشدند. فایل‌های منبع همچنان قابل ورود هستند؛ preview و metadata وابسته غیرفعال می‌ماند.',
    };
  }
  try {
    const [ffmpegVersion, ffprobeVersion, licenseOutput] = await Promise.all([
      run(tools.ffmpegPath, ['-version']),
      run(tools.ffprobePath, ['-version']),
      run(tools.ffmpegPath, ['-L']),
    ]);
    const version = /ffmpeg version\s+([0-9]+(?:\.[0-9]+){1,2})/i.exec(ffmpegVersion.stdout)?.[1] ?? 'نامشخص';
    if (!ffprobeVersion.stdout.toLowerCase().includes('ffprobe version')) throw new Error('FFprobe پاسخ معتبر نداد.');
    const licenseText = `${licenseOutput.stdout}\n${licenseOutput.stderr}`;
    const license = /GNU General Public License[\s\S]*?version 3/i.test(licenseText)
      ? 'GPLv3+'
      : /GNU Lesser General Public License[\s\S]*?version 2\.1/i.test(licenseText)
        ? 'LGPL-2.1+'
        : 'نامشخص';
    return { state: 'available', ...tools, version, license, message: null };
  } catch (error) {
    return {
      state: 'unavailable', ...tools, version: null, license: null,
      message: error instanceof Error ? error.message : 'اجرای FFmpeg یا FFprobe ممکن نشد.',
    };
  }
}

export async function verifyFfprobeSelection(ffprobePath: string): Promise<MediaToolsStatus> {
  if (!path.isAbsolute(ffprobePath) || path.extname(ffprobePath).toLowerCase() !== (process.platform === 'win32' ? '.exe' : '')) {
    throw new Error('فایل FFprobe انتخاب‌شده معتبر نیست.');
  }
  await access(ffprobePath, constants.R_OK);
  const status = await getMediaToolsStatus(ffprobePath);
  if (status.state !== 'available') throw new Error(status.message ?? 'FFmpeg و FFprobe قابل اجرا نیستند.');
  return status;
}

export async function probeMediaFile(filePath: string, configuredFfprobePath?: string | null): Promise<MediaProbeSummary> {
  if (!path.isAbsolute(filePath)) throw new Error('مسیر فایل رسانه معتبر نیست.');
  const file = await lstat(filePath);
  if (!file.isFile() || file.isSymbolicLink()) throw new Error('فقط فایل معمولی قابل بررسی است.');
  const canonicalFile = await realpath(filePath);
  const status = await getMediaToolsStatus(configuredFfprobePath);
  if (status.state !== 'available' || !status.ffprobePath) throw new Error(status.message ?? 'FFprobe در دسترس نیست.');
  try {
    const result = await run(status.ffprobePath, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', canonicalFile], 120_000);
    const details = JSON.parse(result.stdout) as {
      format?: { format_name?: string; duration?: string; tags?: Record<string,string> };
      streams?: Array<Record<string, unknown>>;
    };
    return {
      recordedAtMs: (() => { const tag = details.format?.tags?.creation_time ?? details.streams?.map(s => (s.tags as Record<string,string> | undefined)?.creation_time).find(Boolean); const ms = tag ? Date.parse(tag) : NaN; return Number.isFinite(ms) ? ms : null; })(),
      fileName: path.basename(canonicalFile),
      format: typeof details.format?.format_name === 'string' ? details.format.format_name : null,
      durationSeconds: Number.isFinite(Number(details.format?.duration)) ? Number(details.format?.duration) : null,
      streams: (details.streams ?? []).map((stream) => ({
        type: typeof stream.codec_type === 'string' ? stream.codec_type : 'unknown',
        codec: typeof stream.codec_name === 'string' ? stream.codec_name : 'unknown',
        ...(Number.isFinite(Number(stream.width)) ? { width: Number(stream.width) } : {}),
        ...(Number.isFinite(Number(stream.height)) ? { height: Number(stream.height) } : {}),
        ...(Number.isFinite(Number(stream.channels)) ? { channels: Number(stream.channels) } : {}),
        ...(Number.isFinite(Number(stream.sample_rate)) ? { sampleRate: Number(stream.sample_rate) } : {}),
      })),
    };
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : 'خواندن اطلاعات رسانه با FFprobe ناموفق بود.');
  }
}
