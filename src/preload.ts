import { contextBridge, ipcRenderer } from 'electron';
import type { AppSnapshot, BackupProgress, BackupRecovery, ContentProject, CutoraApi, ExternalArchiveProgress, ExternalArchiveSource, ImportProgress, ImportRecovery, LibraryAssetPage, LibraryAssetQuery, LibraryLabel, LibraryLabelChange, LibraryLabelKind, LibraryThumbnail, ProjectAsset, TransferProgress, TransferRecovery, TransferRole } from './shared/contracts';

const api: CutoraApi = {
  exportMotionTitle: (value, format) => ipcRenderer.invoke('cutora:analysis','motion',{value,format}),
  probeResolveCapabilities: () => ipcRenderer.invoke('cutora:analysis', 'resolve-status'),
  getMediaAnalysis: (assetId) => ipcRenderer.invoke('cutora:analysis', 'get', { assetId }),
  analyzeMedia: (folderId, assetId, model) => ipcRenderer.invoke('cutora:analysis', 'run', { folderId, assetId, model }),
  cancelMediaAnalysis: () => ipcRenderer.invoke('cutora:analysis', 'cancel'),
  localVisionStatus: () => ipcRenderer.invoke('cutora:analysis', 'models'),
  exportMediaAnalysis: (assetId, format = 'json') => ipcRenderer.invoke('cutora:analysis', 'export', { assetId, format }),
  importMediaCaptions: (assetId) => ipcRenderer.invoke('cutora:analysis', 'captions', { assetId }),
  listProductions: () => ipcRenderer.invoke('cutora:production', 'list'),
  createProduction: (format,sourceId) => ipcRenderer.invoke('cutora:production', 'create', { format,sourceId }),
  saveProduction: (id, version, input) => ipcRenderer.invoke('cutora:production', 'save', { id, version, input }),
  transitionProduction: (id, version, action, payload = {}) => ipcRenderer.invoke('cutora:production', action, { ...payload, id, version }),
  prepareProduction: (id, version) => ipcRenderer.invoke('cutora:production', 'prepare', { id, version }),
  importProductionOutput: (id, version) => ipcRenderer.invoke('cutora:production', 'import-output', { id, version }),
  productionPlayback: (id, outputId) => ipcRenderer.invoke('cutora:production', 'playback', { id, outputId }),
  productionFrame: (id, outputId, seconds) => ipcRenderer.invoke('cutora:production', 'frame', { id, outputId, seconds }),
  saveProductionCover: (id, version, outputId, dataUrl) => ipcRenderer.invoke('cutora:production', 'save-cover', { id, version, outputId, dataUrl }),
  exportProduction: (id, version) => ipcRenderer.invoke('cutora:production', 'export', { id, version }),
  revealProduction: (id) => ipcRenderer.invoke('cutora:production', 'reveal', { id }),
  openProductionResolve: () => ipcRenderer.invoke('cutora:production', 'open-resolve'),
  copyProductionDirectorRequest: (id,version) => ipcRenderer.invoke('cutora:production','copy-director-request',{id,version}),
  resolveProject: (id,index,action) => ipcRenderer.invoke('cutora:reel-factory','resolve-project',{id,index,action}),
  openStoryDelivery: (id, index) => ipcRenderer.invoke('cutora:reel-factory', 'open-delivery', {id, index}),
  tinyAsrInstalled: () => ipcRenderer.invoke('cutora:reel-factory', 'tinyasr-installed'),
  checkDirector: () => ipcRenderer.invoke('cutora:reel-factory', 'director-check'),
  connectChatGPT: () => ipcRenderer.invoke('cutora:reel-factory', 'connect'),
  disconnectChatGPT: () => ipcRenderer.invoke('cutora:reel-factory', 'disconnect'),
  chatGPTUsage: () => ipcRenderer.invoke('cutora:reel-factory', 'usage'),
  sendToReelFactory: (sources, model, captionStyle, stories, messages) => model
    ? ipcRenderer.invoke('cutora:reel-factory', 'send-cloud', { sources, model, captionStyle })
    : ipcRenderer.invoke('cutora:reel-factory', 'send', { sources, captionStyle, stories, messages }),
  controlReelQueue: (id, command) => ipcRenderer.invoke('cutora:reel-factory', 'control', { id, command }),
  suggestStory: (sources,story,brief) => ipcRenderer.invoke('cutora:reel-factory','suggest-story',{sources,story,brief}),
  saveDirectorDraft: (sources, stories, messages) => ipcRenderer.invoke('cutora:reel-factory', 'draft-save', {sources, stories, messages}),
  listDirectorDrafts: () => ipcRenderer.invoke('cutora:reel-factory', 'draft-list'),
  loadDirectorDraft: id => ipcRenderer.invoke('cutora:reel-factory', 'draft-load', id),
  reopenStory: id => ipcRenderer.invoke('cutora:reel-factory', 'reopen-story', id),
  reelFactoryHistory: () => ipcRenderer.invoke('cutora:reel-factory', 'history'),
  motionThumbnail: id => ipcRenderer.invoke('cutora:reel-factory','motion-thumb',id),
  creativeAsset: (id, reveal) => ipcRenderer.invoke('cutora:reel-factory','creative-asset',{id,reveal}),
  readStorySpeech: (id, index) => ipcRenderer.invoke('cutora:reel-factory', 'read-speech', { id, index }),
  reviseStorySpeech: (id, index, hash, texts, style, edits) => ipcRenderer.invoke('cutora:reel-factory', 'revise-speech', { id, index, hash, texts, style, edits }),
  reelFactoryStatus: (id) => ipcRenderer.invoke('cutora:reel-factory', 'status', id),
  openReelFactoryBatch: (id) => ipcRenderer.invoke('cutora:reel-factory', 'open', id),
  prepareReelFactoryPreview: (id, index, style) => ipcRenderer.invoke('cutora:reel-factory', 'prepare-preview', { id, index, style }),
  compareReelFactoryCaptions: (id, index, style) => ipcRenderer.invoke('cutora:reel-factory', 'compare-captions', { id, index, style }),
  openReelFactoryPreview: (id, index, style) => ipcRenderer.invoke('cutora:reel-factory', 'preview', { id, index, style }),
  approveReelFactoryPreview: (id, index, locale, style, hash, token) => ipcRenderer.invoke('cutora:reel-factory', 'approve', { id, index, locale, style, hash, token }),
  folderDays: (folderId) => ipcRenderer.invoke('cutora:studio', 'days', { folderId }),
  updateFolder: (id, name, color, root) => ipcRenderer.invoke('cutora:studio', 'update-folder', { id, name, color, root }),
  chooseFolderRoot: (id) => ipcRenderer.invoke('cutora:studio', 'choose-folder-root', { id }),
  listFolders: () => ipcRenderer.invoke('cutora:studio', 'folders'),
  createFolder: (name, color) => ipcRenderer.invoke('cutora:studio', 'create-folder', { name, color }),
  scanFolder: (id) => ipcRenderer.invoke('cutora:studio', 'scan-folder', { id }),
  listFolderMedia: (query) => ipcRenderer.invoke('cutora:studio', 'files', { query }),
  folderThumbnail: (folderId, assetId) => ipcRenderer.invoke('cutora:studio', 'thumbnail', { folderId, assetId }),
  folderPlayback: (folderId, assetId) => ipcRenderer.invoke('cutora:studio', 'playback', { folderId, assetId }),
  trashFolderFile: (folderId, assetId, locale) => ipcRenderer.invoke('cutora:studio', 'trash', { folderId, assetId, locale }),
  folderReveal: (folderId, assetId) => ipcRenderer.invoke('cutora:studio', 'reveal', { folderId, assetId }),
  renameFolderFile: (folderId, assetId, name) => ipcRenderer.invoke('cutora:studio', 'rename', { folderId, assetId, name }),
  previewFolderTransfer: (folderId, destinationId, assetIds, mode) => ipcRenderer.invoke('cutora:studio', 'preview-transfer', { folderId, destinationId, assetIds, mode }),
  startFolderTransfer: (id) => ipcRenderer.invoke('cutora:studio', 'start-transfer', { id }),
  previewCameraImport: (destinationId) => ipcRenderer.invoke('cutora:studio', 'camera-import', { destinationId }),
  finalizeFolderMove: (id) => ipcRenderer.invoke('cutora:studio', 'release-transfer', { id }),
  cancelStudioJob: (id) => ipcRenderer.invoke('cutora:studio', 'cancel', { id }),
  listStudioJobs: () => ipcRenderer.invoke('cutora:studio', 'jobs'),
  onStudioProgress: (callback) => { const listener = (_event: Electron.IpcRendererEvent, progress: import('./shared/studio').StudioProgress) => callback(progress); ipcRenderer.on('cutora:studio-progress', listener); return () => { ipcRenderer.removeListener('cutora:studio-progress', listener); }; },
  getSnapshot: () => ipcRenderer.invoke('cutora:get-snapshot') as Promise<AppSnapshot>,
  listProjects: () => ipcRenderer.invoke('cutora:list-projects') as Promise<ContentProject[]>,
  createProject: (name, pageName) => ipcRenderer.invoke('cutora:create-project', name, pageName) as Promise<ContentProject>,
  listProjectAssets: (projectId) => ipcRenderer.invoke('cutora:list-project-assets', projectId) as Promise<ProjectAsset[]>,
  addProjectAssets: (projectId, assetIds) => ipcRenderer.invoke('cutora:add-project-assets', projectId, assetIds) as Promise<{ added: number; total: number }>,
  removeProjectAsset: (projectId, assetId) => ipcRenderer.invoke('cutora:remove-project-asset', projectId, assetId) as Promise<void>,
  prepareProjectHandoff: (projectId) => ipcRenderer.invoke('cutora:prepare-project-handoff', projectId),
  chooseManagedStorage: (role: TransferRole) => ipcRenderer.invoke('cutora:choose-managed-storage', role),
  relinkManagedStorage: (role: TransferRole) => ipcRenderer.invoke('cutora:relink-managed-storage', role),
  previewTransfer: (role: TransferRole, assetIds: string[]) => ipcRenderer.invoke('cutora:preview-transfer', role, assetIds),
  startTransfer: (planId: string) => ipcRenderer.invoke('cutora:start-transfer', planId),
  cancelTransfer: (jobId: string) => ipcRenderer.invoke('cutora:cancel-transfer', jobId),
  getRecoverableTransfers: () => ipcRenderer.invoke('cutora:get-recoverable-transfers') as Promise<TransferRecovery[]>,
  listLibraryAssets: (query: LibraryAssetQuery) => ipcRenderer.invoke('cutora:list-library-assets', query) as Promise<LibraryAssetPage>,
  listLibraryLabels: () => ipcRenderer.invoke('cutora:list-library-labels') as Promise<LibraryLabel[]>,
  createLibraryLabel: (name, kind) => ipcRenderer.invoke('cutora:create-library-label', name, kind),
  setAssetFavorite: (assetId, favorite) => ipcRenderer.invoke('cutora:set-asset-favorite', assetId, favorite) as Promise<void>,
  getLibraryThumbnail: (assetId) => ipcRenderer.invoke('cutora:get-library-thumbnail', assetId) as Promise<LibraryThumbnail>,
  locateLibraryAsset: (assetId, action) => ipcRenderer.invoke('cutora:locate-library-asset', assetId, action),
  prepareMediaPlayback: (assetId) => ipcRenderer.invoke('cutora:prepare-media-playback', assetId),
  releaseMediaPlayback: (token) => ipcRenderer.invoke('cutora:release-media-playback', token),
  prepareMediaProxy: (assetId) => ipcRenderer.invoke('cutora:prepare-media-proxy', assetId),
  cancelMediaProxy: (assetId) => ipcRenderer.invoke('cutora:cancel-media-proxy', assetId),
  chooseExternalArchive: () => ipcRenderer.invoke('cutora:choose-external-archive'),
  startExternalArchiveIndex: (planId) => ipcRenderer.invoke('cutora:start-external-archive-index', planId),
  cancelExternalArchiveIndex: (jobId) => ipcRenderer.invoke('cutora:cancel-external-archive-index', jobId),
  setJobPaused: (jobId, paused) => ipcRenderer.invoke('cutora:set-job-paused', jobId, paused),
  listExternalArchives: () => ipcRenderer.invoke('cutora:list-external-archives') as Promise<ExternalArchiveSource[]>,
  relinkExternalArchive: (sourceId) => ipcRenderer.invoke('cutora:relink-external-archive', sourceId),
  addAssetLabel: (assetId, name, kind) => ipcRenderer.invoke('cutora:add-asset-label', assetId, name, kind) as Promise<LibraryLabel>,
  removeAssetLabel: (assetId, name, kind) => ipcRenderer.invoke('cutora:remove-asset-label', assetId, name, kind) as Promise<void>,
  renameLibraryLabel: (name, newName, kind) => ipcRenderer.invoke('cutora:rename-library-label', name, newName, kind) as Promise<LibraryLabelChange | null>,
  mergeLibraryLabels: (sourceName, targetName, kind) => ipcRenderer.invoke('cutora:merge-library-labels', sourceName, targetName, kind) as Promise<LibraryLabelChange | null>,
  splitLibraryLabel: (name, newName, kind, assetIds) => ipcRenderer.invoke('cutora:split-library-label', name, newName, kind, assetIds) as Promise<LibraryLabelChange | null>,
  getLastLabelChange: () => ipcRenderer.invoke('cutora:get-last-label-change') as Promise<LibraryLabelChange | null>,
  undoLastLabelChange: () => ipcRenderer.invoke('cutora:undo-last-label-change') as Promise<LibraryLabelChange | null>,
  chooseLibrary: () => ipcRenderer.invoke('cutora:choose-library'),
  chooseSource: () => ipcRenderer.invoke('cutora:choose-source'),
  startImport: (planId) => ipcRenderer.invoke('cutora:start-import', planId),
  cancelImport: (jobId) => ipcRenderer.invoke('cutora:cancel-import', jobId),
  getRecoverableImports: () => ipcRenderer.invoke('cutora:get-recoverable-imports') as Promise<ImportRecovery[]>,
  chooseBackupDestination: () => ipcRenderer.invoke('cutora:choose-backup-destination'),
  startBackup: (planId) => ipcRenderer.invoke('cutora:start-backup', planId),
  cancelBackup: (jobId) => ipcRenderer.invoke('cutora:cancel-backup', jobId),
  getRecoverableBackups: () => ipcRenderer.invoke('cutora:get-recoverable-backups') as Promise<BackupRecovery[]>,
  chooseRestoreSource: () => ipcRenderer.invoke('cutora:choose-restore-source'),
  restoreBackup: (planId) => ipcRenderer.invoke('cutora:restore-backup', planId),
  chooseFfprobe: () => ipcRenderer.invoke('cutora:choose-ffprobe'),
  probeSampleMedia: () => ipcRenderer.invoke('cutora:probe-sample-media'),
  onSnapshotChanged: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, snapshot: AppSnapshot) => callback(snapshot);
    ipcRenderer.on('cutora:snapshot-changed', listener);
    return () => ipcRenderer.removeListener('cutora:snapshot-changed', listener);
  },
  onImportProgress: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, progress: ImportProgress) => callback(progress);
    ipcRenderer.on('cutora:import-progress', listener);
    return () => ipcRenderer.removeListener('cutora:import-progress', listener);
  },
  onBackupProgress: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, progress: BackupProgress) => callback(progress);
    ipcRenderer.on('cutora:backup-progress', listener);
    return () => ipcRenderer.removeListener('cutora:backup-progress', listener);
  },
  onExternalArchiveProgress: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, progress: ExternalArchiveProgress) => callback(progress);
    ipcRenderer.on('cutora:external-archive-progress', listener);
    return () => ipcRenderer.removeListener('cutora:external-archive-progress', listener);
  },
  onTransferProgress: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, progress: TransferProgress) => callback(progress);
    ipcRenderer.on('cutora:transfer-progress', listener);
    return () => ipcRenderer.removeListener('cutora:transfer-progress', listener);
  },
};

contextBridge.exposeInMainWorld('cutora', api);
