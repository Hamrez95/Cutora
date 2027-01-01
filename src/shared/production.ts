import { referenceStyle, type ReferenceStyleId } from "./reference-styles";
export const productionFormats = [
  "reel",
  "story",
  "post",
  "youtube",
  "short",
] as const;
export type ProductionFormat = (typeof productionFormats)[number];
export const productionSteps = [
  ["ایده و فیلم‌ها", "Idea & media"],
  ["سناریو و سبک", "Story & style"],
  ["تدوین و بازبینی", "Edit & review"],
  ["کاور و کپشن", "Cover & caption"],
  ["زمان انتشار", "Release time"],
] as const;
export interface ProductionShot {
  sourceKind?: "production-output";
  id: string;
  assetId: string;
  folderId: string;
  name: string;
  inSeconds: number;
  outSeconds: number;
  role: string;
}
export interface ProductionInput {
  title: string;
  channel: string;
  format: ProductionFormat;
  audience: string;
  goal: string;
  tone: string;
  targetSeconds: number;
  story: string;
  hook: string;
  cta: string;
  style: "playful" | "cinematic" | "explainer";
  referenceStyle?: ReferenceStyleId | null;
  motion: "low" | "medium" | "high";
  sound: "original" | "music" | "voice";
  subtitles: boolean;
  shots: ProductionShot[];
  caption: string;
  hashtags: string;
  coverTitle: string;
  coverColor: string;
  coverRatio: "9:16" | "4:5" | "16:9";
  coverLayout: "ribbons" | "minimal" | "bold";
  coverFrameSeconds: number;
}
export interface ProductionOutput {
  id: string;
  revision: number;
  path: string;
  name: string;
  sha256: string;
  size: number;
  duration: number | null;
  kind: "video" | "image";
  importedAt: string;
}
export interface ProductionSchedule {
  at: string;
  timezone: string;
  localDate: string;
  localTime: string;
  packageVersion: number;
  notifiedAt: string | null;
}
export interface Production {
  id: string;
  version: number;
  revision: number;
  packageVersion: number;
  createdAt: string;
  updatedAt: string;
  input: ProductionInput;
  storyApproved: number | null;
  outputApproved: string | null;
  packageApproved: number | null;
  outputs: ProductionOutput[];
  cover: {
    path: string;
    sourceOutputId: string;
    sha256: string;
    signature: string;
  } | null;
  notes: Array<{
    id: string;
    outputId: string;
    seconds: number;
    text: string;
    createdAt: string;
  }>;
  schedule: ProductionSchedule | null;
  handoff: { path: string; revision: number; directorProtocol?: 1 } | null;
}
export type ProductionTransition =
  | "approve-story"
  | "approve-output"
  | "approve-package"
  | "schedule"
  | "unschedule"
  | "note";
export interface ProductionHistoryEntry {
  version: number;
  revision: number;
  savedAt: string;
}
export interface ProductionApi {
  createProductionReels(id:string, version:number):Promise<Production[]>;
  productionCalendarFile(id:string, version:number):Promise<string>;
  productionHistory(id: string): Promise<ProductionHistoryEntry[]>;
  restoreProduction(id: string, version: number, restoreVersion: number): Promise<Production>;
  listProductions(): Promise<Production[]>;
  createProduction(
    format: ProductionFormat,
    sourceId?: string,
  ): Promise<Production>;
  saveProduction(
    id: string,
    version: number,
    input: ProductionInput,
  ): Promise<Production>;
  transitionProduction(
    id: string,
    version: number,
    action: ProductionTransition,
    payload?: Record<string, unknown>,
  ): Promise<Production>;
  prepareProduction(id: string, version: number): Promise<Production>;
  importProductionOutput(
    id: string,
    version: number,
  ): Promise<Production | null>;
  productionPlayback(
    id: string,
    outputId: string,
  ): Promise<{ url: string; token: string }>;
  productionFrame(
    id: string,
    outputId: string,
    seconds: number,
  ): Promise<string>;
  saveProductionCover(
    id: string,
    version: number,
    outputId: string,
    dataUrl: string,
  ): Promise<Production>;
  exportProduction(id: string, version: number): Promise<string>;
  revealProduction(id: string): Promise<void>;
  openProductionResolve(): Promise<void>;
  copyProductionDirectorRequest(id: string, version: number): Promise<void>;
}
export function emptyProductionInput(
  format: ProductionFormat,
): ProductionInput {
  return {
    title: "",
    channel: "",
    format,
    audience: "",
    goal: "",
    tone: "خودمونی",
    targetSeconds: format === "youtube" ? 300 : 35,
    story: "",
    hook: "",
    cta: "",
    style: "playful",
    referenceStyle: null,
    motion: "medium",
    sound: "original",
    subtitles: false,
    shots: [],
    caption: "",
    hashtags: "",
    coverTitle: "",
    coverColor: "#30283f",
    coverRatio:
      format === "youtube" ? "16:9" : format === "post" ? "4:5" : "9:16",
    coverLayout: "ribbons",
    coverFrameSeconds: 0,
  };
}
export function coverSignature(p: ProductionInput) {
  return JSON.stringify([
    p.coverTitle,
    p.coverColor,
    p.coverRatio,
    p.coverLayout,
    p.coverFrameSeconds,
  ]);
}
export function currentOutput(p: Production) {
  return p.outputs.find(
    (o) => o.id === p.outputApproved && o.revision === p.revision,
  );
}
export function coverCurrent(p: Production) {
  return (
    !!p.cover &&
    p.cover.signature === coverSignature(p.input) &&
    p.cover.sourceOutputId === currentOutput(p)?.id
  );
}
export function stageIssue(p: Production, stage: number): string | null {
  const i = p.input;
  if (!i.title.trim() || !i.channel.trim() || !i.goal.trim())
    return "عنوان، پیج و هدف محتوا رو کامل کن.";
  if (!i.shots.length) return "حداقل یک فیلم یا تصویر انتخاب کن.";
  if (stage === 0) return null;
  if (!i.story.trim() || !i.hook.trim()) return "روایت و شروع محتوا رو بنویس.";
  if (stage === 1) return null;
  if (p.storyApproved !== p.revision)
    return "سناریو و سبک این نسخه هنوز تأیید نشده.";
  if (stage === 2) return null;
  if (!currentOutput(p)) return "خروجی واقعی این نسخه رو وارد و تأیید کن.";
  if (stage === 3) return null;
  if (!i.caption.trim() || !i.coverTitle.trim() || !coverCurrent(p))
    return "کپشن و کاور فعلی رو کامل و ذخیره کن.";
  if (p.packageApproved !== p.packageVersion)
    return "بستهٔ انتشار این نسخه رو تأیید کن.";
  return null;
}
export function productionStage(p: Production): number {
  if (stageIssue(p, 0)) return 0;
  if (p.storyApproved !== p.revision) return 1;
  if (!currentOutput(p)) return 2;
  if (stageIssue(p, 4)) return 3;
  return 4;
}
export function validateProductionInput(value: unknown): ProductionInput {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("اطلاعات محتوا معتبر نیست.");
  const v = value as Record<string, unknown>;
  if (
    v.referenceStyle !== undefined &&
    v.referenceStyle !== null &&
    !referenceStyle(v.referenceStyle)
  )
    throw new Error("سبک مرجع معتبر نیست.");
  const str = (key: string, max = 4000) => {
    const s = v[key];
    if (typeof s !== "string" || s.length > max || s.includes("\0"))
      throw new Error(`فیلد ${key} معتبر نیست.`);
    return s;
  };
  if (
    !productionFormats.includes(v.format as ProductionFormat) ||
    !["playful", "cinematic", "explainer"].includes(String(v.style)) ||
    !["low", "medium", "high"].includes(String(v.motion)) ||
    !["original", "music", "voice"].includes(String(v.sound)) ||
    typeof v.subtitles !== "boolean"
  )
    throw new Error("انتخاب سبک/فرمت معتبر نیست.");
  if (
    typeof v.targetSeconds !== "number" ||
    !Number.isFinite(v.targetSeconds) ||
    v.targetSeconds < 1 ||
    v.targetSeconds > 14400
  )
    throw new Error("مدت هدف معتبر نیست.");
  if (!Array.isArray(v.shots) || v.shots.length > 200)
    throw new Error("حداکثر ۲۰۰ تکه در هر محتوا انتخاب کن.");
  const ids = new Set<string>();
  const shots: ProductionShot[] = v.shots.map((s: ProductionShot) => {
    if (
      !s ||
      (s.sourceKind !== undefined && s.sourceKind !== "production-output") ||
      ![s.id, s.assetId, s.folderId].every(
        (x) => typeof x === "string" && /^[a-f0-9-]{36}$/i.test(x),
      ) ||
      ids.has(s.id) ||
      typeof s.name !== "string" ||
      s.name.length > 256 ||
      typeof s.role !== "string" ||
      s.role.length > 120 ||
      !Number.isFinite(s.inSeconds) ||
      !Number.isFinite(s.outSeconds) ||
      s.inSeconds < 0 ||
      s.outSeconds <= s.inSeconds ||
      s.outSeconds > 86400
    )
      throw new Error("بازهٔ انتخاب‌شده معتبر نیست.");
    ids.add(s.id);
    return {
      id: s.id,
      assetId: s.assetId,
      folderId: s.folderId,
      name: s.name,
      inSeconds: s.inSeconds,
      outSeconds: s.outSeconds,
      role: s.role,
      ...(s.sourceKind === "production-output" ? {sourceKind: "production-output" as const} : {}),
    };
  });
  if (!["ribbons", "minimal", "bold"].includes(String(v.coverLayout)))
    throw new Error("چیدمان کاور معتبر نیست.");
  if (
    typeof v.coverFrameSeconds !== "number" ||
    !Number.isFinite(v.coverFrameSeconds) ||
    v.coverFrameSeconds < 0 ||
    v.coverFrameSeconds > 86400
  )
    throw new Error("زمان فریم کاور معتبر نیست.");
  const color = str("coverColor", 7);
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error("رنگ کاور معتبر نیست.");
  if (!["9:16", "4:5", "16:9"].includes(String(v.coverRatio)))
    throw new Error("نسبت کاور معتبر نیست.");
  return {
    title: str("title", 160),
    channel: str("channel", 120),
    format: v.format as ProductionFormat,
    audience: str("audience", 500),
    goal: str("goal", 1000),
    tone: str("tone", 120),
    targetSeconds: v.targetSeconds,
    story: str("story", 12000),
    hook: str("hook", 500),
    cta: str("cta", 500),
    style: v.style as ProductionInput["style"],
    referenceStyle: referenceStyle(v.referenceStyle)?.id ?? null,
    motion: v.motion as ProductionInput["motion"],
    sound: v.sound as ProductionInput["sound"],
    subtitles: v.subtitles,
    shots,
    caption: str("caption", 12000),
    hashtags: str("hashtags", 2000),
    coverTitle: str("coverTitle", 200),
    coverColor: color,
    coverRatio: v.coverRatio as ProductionInput["coverRatio"],
    coverLayout: v.coverLayout as ProductionInput["coverLayout"],
    coverFrameSeconds: v.coverFrameSeconds,
  };
}
/** Convert wall-clock time in a named timezone. Reject impossible or ambiguous clocks. */
export function scheduleInstant(
  date: string,
  time: string,
  timezone: string,
): string {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
  )
    throw new Error("تاریخ و ساعت معتبر انتخاب کن.");
  const base = Date.parse(`${date}T${time}:00Z`);
  if (
    !Number.isFinite(base) ||
    new Date(base).toISOString().slice(0, 10) !== date
  )
    throw new Error("تاریخ معتبر نیست.");
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const match = (ms: number) => {
    const p = fmt.formatToParts(ms);
    const get = (k: string) => p.find((x) => x.type === k)?.value;
    return (
      `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}` ===
      `${date}T${time}`
    );
  };
  const candidates: number[] = [];
  for (let offset = -14 * 60; offset <= 14 * 60; offset += 15) {
    const ms = base + offset * 60000;
    if (match(ms)) candidates.push(ms);
  }
  if (candidates.length !== 1)
    throw new Error(
      "این ساعت در منطقهٔ زمانی وجود ندارد یا مبهم است؛ ساعت دیگری انتخاب کن.",
    );
  return new Date(candidates[0]).toISOString();
}
