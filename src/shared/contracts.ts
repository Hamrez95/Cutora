import type { StudioApi as importStudioApi } from './studio';
import type { ProductionApi } from './production';
import type { AnalysisApi } from './analysis';
export type LibraryState = 'not-configured' | 'ready' | 'offline' | 'needs-review';

export interface AppSnapshot {
  app: {
    version: string;
    electron: string;
    chrome: string;
    node: string;
    platform: string;
    architecture: string;
  };
  library: {
    state: LibraryState;
    root: string | null;
    libraryId: string | null;
    message: string | null;
  };
  catalog: {
    state: 'ready' | 'unavailable';
    assets: number;
    occurrences: number;
  };
  backup: {
    state: 'not-configured' | 'pending' | 'verified' | 'offline' | 'needs-review';
    root: string | null;
    verifiedAt: string | null;
    assetCount: number;
    pendingCount: number;
    message: string | null;
  };
  storage: {
    workspaceRoot: string | null;
    archiveRoot: string | null;
  };
  integrations: {
    ffmpeg: 'not-probed' | 'available' | 'unavailable';
    ffmpegVersion: string | null;
    ffmpegLicense: string | null;
    resolve: 'not-detected' | 'available';
    usb: 'filesystem-only';
  };
}

export interface CutoraApi extends importStudioApi, ProductionApi, AnalysisApi {
  getSnapshot(): Promise<AppSnapshot>;
  listProjects(): Promise<ContentProject[]>;
  createProject(name: string, pageName: string): Promise<ContentProject>;
  listProjectAssets(projectId: string): Promise<ProjectAsset[]>;
  addProjectAssets(projectId: string, assetIds: string[]): Promise<{ added: number; total: number }>;
  removeProjectAsset(projectId: string, assetId: string): Promise<void>;
  prepareProjectHandoff(projectId: string): Promise<{ manifestPath?: string; assetCount?: number; error?: string }>;
  chooseManagedStorage(role: TransferRole): Promise<{ root?: string; cancelled?: boolean; error?: string }>;
  relinkManagedStorage(role: TransferRole): Promise<{ relinked?: number; cancelled?: boolean; error?: string }>;
  previewTransfer(role: TransferRole, assetIds: string[]): Promise<{ preview?: TransferPreview; error?: string }>;
  startTransfer(planId: string): Promise<{ jobId?: string; error?: string }>;
  cancelTransfer(jobId: string): Promise<void>;
  getRecoverableTransfers(): Promise<TransferRecovery[]>;
  listLibraryAssets(query: LibraryAssetQuery): Promise<LibraryAssetPage>;
  listLibraryLabels(): Promise<LibraryLabel[]>;
  createLibraryLabel(name: string, kind: LibraryLabelKind): Promise<LibraryLabel>;
  setAssetFavorite(assetId: string, favorite: boolean): Promise<void>;
  getLibraryThumbnail(assetId: string): Promise<LibraryThumbnail>;
  locateLibraryAsset(assetId: string, action: 'reveal' | 'copy-path'): Promise<void>;
  prepareMediaPlayback(assetId: string): Promise<{ url: string; token: string }>;
  releaseMediaPlayback(token: string): Promise<void>;
  prepareMediaProxy(assetId: string): Promise<{ url: string; token: string }>;
  cancelMediaProxy(assetId: string): Promise<void>;
  chooseExternalArchive(): Promise<{ jobId?: string; cancelled?: boolean; error?: string }>;
  startExternalArchiveIndex(planId: string): Promise<{ jobId?: string; error?: string }>;
  cancelExternalArchiveIndex(jobId: string): Promise<void>;
  setJobPaused(jobId: string, paused: boolean): Promise<void>;
  listExternalArchives(): Promise<ExternalArchiveSource[]>;
  relinkExternalArchive(sourceId: string): Promise<{ jobId?: string; cancelled?: boolean; error?: string }>;
  addAssetLabel(assetId: string, name: string, kind: LibraryLabelKind): Promise<LibraryLabel>;
  removeAssetLabel(assetId: string, name: string, kind: LibraryLabelKind): Promise<void>;
  renameLibraryLabel(name: string, newName: string, kind: LibraryLabelKind): Promise<LibraryLabelChange | null>;
  mergeLibraryLabels(sourceName: string, targetName: string, kind: LibraryLabelKind): Promise<LibraryLabelChange | null>;
  splitLibraryLabel(name: string, newName: string, kind: LibraryLabelKind, assetIds: string[]): Promise<LibraryLabelChange | null>;
  getLastLabelChange(): Promise<LibraryLabelChange | null>;
  undoLastLabelChange(): Promise<LibraryLabelChange | null>;
  chooseLibrary(): Promise<{ snapshot: AppSnapshot | null; error?: string; cancelled?: boolean }>;
  chooseSource(): Promise<{ preview?: ImportPreview; error?: string; cancelled?: boolean }>;
  startImport(planId: string): Promise<{ jobId?: string; error?: string }>;
  cancelImport(jobId: string): Promise<void>;
  getRecoverableImports(): Promise<ImportRecovery[]>;
  chooseBackupDestination(): Promise<{ preview?: BackupPreview; error?: string; cancelled?: boolean }>;
  startBackup(planId: string): Promise<{ jobId?: string; error?: string }>;
  cancelBackup(jobId: string): Promise<void>;
  getRecoverableBackups(): Promise<BackupRecovery[]>;
  chooseRestoreSource(): Promise<{ preview?: RestorePreview; error?: string; cancelled?: boolean }>;
  restoreBackup(planId: string): Promise<{ snapshot?: AppSnapshot; error?: string; cancelled?: boolean }>;
  chooseFfprobe(): Promise<{ version?: string; license?: string; error?: string; cancelled?: boolean }>;
  probeSampleMedia(): Promise<{ result?: MediaSamplePreview; error?: string; cancelled?: boolean }>;
  onSnapshotChanged(callback: (snapshot: AppSnapshot) => void): () => void;
  onImportProgress(callback: (progress: ImportProgress) => void): () => void;
  onBackupProgress(callback: (progress: BackupProgress) => void): () => void;
  onExternalArchiveProgress(callback: (progress: ExternalArchiveProgress) => void): () => void;
  onTransferProgress(callback: (progress: TransferProgress) => void): () => void;
}

export interface ContentProject {
  projectId: string;
  name: string;
  pageName: string;
  createdAt: string;
  assetCount: number;
}

export interface ProjectAsset {
  assetId: string;
  fileName: string;
  mediaKind: string;
  sizeBytes: number;
  addedAt: string;
}

export type TransferRole = 'working' | 'archive';

export interface TransferPreview {
  planId: string;
  role: TransferRole;
  assetCount: number;
  copyCount: number;
  reuseCount: number;
  totalBytes: number;
  copyBytes: number;
  freeBytes: number | null;
  destinationName: string;
}

export interface TransferProgress {
  jobId: string;
  role: TransferRole;
  phase: 'copying' | 'completed' | 'cancelled' | 'failed';
  filesDone: number;
  filesTotal: number;
  bytesDone: number;
  totalBytes: number;
  copiedCount: number;
  reusedCount: number;
  currentName?: string;
  message?: string;
  paused?: boolean;
}

export interface TransferRecovery {
  planId: string;
  role: TransferRole;
  state: 'planned' | 'copying' | 'cancelled' | 'failed';
  assetCount: number;
  totalBytes: number;
  destinationName: string;
  destinationAvailable: boolean;
}

export interface LibraryAssetQuery {
  search: string;
  mediaKind: 'all' | 'video' | 'image' | 'audio';
  favoritesOnly: boolean;
  labelFilters: LibraryLabel[];
  offset: number;
  limit: number;
}

export interface LibraryAsset {
  assetId: string;
  fileName: string;
  relativePath: string | null;
  sizeBytes: number;
  mediaKind: string;
  mediaHealth: string;
  modifiedMs: number | null;
  favorite: boolean;
  availability: 'online' | 'offline' | 'unknown';
  externalSourceName: string | null;
  externalSourceId: string | null;
  labels: LibraryLabel[];
}

export interface ExternalArchivePreview {
  planId: string;
  fileCount: number;
  mediaCount: number;
  companionCount: number;
  unknownCount: number;
  totalBytes: number;
  duplicateContentCount: number;
  skippedEntries: number;
  sourceName: string;
}

export interface ExternalArchiveSource {
  sourceId: string;
  displayName: string;
  assetCount: number;
  availability: 'online' | 'offline' | 'unknown';
}

export interface ExternalArchiveProgress {
  jobId: string;
  phase: 'scanning' | 'preview-ready' | 'indexing' | 'relinking' | 'relinked' | 'completed' | 'cancelled' | 'failed';
  filesDone: number;
  filesTotal: number | null;
  bytesDone: number;
  totalBytes: number | null;
  currentName?: string;
  planId?: string;
  preview?: ExternalArchivePreview;
  message?: string;
  paused?: boolean;
}

export type LibraryLabelKind = 'event' | 'topic';

export interface LibraryLabel {
  name: string;
  kind: LibraryLabelKind;
  assetCount?: number;
}

export interface LibraryLabelChange extends LibraryLabel {
  action: 'added' | 'removed' | 'renamed' | 'merged' | 'split';
  previousName?: string;
  affectedAssetCount: number;
}

export interface LibraryAssetPage {
  items: LibraryAsset[];
  total: number;
  offset: number;
  limit: number;
}

export interface LibraryThumbnail {
  state: 'created' | 'cached' | 'unavailable' | 'offline' | 'no-preview' | 'error';
  dataUrl: string | null;
  message?: string;
}

export interface BackupPreview {
  planId: string;
  assetCount: number;
  totalBytes: number;
  copyBytes: number;
  freeBytes: number | null;
  destinationName: string;
  missingCount: number;
  changedCount: number;
}

export interface BackupProgress {
  jobId: string;
  phase: 'copying' | 'completed' | 'completed-with-errors' | 'cancelled' | 'failed';
  filesDone: number;
  filesTotal: number;
  bytesDone: number;
  totalBytes: number;
  currentName?: string;
  message?: string;
  paused?: boolean;
}

export interface BackupRecovery {
  planId: string;
  state: 'planned' | 'copying';
  assetCount: number;
  totalBytes: number;
  destinationName: string;
  destinationAvailable: boolean;
}

export interface RestorePreview {
  planId: string;
  assetCount: number;
  totalBytes: number;
  freeBytes: number | null;
  backupName: string;
  destinationName: string;
  missingCount: number;
  changedCount: number;
  conflicts: number;
}

export interface ImportPreview {
  planId: string;
  fileCount: number;
  mediaCount: number;
  companionCount: number;
  unknownCount: number;
  totalBytes: number;
  freeBytes: number | null;
  duplicateContentCount: number;
  alreadyInLibraryCount: number;
  skippedEntries: number;
  sourceName: string;
}

export interface ImportProgress {
  jobId: string;
  phase: 'copying' | 'completed' | 'completed-with-errors' | 'cancelled' | 'failed';
  filesDone: number;
  filesTotal: number;
  bytesDone: number;
  totalBytes: number;
  currentName?: string;
  message?: string;
  paused?: boolean;
}

export interface ImportRecovery {
  planId: string;
  state: 'planned' | 'copying' | 'completed_with_errors' | 'cancelled' | 'failed';
  fileCount: number;
  totalBytes: number;
  sourceName: string | null;
  sourceAvailable: boolean;
  updatedAt: string;
}

export interface MediaProbeSummary {
  fileName: string;
  format: string | null;
  durationSeconds: number | null;
  streams: Array<{
    type: string;
    codec: string;
    width?: number;
    height?: number;
    channels?: number;
    sampleRate?: number;
  }>;
}

export interface MediaSamplePreview {
  metadata: MediaProbeSummary;
  thumbnailDataUrl: string | null;
}

export type CatalogCommand =
  | 'production'
  | 'studio'
  | 'snapshot'
  | 'list-assets'
  | 'list-projects'
  | 'create-project'
  | 'list-project-assets'
  | 'add-project-assets'
  | 'remove-project-asset'
  | 'list-library-labels'
  | 'set-asset-favorite'
  | 'get-asset-location'
  | 'create-external-index-session'
  | 'update-external-index-session'
  | 'register-external-index-file'
  | 'list-recoverable-external-indexes'
  | 'list-external-sources'
  | 'list-external-source-files'
  | 'complete-external-source-relink'
  | 'add-asset-label'
  | 'create-library-label'
  | 'remove-asset-label'
  | 'get-last-label-change'
  | 'undo-last-label-change'
  | 'rename-library-label'
  | 'merge-library-labels'
  | 'split-library-label'
  | 'create-import-session'
  | 'get-assets-by-hashes'
  | 'get-asset-status'
  | 'register-import-file'
  | 'update-import-session'
  | 'list-recoverable-imports'
  | 'list-original-replicas'
  | 'get-transfer-assets'
  | 'register-managed-replica'
  | 'list-managed-replicas'
  | 'complete-managed-relink'
  | 'backup-catalog'
  | 'shutdown';

export interface CatalogRequest {
  id: string;
  command: CatalogCommand;
  payload?: Record<string, unknown>;
}

export interface CatalogResponse {
  id: string;
  ok: boolean;
  result?: unknown;
  error?: string;
}
