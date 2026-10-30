import { contextBridge, ipcRenderer } from 'electron';
import type { AppSnapshot, BackupProgress, BackupRecovery, ContentProject, CutoraApi, ExternalArchiveProgress, ExternalArchiveSource, ImportProgress, ImportRecovery, LibraryAssetPage, LibraryAssetQuery, LibraryLabel, LibraryLabelChange, LibraryLabelKind, LibraryThumbnail, ProjectAsset, TransferProgress, TransferRecovery, TransferRole } from './shared/contracts';

const api: CutoraApi = {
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
