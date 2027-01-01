const { contextBridge, ipcRenderer } = require("electron");
const invoke = (action, ...args) =>
  ipcRenderer.invoke("production-test", action, ...args);
const methods = [
  "listProductions",
  "createProduction",
  "saveProduction",
  "transitionProduction",
  "prepareProduction",
  "importProductionOutput",
  "productionPlayback",
  "productionFrame",
  "saveProductionCover",
  "exportProduction",
  "revealProduction",
  "openProductionResolve",
  "copyProductionDirectorRequest",
  "listFolders",
  "listLibraryLabels",
  "listFolderMedia",
  "folderPlayback",
  "folderThumbnail",
  "releaseMediaPlayback",
  "getMediaAnalysis", "analyzeMedia", "exportMotionTitle",
  "getSnapshot", "listStudioJobs", "updateFolder", "chooseFolderRoot",
  "folderDays", "reopenStory", "tinyAsrInstalled", "sendToReelFactory", "reelFactoryStatus", "prepareReelFactoryPreview", "approveReelFactoryPreview",
];
contextBridge.exposeInMainWorld(
  "cutora",
  {...Object.fromEntries(methods.map((m) => [m, (...args) => invoke(m, ...args)])),...Object.fromEntries(['onStudioProgress','onSnapshotChanged','onImportProgress','onTransferProgress','onBackupProgress'].map(m=>[m,()=>()=>{}]))},
);
