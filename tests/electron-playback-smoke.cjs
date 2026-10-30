const { app, BrowserWindow, protocol } = require('electron');
const { mkdtemp } = require('node:fs/promises');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const path = require('node:path');
const os = require('node:os');
const { streamMedia } = require('../.vite/test-worker/media-stream.cjs');
protocol.registerSchemesAsPrivileged([{ scheme: 'cutora-media', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } }]);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.whenReady().then(async () => {
  if (!process.env.CUTORA_FFMPEG_DIR) throw Error('CUTORA_FFMPEG_DIR required');
  const root = await mkdtemp(path.join(os.tmpdir(), 'cutora-playback-'));
  const file = path.join(root, 'synthetic.mp4');
  await promisify(execFile)(path.join(process.env.CUTORA_FFMPEG_DIR, 'ffmpeg.exe'), ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=24:duration=4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file], { windowsHide: true });
  protocol.handle('cutora-media', (request) => new URL(request.url).pathname === '/synthetic' ? streamMedia(file, 'video/mp4', request) : new Response(null, { status: 403 }));
  const window = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  await window.loadURL('data:text/html,' + encodeURIComponent(`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; media-src cutora-media:"><video muted controls></video>`));
  const result = await window.webContents.executeJavaScript(`new Promise((resolve, reject) => {
    const video = document.querySelector('video');
    const timeout = setTimeout(() => reject(Error('Playback timeout')), 15000);
    video.onerror = () => reject(Error('Media error ' + video.error?.code));
    video.onloadedmetadata = () => { video.currentTime = 1.5; };
    video.onseeked = async () => {
      video.onseeked = null;
      try { await video.play(); } catch(e) { reject(e); }
    };
    video.ontimeupdate = () => {
      if (video.currentTime > 1.8 && !video.paused) {
        clearTimeout(timeout); video.pause(); resolve({ duration: video.duration, time: video.currentTime, width: video.videoWidth, height: video.videoHeight });
      }
    };
    video.src = 'cutora-media://play/synthetic';
  })`);
  if (result.width !== 320 || result.height !== 180 || result.duration < 3.9 || result.time < 1.8) throw Error('Unexpected playback result');
  console.log(JSON.stringify({ status: 'pass', runtime: process.versions.electron, ...result }));
  window.destroy();
}).then(() => app.quit()).catch(error => { console.error(error); app.exit(1); });
