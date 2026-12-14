export interface AnalysisSample {
  seconds: number;
  thumbnail: string;
  description: string;
  tags: string[];
}
export interface MediaAnalysis {
  schema: 1;
  assetId: string;
  sourceHash: string;
  createdAt: string;
  duration: number;
  engine: 'ffmpeg-scenes-v1';
  model: string | null;
  sampleInterval: number;
  cuts: number[];
  samples: AnalysisSample[];
  transcript: string | null;
}
export interface LocalVisionStatus {
  available: boolean;
  models: string[];
  message: string;
}
export interface AnalysisApi {
  exportMotionTitle(value: import('./motion').MotionTitle, format: 'setting' | 'html'): Promise<boolean>;
  probeResolveCapabilities(): Promise<ResolveCapability>;
  getMediaAnalysis(assetId: string): Promise<MediaAnalysis | null>;
  analyzeMedia(folderId: string, assetId: string, model: string | null): Promise<MediaAnalysis>;
  cancelMediaAnalysis(): Promise<void>;
  localVisionStatus(): Promise<LocalVisionStatus>;
  exportMediaAnalysis(assetId: string, format?: 'json' | 'srt'): Promise<boolean>;
  importMediaCaptions(assetId: string): Promise<MediaAnalysis>;
}
export interface ResolveCapability { installed: boolean; serverResponded: boolean; tools: string[]; statusText: string }

/** Accept timed, non-overlapping SRT only; the user reviews speech before delivery. */
export function validateSrt(value: string, duration: number): string {
  if (typeof value !== 'string' || value.length > 500_000 || !value.trim()) throw new Error('فایل زیرنویس معتبر نیست.');
  let end = 0;
  const blocks = value.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim().split(/\n\s*\n/);
  const ms = (h: string, m: string, s: string, f: string) => {
    if (+m > 59 || +s > 59) throw new Error('زمان زیرنویس معتبر نیست.');
    return +h * 3600 + +m * 60 + +s + +f / 1000;
  };
  for (const block of blocks) {
    const lines = block.split('\n');
    const match = /^(\d{2}):(\d{2}):(\d{2}),(\d{3}) --> (\d{2}):(\d{2}):(\d{2}),(\d{3})$/.exec(lines[1] || '');
    if (!/^\d+$/.test(lines[0]) || !match || !lines.slice(2).join('').trim()) throw new Error('قالب SRT معتبر نیست.');
    const start = ms(match[1], match[2], match[3], match[4]);
    const next = ms(match[5], match[6], match[7], match[8]);
    if (start < end || next <= start || next > duration + 0.05) throw new Error('زمان زیرنویس بیرون فیلم است یا هم‌پوشانی دارد.');
    end = next;
  }
  return blocks.join('\n\n') + '\n';
}
