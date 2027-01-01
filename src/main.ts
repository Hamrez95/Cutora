import { resolveCreative, motionThumbnail } from './main/creative';
import { repairInstalledDesktopShortcut } from './main/desktop-shortcut';
import { ProductionService } from './main/production-service';
import { connectPlan, disconnectPlan, planner } from './main/chatgpt-plan';
import { directorService } from './main/director-service';
import { ReelApproval } from './main/reel-approval';
import { ReelFactory } from './main/reel-factory';
import { MediaAnalysisService } from './main/media-analysis';
import { localVisionStatus } from './main/local-vision';
import { probeResolveCapabilities } from './main/resolve-capabilities';
import type { MediaAnalysis } from './shared/analysis';
import type { StudioProgress } from './shared/studio';
import { fusionTitle, motionPreview, validateMotionTitle, type MotionTitle } from './shared/motion';
import type { Production } from './shared/production';
import { BoundedTaskQueue } from './main/bounded-task-queue';
import { FolderStudio } from './main/folder-studio';
import { app, BrowserWindow, clipboard, dialog, ipcMain, protocol, session, shell, Notification } from 'electron';
import { streamMedia } from './main/media-stream';
import { createMediaProxy } from './main/proxies';
import { resolveMediaLocation } from './main/media-location';
import { randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, realpath, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CatalogWorkerClient } from './main/catalog-worker-client';
import { PauseGate } from './main/pause-gate';
import { prepareProjectHandoff } from './main/handoff';
import { createTransferPreview, getTransferPlanDetails, listRecoverableTransfers, relinkManagedPackage, runTransferPlan } from './main/transfers';
import { createImportPreview, listRecoverableImports, runImportPlan } from './main/importer';
import { createExternalArchivePreview, relinkExternalArchive, runExternalArchiveIndex } from './main/archive-index';
import { createBackupPreview, createRestorePreview, listRecoverableBackups, readBackupStatus, runBackupPlan, runRestorePlan } from './main/backup';
import { assertNoReparsePath, getReplicaAvailability, prepareLibrary } from './main/library';
import { getMediaToolsStatus, probeAndPreviewMedia, verifyFfprobeSelection } from './main/media-tools';
import { getOrCreateLibraryThumbnail } from './main/thumbnails';
import { readSettings, writeSettings, type LocalSettings } from './main/settings';
import type { AppSnapshot, BackupProgress, ExternalArchiveProgress, ImportProgress, TransferProgress, TransferRole } from './shared/contracts';

declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string;
declare const MAIN_WINDOW_VITE_NAME: string;

const hasLock = app.requestSingleInstanceLock();
protocol.registerSchemesAsPrivileged([{ scheme: 'cutora-media', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } }]);
const thumbnailQueue=new BoundedTaskQueue();
const playbackTokens = new Map<string, { approval?: ReelApproval; libraryRoot: string; root: string; relativePath: string; mime: string; expires: number }>();
const proxyJobs = new Map<string, AbortController>();
if (!hasLock) app.quit();

let studio: FolderStudio | null = null;
let storyRequest: AbortController | undefined;
let production: ProductionService | null = null;
let analysis: MediaAnalysisService | null = null;
let productionWork = 0;
const productionQueue = new BoundedTaskQueue(1, 12);
let reminderRunning = false;
const reminderInFlight = new Set<string>();
async function checkProductionReminders() {
  if(reminderRunning || !catalog || closing || libraryState!=='ready' || !Notification.isSupported()) return;
  reminderRunning=true;const active=catalog;
  try {
    const docs=await active.request<Production[]>('production',{action:'list'});
    for(const doc of docs) {
      const s=doc.schedule;
      if(!s || s.notifiedAt || s.packageVersion!==doc.packageVersion || Date.parse(s.at)>Date.now())continue;
      const key=doc.id+':'+s.at;if(reminderInFlight.has(key))continue;
      reminderInFlight.add(key);
      const notification=new Notification({title:'کاتورا — وقت انتشار محتواست',body:`${doc.input.title} · ${doc.input.channel}`,silent:false});
      const clear=()=>reminderInFlight.delete(key);
      notification.once('show',()=>{void active.request('production',{action:'notify',id:doc.id,version:doc.version}).catch(()=>{}).finally(clear);});
      notification.once('failed',clear);notification.once('close',clear);
      notification.once('click',()=>{mainWindow?.show();mainWindow?.focus();});
      notification.show();
    }
  } catch { /* Keep pending reminders durable; a later tick retries. */ }
  finally {reminderRunning=false;}
}
let mainWindow: BrowserWindow | null = null;
let settings: LocalSettings = { schemaVersion: 1, libraryRoot: null, ffprobePath: null, backupRoot: null, workspaceRoot: null, archiveRoot: null };
let settingsPath = '';
let libraryId: string | null = null;
let libraryState: AppSnapshot['library']['state'] = 'not-configured';
let libraryMessage: string | null = null;
let catalog: CatalogWorkerClient | null = null;
let closing = false;
let trustedRendererUrl = '';
const importJobs = new Map<string, AbortController>();
const backupJobs = new Map<string, AbortController>();
const externalIndexJobs = new Map<string, AbortController>();
const transferJobs = new Map<string, AbortController>();
type MediaProgress = ImportProgress | BackupProgress | ExternalArchiveProgress | TransferProgress;
const jobPauseGates = new Map<string, PauseGate>();
const jobProgress = new Map<string, { channel: string; progress: MediaProgress }>();

function registerMediaJob(jobId: string, pauseGate: PauseGate): void {
  jobPauseGates.set(jobId, pauseGate);
}

function publishMediaProgress(channel: string, pauseGate: PauseGate, progress: MediaProgress): void {
  const active = progress.phase === 'copying' || progress.phase === 'scanning' || progress.phase === 'indexing' || progress.phase === 'relinking';
  const withPauseState = { ...progress, paused: active && pauseGate.isPaused } as MediaProgress;
  jobProgress.set(progress.jobId, { channel, progress: withPauseState });
  mainWindow?.webContents.send(channel, withPauseState);
}

function clearMediaJob(jobId: string): void {
  jobPauseGates.delete(jobId);
  jobProgress.delete(jobId);
}

function setMediaJobPaused(jobId: string, paused: boolean): void {
  const pauseGate = jobPauseGates.get(jobId);
  if (!pauseGate) return;
  const current = jobProgress.get(jobId);
  if (current && !['copying', 'scanning', 'indexing', 'relinking'].includes(current.progress.phase)) return;
  pauseGate.setPaused(paused);
  if (current) {
    const progress = { ...current.progress, paused } as MediaProgress;
    jobProgress.set(jobId, { channel: current.channel, progress });
    mainWindow?.webContents.send(current.channel, progress);
  }
}

const appVersions = () => ({
  version: app.getVersion(),
  electron: process.versions.electron ?? 'unknown',
  chrome: process.versions.chrome ?? 'unknown',
  node: process.versions.node ?? 'unknown',
  platform: process.platform,
  architecture: process.arch,
});

function workerEntry(): string {
  return path.join(__dirname, 'catalog-worker.cjs');
}

async function activateLibrary(root: string, id: string): Promise<void> {
  if (productionWork) throw new Error('اول پردازش محتوا رو تموم کن.');
  const dbPath = path.join(root, 'catalog', 'cutora.sqlite');
  const nextCatalog = new CatalogWorkerClient(workerEntry(), dbPath, id);
  try {
    await nextCatalog.snapshot();
  } catch (error) {
    await nextCatalog.close().catch(() => undefined);
    throw error;
  }
  if(studio?.busy) throw new Error('کار فعلی هنوز تموم نشده.');
  const previous = catalog;
  catalog = nextCatalog;
  directorService.revoke();
  studio = new FolderStudio(nextCatalog, () => settings.ffprobePath, p => mainWindow?.webContents.send('cutora:studio-progress', p));
  analysis = new MediaAnalysisService(nextCatalog, () => settings.ffprobePath, p => mainWindow?.webContents.send('cutora:studio-progress', p));
  production = new ProductionService(root, nextCatalog, () => settings.ffprobePath,
    (folderId, assetId) => studio!.location(folderId, assetId),
    p => mainWindow?.webContents.send('cutora:studio-progress', p));
  await studio.recoverRenames();
  settings = { ...settings, schemaVersion: 1, libraryRoot: root };
  libraryId = id;
  libraryState = 'ready';
  libraryMessage = null;
  await writeSettings(settingsPath, settings);
  if (previous) await previous.close().catch(() => undefined);
}

async function loadSavedLibrary(): Promise<void> {
  settings = await readSettings(settingsPath);
  if (!settings.libraryRoot) {
    const internalRoot = path.join(app.getPath('userData'), 'media-catalog');
    await mkdir(internalRoot, { recursive: true });
    const prepared = await prepareLibrary(internalRoot);
    await activateLibrary(prepared.root, prepared.marker.libraryId);
    return;
  }
  try {
    const markerText = await readFile(path.join(settings.libraryRoot, 'library.json'), 'utf8');
    const marker = JSON.parse(markerText) as { product?: string; schemaVersion?: number; libraryId?: string };
    if (marker.product !== 'Cutora' || marker.schemaVersion !== 1 || typeof marker.libraryId !== 'string') {
      throw new Error('شناسنامهٔ کتابخانهٔ ذخیره‌شده قابل شناسایی نیست.');
    }
    await stat(settings.libraryRoot);
    await activateLibrary(settings.libraryRoot, marker.libraryId);
  } catch (error) {
    libraryState = (error as NodeJS.ErrnoException).code === 'ENOENT' ? 'offline' : 'needs-review';
    libraryMessage =
      libraryState === 'offline'
        ? 'کتابخانه پیدا نشد. دیسک را وصل کنید یا محل کتابخانه را دوباره انتخاب کنید.'
        : error instanceof Error
          ? error.message
          : 'کتابخانه نیاز به بررسی دارد.';
  }
}

async function makeSnapshot(): Promise<AppSnapshot> {
  const mediaTools = await getMediaToolsStatus(settings.ffprobePath);
  let counts = { assets: 0, occurrences: 0 };
  let currentHashes: string[] = [];
  let catalogState: AppSnapshot['catalog']['state'] = 'unavailable';
  if (catalog && libraryState === 'ready') {
    try {
      counts = await catalog.snapshot();
      const rows = await catalog.request<Array<{ sha256: string }>>('list-original-replicas');
      currentHashes = rows.map((row) => row.sha256);
      catalogState = 'ready';
    } catch (error) {
      libraryState = 'needs-review';
      libraryMessage = error instanceof Error ? error.message : 'پایگاه داده در دسترس نیست.';
    }
  }
  const backup = await readBackupStatus(settings.backupRoot, libraryId, currentHashes);
  return {
    app: appVersions(),
    library: { state: libraryState, root: settings.libraryRoot, libraryId, message: libraryMessage },
    catalog: { state: catalogState, ...counts },
    backup,
    storage: { workspaceRoot: settings.workspaceRoot, archiveRoot: settings.archiveRoot },
    integrations: {
      ffmpeg: mediaTools.state,
      ffmpegVersion: mediaTools.version,
      ffmpegLicense: mediaTools.license,
      resolve: 'not-detected',
      usb: 'filesystem-only',
    },
  };
}

function assertTrustedSender(event: Electron.IpcMainInvokeEvent): void {
  if (!mainWindow || event.sender !== mainWindow.webContents || !event.senderFrame || event.senderFrame.parent) {
    throw new Error('درخواست از پنجرهٔ مجاز Cutora دریافت نشد.');
  }
  const url = event.senderFrame.url;
  if (!trustedRendererUrl || (url !== trustedRendererUrl && !url.startsWith(`${trustedRendererUrl}#`))) {
    throw new Error('مبدأ درخواست معتبر نیست.');
  }
}

function isValidLabelName(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 64 && !/[\u0000-\u001f\u007f]/u.test(value);
}

function isPathWithin(parent: string, candidate: string): boolean {
  const relative = path.relative(parent, candidate);
  return relative === '' || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

function installIpcHandlers(): void {
  ipcMain.handle('cutora:analysis', async (event, action: unknown, payload: unknown = {}) => {
    assertTrustedSender(event);
    if (!analysis || !catalog || !studio || closing || libraryState !== 'ready') throw new Error('کتابخانه آماده نیست.');
    if (action === 'cancel') { analysis.cancel(); return; }
    if (action === 'models') return localVisionStatus();
    if (action === 'resolve-status') return probeResolveCapabilities();
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('درخواست معتبر نیست.');
    const p=payload as Record<string,unknown>;
    if(action==='motion'){
      if(!['setting','html'].includes(String(p.format)))throw new Error('قالب موشن معتبر نیست.');
      const value=validateMotionTitle(p.value as MotionTitle);
      const chosen=await dialog.showSaveDialog(mainWindow!,{title:'قالب رایگان عنوان',defaultPath:`cutora-title.${p.format}`,filters:[{name:'Motion title',extensions:[String(p.format)]}]});
      if(chosen.canceled||!chosen.filePath)return false;
      await assertNoReparsePath(path.dirname(chosen.filePath));await writeFile(chosen.filePath,p.format==='setting'?fusionTitle(value):motionPreview(value),{encoding:'utf8',flag:'wx'});return true;
    }
    if (typeof p.assetId !== 'string' || !/^[a-f0-9-]{36}$/i.test(p.assetId)) throw new Error('شناسه معتبر نیست.');
    const active=catalog;
    if(action==='get')return active.request('studio',{action:'analysis-get',assetId:p.assetId});
    if(action==='run') {
      if(typeof p.folderId!=='string'||!/^[a-f0-9-]{36}$/i.test(p.folderId)||!(p.model===null||typeof p.model==='string'))throw new Error('انتخاب بررسی معتبر نیست.');
      if(productionWork || studio.busy || importJobs.size+backupJobs.size+externalIndexJobs.size+transferJobs.size+proxyJobs.size>0)throw new Error('اول صبر کن کار فعلی فایل‌ها تمام شود.');
      productionWork++;
      try {return await analysis.analyze(await studio.location(p.folderId,p.assetId),p.model as string|null);} finally {productionWork--;}
    }
    const doc=await active.request<MediaAnalysis|null>('studio',{action:'analysis-get',assetId:p.assetId});
    if(!doc)throw new Error('اول فیلم را بررسی کن.');
    if(action==='captions') {
      const chosen=await dialog.showOpenDialog(mainWindow!,{title:'زیرنویس فارسی یا انگلیسی SRT را انتخاب کن',properties:['openFile'],filters:[{name:'SubRip',extensions:['srt']}]});
      if(chosen.canceled||!chosen.filePaths[0])return doc;
      const file=chosen.filePaths[0];await assertNoReparsePath(file);const info=await lstat(file);
      if(!info.isFile()||info.size>500_000)throw new Error('فایل SRT معتبر نیست.');
      return active.request('studio',{action:'analysis-captions',assetId:p.assetId,srt:await readFile(file,'utf8')});
    }
    if(action==='export') {
      if(!['json','srt'].includes(String(p.format)))throw new Error('قالب خروجی معتبر نیست.');
      if(p.format==='srt'&&!doc.transcript)throw new Error('هنوز زیرنویسی وارد نکردی.');
      const chosen=await dialog.showSaveDialog(mainWindow!,{title:'ذخیرهٔ بررسی محلی',defaultPath:`cutora-analysis-${p.assetId}.${p.format}`,filters:[{name:String(p.format).toUpperCase(),extensions:[String(p.format)]}]});
      if(chosen.canceled||!chosen.filePath)return false;
      await assertNoReparsePath(path.dirname(chosen.filePath));
      await writeFile(chosen.filePath,p.format==='srt'?doc.transcript!:JSON.stringify(doc,null,2)+'\n',{encoding:'utf8',flag:'wx'});return true;
    }
    throw new Error('عملیات بررسی شناخته نشد.');
  });
  ipcMain.handle('cutora:production', async (event, action: unknown, payload: unknown = {}) => {
    assertTrustedSender(event);
    if (!catalog || !production || closing || libraryState !== 'ready') throw new Error('کتابخانه در دسترس نیست.');
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('درخواست معتبر نیست.');
    const p=payload as Record<string,unknown>;
    if(action==='list'||action==='create'||action==='history'||action==='restore'||action==='create-reels') return catalog.request('production',{...p,action});
    if(action==='save') {
      const saved=await catalog.request<Production>('production',{...p,action});
      if(saved.input.title.trim()) {
        try {await production.ensureWorkspace(saved.id);}
        catch {throw new Error('تغییرات ذخیره شد ولی پوشه ساخته نشد؛ نسخهٔ ذخیره‌شده را دوباره باز کن و مسیر کتابخانه را بررسی کن.');}
      }
      return saved;
    }
    if(['approve-story','approve-output','approve-package','schedule','unschedule','note'].includes(String(action))) return catalog.request('production',{...p,action});
    if(action==='open-resolve') {
      const file=path.join(process.env.ProgramFiles || '', 'Blackmagic Design','DaVinci Resolve','Resolve.exe');
      if(!path.isAbsolute(file)||(await lstat(file).catch(()=>null))?.isFile()!==true) throw new Error('داوینچی نصب‌شده پیدا نشد؛ برنامه را دستی باز کن.');
      const error=await shell.openPath(file);if(error) throw new Error(error);return;
    }
    if(typeof p.id!=='string'||!/^[a-f0-9-]{36}$/i.test(p.id)) throw new Error('شناسه معتبر نیست.');
    const service=production;
    if(action==='copy-director-request') {
      if(!Number.isSafeInteger(p.version)||Number(p.version)<1)throw new Error('نسخه معتبر نیست.');
      clipboard.writeText(await service.directorPrompt(p.id,Number(p.version)));return;
    }
    if(action==='reveal') {const error=await shell.openPath(await service.reveal(p.id));if(error)throw new Error(error);return;}
    if(action==='playback') {
      const media=await service.media(p.id,String(p.outputId));const token=randomUUID();
      playbackTokens.set(token,{libraryRoot:settings.libraryRoot!,root:media.root,relativePath:media.relative,mime:media.output.kind==='image'?({'.png':'image/png','.webp':'image/webp'}[path.extname(media.file)]||'image/jpeg'):'video/mp4',expires:Date.now()+6*60*60_000});
      return {token,url:`cutora-media://play/${token}`};
    }
    if(!['prepare','import-output','frame','save-cover','export','calendar-file'].includes(String(action)))throw new Error('عملیات محتوا شناخته نشد.');
    if(studio?.busy || importJobs.size+backupJobs.size+externalIndexJobs.size+transferJobs.size+proxyJobs.size>0) throw new Error('اول صبر کن پردازش فایل‌ها تموم بشه.');
    productionWork++;
    try {return await productionQueue.run(async()=>{
      if(action==='frame') return service.frame(String(p.id),String(p.outputId),Number(p.seconds));
      if(!Number.isSafeInteger(p.version)||Number(p.version)<1)throw new Error('نسخه معتبر نیست.');
      if(action==='prepare')return service.prepare(String(p.id),Number(p.version));
      if(action==='save-cover')return service.saveCover(String(p.id),Number(p.version),String(p.outputId),p.dataUrl as string);
      if(action==='export')return service.export(String(p.id),Number(p.version));
      const chosen=await dialog.showOpenDialog(mainWindow!,{title:'خروجی نهایی تدوین رو انتخاب کن',properties:['openFile'],filters:[{name:'Video or image',extensions:['mp4','mov','mkv','m4v','png','jpg','jpeg','webp']}]});
      if(chosen.canceled||!chosen.filePaths[0])return null;
      return service.importOutput(String(p.id),Number(p.version),chosen.filePaths[0]);
    });} finally {productionWork--;}
  });
  ipcMain.handle('cutora:reel-factory', async (event, action: unknown, payload: unknown) => {
    assertTrustedSender(event);
    if (process.platform !== 'win32' || !process.env.LOCALAPPDATA || closing) {
      throw new Error('ریل فکتوری در این محیط در دسترس نیست.');
    }
    const factory = new ReelFactory(path.join(process.env.LOCALAPPDATA, 'Cutora-ReelFactory'), settings.ffprobePath ?? 'ffprobe',
      app.isPackaged ? path.join(process.resourcesPath, 'worker.py') :
        path.join(app.getAppPath(), 'scripts', 'reel-factory', 'worker.py'));
    if (action === 'suggest-story') {
      const active = studio;
      if (!active || storyRequest) throw Error('درخواست دیگری در حال اجراست یا کتابخانه در دسترس نیست.');
      const control = new AbortController();
      storyRequest = control;
      const signal = AbortSignal.any([control.signal,AbortSignal.timeout(200_000)]);
      const cancel = () => control.abort();
      event.sender.once('destroyed',cancel);
      try {
        const suggestion = await factory.suggestStory(payload,active.location.bind(active),signal);
        assertTrustedSender(event);
        if (active !== studio || closing || signal.aborted) throw Error('کتابخانه تغییر کرده است.');
        return suggestion;
      } finally {
        event.sender.removeListener('destroyed',cancel);
        storyRequest = undefined;
      }
    }
    if (action === 'creative-asset' || action === 'motion-thumb') {
      const library = process.env.CUTORA_ASSETS || path.join(process.env.LOCALAPPDATA,'Cutora-ReelFactory','assets');
      if (action === "motion-thumb") return motionThumbnail(library,payload);
      const asset = await resolveCreative(path.join(library,'Cutora-CAL-01'),payload);
      if (asset.reveal) { shell.showItemInFolder(asset.path); return null; }
      return asset.bytes;
    }
    if (action === 'resolve-project') {
      if (!payload || typeof payload !== 'object' || Object.keys(payload).length !== 3 ||
          !('id' in payload) || !('index' in payload) || !('action' in payload) ||
          (payload.action !== 'copy' && payload.action !== 'verify')) throw Error('درخواست داوینچی معتبر نیست.');
      const active = studio;
      if (!active) throw Error('کتابخانه در دسترس نیست.');
      const result = await factory.resolveProject(payload.id,payload.index,payload.action);
      assertTrustedSender(event);
      if (active !== studio || closing) throw Error('کتابخانه تغییر کرد.');
      if (payload.action === 'copy') clipboard.writeText(result);
      else if (await shell.openPath(result)) throw Error('پوشهٔ خروجی باز نشد.');
      return;
    }
    if (action === 'open-delivery') {
      const delivery = await factory.deliveryFolder(payload);
      assertTrustedSender(event);
      if (closing || await shell.openPath(delivery)) throw Error('پوشهٔ خروجی باز نشد.');
      return;
    }
    if (action === 'tinyasr-installed') {
      if (payload !== undefined) throw Error('درخواست زیرنویس معتبر نیست.');
      return factory.tinyAsrInstalled();
    }
    if (action === 'draft-save' || action === 'draft-load' || action === 'draft-list') {
      const active = studio;
      const library = libraryId;
      if (!active || !library || (action === 'draft-list' && payload !== undefined))
        throw Error('درخواست پیش‌نویس معتبر نیست.');
      const profile = app.getPath('userData');
      const locate = active.location.bind(active);
      const result = action === 'draft-list' ? await factory.listDrafts(profile, library)
        : action === 'draft-load' ? await factory.loadDraft(profile, library, payload, locate)
        : await factory.saveDraft(profile, library, payload, locate);
      if (active !== studio || library !== libraryId || closing) throw Error('کتابخانه تغییر کرده است.');
      assertTrustedSender(event);
      return result;
    }
    if (action === 'director-check' && payload === undefined) return directorService.checkOffline(app.getPath('userData'));
    if (action === 'connect') return connectPlan(app.getPath('userData'), url => shell.openExternal(url));
    if (action === 'disconnect') return disconnectPlan();
    if (action === 'usage') return shell.openExternal('https://chatgpt.com/settings/usage');
    if (action === 'send-cloud' && studio && payload && typeof payload === 'object' &&
        'model' in payload && 'sources' in payload) {
      const activeStudio = studio;
      const model = payload.model;
      return factory.enqueue(payload.sources, (folder, asset) => activeStudio.location(folder, asset), async names => {
        const access = planner(model);
        const choice = await dialog.showMessageBox(mainWindow!, {
          type: 'question', defaultId: 0, cancelId: 0, noLink: true,
          message: 'متن گفتار و مدت جمله‌ها برای تدوین به ChatGPT ارسال شود؟',
          detail: [access.model, 'از سهمیه یا اعتبار حساب استفاده می‌شود. فیلم، صدا و مسیر فایل ارسال نمی‌شود.',
            'حداکثر یک درخواست برای هر ویدیوی گفتاری. مدیریت مصرف در تنظیمات ChatGPT.', ...names].join('\n'),
          buttons: ['لغو', 'اجازه برای همین دسته'],
        });
        if (choice.response !== 1 || planner(model).token !== access.token) throw Error('ارسال لغو شد.');
        return access;
      }, 'captionStyle' in payload ? payload.captionStyle : undefined);
    }
    if (action === 'control' && payload && typeof payload === 'object' && 'id' in payload && 'command' in payload)
      return factory.control(payload.id, payload.command);
    if (action === 'reopen-story' && studio) {
      const active = studio;
      const draft = await factory.reopenStory(payload, (folder, asset) => active.location(folder, asset));
      if (active !== studio || closing) throw Error('کتابخانه تغییر کرده است.');
      return draft;
    }
    if (action === 'history') return factory.history();
    if (action === 'status') return factory.status(payload);
    if (action === 'open') {
      const failure = await shell.openPath(await factory.directory(payload));
      if (failure) throw new Error('پوشهٔ ریل فکتوری باز نشد.');
      return;
    }
    if (action === 'save-review-note' || action === 'resolve-version') {
      if (!payload || typeof payload !== 'object' || !('id' in payload) || !('index' in payload) || !studio)
        throw Error('درخواست معتبر نیست.');
      if (action === 'save-review-note') {
        if (Object.keys(payload).length !== 4 || !('hash' in payload) || !('note' in payload))
          throw Error('نظر معتبر نیست.');
        return factory.saveReviewNote(payload.id,payload.index,payload.hash,payload.note);
      }
      if (Object.keys(payload).length !== 3 || !('preset' in payload) ||
          (payload.preset !== 'square' && payload.preset !== 'landscape' && payload.preset !== 'vertical'))
        throw Error('خروجی معتبر نیست.');
      const active = studio;
      const choice = await dialog.showMessageBox(mainWindow!, {
        type:'question', message:'نسخهٔ جداگانه از خروجی داوینچی ساخته شود؟',
        detail: {square:'مربع ۱:۱',landscape:'افقی ۱۶:۹',vertical:'عمودی کم‌حجم ۷۲۰p'}[payload.preset],
        buttons:['بازگشت','ساخت خروجی'], defaultId:0, cancelId:0, noLink:true,
      });
      if (choice.response !== 1) return;
      assertTrustedSender(event);
      const file = await factory.exportResolveVersion(payload.id,payload.index,payload.preset,()=>active===studio && !closing);
      shell.showItemInFolder(file);
      return;
    }
    if (action === 'read-speech' || action === 'revise-speech') {
      if (!payload || typeof payload !== 'object') throw Error('درخواست معتبر نیست.');
      const { id, index, hash, texts, style, edits } = payload as Record<string, unknown>;
      if (action === 'read-speech') return factory.readStorySpeech(id,index);
      const active = studio;
      const review = await factory.readStorySpeech(id,index);
      if (!active || review.hash !== hash) throw Error('نسخهٔ پیش‌نمایش تغییر کرده است.');
      const changes = [review.title+' · '+review.hash.slice(0,12)];
      if (Array.isArray(texts)) {
        const count = texts.filter((text,i)=>typeof text !== 'string' || text !== review.cues[i]?.text).length;
        if (count) changes.push('عبارت‌های زیرنویس برای بازبینی '+count);
      }
      if (edits && typeof edits==='object' && 'clicks' in edits && Array.isArray(edits.clicks))
        changes.push('تعداد افکت‌های تق در نسخهٔ تازه '+edits.clicks.length);
      changes.push('نسخهٔ فعلی در تاریخچه می‌ماند.');
      const choice = await dialog.showMessageBox(mainWindow!, {
        type:'question', message:'اصلاحات روی یک پیش‌نمایش تازه اعمال شوند؟',
        detail:changes.join('\n'),
        buttons:['بازگشت','تأیید اصلاحات'], defaultId:0, cancelId:0, noLink:true,
      });
      if (choice.response !== 1) return null;
      assertTrustedSender(event);
      if (studio !== active || closing) throw Error('کتابخانه تغییر کرد.');
      return factory.reviseStorySpeech(id,index,hash,texts,style,edits);
    }
    if (action === 'compare-captions' || action === 'prepare-preview' || action === 'preview' || action === 'approve') {
      if (!payload || typeof payload !== 'object') throw new Error('درخواست معتبر نیست.');
      const { id, index, locale, style, hash, token: playbackToken } = payload as Record<string, unknown>;
      if (action === 'compare-captions') return factory.compareCaptions(id, index, style);
      if (action === 'prepare-preview') {
        const libraryRoot = settings.libraryRoot;
        if (!libraryRoot) throw new Error('کتابخانه برای پیش‌نمایش آماده نیست.');
        const { file, version, destination, previewHash } = await factory.reviewVersion(id, index, style);
        if (libraryRoot !== settings.libraryRoot) throw new Error('کتابخانه تغییر کرد.');
        for (const [key, value] of playbackTokens) if (value.expires < Date.now()) playbackTokens.delete(key);
        if (playbackTokens.size >= 16) throw new Error('چند پیش‌نمایش باز است؛ یکی را ببند.');
        const token = randomUUID();
        playbackTokens.set(token, {
          approval: new ReelApproval(id, index, style, version, destination, previewHash),
          libraryRoot, root: path.dirname(file), relativePath: path.basename(file),
          mime: 'video/mp4', expires: Date.now() + 30 * 60_000,
        });
        return { token, url: `cutora-media://play/${token}` };
      }
      if (action === 'preview') {
        const failure = await shell.openPath(await factory.preview(id, index, style));
        if (failure) throw new Error('پیش‌نمایش باز نشد.');
        return;
      }
      const entry = typeof playbackToken === 'string' ? playbackTokens.get(playbackToken) : undefined;
      const valid = () => !!entry && entry.expires > Date.now() && entry.libraryRoot === settings.libraryRoot &&
        playbackTokens.get(playbackToken as string) === entry && !closing;
      if (!entry?.approval || !valid()) throw Error('پیش‌نمایش را دوباره باز کن.');
      const approval = entry.approval;
      approval.take(id, index, style, hash);
      const fa = locale !== 'en';
      const fusion = (await factory.status(id)).items[Number(index)]?.fusion;
      const choice = await dialog.showMessageBox(mainWindow!, {
        type: 'question',
        detail: [approval.destination, approval.version.slice(0, 12), style === undefined ? (fa ? 'پیش‌نمایش انتخاب‌شده' : 'Selected preview') :
          (fa ? ({ clean: 'بدون زیرنویس با صدای اصلی', plain: 'عبارتی', color: 'تغییر رنگ کلمه', fill: 'پرشدن کلمه' } as Record<string, string>)[String(style)] : String(style))].join('\n'),
        message: fusion ? (fa ? 'از همین نسخه بستهٔ داوینچی ساخته شود؟' : 'Build the Resolve package from this version?')
          : fa ? 'پیش‌نمایش را تأیید می‌کنی تا ریل فکتوری خروجی نهایی را بسازد؟' : 'Approve this preview and render the final reel?',
        buttons: fa ? ['بازگشت', fusion ? 'ساخت بسته' : 'تأیید و رندر'] : ['Back', 'Approve and render'],
        defaultId: 0, cancelId: 0, noLink: true,
      });
      if (choice.response !== 1) { approval.cancel(); return false; }
      if (!valid()) throw Error('پیش‌نمایش دیگر فعال نیست.');
      await factory.approve(id, index, style, hash, approval.version, valid);
      return true;
    }
    const activeStudio = studio;
    if (action !== 'send' || !activeStudio) throw new Error('کتابخانه یا درخواست در دسترس نیست.');
    const request = payload && typeof payload === 'object' && 'sources' in payload ? payload : null;
    return factory.enqueue(request ? request.sources : payload, (folderId, assetId) => activeStudio.location(folderId, assetId),
      undefined, request && 'captionStyle' in request ? request.captionStyle : undefined,
      request && 'stories' in request ? request.stories : undefined,
      request && 'messages' in request ? request.messages : undefined);
  });
  ipcMain.handle('cutora:studio', async (event, action: unknown, payload: unknown = {}) => {
    assertTrustedSender(event);
    if (!studio || !catalog || !settings.libraryRoot || closing) throw new Error('کتابخانه در دسترس نیست؛ دیسک رو وصل کن.');
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('درخواست معتبر نیست.');
    const p = payload as Record<string, unknown>;
    const id = (key: string) => { if(typeof p[key] !== 'string' || !/^[a-f0-9-]{36}$/i.test(String(p[key]))) throw new Error('شناسه معتبر نیست.'); return p[key] as string; };
    const legacyBusy = importJobs.size + backupJobs.size + externalIndexJobs.size + transferJobs.size + proxyJobs.size + productionWork > 0;
    if (['create-folder','update-folder','scan-folder','rename','trash','preview-transfer','start-transfer'].includes(String(action)) && legacyBusy) throw new Error('اول صبر کن کپی یا بررسی فعلی تموم بشه.');
    if (action === 'days') { const folderId=p.folderId===null?null:id('folderId'); return catalog.request('studio',{action:'days',folderId}); }
    if(action==='update-folder'){if(await studio.update(id('id'),p.name,p.color,p.root))playbackTokens.clear();return;}
    if(action==='choose-folder-root'){
      const folder=(await studio.folders()).find(f=>f.id===id('id'));
      if(!folder)throw new Error('کتابخانه پیدا نشد.');
      const chosen=await dialog.showOpenDialog(mainWindow!,{title:'پوشهٔ جدید کتابخانه را انتخاب کن',defaultPath:folder.root,properties:['openDirectory']});
      return chosen.canceled?null:chosen.filePaths[0]??null;
    }
    if (action === 'folders') return studio.folders();
    if (action === 'files') return studio.list(p.query as import('./shared/studio').FolderQuery);
    if (action === 'jobs') return [...await studio.jobs(),...await production?.jobs()||[],...await catalog.request<StudioProgress[]>('studio',{action:'analysis-operations'})];
    if (action === 'cancel') {const jobId=id('id');analysis?.cancel(jobId);production?.cancel(jobId);return studio.cancel(jobId);}
    if (action === 'scan-folder') return studio.scan(id('id'));
    if (action === 'trash') {
      const fa = p.locale !== 'en';
      return studio.trash(id('folderId'), id('assetId'), async file => {
        const answer = await dialog.showMessageBox(mainWindow!, { type: 'warning', title: fa ? 'حذف فایل' : 'Delete file', message: fa ? 'این فایل به سطل زبالهٔ ویندوز بره؟' : 'Move this file to the Windows Recycle Bin?', detail: file + '\n\n' + (fa ? 'فایل واقعی از این پوشه برداشته می‌شود. فایل‌های همراه و نسخه‌های دیگر دست نمی‌خورند.' : 'The actual file will be removed from this folder. Companion files and other copies are kept.'), buttons: fa ? ['نه، نگهش دار', 'بله، حذف فایل'] : ['Cancel', 'Delete file'], defaultId: 0, cancelId: 0, noLink: true });
        return answer.response === 1;
      }, file => shell.trashItem(file));
    }
    if (action === 'rename') return studio.rename(id('folderId'), id('assetId'), p.name);
    if (action === 'create-folder') {
      if (studio.busy) throw new Error('اول کار فعلی رو تموم کن.');
      const chosen = await dialog.showOpenDialog(mainWindow!, { title: 'پوشهٔ شخصی این کتابخانه رو انتخاب کن', properties: ['openDirectory','createDirectory'] });
      if (chosen.canceled || !chosen.filePaths[0]) return { cancelled: true };
      const root=chosen.filePaths[0];
      if (isPathWithin(settings.libraryRoot, root) || isPathWithin(root, settings.libraryRoot)) throw new Error('پوشهٔ فایل‌ها رو جدا از پوشهٔ داخلی Cutora انتخاب کن.');
      const folder = await studio.create(p.name, p.color, root);
      await studio.scan(folder.id);
      return { folder };
    }
    if (action === 'preview-transfer') {
      const mode=p.mode;
      if (!['copy','move','export'].includes(String(mode))) throw new Error('نوع کپی معتبر نیست.');
      const folderId=p.folderId===null?null:id('folderId'); const destinationId=p.destinationId===null?null:id('destinationId');
      let exportRoot: string | undefined;
      if(mode==='export') {
        const chosen=await dialog.showOpenDialog(mainWindow!,{title:'پوشهٔ خروجی برای تدوین',properties:['openDirectory','createDirectory']});
        if(chosen.canceled||!chosen.filePaths[0]) return null;
        exportRoot=chosen.filePaths[0];
        if(isPathWithin(settings.libraryRoot,exportRoot)||isPathWithin(exportRoot,settings.libraryRoot)) throw new Error('پوشهٔ خروجی رو بیرون از فایل‌های داخلی Cutora انتخاب کن.');
      }
      const plan=await studio.preview(folderId,destinationId,p.assetIds as string[],mode as 'copy'|'move'|'export',exportRoot);
      const {files:_files,...preview}=plan; return preview;
    }
    if(action==='camera-import') {
      if(legacyBusy) throw new Error('اول کار فعلی رو تموم کن.');
      const destination=id('destinationId');const chosen=await dialog.showOpenDialog(mainWindow!,{title:'پوشهٔ فیلم‌های دوربین یا کارت حافظه',properties:['openDirectory']});
      if(chosen.canceled||!chosen.filePaths[0]) return null;
      const plan=await studio.previewCamera(chosen.filePaths[0],destination);const {files:_files,...preview}=plan;return preview;
    }
    if(action==='release-transfer') {
      if(legacyBusy) throw new Error('اول کار فعلی رو تموم کن.');
      const operationId=id('id');
      const selected=await dialog.showOpenDialog(mainWindow!,{title:'پوشهٔ بکاپ جدا رو انتخاب کن؛ فایل‌های هم‌نام باید از قبل اینجا باشن',properties:['openDirectory']});
      if(selected.canceled||!selected.filePaths[0]) return false;
      const checked=await studio.checkRelease(operationId,selected.filePaths[0]);
      const answer=await dialog.showMessageBox(mainWindow!,{type:'warning',title:'تأیید نهایی انتقال',message:`کپی مقصد و بکاپ روی دیسک جدا بررسی شدن. ${checked.count} فایل زیر از پوشهٔ مبدأ برداشته بشن؟`,detail:checked.files.map(f=>path.join(f.root,f.relativePath)).join('\n'),buttons:['نه، مبدأ بمونه','بله، این فایل‌ها از مبدأ برداشته بشن'],defaultId:0,cancelId:0,noLink:true});
      if(answer.response!==1) return false;
      await studio.release(operationId,selected.filePaths[0]);return true;
    }
    if(action==='start-transfer') return studio.run(id('id'));
    if(action==='playback'||action==='reveal'||action==='thumbnail') {
      const row=await studio.location(id('folderId'),id('assetId'));
      if(action==='thumbnail')return thumbnailQueue.run(()=>getOrCreateLibraryThumbnail(settings.libraryRoot!,row.assetId,row.sha256,row.relativePath,settings.ffprobePath,row.root));
      const file=await resolveMediaLocation(row.root,row.relativePath);
      if(action==='reveal'){shell.showItemInFolder(file);return;}
      const mime=({'.mp4':'video/mp4','.mov':'video/quicktime','.webm':'video/webm','.mkv':'video/x-matroska','.mp3':'audio/mpeg','.wav':'audio/wav','.m4a':'audio/mp4','.ogg':'audio/ogg'} as Record<string,string>)[path.extname(file).toLowerCase()];
      if(!mime) throw new Error('این قالب پخش مستقیم نداره؛ فایل رو در پوشه باز کن.');
      for(const [key,value] of playbackTokens) if(value.expires<Date.now()) playbackTokens.delete(key);
      if(playbackTokens.size>=16) throw new Error('چند پیش‌نمایش بازه؛ قبلی رو ببند.');
      const token=randomUUID();playbackTokens.set(token,{libraryRoot:settings.libraryRoot,root:row.root,relativePath:row.relativePath,mime,expires:Date.now()+12*60*60*1000});
      return {token,url:`cutora-media://play/${token}`};
    }
    throw new Error('این درخواست شناخته نشد.');
  });
  ipcMain.handle('cutora:get-snapshot', async (event) => {
    assertTrustedSender(event);
    return makeSnapshot();
  });

  ipcMain.handle('cutora:list-projects', async (event) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready') return [];
    return catalog.request('list-projects');
  });

  ipcMain.handle('cutora:create-project', async (event, name: unknown, pageName: unknown) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready') throw new Error('کتابخانه برای ساخت پروژه آماده نیست.');
    if (typeof name !== 'string' || typeof pageName !== 'string' || !name.trim() || !pageName.trim()
      || name.length > 80 || pageName.length > 80 || /[\u0000-\u001f\u007f]/u.test(name + pageName)) throw new Error('نام پروژه یا صفحه معتبر نیست.');
    return catalog.request('create-project', { name, pageName });
  });

  ipcMain.handle('cutora:list-project-assets', async (event, projectId: unknown) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready') throw new Error('کتابخانه در دسترس نیست.');
    if (typeof projectId !== 'string' || !/^[0-9a-f-]{36}$/i.test(projectId)) throw new Error('شناسهٔ پروژه معتبر نیست.');
    return catalog.request('list-project-assets', { projectId });
  });

  ipcMain.handle('cutora:add-project-assets', async (event, projectId: unknown, assetIds: unknown) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready') throw new Error('کتابخانه در دسترس نیست.');
    if (typeof projectId !== 'string' || !/^[0-9a-f-]{36}$/i.test(projectId)
      || !Array.isArray(assetIds) || assetIds.length < 1 || assetIds.length > 5000
      || assetIds.some((id) => typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id))) throw new Error('انتخاب رسانه‌های پروژه معتبر نیست.');
    return catalog.request('add-project-assets', { projectId, assetIds });
  });

  ipcMain.handle('cutora:remove-project-asset', async (event, projectId: unknown, assetId: unknown) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready') throw new Error('کتابخانه در دسترس نیست.');
    if (typeof projectId !== 'string' || !/^[0-9a-f-]{36}$/i.test(projectId)
      || typeof assetId !== 'string' || !/^[0-9a-f-]{36}$/i.test(assetId)) throw new Error('شناسهٔ پروژه یا رسانه معتبر نیست.');
    await catalog.request('remove-project-asset', { projectId, assetId });
  });

  ipcMain.handle('cutora:prepare-project-handoff', async (event, projectId: unknown) => {
    assertTrustedSender(event);
    if (typeof projectId !== 'string' || !/^[0-9a-f-]{36}$/i.test(projectId)) return { error: 'شناسهٔ پروژه معتبر نیست.' };
    if (!settings.libraryRoot || !catalog || libraryState !== 'ready') return { error: 'کتابخانه آماده نیست.' };
    try {
      const result = await prepareProjectHandoff(settings.libraryRoot, projectId, catalog);
      shell.showItemInFolder(result.manifestPath);
      return result;
    } catch (error) { return { error: error instanceof Error ? error.message : 'تحویل پروژه ساخته نشد.' }; }
  });

  ipcMain.handle('cutora:choose-managed-storage', async (event, rawRole: unknown) => {
    assertTrustedSender(event);
    if (!mainWindow || !settings.libraryRoot || !['working', 'archive'].includes(String(rawRole))) return { cancelled: true };
    if (importJobs.size || backupJobs.size || externalIndexJobs.size || transferJobs.size) return { error: 'هنگام اجرای انتقال، محل ذخیره تغییر نمی‌کند.' };
    const role = rawRole as TransferRole;
    const chosen = await dialog.showOpenDialog(mainWindow, {
      title: role === 'working' ? 'محل فضای کاری SSD را انتخاب کنید' : 'محل آرشیو HDD را انتخاب کنید',
      buttonLabel: 'انتخاب پوشه',
      properties: ['openDirectory'],
    });
    if (chosen.canceled || chosen.filePaths.length === 0) return { cancelled: true };
    try {
      const selected = path.resolve(chosen.filePaths[0]);
      const details = await lstat(selected);
      if (!details.isDirectory() || details.isSymbolicLink()) throw new Error('مقصد باید پوشهٔ واقعی و موجود باشد.');
      await assertNoReparsePath(selected);
      const root = await realpath(selected);
      const library = await realpath(settings.libraryRoot);
      if (path.parse(root).root.toLowerCase() === root.toLowerCase() ||
        isPathWithin(library, root) || isPathWithin(root, library)) {
        throw new Error('محل انتقال و کتابخانه نباید یکسان یا داخل یکدیگر باشند؛ ریشهٔ درایو هم پذیرفته نیست.');
      }
      settings = role === 'working' ? { ...settings, workspaceRoot: root } : { ...settings, archiveRoot: root };
      await writeSettings(settingsPath, settings);
      mainWindow.webContents.send('cutora:snapshot-changed', await makeSnapshot());
      return { root };
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'بررسی مقصد انتقال انجام نشد.' };
    }
  });

  ipcMain.handle('cutora:relink-managed-storage', async (event, rawRole: unknown) => {
    assertTrustedSender(event);
    if (rawRole !== 'working' && rawRole !== 'archive') return { error: 'نوع بسته معتبر نیست.' };
    if (!mainWindow || !settings.libraryRoot || !catalog || libraryState !== 'ready') return { error: 'کتابخانه آماده نیست.' };
    if (importJobs.size || backupJobs.size || externalIndexJobs.size || transferJobs.size) return { error: 'تا پایان کار رسانه‌ای جاری صبر کنید.' };
    const oldParent = rawRole === 'working' ? settings.workspaceRoot : settings.archiveRoot;
    if (!oldParent) return { error: 'محل قبلی این بسته ثبت نشده است.' };
    const chosen = await dialog.showOpenDialog(mainWindow, {
      title: 'پوشهٔ والد بستهٔ جابه‌جا‌شده را انتخاب کنید',
      buttonLabel: 'بررسی شناسنامه و همهٔ فایل‌ها',
      properties: ['openDirectory'],
    });
    if (chosen.canceled || chosen.filePaths.length === 0) return { cancelled: true };
    const relinkJobId = randomUUID();
    transferJobs.set(relinkJobId, new AbortController());
    try {
      const result = await relinkManagedPackage(settings.libraryRoot, oldParent, chosen.filePaths[0], rawRole, catalog);
      settings = rawRole === 'working' ? { ...settings, workspaceRoot: result.parent } : { ...settings, archiveRoot: result.parent };
      await writeSettings(settingsPath, settings);
      mainWindow.webContents.send('cutora:snapshot-changed', await makeSnapshot());
      return { relinked: result.relinked };
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'اتصال دوبارهٔ بسته انجام نشد.' };
    } finally { transferJobs.delete(relinkJobId); }
  });

  ipcMain.handle('cutora:preview-transfer', async (event, rawRole: unknown, rawAssetIds: unknown) => {
    assertTrustedSender(event);
    if (!settings.libraryRoot || !catalog || libraryState !== 'ready') return { error: 'کتابخانه برای انتقال آماده نیست.' };
    if (rawRole !== 'working' && rawRole !== 'archive') return { error: 'نوع انتقال معتبر نیست.' };
    if (!Array.isArray(rawAssetIds) || rawAssetIds.length < 1 || rawAssetIds.length > 5000) return { error: 'فهرست انتخاب‌شده رسانه معتبر نیست.' };
    const destinationRoot = rawRole === 'working' ? settings.workspaceRoot : settings.archiveRoot;
    if (!destinationRoot) return { error: rawRole === 'working' ? 'ابتدا محل فضای کاری را در بخش «هاردها و بکاپ» انتخاب کنید.' : 'ابتدا محل آرشیو را در بخش «هاردها و بکاپ» انتخاب کنید.' };
    if (importJobs.size || backupJobs.size || externalIndexJobs.size || transferJobs.size) return { error: 'پیش‌نمایش انتقال تا پایان کار رسانه‌ای جاری انجام نمی‌شود.' };
    try {
      return { preview: await createTransferPreview(settings.libraryRoot, destinationRoot, rawRole, rawAssetIds as string[], catalog) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'پیش‌نمایش انتقال انجام نشد.' };
    }
  });

  ipcMain.handle('cutora:start-transfer', async (event, planId: unknown) => {
    assertTrustedSender(event);
    if (typeof planId !== 'string' || !/^[0-9a-f-]{36}$/i.test(planId)) return { error: 'شناسهٔ طرح انتقال معتبر نیست.' };
    if (closing || studio?.busy || !settings.libraryRoot || !catalog || libraryState !== 'ready') return { error: 'کتابخانه برای انتقال آماده نیست.' };
    if (importJobs.size || backupJobs.size || externalIndexJobs.size || transferJobs.size) return { error: 'یک کار رسانه‌ای در حال اجرا است.' };
    let planDetails: Awaited<ReturnType<typeof getTransferPlanDetails>>;
    try { planDetails = await getTransferPlanDetails(settings.libraryRoot, planId); }
    catch (error) { return { error: error instanceof Error ? error.message : 'طرح انتقال معتبر نیست.' }; }
    const destinationRoot = planDetails.role === 'working' ? settings.workspaceRoot : settings.archiveRoot;
    if (!destinationRoot || (await realpath(destinationRoot).catch(() => '')).toLowerCase() !== planDetails.destinationParent.toLowerCase()) {
      return { error: 'محل ذخیره پس از پیش‌نمایش تغییر کرده است؛ انتقال را دوباره پیش‌نمایش کنید.' };
    }
    const controller = new AbortController();
    const pauseGate = new PauseGate();
    transferJobs.set(planId, controller);
    registerMediaJob(planId, pauseGate);
    const activeCatalog = catalog;
    const report = (progress: TransferProgress) => publishMediaProgress('cutora:transfer-progress', pauseGate, progress);
    void runTransferPlan(settings.libraryRoot, planId, activeCatalog, controller.signal, report, pauseGate, destinationRoot)
      .catch((error) => {
        if (!jobProgress.has(planId)) report({ jobId: planId, role: planDetails.role, phase: 'failed', filesDone: 0, filesTotal: 0, bytesDone: 0, totalBytes: 0, copiedCount: 0, reusedCount: 0, message: error instanceof Error ? error.message : 'انتقال انجام نشد.' });
      })
      .finally(async () => {
        transferJobs.delete(planId);
        clearMediaJob(planId);
        if (catalog === activeCatalog) mainWindow?.webContents.send('cutora:snapshot-changed', await makeSnapshot());
      });
    return { jobId: planId };
  });

  ipcMain.handle('cutora:cancel-transfer', async (event, jobId: unknown) => {
    assertTrustedSender(event);
    if (typeof jobId !== 'string' || !/^[0-9a-f-]{36}$/i.test(jobId)) throw new Error('شناسهٔ انتقال معتبر نیست.');
    transferJobs.get(jobId)?.abort();
  });

  ipcMain.handle('cutora:get-recoverable-transfers', async (event) => {
    assertTrustedSender(event);
    if (!settings.libraryRoot || libraryState !== 'ready') return [];
    return listRecoverableTransfers(settings.libraryRoot);
  });

  ipcMain.handle('cutora:list-library-assets', async (event, rawQuery: unknown) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready' || !settings.libraryRoot) throw new Error('کتابخانه برای مرور رسانه آماده نیست.');
    if (!rawQuery || typeof rawQuery !== 'object' || Array.isArray(rawQuery)) throw new Error('درخواست فهرست رسانه معتبر نیست.');
    const query = rawQuery as Record<string, unknown>;
    const search = typeof query.search === 'string' ? query.search.trim() : '';
    const mediaKind = query.mediaKind;
    const favoritesOnly = query.favoritesOnly;
    const labelFilters = query.labelFilters;
    const offset = query.offset;
    const limit = query.limit;
    if (search.length > 120 || !['all', 'video', 'image', 'audio'].includes(String(mediaKind)) ||
      typeof favoritesOnly !== 'boolean' || !Array.isArray(labelFilters) || labelFilters.length > 2 ||
      labelFilters.some((label) => !label || typeof label !== 'object' ||
        ((label as Record<string, unknown>).kind !== 'event' && (label as Record<string, unknown>).kind !== 'topic') ||
        typeof (label as Record<string, unknown>).name !== 'string' || ((label as Record<string, unknown>).name as string).trim().length < 1 || ((label as Record<string, unknown>).name as string).length > 64) ||
      !Number.isSafeInteger(offset) || Number(offset) < 0 ||
      !Number.isSafeInteger(limit) || Number(limit) < 1 || Number(limit) > 100) {
      throw new Error('فیلتر یا شمارهٔ صفحهٔ کتابخانه معتبر نیست.');
    }
    const page = await catalog.request<{
      items: Array<{ relativePath: string | null; sourceRoot?: string | null; availability: 'online' | 'offline' | 'unknown'; [key: string]: unknown }>;
      total: number; offset: number; limit: number;
    }>('list-assets', { search, mediaKind, favoritesOnly, labelFilters, offset, limit });
    const root = path.resolve(settings.libraryRoot);
    const items = await Promise.all(page.items.map(async (item) => {
      const sourceRoot = typeof item.sourceRoot === 'string' ? path.resolve(item.sourceRoot) : root;
      const { sourceRoot: _sourceRoot, ...publicItem } = item;
      return { ...publicItem, availability: await getReplicaAvailability(sourceRoot, item.relativePath) };
    }));
    return { ...page, items };
  });

  ipcMain.handle('cutora:create-library-label', async (event, name: unknown, kind: unknown) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready') throw new Error('کتابخانه آماده نیست.');
    if (!isValidLabelName(name) || (kind !== 'topic' && kind !== 'event')) throw new Error('نام دسته‌بندی معتبر نیست.');
    return catalog.request('create-library-label', { name, kind });
  });

  ipcMain.handle('cutora:list-library-labels', async (event) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready') return [];
    return catalog.request('list-library-labels');
  });

  ipcMain.handle('cutora:set-asset-favorite', async (event, rawAssetId: unknown, rawFavorite: unknown) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready') throw new Error('کتابخانه برای تغییر منتخب آماده نیست.');
    if (typeof rawAssetId !== 'string' || !/^[0-9a-f-]{36}$/i.test(rawAssetId) || typeof rawFavorite !== 'boolean') {
      throw new Error('درخواست تغییر منتخب معتبر نیست.');
    }
    await catalog.request('set-asset-favorite', { assetId: rawAssetId, favorite: rawFavorite });
  });

  ipcMain.handle('cutora:add-asset-label', async (event, rawAssetId: unknown, rawName: unknown, rawKind: unknown) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready') throw new Error('کتابخانه برای دسته‌بندی آماده نیست.');
    if (typeof rawAssetId !== 'string' || !/^[0-9a-f-]{36}$/i.test(rawAssetId) || typeof rawName !== 'string' ||
      rawName.trim().length < 1 || rawName.trim().length > 64 || (rawKind !== 'event' && rawKind !== 'topic')) {
      throw new Error('نام رویداد یا موضوع معتبر نیست.');
    }
    return catalog.request('add-asset-label', { assetId: rawAssetId, name: rawName, kind: rawKind });
  });

  ipcMain.handle('cutora:remove-asset-label', async (event, rawAssetId: unknown, rawName: unknown, rawKind: unknown) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready') throw new Error('کتابخانه برای دسته‌بندی آماده نیست.');
    if (typeof rawAssetId !== 'string' || !/^[0-9a-f-]{36}$/i.test(rawAssetId) || typeof rawName !== 'string' ||
      rawName.trim().length < 1 || rawName.trim().length > 64 || (rawKind !== 'event' && rawKind !== 'topic')) {
      throw new Error('نام رویداد یا موضوع معتبر نیست.');
    }
    await catalog.request('remove-asset-label', { assetId: rawAssetId, name: rawName, kind: rawKind });
  });

  ipcMain.handle('cutora:rename-library-label', async (event, rawName: unknown, rawNewName: unknown, rawKind: unknown) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready') throw new Error('کتابخانه برای تغییر نام دسته‌بندی آماده نیست.');
    if (!isValidLabelName(rawName) || !isValidLabelName(rawNewName) || (rawKind !== 'event' && rawKind !== 'topic')) {
      throw new Error('نام رویداد یا موضوع معتبر نیست.');
    }
    return catalog.request('rename-library-label', { name: rawName, newName: rawNewName, kind: rawKind });
  });

  ipcMain.handle('cutora:merge-library-labels', async (event, rawSourceName: unknown, rawTargetName: unknown, rawKind: unknown) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready') throw new Error('کتابخانه برای ادغام دسته‌بندی‌ها آماده نیست.');
    if (!isValidLabelName(rawSourceName) || !isValidLabelName(rawTargetName) || (rawKind !== 'event' && rawKind !== 'topic')) {
      throw new Error('نام رویداد یا موضوع معتبر نیست.');
    }
    return catalog.request('merge-library-labels', { sourceName: rawSourceName, targetName: rawTargetName, kind: rawKind });
  });

  ipcMain.handle('cutora:split-library-label', async (event, rawName: unknown, rawNewName: unknown, rawKind: unknown, rawAssetIds: unknown) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready') throw new Error('کتابخانه برای جداسازی دسته‌بندی آماده نیست.');
    if (!isValidLabelName(rawName) || !isValidLabelName(rawNewName) || (rawKind !== 'event' && rawKind !== 'topic') ||
      !Array.isArray(rawAssetIds) || rawAssetIds.length < 1 || rawAssetIds.length > 5000 ||
      rawAssetIds.some((assetId) => typeof assetId !== 'string' || !/^[0-9a-f-]{36}$/i.test(assetId)) || new Set(rawAssetIds).size !== rawAssetIds.length) {
      throw new Error('انتخاب رسانه‌های دسته‌بندی برای جداسازی معتبر نیست.');
    }
    return catalog.request('split-library-label', { name: rawName, newName: rawNewName, kind: rawKind, assetIds: rawAssetIds });
  });

  ipcMain.handle('cutora:get-last-label-change', async (event) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready') return null;
    return catalog.request('get-last-label-change');
  });

  ipcMain.handle('cutora:undo-last-label-change', async (event) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready') throw new Error('کتابخانه برای بازگردانی دسته‌بندی آماده نیست.');
    return catalog.request('undo-last-label-change');
  });

  ipcMain.handle('cutora:prepare-media-proxy', async (event, assetId: unknown) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready' || !settings.libraryRoot) throw new Error('Library not ready.');
    if (typeof assetId !== 'string' || !/^[0-9a-f-]{36}$/i.test(assetId)) throw new Error('Invalid media ID.');
    if (proxyJobs.size > 0 || productionWork > 0 || studio?.busy) throw new Error('Another proxy is being prepared.');
    const root = settings.libraryRoot;
    const location = await catalog.request<{ relativePath: string | null; sourceRoot: string | null; sha256: string } | null>('get-asset-location', { assetId });
    if (!location?.relativePath) throw new Error('Media unavailable.');
    const source = await resolveMediaLocation(location.sourceRoot ?? root, location.relativePath);
    if (proxyJobs.size > 0 || productionWork > 0 || studio?.busy) throw new Error('Another proxy is being prepared.');
    const controller = new AbortController();
    proxyJobs.set(assetId, controller);
    try {
      const result = await createMediaProxy(root, source, location.sha256, settings.ffprobePath, controller.signal);
      controller.signal.throwIfAborted();
      if (root !== settings.libraryRoot) throw new Error('Library changed during conversion.');
      const token = randomUUID();
      playbackTokens.set(token, { libraryRoot: root, root, relativePath: result.relativePath, mime: 'video/mp4', expires: Date.now() + 12 * 60 * 60 * 1000 });
      return { token, url: `cutora-media://play/${token}` };
    } finally { proxyJobs.delete(assetId); }
  });
  ipcMain.handle('cutora:cancel-media-proxy', (event, assetId: unknown) => {
    assertTrustedSender(event);
    if (typeof assetId === 'string') proxyJobs.get(assetId)?.abort();
  });

  ipcMain.handle('cutora:prepare-media-playback', async (event, assetId: unknown) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready' || !settings.libraryRoot) throw new Error('Library not ready.');
    if (typeof assetId !== 'string' || !/^[0-9a-f-]{36}$/i.test(assetId)) throw new Error('Invalid media ID.');
    const location = await catalog.request<{ relativePath: string | null; sourceRoot: string | null } | null>('get-asset-location', { assetId });
    if (!location?.relativePath) throw new Error('Media unavailable.');
    const root = location.sourceRoot ?? settings.libraryRoot;
    const file = await resolveMediaLocation(root, location.relativePath);
    const mime = ({ '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.mkv': 'video/x-matroska', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg' } as Record<string, string>)[path.extname(file).toLowerCase()];
    if (!mime) throw new Error('Playback format not supported.');
    for (const [key, value] of playbackTokens) if (value.expires < Date.now()) playbackTokens.delete(key);
    if (playbackTokens.size >= 16) throw new Error('Too many media previews.');
    const token = randomUUID();
    playbackTokens.set(token, { libraryRoot: settings.libraryRoot, root, relativePath: location.relativePath, mime, expires: Date.now() + 12 * 60 * 60 * 1000 });
    return { token, url: `cutora-media://play/${token}` };
  });
  ipcMain.handle('cutora:release-media-playback', (event, token: unknown) => {
    assertTrustedSender(event);
    if (typeof token === 'string') playbackTokens.delete(token);
  });

  ipcMain.handle('cutora:locate-library-asset', async (event, assetId: unknown, action: unknown) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready' || !settings.libraryRoot) throw new Error('Library is not ready.');
    if (typeof assetId !== 'string' || !/^[0-9a-f-]{36}$/i.test(assetId) || !['reveal', 'copy-path'].includes(String(action))) throw new Error('Invalid media request.');
    const location = await catalog.request<{ relativePath: string | null; sourceRoot: string | null } | null>('get-asset-location', { assetId });
    if (!location?.relativePath) throw new Error('No media location is registered.');
    const target = await resolveMediaLocation(location.sourceRoot ?? settings.libraryRoot, location.relativePath);
    if (action === 'copy-path') clipboard.writeText(target);
    else shell.showItemInFolder(target);
  });

  ipcMain.handle('cutora:get-library-thumbnail', async (event, rawAssetId: unknown) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready' || !settings.libraryRoot) throw new Error('کتابخانه برای ساخت thumbnail آماده نیست.');
    if (typeof rawAssetId !== 'string' || !/^[0-9a-f-]{36}$/i.test(rawAssetId)) throw new Error('شناسهٔ رسانه معتبر نیست.');
    const location = await catalog.request<{
      assetId: string; sha256: string; mediaKind: string; fileName: string | null; relativePath: string | null; sourceRoot: string | null;
    } | null>('get-asset-location', { assetId: rawAssetId });
    if (!location) throw new Error('رسانه در کتابخانه پیدا نشد.');
    try {
      return await thumbnailQueue.run(() => getOrCreateLibraryThumbnail(settings.libraryRoot!, location.assetId, location.sha256, location.relativePath, settings.ffprobePath, location.sourceRoot));
    } catch (error) {
      return { state: 'error', dataUrl: null, message: error instanceof Error ? error.message : 'ساخت thumbnail انجام نشد.' };
    }
  });

  ipcMain.handle('cutora:choose-library', async (event) => {
    assertTrustedSender(event);
    if (importJobs.size > 0 || backupJobs.size > 0 || externalIndexJobs.size > 0 || transferJobs.size > 0 || proxyJobs.size > 0 || productionWork > 0 || studio?.busy) return { snapshot: null, error: 'تا پایان کار رسانه‌ای نمی‌توان کتابخانه را عوض کرد.' };
    if (!mainWindow) return { snapshot: null, cancelled: true };
    const chosen = await dialog.showOpenDialog(mainWindow, {
      title: 'محل کتابخانهٔ Cutora را انتخاب کنید',
      buttonLabel: 'انتخاب این پوشه',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (chosen.canceled || chosen.filePaths.length === 0) return { snapshot: null, cancelled: true };
    try {
      const { root, marker } = await prepareLibrary(chosen.filePaths[0]);
      await activateLibrary(root, marker.libraryId);
      const snapshot = await makeSnapshot();
      mainWindow.webContents.send('cutora:snapshot-changed', snapshot);
      return { snapshot };
    } catch (error) {
      return { snapshot: null, error: error instanceof Error ? error.message : 'ساخت کتابخانه انجام نشد.' };
    }
  });

  ipcMain.handle('cutora:choose-source', async (event) => {
    assertTrustedSender(event);
    if (!mainWindow || libraryState !== 'ready' || !settings.libraryRoot || !catalog || backupJobs.size > 0 || externalIndexJobs.size > 0 || transferJobs.size > 0 || proxyJobs.size > 0 || productionWork > 0 || studio?.busy) return { cancelled: true };
    const chosen = await dialog.showOpenDialog(mainWindow, {
      title: 'پوشهٔ کارت، دوربین یا رسانه را انتخاب کنید',
      buttonLabel: 'انتخاب پوشهٔ منبع',
      properties: ['openDirectory'],
    });
    if (chosen.canceled || chosen.filePaths.length === 0) return { cancelled: true };
    try {
      const preview = await createImportPreview(chosen.filePaths[0], settings.libraryRoot, catalog);
      return { preview };
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'بررسی پوشهٔ منبع انجام نشد.' };
    }
  });

  ipcMain.handle('cutora:start-import', async (event, planId: unknown) => {
    assertTrustedSender(event);
    if (typeof planId !== 'string' || !/^[0-9a-f-]{36}$/i.test(planId)) return { error: 'شناسهٔ طرح ورود معتبر نیست.' };
    if (closing) return { error: 'برنامه در حال بستن امن کارها است.' };
    if (!settings.libraryRoot || !catalog || libraryState !== 'ready') return { error: 'کتابخانه برای ورود رسانه آماده نیست.' };
    if (importJobs.size > 0 || backupJobs.size > 0 || externalIndexJobs.size > 0 || transferJobs.size > 0 || proxyJobs.size > 0 || productionWork > 0 || studio?.busy) return { error: 'یک کار رسانه‌ای در حال اجرا است.' };
    const controller = new AbortController();
    const pauseGate = new PauseGate();
    importJobs.set(planId, controller);
    registerMediaJob(planId, pauseGate);
    const activeCatalog = catalog;
    const report = (progress: ImportProgress) => publishMediaProgress('cutora:import-progress', pauseGate, progress);
    void runImportPlan(settings.libraryRoot, planId, activeCatalog, controller.signal, report, undefined, pauseGate)
      .catch(async (error) => {
        await activeCatalog.request('update-import-session', { sessionId: planId, state: 'failed' }).catch(() => undefined);
        report({ jobId: planId, phase: 'failed', filesDone: 0, filesTotal: 0, bytesDone: 0, totalBytes: 0, message: error instanceof Error ? error.message : 'ورود رسانه انجام نشد.' });
      })
      .finally(async () => {
        importJobs.delete(planId);
        clearMediaJob(planId);
        if (catalog === activeCatalog) {
          const snapshot = await makeSnapshot();
          mainWindow?.webContents.send('cutora:snapshot-changed', snapshot);
        }
      });
    return { jobId: planId };
  });

  ipcMain.handle('cutora:cancel-import', async (event, jobId: unknown) => {
    assertTrustedSender(event);
    if (typeof jobId !== 'string') throw new Error('شناسهٔ کار معتبر نیست.');
    importJobs.get(jobId)?.abort();
    return undefined;
  });

  ipcMain.handle('cutora:set-job-paused', async (event, jobId: unknown, paused: unknown) => {
    assertTrustedSender(event);
    if (typeof jobId !== 'string' || !/^[0-9a-f-]{36}$/i.test(jobId) || typeof paused !== 'boolean') {
      throw new Error('درخواست مکث یا ادامه معتبر نیست.');
    }
    setMediaJobPaused(jobId, paused);
  });

  ipcMain.handle('cutora:choose-external-archive', async (event) => {
    assertTrustedSender(event);
    if (!mainWindow || libraryState !== 'ready' || !settings.libraryRoot || !catalog) return { cancelled: true };
    if (importJobs.size > 0 || backupJobs.size > 0 || externalIndexJobs.size > 0 || transferJobs.size > 0 || proxyJobs.size > 0 || productionWork > 0 || studio?.busy) return { error: 'تا پایان کار جاری، index دیگری آغاز نمی‌شود.' };
    const chosen = await dialog.showOpenDialog(mainWindow, {
      title: 'پوشهٔ آرشیو خارجی را انتخاب کنید؛ فایل‌ها جابه‌جا نمی‌شوند',
      buttonLabel: 'فقط به کتابخانه اضافه کن',
      properties: ['openDirectory'],
    });
    if (chosen.canceled || chosen.filePaths.length === 0) return { cancelled: true };
    const jobId = randomUUID();
    const controller = new AbortController();
    const pauseGate = new PauseGate();
    externalIndexJobs.set(jobId, controller);
    registerMediaJob(jobId, pauseGate);
    const activeCatalog = catalog;
    const report = (progress: ExternalArchiveProgress) => publishMediaProgress('cutora:external-archive-progress', pauseGate, progress);
    report({ jobId, phase: 'scanning', filesDone: 0, filesTotal: null, bytesDone: 0, totalBytes: null, message: 'فهرست‌برداری فقط‌خواندنی آغاز شد.' });
    void createExternalArchivePreview(chosen.filePaths[0], settings.libraryRoot, activeCatalog, controller.signal, report, jobId, pauseGate)
      .then((preview) => report({ jobId, planId: preview.planId, phase: 'preview-ready', filesDone: preview.fileCount, filesTotal: preview.fileCount, bytesDone: preview.totalBytes, totalBytes: preview.totalBytes, preview }))
      .catch((error) => report({ jobId, phase: controller.signal.aborted ? 'cancelled' : 'failed', filesDone: 0, filesTotal: null, bytesDone: 0, totalBytes: null, message: error instanceof Error ? error.message : 'اسکن آرشیو انجام نشد.' }))
      .finally(() => { externalIndexJobs.delete(jobId); clearMediaJob(jobId); });
    return { jobId };
  });

  ipcMain.handle('cutora:start-external-archive-index', async (event, planId: unknown) => {
    assertTrustedSender(event);
    if (typeof planId !== 'string' || !/^[0-9a-f-]{36}$/i.test(planId)) return { error: 'شناسهٔ طرح آرشیو معتبر نیست.' };
    if (closing || studio?.busy || !settings.libraryRoot || !catalog || libraryState !== 'ready') return { error: 'کتابخانه برای ثبت فهرست آرشیو آماده نیست.' };
    if (importJobs.size > 0 || backupJobs.size > 0 || externalIndexJobs.size > 0 || transferJobs.size > 0 || proxyJobs.size > 0 || productionWork > 0 || studio?.busy) return { error: 'یک کار رسانه‌ای در حال اجرا است.' };
    const controller = new AbortController();
    const pauseGate = new PauseGate();
    externalIndexJobs.set(planId, controller);
    registerMediaJob(planId, pauseGate);
    const activeCatalog = catalog;
    const report = (progress: ExternalArchiveProgress) => publishMediaProgress('cutora:external-archive-progress', pauseGate, progress);
    void runExternalArchiveIndex(settings.libraryRoot, planId, activeCatalog, controller.signal, report, pauseGate)
      .catch((error) => report({ jobId: planId, planId, phase: controller.signal.aborted ? 'cancelled' : 'failed', filesDone: 0, filesTotal: 0, bytesDone: 0, totalBytes: 0, message: error instanceof Error ? error.message : 'ثبت فهرست آرشیو انجام نشد.' }))
      .finally(async () => {
        externalIndexJobs.delete(planId);
        clearMediaJob(planId);
        if (catalog === activeCatalog) {
          const snapshot = await makeSnapshot();
          mainWindow?.webContents.send('cutora:snapshot-changed', snapshot);
        }
      });
    return { jobId: planId };
  });

  ipcMain.handle('cutora:cancel-external-archive-index', async (event, jobId: unknown) => {
    assertTrustedSender(event);
    if (typeof jobId !== 'string') throw new Error('شناسهٔ کار معتبر نیست.');
    externalIndexJobs.get(jobId)?.abort();
  });

  ipcMain.handle('cutora:list-external-archives', async (event) => {
    assertTrustedSender(event);
    if (!catalog || libraryState !== 'ready') return [];
    const sources = await catalog.request<Array<{ sourceId: string; rootPath: string; displayName: string; assetCount: number }>>('list-external-sources');
    return Promise.all(sources.map(async ({ rootPath, ...source }) => {
      try {
        await assertNoReparsePath(rootPath);
        const details = await lstat(rootPath);
        return { ...source, availability: details.isDirectory() && !details.isSymbolicLink() ? 'online' as const : 'unknown' as const };
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        return { ...source, availability: code === 'ENOENT' ? 'offline' as const : 'unknown' as const };
      }
    }));
  });

  ipcMain.handle('cutora:relink-external-archive', async (event, sourceId: unknown) => {
    assertTrustedSender(event);
    if (typeof sourceId !== 'string' || !/^[0-9a-f-]{36}$/i.test(sourceId)) return { error: 'شناسهٔ آرشیو معتبر نیست.' };
    if (!mainWindow || !settings.libraryRoot || !catalog || libraryState !== 'ready') return { cancelled: true };
    if (importJobs.size > 0 || backupJobs.size > 0 || externalIndexJobs.size > 0 || transferJobs.size > 0 || proxyJobs.size > 0 || productionWork > 0 || studio?.busy) return { error: 'تا پایان کار جاری، relink دیگری آغاز نمی‌شود.' };
    const chosen = await dialog.showOpenDialog(mainWindow, {
      title: 'پوشهٔ آرشیو را پیدا کنید؛ اتصال فقط پس از تطبیق hash انجام می‌شود',
      buttonLabel: 'بررسی آرشیو انتخاب‌شده',
      properties: ['openDirectory'],
    });
    if (chosen.canceled || chosen.filePaths.length === 0) return { cancelled: true };
    const jobId = randomUUID();
    const controller = new AbortController();
    const pauseGate = new PauseGate();
    externalIndexJobs.set(jobId, controller);
    registerMediaJob(jobId, pauseGate);
    const activeCatalog = catalog;
    const report = (progress: ExternalArchiveProgress) => publishMediaProgress('cutora:external-archive-progress', pauseGate, progress);
    report({ jobId, phase: 'relinking', filesDone: 0, filesTotal: null, bytesDone: 0, totalBytes: null, message: 'در حال تطبیق همهٔ فایل‌های ثبت‌شده…' });
    void relinkExternalArchive(sourceId, chosen.filePaths[0], settings.libraryRoot, activeCatalog, controller.signal, report, jobId, pauseGate)
      .catch((error) => report({ jobId, phase: controller.signal.aborted ? 'cancelled' : 'failed', filesDone: 0, filesTotal: null, bytesDone: 0, totalBytes: null, message: error instanceof Error ? error.message : 'اتصال دوبارهٔ آرشیو انجام نشد.' }))
      .finally(async () => {
        externalIndexJobs.delete(jobId);
        clearMediaJob(jobId);
        if (catalog === activeCatalog) {
          const snapshot = await makeSnapshot();
          mainWindow?.webContents.send('cutora:snapshot-changed', snapshot);
        }
      });
    return { jobId };
  });

  ipcMain.handle('cutora:choose-backup-destination', async (event) => {
    assertTrustedSender(event);
    if (!mainWindow || libraryState !== 'ready' || !settings.libraryRoot || !catalog) return { cancelled: true };
    if (importJobs.size > 0 || backupJobs.size > 0 || externalIndexJobs.size > 0 || transferJobs.size > 0 || proxyJobs.size > 0 || productionWork > 0 || studio?.busy) return { error: 'تا پایان کار جاری نمی‌توان بکاپ دیگری آغاز کرد.' };
    const chosen = await dialog.showOpenDialog(mainWindow, {
      title: 'دیسک فیزیکی جداگانه برای بکاپ انتخاب کنید',
      buttonLabel: 'پیش‌نمایش بکاپ',
      properties: ['openDirectory'],
    });
    if (chosen.canceled || chosen.filePaths.length === 0) return { cancelled: true };
    try { return { preview: await createBackupPreview(settings.libraryRoot, chosen.filePaths[0], catalog) }; }
    catch (error) { return { error: error instanceof Error ? error.message : 'پیش‌نمایش بکاپ انجام نشد.' }; }
  });

  ipcMain.handle('cutora:start-backup', async (event, planId: unknown) => {
    assertTrustedSender(event);
    if (typeof planId !== 'string' || !/^[0-9a-f-]{36}$/i.test(planId)) return { error: 'شناسهٔ طرح بکاپ معتبر نیست.' };
    if (closing || studio?.busy || !settings.libraryRoot || !catalog || libraryState !== 'ready') return { error: 'کتابخانه برای بکاپ آماده نیست.' };
    if (importJobs.size > 0 || backupJobs.size > 0 || externalIndexJobs.size > 0 || transferJobs.size > 0 || proxyJobs.size > 0 || productionWork > 0 || studio?.busy) return { error: 'یک کار رسانه‌ای در حال اجرا است.' };
    const controller = new AbortController();
    const pauseGate = new PauseGate();
    backupJobs.set(planId, controller);
    registerMediaJob(planId, pauseGate);
    const activeCatalog = catalog;
    const report = (progress: BackupProgress) => publishMediaProgress('cutora:backup-progress', pauseGate, progress);
    void runBackupPlan(settings.libraryRoot, planId, activeCatalog, controller.signal, report, pauseGate)
      .then(async (backupRoot) => {
        settings = { ...settings, backupRoot };
        await writeSettings(settingsPath, settings);
      })
      .catch((error) => report({ jobId: planId, phase: controller.signal.aborted ? 'cancelled' : 'failed', filesDone: 0, filesTotal: 0, bytesDone: 0, totalBytes: 0, message: error instanceof Error ? error.message : 'بکاپ انجام نشد.' }))
      .finally(async () => {
        backupJobs.delete(planId);
        clearMediaJob(planId);
        if (catalog === activeCatalog) {
          const snapshot = await makeSnapshot();
          mainWindow?.webContents.send('cutora:snapshot-changed', snapshot);
        }
      });
    return { jobId: planId };
  });

  ipcMain.handle('cutora:cancel-backup', async (event, jobId: unknown) => {
    assertTrustedSender(event);
    if (typeof jobId !== 'string') throw new Error('شناسهٔ کار معتبر نیست.');
    backupJobs.get(jobId)?.abort();
    return undefined;
  });

  ipcMain.handle('cutora:get-recoverable-backups', async (event) => {
    assertTrustedSender(event);
    if (!settings.libraryRoot || libraryState !== 'ready') return [];
    return listRecoverableBackups(settings.libraryRoot);
  });

  ipcMain.handle('cutora:choose-restore-source', async (event) => {
    assertTrustedSender(event);
    if (!mainWindow || backupJobs.size > 0 || importJobs.size > 0 || externalIndexJobs.size > 0 || transferJobs.size > 0 || proxyJobs.size > 0 || productionWork > 0 || studio?.busy) return { cancelled: true };
    const backupChoice = await dialog.showOpenDialog(mainWindow, {
      title: 'پوشهٔ بکاپ Cutora را انتخاب کنید',
      buttonLabel: 'انتخاب بکاپ',
      properties: ['openDirectory'],
    });
    if (backupChoice.canceled || backupChoice.filePaths.length === 0) return { cancelled: true };
    const destinationChoice = await dialog.showOpenDialog(mainWindow, {
      title: 'پوشهٔ والد خالی برای بازیابی انتخاب کنید',
      buttonLabel: 'پیش‌نمایش بازیابی',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (destinationChoice.canceled || destinationChoice.filePaths.length === 0) return { cancelled: true };
    try { return { preview: await createRestorePreview(backupChoice.filePaths[0], destinationChoice.filePaths[0]) }; }
    catch (error) { return { error: error instanceof Error ? error.message : 'پیش‌نمایش بازیابی انجام نشد.' }; }
  });

  ipcMain.handle('cutora:restore-backup', async (event, planId: unknown) => {
    assertTrustedSender(event);
    if (typeof planId !== 'string' || !/^[0-9a-f-]{36}$/i.test(planId)) return { error: 'شناسهٔ طرح بازیابی معتبر نیست.' };
    if (closing || importJobs.size > 0 || backupJobs.size > 0 || externalIndexJobs.size > 0 || transferJobs.size > 0 || proxyJobs.size > 0 || productionWork > 0 || studio?.busy) return { error: 'تا پایان کار جاری، بازیابی دیگری آغاز نمی‌شود.' };
    const controller = new AbortController();
    const pauseGate = new PauseGate();
    backupJobs.set(planId, controller);
    registerMediaJob(planId, pauseGate);
    const report = (progress: BackupProgress) => publishMediaProgress('cutora:backup-progress', pauseGate, progress);
    try {
      const restored = await runRestorePlan(planId, controller.signal, report, pauseGate);
      settings = { ...settings, backupRoot: restored.backupRoot };
      await writeSettings(settingsPath, settings);
      await activateLibrary(restored.libraryRoot, restored.libraryId);
      const snapshot = await makeSnapshot();
      mainWindow?.webContents.send('cutora:snapshot-changed', snapshot);
      return { snapshot };
    } catch (error) {
      report({ jobId: planId, phase: controller.signal.aborted ? 'cancelled' : 'failed', filesDone: 0, filesTotal: 0, bytesDone: 0, totalBytes: 0, message: error instanceof Error ? error.message : 'بازیابی انجام نشد.' });
      return { error: error instanceof Error ? error.message : 'بازیابی انجام نشد.' };
    } finally {
      backupJobs.delete(planId);
      clearMediaJob(planId);
    }
  });

  ipcMain.handle('cutora:get-recoverable-imports', async (event) => {
    assertTrustedSender(event);
    if (!settings.libraryRoot || !catalog || libraryState !== 'ready') return [];
    return listRecoverableImports(settings.libraryRoot, catalog);
  });

  ipcMain.handle('cutora:choose-ffprobe', async (event) => {
    assertTrustedSender(event);
    if (!mainWindow) return { cancelled: true };
    const chosen = await dialog.showOpenDialog(mainWindow, {
      title: 'فایل ffprobe.exe را انتخاب کنید',
      buttonLabel: 'بررسی FFmpeg',
      properties: ['openFile'],
      filters: [{ name: 'FFprobe', extensions: process.platform === 'win32' ? ['exe'] : ['*'] }],
    });
    if (chosen.canceled || chosen.filePaths.length === 0) return { cancelled: true };
    try {
      const status = await verifyFfprobeSelection(chosen.filePaths[0]);
      settings = { ...settings, ffprobePath: status.ffprobePath };
      await writeSettings(settingsPath, settings);
      const snapshot = await makeSnapshot();
      mainWindow.webContents.send('cutora:snapshot-changed', snapshot);
      return { version: status.version ?? undefined, license: status.license ?? undefined };
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'جفت FFmpeg/FFprobe قابل اجرا نیست.' };
    }
  });

  ipcMain.handle('cutora:probe-sample-media', async (event) => {
    assertTrustedSender(event);
    if (!mainWindow) return { cancelled: true };
    const chosen = await dialog.showOpenDialog(mainWindow, {
      title: 'یک فایل نمونه برای آزمایش FFprobe انتخاب کنید',
      buttonLabel: 'بررسی فقط‌خواندنی',
      properties: ['openFile'],
      filters: [{ name: 'رسانه', extensions: ['mp4', 'mov', 'mkv', 'avi', 'mts', 'mxf', 'wav', 'mp3', 'jpg', 'jpeg', 'png'] }],
    });
    if (chosen.canceled || chosen.filePaths.length === 0) return { cancelled: true };
    try {
      return { result: await probeAndPreviewMedia(chosen.filePaths[0], settings.ffprobePath) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'بررسی رسانه ناموفق بود.' };
    }
  });
}

async function createWindow(): Promise<void> {
  const development = Boolean(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  const policy = development
    ? "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline' http://localhost:* http://127.0.0.1:*; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: cutora-media:; media-src 'self' blob: cutora-media:; font-src 'self' data:; connect-src 'self' ws://localhost:* ws://127.0.0.1:* http://localhost:* http://127.0.0.1:*"
    : "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: cutora-media:; media-src 'self' blob: cutora-media:; font-src 'self' data:; connect-src 'self'";
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [policy],
      },
    });
  });

  mainWindow = new BrowserWindow({
    width: 1420,
    height: 900,
    minWidth: 1040,
    minHeight: 680,
    show: false,
    backgroundColor: '#F6F5FC',
    title: 'Cutora | کاتورا',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  mainWindow.setMenuBarVisibility(false);
  mainWindow.once('ready-to-show', () => mainWindow?.show());
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event) => event.preventDefault());

  if (development) {
    trustedRendererUrl = MAIN_WINDOW_VITE_DEV_SERVER_URL;
    await mainWindow.loadURL(trustedRendererUrl);
  } else {
    const rendererPath = path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`);
    trustedRendererUrl = pathToFileURL(rendererPath).href;
    await mainWindow.loadFile(rendererPath);
  }
}

if (hasLock) {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(async () => {
    protocol.handle('cutora-media', async (request) => {
      const url = new URL(request.url);
      const entry = url.host === 'play' && !url.search ? playbackTokens.get(url.pathname.slice(1)) : undefined;
      if (!entry || entry.expires < Date.now() || entry.libraryRoot !== settings.libraryRoot) return new Response(null, { status: 403 });
      try { return await streamMedia(await resolveMediaLocation(entry.root, entry.relativePath), entry.mime, request); }
      catch { return new Response(null, { status: 404 }); }
    });
    app.setAppUserModelId('com.cutora.local');
    await repairInstalledDesktopShortcut().catch(() => console.warn('Desktop shortcut repair failed.'));
    settingsPath = path.join(app.getPath('userData'), 'settings.json');
    await mkdir(app.getPath('userData'), { recursive: true });
    installIpcHandlers();
    await loadSavedLibrary();
    await createWindow();
    void checkProductionReminders();
    setInterval(()=>void checkProductionReminders(),30_000).unref();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) void createWindow();
    });
  });

  app.on('before-quit', (event) => {
    storyRequest?.abort();
    directorService.revoke();
    if (closing) return;
    if (importJobs.size > 0 || backupJobs.size > 0 || externalIndexJobs.size > 0 || transferJobs.size > 0 || proxyJobs.size > 0 || productionWork > 0 || studio?.busy) {
      event.preventDefault();
      closing = true;
      studio?.stop();
      analysis?.cancel();
      for (const controller of importJobs.values()) controller.abort();
      for (const controller of backupJobs.values()) controller.abort();
      for (const controller of externalIndexJobs.values()) controller.abort();
      for (const controller of transferJobs.values()) controller.abort();
      for (const controller of proxyJobs.values()) controller.abort();
      const waitForImports = () => {
        if (importJobs.size > 0 || backupJobs.size > 0 || externalIndexJobs.size > 0 || transferJobs.size > 0 || proxyJobs.size > 0 || productionWork > 0 || studio?.busy) {
          setTimeout(waitForImports, 40);
          return;
        }
        const activeCatalog = catalog;
        catalog = null;
        void (activeCatalog?.close() ?? Promise.resolve()).finally(() => app.quit());
      };
      waitForImports();
      return;
    }
    if (!catalog) return;
    event.preventDefault();
    closing = true;
    void catalog.close().finally(() => {
      catalog = null;
      app.quit();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
