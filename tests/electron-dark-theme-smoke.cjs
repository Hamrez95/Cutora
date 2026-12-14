const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

app
  .whenReady()
  .then(async () => {
    const win = new BrowserWindow({
      show: false,
      webPreferences: { sandbox: true },
    });
    try {
      const css = [
        "styles.css",
        "themes.css",
        "studio/studio.css",
        "production/production.css",
        "studio/dark-theme.css",
      ]
        .map((file) =>
          fs.readFileSync(path.resolve("src/renderer", file), "utf8"),
        )
        .join("\n");
      await win.loadURL(
        "data:text/html;charset=utf-8," +
          encodeURIComponent(`<style>${css}</style>
      <div class="studio" data-theme="dark">
        <aside class="s-sidebar"><nav><button class="selected" data-check="navigation">Content desk</button></nav></aside>
        <main class="s-main"><section class="p-studio">
          <div class="p-panel"><h2 data-check="heading">Story and style</h2><p data-check="muted">Editing notes</p>
            <input data-check="input" value="محتوای من" placeholder="Search"/>
            <button class="s-button s-primary" data-check="primary">Continue</button>
          </div>
          <nav class="p-stepper"><button class="active" data-check="active-step"><span data-check="step-number">1</span>Idea</button><button class="complete"><span data-check="complete-step">✓</span>Story</button></nav>
          <div class="p-error" data-check="error">Complete the title <button class="s-button" data-check="error-reload">Reload saved version</button></div>
          <p class="p-error" data-check="paragraph-error">Could not read this output.</p><p class="p-success" data-check="success">Saved</p>
          <div class="p-day today"><button class="p-day-number" data-check="calendar-today">14</button></div>
          <div class="s-alert" data-check="shell-alert">Library is offline.</div>
          <div class="s-calendar-week"><button class="is-selected" data-check="calendar-selected">14</button></div>
        </section>
        <dialog class="s-modal" open><div class="category-picker"><p class="category-hint" data-check="category-hint">Pick a category</p><input data-check="modal-input" placeholder="New name" value="کاشی"/><button class="button button--primary" data-check="modal-primary">Save</button></div></dialog>
        </main>
      </div>`),
      );
      const result = await win.webContents.executeJavaScript(`(() => {
      const rgba = value => {const parts=value.match(/[\\d.]+/g).map(Number);return [...parts.slice(0,3),parts[3]??1];};
      const background = element => {let layers=[];for(let el=element;el;el=el.parentElement)layers.push(rgba(getComputedStyle(el).backgroundColor));let color=[255,255,255];for(const layer of layers.reverse())color=color.map((c,i)=>layer[i]*layer[3]+c*(1-layer[3]));return color;};
      const lum = rgb => rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
      const contrast=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
      const fields=[...document.querySelectorAll('[data-check]')].map(el=>{const style=getComputedStyle(el);return {field:el.dataset.check,foreground:style.color,background:background(el),contrast:contrast(rgba(style.color).slice(0,3),background(el)),placeholder:el.placeholder?contrast(rgba(getComputedStyle(el,'::placeholder').color).slice(0,3),background(el)):null};});
      const studio=document.querySelector('.studio');const darkCanvas=getComputedStyle(studio).backgroundImage;const darkSurface=getComputedStyle(document.querySelector('.p-panel')).backgroundColor;
      studio.dataset.theme='light';const lightSurface=getComputedStyle(document.querySelector('.p-panel')).backgroundColor;
      return {darkCanvas,darkSurface,lightSurface,fields};
    })()`);
      const failures = result.fields.filter(
        (f) =>
          f.contrast < 4.5 || (f.placeholder !== null && f.placeholder < 4.5),
      );
      console.log(
        JSON.stringify({
          status:
            failures.length || result.darkCanvas !== "none" ? "fail" : "pass",
          ...result,
        }),
      );
      if (result.darkCanvas !== "none")
        throw new Error("Light radial wash leaked into dark canvas");
      if (failures.length)
        throw new Error(
          "Dark theme text contrast below 4.5:1: " +
            failures.map((f) => f.field).join(", "),
        );
      if (result.lightSurface !== "rgb(255, 255, 255)")
        throw new Error("Dark palette leaked into light mode");
    } finally {
      win.destroy();
    }
  })
  .then(() => app.quit())
  .catch((e) => {
    console.error(e.message);
    app.exit(1);
  });
