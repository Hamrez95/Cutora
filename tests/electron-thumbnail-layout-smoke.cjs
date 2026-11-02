const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

// Exercise the real stylesheet in Chromium: constrained aspect-ratio cards used
// to shrink their preview from 356px to 284px instead of filling the button.
app.whenReady().then(async () => {
  const window = new BrowserWindow({
    show: false, width: 1200, height: 800,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  try {
    const css = fs.readFileSync(path.resolve('src/renderer/studio/studio.css'), 'utf8');
    const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aYioAAAAASUVORK5CYII=';
    await window.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(
      `<style>${css}</style><div class="studio" style="display:block">` +
      [240,360].map(width => `<article class="s-media-card" style="width:${width}px;height:286px"><button class="s-thumb-button"><div class="s-media-image"><img src="${pixel}" decoding="async"></div></button></article>`).join('') + '</div>',
    ));
    const result = await window.webContents.executeJavaScript(`(async () => {
      await Promise.all([...document.images].map(image => image.decode()));
      return [...document.querySelectorAll('article')].map(card => {
        const image = card.querySelector('img'); const bounds = image.getBoundingClientRect();
        const frame = card.querySelector('.s-media-image').getBoundingClientRect();
        const button = card.querySelector('button').getBoundingClientRect();
        return { width:bounds.width,height:bounds.height,frameWidth:frame.width,buttonWidth:button.width,naturalWidth:image.naturalWidth };
      });
    })()`);
    if(result.some(item => !item.naturalWidth || item.height<100 || Math.abs(item.width-item.buttonWidth)>1 || Math.abs(item.frameWidth-item.buttonWidth)>1)) throw new Error('Preview is not decoded or does not fill its card');
    console.log(JSON.stringify({status:'pass',runtime:process.versions.electron,previews:result}));
  } finally { window.destroy(); }
}).then(() => app.quit()).catch(error => { console.error(error); app.exit(1); });
