import { publishPartial } from './publish-partial';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, mkdir, open, readFile, readdir, stat, statfs, unlink, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { assertNoReparsePath } from './library';
import { getMediaToolsStatus, probeMediaFile } from './media-tools';

const maxFile = 512 * 1024 * 1024;
const maxCache = 2 * 1024 * 1024 * 1024;
async function checksum(file: string, signal: AbortSignal): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file, { signal, highWaterMark: 256 * 1024 })) hash.update(chunk as Buffer);
  signal.throwIfAborted();
  return hash.digest('hex');
}

export async function createMediaProxy(libraryRoot: string, source: string, expectedHash: string, ffprobe: string | null, signal: AbortSignal): Promise<{ relativePath: string; reused: boolean }> {
  if (!/^[a-f0-9]{64}$/i.test(expectedHash)) throw new Error('Invalid media checksum.');
  signal.throwIfAborted();
  await assertNoReparsePath(source);
  await assertNoReparsePath(path.join(libraryRoot, 'cache'));
  const root = path.join(libraryRoot, 'cache', 'proxies');
  await mkdir(root, { recursive: false }).catch(error => { if (error.code !== 'EEXIST') throw error; });
  await assertNoReparsePath(root);
  if (!(await lstat(root)).isDirectory()) throw new Error('Invalid proxy cache.');
  const before = await stat(source, { bigint: true });
  if (await checksum(source, signal) !== expectedHash) throw new Error('Source checksum changed. Locate the archive again.');
  const tools = await getMediaToolsStatus(ffprobe);
  if (!tools.ffmpegPath || tools.state !== 'available') throw new Error('FFmpeg is not configured.');
  const sourceInfo = await probeMediaFile(source, ffprobe);
  signal.throwIfAborted();
  if (!sourceInfo.streams.some(stream => stream.type === 'video') || !sourceInfo.durationSeconds || sourceInfo.durationSeconds <= 0) throw new Error('A video with a known duration is required.');
  const target = path.join(root, `${expectedHash.toLowerCase()}-preview-v1.mp4`);
  const manifest = `${target}.json`;
  try {
    await assertNoReparsePath(target);
    await assertNoReparsePath(manifest);
    const details = await lstat(target);
    const metadata = await lstat(manifest);
    if (!details.isFile() || details.size > maxFile || !metadata.isFile() || metadata.size > 4096) throw new Error('Cached proxy needs review.');
    const saved = JSON.parse(await readFile(manifest, 'utf8'));
    if (saved.sourceHash !== expectedHash || saved.size !== details.size || saved.outputHash !== await checksum(target, signal)) throw new Error('Cached proxy checksum failed.');
    return { relativePath: path.relative(libraryRoot, target), reused: true };
  } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  let occupied = 0;
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const file = path.join(root, entry.name);
    await assertNoReparsePath(file);
    const details = await lstat(file);
    if (!details.isFile()) throw new Error('Proxy cache contains an unexpected entry.');
    occupied += details.size;
  }
  const space = await statfs(root, { bigint: true });
  if (occupied + maxFile > maxCache || space.bavail * space.bsize < BigInt(maxFile + 128 * 1024 * 1024)) throw new Error('Proxy cache is full or free space is insufficient. No originals were removed.');
  let published = false;
  const temporary = path.join(root, `${randomUUID()}.partial.mp4`);
  try {
    await new Promise<void>((resolve, reject) => {
      const child = spawn(tools.ffmpegPath!, ['-hide_banner', '-loglevel', 'error', '-nostdin', '-n', '-threads', '2', '-i', source, '-map', '0:v:0', '-map', '0:a:0?', '-vf', "scale=w='min(1280,iw)':h='min(720,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2", '-filter_threads', '1', '-c:v', 'libx264', '-threads', '2', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-fs', String(maxFile), temporary], { windowsHide: true, signal, stdio: ['ignore', 'ignore', 'pipe'] });
      let errorText = '';
      let processError: Error | null = null;
      child.stderr.on('data', chunk => { errorText = (errorText + chunk.toString()).slice(-3000); });
      const timer = setTimeout(() => { processError = new Error('Proxy conversion timed out.'); child.kill(); }, 30 * 60 * 1000);
      child.once('error', error => { processError = error; });
      child.once('close', code => { clearTimeout(timer); code === 0 && !processError ? resolve() : reject(processError ?? new Error(errorText || 'Proxy conversion stopped.')); });
    });
    signal.throwIfAborted();
    if ((await stat(temporary)).size > maxFile) throw new Error('Proxy exceeds the cache file limit.');
    const outputInfo = await probeMediaFile(temporary, ffprobe);
    const video = outputInfo.streams.find(stream => stream.type === 'video');
    if (video?.codec !== 'h264' || !video.width || !video.height || video.width > 1280 || video.height > 720 || outputInfo.durationSeconds === null || Math.abs(outputInfo.durationSeconds - sourceInfo.durationSeconds) > 0.5) throw new Error('Proxy output is incomplete or invalid.');
    const after = await stat(source, { bigint: true });
    if (before.size !== after.size || before.mtimeNs !== after.mtimeNs || before.ino !== after.ino || await checksum(source, signal) !== expectedHash) throw new Error('Source changed during conversion.');
    const outputHash = await checksum(temporary, signal);
    const handle = await open(temporary, 'r+');
    try { await handle.sync(); } finally { await handle.close(); }
    signal.throwIfAborted();
    // Publish without replacing an existing file. Source is never written.
    await publishPartial(temporary, target);
    published = true;
    await writeFile(manifest, JSON.stringify({ sourceHash: expectedHash, outputHash, size: (await stat(target)).size, duration: outputInfo.durationSeconds, preset: 'preview-v1' }), { flag: 'wx' });
    return { relativePath: path.relative(libraryRoot, target), reused: false };
  } finally {
    // Only the generated UUID temporary inside the validated app-owned proxy root.
    if (!published) await unlink(temporary).catch(() => undefined);
  }
}
