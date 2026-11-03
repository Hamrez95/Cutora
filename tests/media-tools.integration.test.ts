import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { execFile as execFileCallback } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';
import { probeAndPreviewMedia, getMediaToolsStatus } from '../src/main/media-tools';
import { getOrCreateLibraryThumbnail } from '../src/main/thumbnails';
import { prepareLibrary } from '../src/main/library';

const execFile = promisify(execFileCallback);
const ffmpegDir = process.env.CUTORA_FFMPEG_DIR;
const workspaces: string[] = [];

afterEach(async () => {
  await Promise.all(workspaces.splice(0).map((workspace) => rm(workspace, { recursive: true, force: true })));
});

describe('FFmpeg local capability gate', () => {
  it.runIf(Boolean(ffmpegDir))('probes a synthetic clip and creates a disposable still preview', async () => {
    const originalPath = process.env.PATH ?? '';
    process.env.PATH = `${ffmpegDir}${path.delimiter}${originalPath}`;
    try {
      const workspace = await mkdtemp(path.join(tmpdir(), 'cutora-ffmpeg-fixture-'));
      workspaces.push(workspace);
      const videoPath = path.join(workspace, 'synthetic-clip.mp4');
      await execFile(path.join(ffmpegDir!, process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'), [
        '-hide_banner', '-loglevel', 'error',
        '-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=25:duration=2',
        '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2',
        '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', '-y', videoPath,
      ], { timeout: 60_000, windowsHide: true });
      const originalHash = createHash('sha256').update(await readFile(videoPath)).digest('hex');

      const status = await getMediaToolsStatus();
      expect(status).toMatchObject({ state: 'available', version: '9.0.2', license: 'GPLv3+' });
      expect((await getMediaToolsStatus(path.join(workspace, 'removed-tool', 'ffprobe.exe'))).state).toBe('available');
      const preview = await probeAndPreviewMedia(videoPath, path.join(workspace, 'removed-tool', 'ffprobe.exe'));
      expect(preview.metadata.durationSeconds).toBe(2);
      expect(preview.metadata.streams.map((stream) => `${stream.type}:${stream.codec}`)).toEqual(['video:h264', 'audio:aac']);
      expect(preview.thumbnailDataUrl).toMatch(/^data:image\/jpeg;base64,/);
      expect(createHash('sha256').update(await readFile(videoPath)).digest('hex')).toBe(originalHash);
    } finally {
      process.env.PATH = originalPath;
    }
  }, 90_000);

  it.runIf(Boolean(ffmpegDir))('stores a safe derived thumbnail and keeps it browseable when the original is offline', async () => {
    const originalPath = process.env.PATH ?? '';
    process.env.PATH = `${ffmpegDir}${path.delimiter}${originalPath}`;
    try {
      const workspace = await mkdtemp(path.join(tmpdir(), 'cutora-thumb-fixture-'));
      workspaces.push(workspace);
      const libraryRoot = path.join(workspace, 'library');
      await import('node:fs/promises').then(({ mkdir }) => mkdir(libraryRoot));
      await prepareLibrary(libraryRoot);
      const mediaPath = path.join(libraryRoot, 'originals', 'thumbnail-fixture.mp4');
      await execFile(path.join(ffmpegDir!, process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'), [
        '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x120:rate=10:duration=1',
        '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-y', mediaPath,
      ], { timeout: 60_000, windowsHide: true });
      const sourceHash = createHash('sha256').update(await readFile(mediaPath)).digest('hex');
      const assetId = '614b57b1-680d-4790-9ac2-045343fdc501';
      const generated = await getOrCreateLibraryThumbnail(libraryRoot, assetId, sourceHash, path.join('originals', 'thumbnail-fixture.mp4'), null);
      expect(generated).toMatchObject({ state: 'created' });
      expect(generated.dataUrl).toMatch(/^data:image\/jpeg;base64,/);
      expect(createHash('sha256').update(await readFile(mediaPath)).digest('hex')).toBe(sourceHash);
      const cachedOffline = await getOrCreateLibraryThumbnail(libraryRoot, assetId, sourceHash, null, null);
      expect(cachedOffline).toMatchObject({ state: 'cached' });
      expect(cachedOffline.dataUrl).toBe(generated.dataUrl);
    } finally {
      process.env.PATH = originalPath;
    }
  }, 90_000);
});
