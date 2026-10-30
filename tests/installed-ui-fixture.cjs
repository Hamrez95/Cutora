const { createHash, randomUUID } = require('node:crypto');
const { mkdtemp, mkdir, stat, writeFile } = require('node:fs/promises');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { Worker } = require('node:worker_threads');
const os = require('node:os');
const path = require('node:path');
const execFileAsync = promisify(execFile);

function request(worker, command, payload) {
  const id = randomUUID();
  return new Promise((resolve, reject) => {
    const onMessage = (response) => {
      if (response.id !== id) return;
      worker.off('message', onMessage);
      if (response.ok) resolve(response.result);
      else reject(new Error(response.error || 'Catalog fixture command failed'));
    };
    worker.on('message', onMessage);
    worker.postMessage({ id, command, payload });
  });
}

async function run() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'cutora-installed-ui-'));
  const profile = path.join(root, 'profile');
  const appData = path.join(profile, 'Cutora');
  const libraryRoot = path.join(root, 'library');
  await mkdir(appData, { recursive: true });
  await mkdir(path.join(libraryRoot, 'catalog'), { recursive: true });
  await mkdir(path.join(libraryRoot, 'cache'), { recursive: true });
  const libraryId = randomUUID();
  await writeFile(path.join(libraryRoot, 'library.json'), `${JSON.stringify({ product: 'Cutora', schemaVersion: 1, libraryId, createdAt: new Date().toISOString() })}\n`, { flag: 'wx' });
  const relativePath = path.join('originals', '2030', '01', 'synthetic-fixture.mp4');
  const mediaPath = path.join(libraryRoot, relativePath);
  await mkdir(path.dirname(mediaPath), { recursive: true });
  let media;
  let ffprobePath = null;
  if (process.env.CUTORA_FFMPEG_DIR) {
    const ffmpegName = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
    const ffprobeName = process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe';
    ffprobePath = path.join(process.env.CUTORA_FFMPEG_DIR, ffprobeName);
    await execFileAsync(path.join(process.env.CUTORA_FFMPEG_DIR, ffmpegName), [
      '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=24:duration=2',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-c:v', 'libx264', '-preset', 'ultrafast',
      '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', '-y', mediaPath,
    ], { timeout: 60_000, windowsHide: true });
    media = await require('node:fs/promises').readFile(mediaPath);
  } else {
    media = Buffer.from('synthetic installed UI pending-backup fixture');
    await writeFile(mediaPath, media, { flag: 'wx' });
  }
  const details = await stat(mediaPath);
  const workerPath = path.resolve('.vite/test-worker/catalog-worker.cjs');
  const worker = new Worker(workerPath, { workerData: { dbPath: path.join(libraryRoot, 'catalog', 'cutora.sqlite'), libraryId } });
  try {
    const sessionId = randomUUID();
    await request(worker, 'create-import-session', { sessionId, sourceRoot: 'synthetic-source', planPath: 'synthetic-plan', revision: randomUUID(), fileCount: 1, totalBytes: media.length });
    await request(worker, 'update-import-session', { sessionId, state: 'copying' });
    await request(worker, 'register-import-file', {
      sessionId, assetId: randomUUID(), relativePath,
      file: { relativePath: 'synthetic-fixture.mp4', name: 'synthetic-fixture.mp4', sourcePath: 'synthetic-source/synthetic-fixture.mp4', size: media.length, modifiedMs: details.mtimeMs, sha256: createHash('sha256').update(media).digest('hex'), kind: 'video' },
    });
    await request(worker, 'update-import-session', { sessionId, state: 'completed' });
  } finally {
    await worker.terminate();
  }
  await writeFile(path.join(appData, 'settings.json'), `${JSON.stringify({ schemaVersion: 1, libraryRoot, ffprobePath, backupRoot: null }, null, 2)}\n`, { flag: 'wx' });
  console.log(JSON.stringify({ root, profile, libraryRoot, libraryId, mediaPath }));
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
