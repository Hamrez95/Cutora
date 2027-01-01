const { app, BrowserWindow, ipcMain } = require("electron");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { promisify } = require("node:util");
const { execFile } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const {
  FolderStudio,
  CatalogWorkerClient,
  prepareLibrary,
  ProductionService, ReelFactory,
  MediaAnalysisService, fusionTitle, motionPreview,
} = require("../.vite/test-worker/studio-native-api.cjs");
let root = require("node:fs").mkdtempSync(
    path.join(os.tmpdir(), "cutora-production-native-"),
  ),
  catalog,
  win;
const results = [];
let copiedDirectorRequest = "";
app.setPath("userData", path.join(root, "electron-profile"));
app
  .whenReady()
  .then(async () => {
    const store = path.join(root, "store");
    await fs.mkdir(store);
    const prepared = await prepareLibrary(store);
    catalog = new CatalogWorkerClient(
      path.resolve(".vite/test-worker/catalog-worker.cjs"),
      path.join(store, "catalog", "cutora.sqlite"),
      prepared.marker.libraryId,
    );
    const source = path.join(root, "source");
    await fs.mkdir(source);
    const video = path.join(source, "synthetic.mp4");
    await promisify(execFile)(
      path.resolve(".tools/runtime/ffmpeg/ffmpeg.exe"),
      [
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        "testsrc2=size=320x240:rate=25:duration=2",
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-pix_fmt",
        "yuv420p",
        video,
      ],
      { windowsHide: true },
    );
    const probe = path.resolve(".tools/runtime/ffmpeg/ffprobe.exe");
    const studio = new FolderStudio(
      catalog,
      () => probe,
      () => {},
    );
    const folder = await studio.create("Synthetic library", "lavender", source);
    await studio.scan(folder.id);
    await studio.waitUntilIdle();
    const media = (
      await studio.list({
        folderId: folder.id,
        search: "",
        offset: 0,
        limit: 10,
      })
    ).items[0];
    const service = new ProductionService(
      store,
      catalog,
      () => probe,
      (f, a) => studio.location(f, a),
    );
    const command = (action, p = {}) =>
      catalog.request("production", { action, ...p });
    const analysis = new MediaAnalysisService(catalog,()=>probe,()=>{});
    const reels = new ReelFactory(path.join(process.env.LOCALAPPDATA || root, 'Cutora-ReelFactory'), probe,
      path.resolve('scripts/reel-factory/worker.py'));
    let reelBatch;
    let chosenRoot=null;
    const replacement=path.join(root,'replacement');await fs.mkdir(replacement);await fs.copyFile(video,path.join(replacement,'renamed.mp4'));
    ipcMain.handle("production-test", async (e, action, ...a) => {
      if(action==='getSnapshot')return null;
      if(action==='listStudioJobs')return studio.jobs();
      if(action==='chooseFolderRoot'){const chosen=chosenRoot;chosenRoot=replacement;return chosen;}
      if(action==='updateFolder'){await studio.update(...a);await studio.waitUntilIdle();return;}
      if(action==='getMediaAnalysis')return catalog.request('studio',{action:'analysis-get',assetId:a[0]});
      if(action==='analyzeMedia')return analysis.analyze(await studio.location(a[0],a[1]),a[2]);
      if(action==='exportMotionTitle'){
        const result=a[1]==='html'?motionPreview(a[0]):fusionTitle(a[0]);
        await fs.writeFile(path.join(root,'title.'+a[1]),result,{flag:'wx'});return true;
      }
      if (action === "listProductions") return command("list");
      if (action === "createProduction")
        return command("create", { format: a[0] });
      if (action === "saveProduction")
        return command("save", { id: a[0], version: a[1], input: a[2] });
      if (action === "transitionProduction")
        return command(a[2], { ...a[3], id: a[0], version: a[1] });
      if (action === "prepareProduction") return service.prepare(...a);
      if (action === "copyProductionDirectorRequest") {
        copiedDirectorRequest = await service.directorPrompt(...a);
        return;
      }
      if (action === "importProductionOutput")
        return service.importOutput(a[0], a[1], video);
      if (action === "productionFrame") return service.frame(...a);
      if (action === "saveProductionCover") return service.saveCover(...a);
      if (action === "exportProduction") return service.export(...a);
      if (action === "listFolders") return studio.folders();
      if (action === "listLibraryLabels") return [];
      if (action === "listFolderMedia") return studio.list(a[0]);
      if (action === "folderDays") return [];
      if (action === "sendToReelFactory") {
        if (a[1] !== undefined) throw new Error('Synthetic local smoke must not request a model');
        reelBatch = await reels.enqueue(a[0], (folderId, assetId) => studio.location(folderId, assetId), undefined, a[2], a[3]);
        return reelBatch;
      }
      if (action === "reelFactoryStatus") return reels.status(a[0]);
      if (action === "tinyAsrInstalled") return reels.tinyAsrInstalled();
      if (action === "reopenStory") return reels.reopenStory(a[0], (folder, asset) => studio.location(folder, asset));
      if (action === "prepareReelFactoryPreview") return {url:require("node:url").pathToFileURL(await reels.preview(...a)).href,token:randomUUID()};
      if (action === "approveReelFactoryPreview") return reels.approve(a[0], a[1]);
      if (action === "folderThumbnail") {
        const png = await fs.readFile(path.join(root, "fixture.png"));
        return {
          state: "ready",
          dataUrl: "data:image/png;base64," + png.toString("base64"),
        };
      }
      if (action === "folderPlayback" || action === "productionPlayback") {
        const file =
          action === "folderPlayback"
            ? video
            : (await service.media(...a)).file;
        return {
          url: require("node:url").pathToFileURL(file).href,
          token: randomUUID(),
        };
      }
      if (["releaseMediaPlayback", "revealProduction"].includes(action)) return;
      throw new Error("Not used by fixture: " + action);
    });
    await promisify(execFile)(
      path.resolve(".tools/runtime/ffmpeg/ffmpeg.exe"),
      [
        "-v",
        "error",
        "-i",
        video,
        "-frames:v",
        "1",
        path.join(root, "fixture.png"),
      ],
      { windowsHide: true },
    );
    win = new BrowserWindow({
      show: true,
      width: 1500,
      height: 1050,
      title: "Cutora production verification",
      webPreferences: {
        preload: path.resolve("tests/production-ui-preload.cjs"),
        sandbox: true,
      },
    });
    win.webContents.on("console-message", (_e) => {});
    await win.loadFile(
      path.resolve(".vite/production-ui/tests/production-ui.html"),
    );
    const js = (code) => win.webContents.executeJavaScript(code);
    const until = async (code) => {
      const deadline = Date.now() + 15000;
      while (Date.now() < deadline) {
        if (await js(code)) return;
        await new Promise((r) => setTimeout(r, 80));
      }
      throw new Error("Timed out: " + code);
    };
    const click = async (text) => {
      await until(
        `Array.from(document.querySelectorAll('button')).some(b=>b.textContent.trim()===${JSON.stringify(text)}&&!b.disabled)`,
      );
      await js(
        `Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()===${JSON.stringify(text)}&&!b.disabled).click()`,
      );
    };
    await until("document.querySelectorAll('.p-create').length===5");
    results.push("desk-real-empty-state");
    await click("ریلزیک داستان تازه بساز");
    await until("!!document.querySelector('.p-brief-grid')");
    await js(
      `(()=>{const inputs=[...document.querySelectorAll('.p-brief-grid>.p-panel:first-child input')];const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;[${JSON.stringify("آزمون استودیوی محتوا")},'Fixture channel'].forEach((v,i)=>{set.call(inputs[i],v);inputs[i].dispatchEvent(new Event('input',{bubbles:true}));});const ta=document.querySelector('.p-brief-grid textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(ta,'Explain the real synthetic fixture');ta.dispatchEvent(new Event('input',{bubbles:true}));})()`,
    );
    await until("document.querySelectorAll('.p-media-card').length===1");
    await js("document.querySelector('.p-media-card').click()");
    await until("!!document.querySelector('.p-trimmer')");
    await click("افزودن این تکه");
    await click("بریم سراغ سناریو");
    await until("!!document.querySelector('.p-story')");
    await until("document.querySelectorAll('.p-reference-card').length===4");
    await js("document.querySelectorAll('.p-reference-card')[3].click()");
    await js("document.querySelector('.p-story-option').click()");
    await click("تأیید سناریو و ادامه");
    await until("!!document.querySelector('.p-resolve')");
    await click("ساخت بستهٔ تدوین");
    await until("document.querySelector('.p-resolve .p-success')!==null");
    await click("کپی درخواست تدوین برای جارویس یا Codex");
    await until(
      "document.querySelector('.p-director-handoff')?.textContent.includes('درخواست کپی شد')",
    );
    if (
      !copiedDirectorRequest.includes("$cutora-director") ||
      !copiedDirectorRequest.includes("DIRECTOR_REQUEST.md")
    )
      throw new Error("Director request missing");
    const recipeDoc = (await command("list"))[0];
    const recipeJob = JSON.parse(
      await fs.readFile(
        path.join(recipeDoc.handoff.path, "director-job.json"),
        "utf8",
      ),
    );
    if (
      recipeJob.styleRecipe.id !== "checklist-instruction-fa" ||
      recipeJob.execution.autoDispatch
    )
      throw new Error("Selected style did not reach handoff");
    results.push("reference-style-to-validated-director-job");
    await click("آوردن خروجی نهایی");
    await until(
      "document.querySelectorAll('.p-version-tabs button').length===1",
    );
    await click("این نسخه رو تأیید می‌کنم");
    await click("مرحلهٔ بعد");
    await until("!!document.querySelector('.p-packaging')");
    await js(
      `(()=>{for(const [selector,text] of [['.p-packaging textarea','Actual caption'],['.p-packaging>section:last-child textarea','کاور آزمایشی']]){const el=document.querySelector(selector);Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,text);el.dispatchEvent(new Event('input',{bubbles:true}));}})()`,
    );
    await until("document.querySelector('.p-cover-preview img')!==null");
    const contrast = await js(
      `(()=>{const lum=s=>s.match(/[\\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);return ['light','dark'].flatMap(theme=>{document.querySelector('.studio').dataset.theme=theme;return [...document.querySelectorAll('.p-studio input:not([type=color]):not([type=checkbox]),.p-studio textarea,.p-studio select')].filter(el=>!el.disabled).map(el=>{const style=getComputedStyle(el),a=lum(style.color),b=lum(style.backgroundColor);return {theme,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};});});})()`,
    );
    if (contrast.some((c) => c.contrast < 4.5))
      throw new Error(
        "Production form contrast failed: " + JSON.stringify(contrast),
      );
    await js("document.querySelector('.studio').dataset.theme='light'");
    results.push("light-and-dark-form-contrast");
    await click("ذخیرهٔ کاور PNG");
    await until("document.querySelector('.p-packaging .p-success')!==null");
    await click("تأیید بستهٔ انتشار");
    await click("مرحلهٔ بعد");
    await until("!!document.querySelector('.p-month-grid')");
    results.push("brief-to-story-to-handoff-to-render-to-cover-to-calendar");
    await js("document.querySelector('.s-date-trigger').click()");
    await until("document.querySelector('.s-calendar-days')!==null");
    const tomorrow = await js(
      "(()=>{const d=new Date();d.setDate(d.getDate()+1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');})()",
    );
    await js(`document.querySelector('[data-day="${tomorrow}"]').click()`);
    await click("ثبت یادآوری انتشار");
    await until(
      "document.querySelector('.p-studio>p.p-success')?.textContent.includes('ذخیره')",
    );
    const stored = await command("list");
    if (!stored[0].schedule || stored[0].schedule.localDate !== tomorrow)
      throw new Error("Schedule not persisted");
    results.push("jalali-date-picker-and-persistent-schedule");
    await click("آماده‌کردن پوشهٔ انتشار");
    await until(
      "document.querySelector('.p-studio>p.p-success')?.textContent.includes('publish-')",
    );
    await js("document.querySelector('#english').click()");
    await until("document.documentElement.dir==='ltr'");
    await click("Content desk");
    await until("document.querySelectorAll('.p-content-card').length===1");
    results.push("verified-export", "english-ltr", "persisted-board");
    await win.loadFile(path.resolve('.vite/production-ui/tests/production-ui.html'),{query:{analysis:'1'}});
    await until("document.querySelector('.s-analysis')!==null");
    const english=await js("document.documentElement.lang==='en'");
    await click(english?'Explore this clip':'لحظه‌های فیلم رو پیدا کن');
    await click(english?'Analyze clip':'شروع بررسی');
    await until("document.querySelectorAll('.s-analysis-frame img').length>0");
    if(!(await js("[...document.querySelectorAll('.s-analysis-frame img')].every(i=>i.complete&&i.naturalWidth>0)")))throw new Error('Analysis images failed');
    await js("document.querySelector('.s-analysis-frame').click()");
    await until("Number(document.querySelector('#seek').textContent)>=0");
    await click(english?'Save HTML preview':'ذخیرهٔ پیش‌نمایش HTML');
    await click(english?'Editable Fusion template':'قالب قابل ویرایش Fusion');
    const preview=await fs.readFile(path.join(root,'title.html'),'utf8');
    const rules=await js(`(()=>{const s=document.createElement('style');s.textContent=${JSON.stringify(preview.match(/<style>([\s\S]*?)<\/style>/)[1])};document.head.append(s);const k=[...s.sheet.cssRules].find(r=>r.name==='enter');return k?[...k.cssRules].map(r=>r.keyText):[];})()`);
    if(rules.join(',')!=='0%,100%')throw new Error('Motion preview keyframes invalid: '+rules);
    results.push('real-analysis-ui-frames-and-seek','html-keyframes-parsed','native-fusion-file-exported-not-rendered');
    await win.loadFile(path.resolve('.vite/production-ui/tests/production-ui.html'),{query:{'folder-edit':'1'}});
    await until("document.querySelector('[aria-label=\"Edit library\"],[aria-label=\"ویرایش کتابخانه\"]')!==null");
    await js("document.querySelector('[aria-label=\"Edit library\"],[aria-label=\"ویرایش کتابخانه\"]').click()");
    await until("document.querySelector('.s-modal input[dir=ltr]')!==null");
    const editEnglish=await js("document.documentElement.lang==='en'");
    const pathBefore=await js("document.querySelector('.s-modal input[dir=ltr]').value");
    await click(editEnglish?'Choose a new folder':'انتخاب پوشهٔ جدید');
    await until("![...document.querySelectorAll('.s-modal button')].find(b=>b.textContent.includes('Choose a new folder')||b.textContent.includes('انتخاب پوشهٔ جدید')).disabled");
    if(await js("document.querySelector('.s-modal input[dir=ltr]').value")!==pathBefore)throw new Error('Cancel changed path');
    await click(editEnglish?'Choose a new folder':'انتخاب پوشهٔ جدید');
    await until(`document.querySelector('.s-modal input[dir=ltr]').value===${JSON.stringify(replacement)}`);
    await click(editEnglish?'Save changes':'ذخیرهٔ تغییرات');
    await until("document.querySelector('.s-modal')===null");
    if((await studio.folders())[0].root!==await fs.realpath(replacement))throw new Error('Folder path was not persisted');
    if(!(await fs.stat(video)).isFile())throw new Error('Old source was altered');
    results.push('folder-edit-path-picker-cancel-save-real-rescan');
    if (process.env.CUTORA_REEL_FACTORY_SMOKE === '1') {
      const tagged = path.join(root, 'tagged');
      await fs.mkdir(tagged);
      const clip = path.join(tagged, 'single-silent.mp4');
      await fs.copyFile(video, clip);
      const sha = bytes => require('node:crypto').createHash('sha256').update(bytes).digest('hex');
      const sourceHash = sha(await fs.readFile(clip));
      const reelFolder = await studio.create('Reel Factory fixtures', 'mint', tagged);
      await studio.scan(reelFolder.id);
      await studio.waitUntilIdle();
      const page = await studio.list({ folderId: reelFolder.id, search: '', offset: 0, limit: 10 });
      for (const asset of page.items) {
        await catalog.request('add-asset-label', { assetId: asset.assetId, name: 'کاشی‌کاری آزمایشی', kind: 'topic' });
      }
      await js("localStorage.setItem('cutora-locale', 'fa');localStorage.removeItem('cutora-reel-factory-batch')");
      await win.loadFile(path.resolve('.vite/production-ui/tests/production-ui.html'), { query: { 'reel-factory': '1' } });
      const clipCheck = "document.querySelector('input[aria-label$=\"single-silent.mp4\"]')";
      await until("!!"+clipCheck);
      await js(clipCheck+".click()");
      await click('شروع تولید محتوا');
      await until("!!document.querySelector('dialog[open]')");
      await click('ساخت پیش‌نمایش');
      const waitFor = async (condition) => {
        const stop = Date.now() + 180000;
        while (Date.now() < stop) {
          if (await js(condition)) return;
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
        throw new Error('Reel batch timed out: ' + JSON.stringify(await reels.status(reelBatch.id)));
      };
      await waitFor("document.querySelector('.s-reel-inline-preview video')?.readyState>=1");
      const directory = await reels.directory(reelBatch.id);
      const output = path.join(directory, 'deliverable-01');
      if (await fs.stat(output).then(()=>true,()=>false)) throw new Error('Output before approval');
      await click('پیشنهاد برش تازه');
      await until("!!document.querySelector('.s-recut-summary')");
      await click('انصراف');
      await click('تأیید و خروجی همین نسخه');
      await waitFor("document.querySelector('.s-reel-inline-preview')?.textContent.includes('باز کردن پوشهٔ خروجی')");
      const complete = await reels.status(reelBatch.id);
      if (complete.items.length !== 1 || complete.items[0].state !== 'delivered' || complete.items[0].modelRequests !== 0) throw new Error(JSON.stringify(complete));
      for (const name of ['reel.mp4', 'cover.png', 'story.json']) {
        if (!(await fs.stat(path.join(output, name))).size) throw new Error('Missing output: ' + name);
      }
      if (sourceHash !== sha(await fs.readFile(clip))) throw new Error('Original changed');
      results.push('single-tagged-video-local-preview-and-approved-final');
    }
    const overflow = await js(
      "document.documentElement.scrollWidth>window.innerWidth+1",
    );
    if (overflow) throw new Error("Horizontal page overflow");
    console.log(
      JSON.stringify({
        status: "pass",
        runtime: process.versions.electron,
        results,
      }),
    );
    if (process.env.CUTORA_KEEP_UI === "1") {
      console.log("Keeping synthetic fixture UI open for visual review");
      return;
    }
  })
  .then(async () => {
    if (process.env.CUTORA_KEEP_UI === "1") return;
    win?.destroy();
    if (catalog) await catalog.close();
    if (root) {
      const r = await fs.realpath(root);
      if (
        path.dirname(r).toLowerCase() !==
          (await fs.realpath(os.tmpdir())).toLowerCase() ||
        !path.basename(r).startsWith("cutora-production-native-")
      )
        throw new Error("Fixture cleanup boundary");
      await fs.rm(r, { recursive: true, force: true });
    }
    app.quit();
  })
  .catch(async (e) => {
    console.error(e);
    if (win) {
      console.error(
        await win.webContents
          .executeJavaScript(
            "document.querySelector('.p-error')?.textContent||document.body.innerText.slice(-1500)",
          )
          .catch(() => ""),
      );
      win.destroy();
    }
    if (catalog) await catalog.close();
    app.exit(1);
  });
