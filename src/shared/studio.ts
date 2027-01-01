import type { DirectorMessage } from './director-local';
import type { LibraryAsset, LibraryAssetPage, LibraryThumbnail } from './contracts';

export type FolderColor = 'lavender' | 'mint' | 'peach';
export interface FolderLibrary {
  id: string;
  name: string;
  root: string;
  color: FolderColor;
  assetCount: number;
  state: string;
}
export interface FolderMedia extends LibraryAsset {
  folderId: string;
  folderName: string;
  captureMs: number | null;
  duration: number | null;
}
export interface FolderQuery {
  sort?: 'newest' | 'oldest' | 'name' | 'largest' | 'longest';
  folderId?: string;
  search: string;
  tag?: string;
  tags?: string[];
  date?: string;
  fromTime?: string;
  toTime?: string;
  offset: number;
  limit: number;
}
export interface StudioProgress {
  canResume?: boolean;
  canRelease?: boolean;
  kind?: 'scan' | 'transfer' | 'legacy' | 'production' | 'analysis';
  id: string;
  title: string;
  phase:
    'scanning' | 'copying' | 'verifying' | 'completed' | 'cancelled' | 'failed' | 'needs-review';
  bytesDone: number;
  totalBytes: number | null;
  filesDone: number;
  filesTotal: number | null;
  message?: string;
}
export interface FolderTransferPlan {
  id: string;
  count: number;
  totalBytes: number;
  destination: string;
  mode: 'copy' | 'move' | 'export';
  sourceFolderId: string | null;
  destinationFolderId: string | null;
  state: string;
}
export type ReelCaptionStyle = 'default' | 'plain' | 'color' | 'fill';
export type ReelComparisonStyle = Exclude<ReelCaptionStyle, 'default'> | 'clean';
export interface ReelSource { folderId: string; assetId: string }
export const storyStyles = ['standard','box','lime','outline','cinema','pulse','clean'] as const;
export type StoryStyle = typeof storyStyles[number];
export interface ReviewNote { frame: number; text: string }
export interface SpeechReview {
  clicks?: number[];
  notes?: ReviewNote[];
  fusion?: boolean;
  covers?: string[];
  coverDesign?: number;
  frames: number;
  title: string;
  presentation?: import('./reel-story').Presentation;
  style?: StoryStyle;
  hash: string;
  cues: { startMs: number; endMs: number; text: string }[];
}
export interface ReelBatch {
  canReopen?: boolean;
  chatgptModel?: string;
  captionStyle?: ReelCaptionStyle;
  id: string;
  items: Array<{
    name: string;
    modelRequests?: number;
    captionComparisons?: Partial<Record<ReelComparisonStyle, { state: 'rendering' | 'ready' | 'failed'; renderHash?: string; snapshotHash?: string; exportState?: 'finalizing' | 'delivered' | 'failed'; reason?: string }>>;
    engine?: 'local-visual' | 'local-story';
    gradeComparison?: string;
    storyHash?: string;
    hasSpeech?: boolean;
    fusion?: boolean;
    reviewed?: boolean;
    resolveFrames?: number;
    resolveScriptHash?: string;
    resolveAssetsHash?: string;
    cuts?: { simultaneous?: boolean; source: number; name?: string; pick?: 'manual' | 'whole' | 'similar' | 'visual' | 'sparse' | 'unavailable'; start: number; length: number }[];
    state: 'queued' | 'paused' | 'cancelled' | 'preparing' | 'transcribing' | 'planning' | 'rendering' | 'preview-ready' | 'finalizing' | 'resolve-ready' | 'delivered' | 'needs-review' | 'failed';
    reason?: 'master-silent' | 'asset-missing' | 'story-asr' | 'tinyasr-unavailable' | 'story-sdr' | 'story-cover' | 'story-footage' | 'chatgpt-auth' | 'chatgpt-limit' | 'chatgpt-unavailable' | 'no-speech' | 'visual-unavailable' | 'plan-unavailable' | 'plan-budget' | 'project-budget' | 'ledger-unavailable' | 'source-changed' | 'plan-changed' | 'interrupted' | 'runtime';
  }>;
}
export interface ReelUsage {
  reserved: number;
  unknownItems: number;
}
export interface ReelHistory {
  batches: Array<{ id: string; createdAt: number; story?: boolean; chatgptModel?: string; items: number; usage: ReelUsage }>;
  usage: { chatgpt: ReelUsage; local: ReelUsage };
  unreadable: number;
  truncated: boolean;
}
export interface StudioApi {
  resolveProject(id: string, index: number, action: 'copy' | 'verify'): Promise<void>;
  openStoryDelivery(id: string, index: number): Promise<void>;
  tinyAsrInstalled(): Promise<boolean>;
  checkDirector(): Promise<'unconfigured' | 'offline' | 'unavailable'>;
  connectChatGPT(): Promise<{ slug: string; name: string }[]>;
  disconnectChatGPT(): Promise<void>;
  chatGPTUsage(): Promise<void>;
  sendToReelFactory(sources: ReelSource[], model?: string, captionStyle?: ReelCaptionStyle, stories?: import('./reel-story').Story[], messages?: DirectorMessage[]): Promise<ReelBatch>;
  controlReelQueue(id: string, command: 'pause' | 'resume' | 'cancel'): Promise<void>;
  motionThumbnail(id:string):Promise<Uint8Array>;
  creativeAsset(id:string, reveal:boolean):Promise<Uint8Array | null>;
  suggestStory(sources: ReelSource[], story: import('./reel-story').Story, brief: string): Promise<import('./story-proposal').StoryProposal>;
  saveDirectorDraft(sources: ReelSource[], stories: import('./reel-story').Story[], messages: DirectorMessage[]): Promise<string>;
  listDirectorDrafts(): Promise<{drafts: {id: string; title: string; count: number; createdAt: number}[]; unreadable: number}>;
  loadDirectorDraft(id: string): ReturnType<StudioApi['reopenStory']>;
  reopenStory(id: string): Promise<{ files: FolderMedia[]; stories: import('./reel-story').Story[]; messages: DirectorMessage[] }>;
  reelFactoryHistory(): Promise<ReelHistory>;
  readStorySpeech(id: string, index: number): Promise<SpeechReview>;
  saveReviewNote(id: string, index: number, hash: string, note: ReviewNote): Promise<ReviewNote[]>;
  exportResolveVersion(id: string, index: number, preset: 'square'|'landscape'|'vertical'): Promise<void>;
  reviseStorySpeech(id: string, index: number, hash: string, texts: string[] | SpeechReview['cues'], style?: StoryStyle, edits?: import('./reel-story').Presentation & { title: string; coverDesign?: number; clicks?: number[] }): Promise<ReelBatch | null>;
  reelFactoryStatus(id: string): Promise<ReelBatch>;
  openReelFactoryBatch(id: string): Promise<void>;
  prepareReelFactoryPreview(id: string, index: number, style?: ReelComparisonStyle): Promise<{ token: string; url: string }>;
  compareReelFactoryCaptions(id: string, index: number, style: ReelComparisonStyle): Promise<void>;
  openReelFactoryPreview(id: string, index: number, style?: ReelComparisonStyle): Promise<void>;
  approveReelFactoryPreview(id: string, index: number, locale: 'fa' | 'en', style: ReelComparisonStyle | undefined, hash: string | undefined, token: string): Promise<boolean>;
  folderDays(folderId: string | null): Promise<Array<{ date: string; count: number }>>;
  updateFolder(id: string, name: string, color: FolderColor, root?: string): Promise<void>;
  chooseFolderRoot(id: string): Promise<string | null>;
  listFolders(): Promise<FolderLibrary[]>;
  createFolder(
    name: string,
    color: FolderColor,
  ): Promise<{ folder?: FolderLibrary; cancelled?: boolean }>;
  scanFolder(id: string): Promise<void>;
  listFolderMedia(
    query: FolderQuery,
  ): Promise<Omit<LibraryAssetPage, 'items'> & { items: FolderMedia[] }>;
  folderThumbnail(folderId: string, assetId: string): Promise<LibraryThumbnail>;
  folderPlayback(folderId: string, assetId: string): Promise<{ token: string; url: string }>;
  trashFolderFile(folderId: string, assetId: string, locale: 'fa' | 'en'): Promise<boolean>;
  folderReveal(folderId: string, assetId: string): Promise<void>;
  renameFolderFile(folderId: string, assetId: string, name: string): Promise<void>;
  previewFolderTransfer(
    folderId: string | null,
    destinationId: string | null,
    assetIds: string[],
    mode: 'copy' | 'move' | 'export',
  ): Promise<FolderTransferPlan | null>;
  startFolderTransfer(id: string): Promise<void>;
  finalizeFolderMove(id: string): Promise<boolean>;
  previewCameraImport(destinationId: string): Promise<FolderTransferPlan | null>;
  cancelStudioJob(id: string): Promise<void>;
  listStudioJobs(): Promise<StudioProgress[]>;
  onStudioProgress(callback: (progress: StudioProgress) => void): () => void;
}
