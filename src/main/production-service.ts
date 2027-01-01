import { createHash, randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, open, lstat, readFile, realpath, readdir } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import {
  buildDirectorJob,
  directorRequestMarkdown,
  directorClipboardPrompt,
} from "./director-job";
import type { CatalogPort } from "./importer";
import { assertNoReparsePath } from "./library";
import { resolveMediaLocation } from "./media-location";
import { getMediaToolsStatus, probeMediaFile } from "./media-tools";
import {
  currentOutput,
  stageIssue,
  type Production,
  type ProductionOutput,
} from "../shared/production";
import { productionCalendarFile } from "../shared/production-calendar";
import type { StudioProgress } from "../shared/studio";

const run = promisify(execFile);
async function hash(file: string, signal?: AbortSignal) {
  const h = createHash("sha256");
  for await (const data of createReadStream(file, { signal }))
    h.update(data as Buffer);
  return h.digest("hex");
}
async function writeExclusive(file: string, value: string | Buffer) {
  const f = await open(file, "wx");
  try {
    await f.writeFile(value);
    await f.sync();
  } finally {
    await f.close();
  }
}
/** Windows-safe, readable and collision-resistant. The ID is the stable key. */
export function productionFolderName(title: string, id: string) {
  const clean = title.normalize("NFKC").replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ").trim().replace(/[. ]+$/g, "").slice(0, 64).replace(/[. ]+$/g, "");
  const safe = !clean || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(clean) ? "Cutora edit" : clean;
  return safe + "--" + id;
}
/** Owns only derivative directories; originals are never modified. DB work stays in the worker. */
export class ProductionService {
  private controls = new Map<string, AbortController>();
  private live = new Map<string, StudioProgress>();
  constructor(
    private root: string,
    private catalog: CatalogPort,
    private tools: () => string | null,
    private locate: (
      folderId: string,
      assetId: string,
    ) => Promise<{
      root: string;
      relativePath: string;
      sha256: string;
      sizeBytes: number;
      mediaKind: string;
    }>,
    private emit: (p: StudioProgress) => void = () => {},
  ) {}
  private progress(p: StudioProgress) {
    const value = { ...p, kind: "production" as const };
    this.live.set(p.id, value);
    this.emit(value);
  }
  cancel(id: string) {
    this.controls.get(id)?.abort();
  }
  async jobs() {
    const stored = await this.catalog.request<StudioProgress[]>("studio", {
      action: "production-operations",
    });
    return stored.map(
      (p) => this.live.get(p.id) || { ...p, kind: "production" as const },
    );
  }
  private async tracked<T>(
    id: string,
    title: string,
    op: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    if (this.controls.has(id))
      throw new Error("یک کار برای همین محتوا در حال انجامه.");
    const controller = new AbortController();
    this.controls.set(id, controller);
    const initial: StudioProgress = {
      id,
      title,
      kind: "production",
      phase: "verifying",
      bytesDone: 0,
      totalBytes: null,
      filesDone: 0,
      filesTotal: null,
      message:
        "اگر کار قطع شد، بستهٔ ناقص موفق اعلام نمی‌شود؛ اصل فایل‌ها تغییر نمی‌کنند.",
    };
    const journal = (state: string, body: StudioProgress) =>
      this.catalog.request("studio", {
        action: "operation-save",
        id,
        kind: "production",
        state,
        body,
      });
    try {
      await journal("pending", initial);
      this.progress(initial);
      const result = await op(controller.signal);
      const done = {
        ...this.live.get(id)!,
        phase: "completed" as const,
        message: undefined,
      };
      await journal("completed", done);
      this.progress(done);
      return result;
    } catch (error) {
      const failed = {
        ...(this.live.get(id) || initial),
        phase: controller.signal.aborted
          ? ("cancelled" as const)
          : ("failed" as const),
        message: String(error),
      };
      await journal(failed.phase, failed).catch(() => {});
      this.progress(failed);
      throw error;
    } finally {
      this.controls.delete(id);
    }
  }
  async get(id: string, version?: number) {
    const doc = await this.catalog.request<Production>("production", {
      action: "get",
      id,
    });
    if (version !== undefined && doc.version !== version)
      throw new Error("محتوا تغییر کرده؛ دوباره بازش کن.");
    return doc;
  }
  /** Stable on-disk location. Titles are cosmetic; changing a title never moves
   * existing outputs or invalidates stored paths. Legacy UUID folders stay valid. */
  private async directory(id: string) {
    if (!/^[a-f0-9-]{36}$/i.test(id)) throw new Error("شناسه معتبر نیست.");
    const doc = await this.get(id);
    await assertNoReparsePath(this.root);
    const root = await realpath(this.root);
    const own = path.join(root, "production");
    await mkdir(own, { recursive: true });
    await assertNoReparsePath(own);
    const entries = await readdir(own, { withFileTypes: true });
    const matches = entries.filter(e => e.name === id || e.name.endsWith("--" + id));
    if (matches.length > 1) throw new Error("پوشهٔ محتوا مبهم است؛ مسیرها را بررسی کن.");
    const name = matches[0]?.name || productionFolderName(doc.input.title, id);
    const dir = path.join(own, name);
    await mkdir(dir, { recursive: true });
    await assertNoReparsePath(dir);
    return dir;
  }
  async ensureWorkspace(id: string) { return this.directory(id); }
  async media(id: string, outputId: string) {
    const doc = await this.get(id);
    const output = doc.outputs.find((o) => o.id === outputId);
    if (!output) throw new Error("خروجی پیدا نشد.");
    const dir = await this.directory(id);
    const relative = path.relative(dir, output.path);
    if (!relative || relative.startsWith("..") || path.isAbsolute(relative))
      throw new Error("مسیر خروجی معتبر نیست.");
    const file = await resolveMediaLocation(dir, relative);
    const st = await lstat(file);
    if (st.size !== output.size)
      throw new Error("خروجی تغییر کرده؛ دوباره واردش کن.");
    return { doc, output, file, root: dir, relative };
  }
  private async copyVerified(
    source: string,
    target: string,
    expected?: string,
    onBytes?: (n: number) => void,
    signal?: AbortSignal,
  ) {
    await assertNoReparsePath(source);
    const before = await lstat(source);
    if (!before.isFile() || before.isSymbolicLink())
      throw new Error("فایل معمولی انتخاب کن.");
    const originalHash = await hash(source, signal);
    if (expected && expected !== originalHash)
      throw new Error("محتوای فایل تغییر کرده.");
    const stream = createReadStream(source);
    let count = 0;
    stream.on("data", (data) => {
      count += data.length;
      onBytes?.(count);
    });
    await pipeline(stream, createWriteStream(target, { flags: "wx" }), {
      signal,
    });
    const after = await lstat(source);
    if (
      before.size !== after.size ||
      before.mtimeMs !== after.mtimeMs ||
      before.ino !== after.ino ||
      (await hash(target, signal)) !== originalHash
    )
      throw new Error("فایل حین کپی تغییر کرد؛ خروجی ثبت نشد.");
    return { sha256: originalHash, size: before.size };
  }
  importOutput(id: string, version: number, source: string) {
    return this.tracked(id, "واردکردن خروجی تدوین", (signal) =>
      this.importOutputFiles(id, version, source, signal),
    );
  }
  private async importOutputFiles(
    id: string,
    version: number,
    source: string,
    signal: AbortSignal,
  ) {
    const doc = await this.get(id, version);
    if (doc.storyApproved !== doc.revision)
      throw new Error("سناریوی این نسخه رو تأیید کن.");
    const extension = path.extname(source).toLowerCase();
    const image = [".png", ".jpg", ".jpeg", ".webp"].includes(extension);
    if (!image && ![".mp4", ".mov", ".mkv", ".m4v"].includes(extension))
      throw new Error("فایل تصویر یا ویدئوی پشتیبانی‌شده انتخاب کن.");
    if (doc.input.format === "post" && !image)
      throw new Error("برای پست تصویری، تصویر نهایی رو انتخاب کن.");
    if (doc.input.format !== "post" && image)
      throw new Error("برای این فرمت، ویدئوی نهایی رو انتخاب کن.");
    const dir = await this.directory(id);
    const outputId = randomUUID();
    const target = path.join(dir, `${outputId}${extension}`);
    const total = (await lstat(source)).size;
    this.progress({
      id,
      kind: "legacy",
      title: "واردکردن خروجی تدوین",
      phase: "copying",
      bytesDone: 0,
      totalBytes: total,
      filesDone: 0,
      filesTotal: 1,
    });
    try {
      const verified = await this.copyVerified(
        source,
        target,
        undefined,
        (n) =>
          this.progress({
            id,
            title: "واردکردن خروجی تدوین",
            phase: "copying",
            bytesDone: n,
            totalBytes: total,
            filesDone: 0,
            filesTotal: 1,
          }),
        signal,
      );
      this.progress({
        id,
        title: "بررسی خروجی تدوین",
        phase: "verifying",
        bytesDone: total,
        totalBytes: total,
        filesDone: 0,
        filesTotal: 1,
      });
      const probe = await probeMediaFile(target, this.tools());
      if (
        !probe.streams.some((s) => s.type === "video") ||
        (!image && !(probe.durationSeconds! > 0))
      )
        throw new Error("خروجی قابل شناسایی نیست.");
      const output: ProductionOutput = {
        id: outputId,
        revision: doc.revision,
        path: target,
        name: path.basename(source),
        ...verified,
        duration: image ? null : probe.durationSeconds,
        kind: image ? "image" : "video",
        importedAt: new Date().toISOString(),
      };
      signal.throwIfAborted();
      const result = await this.catalog.request<Production>("production", {
        action: "attach-output",
        id,
        version,
        output,
      });
      this.progress({
        id,
        title: "خروجی وارد شد",
        phase: "completed",
        bytesDone: total,
        totalBytes: total,
        filesDone: 1,
        filesTotal: 1,
      });
      return result;
    } catch (error) {
      this.progress({
        id,
        title: "واردکردن خروجی",
        phase: "failed",
        bytesDone: 0,
        totalBytes: total,
        filesDone: 0,
        filesTotal: 1,
        message: String(error),
      });
      throw error;
    }
  }
  async frame(id: string, outputId: string, seconds: number) {
    const { output, file } = await this.media(id, outputId);
    if (
      !Number.isFinite(seconds) ||
      seconds < 0 ||
      (output.duration !== null ? seconds >= output.duration : seconds !== 0)
    )
      throw new Error("زمان فریم معتبر نیست.");
    const tools = await getMediaToolsStatus(this.tools());
    if (!tools.ffmpegPath) throw new Error("FFmpeg پیدا نشد.");
    const result = await run(
      tools.ffmpegPath,
      [
        "-v",
        "error",
        ...(output.kind === "video" ? ["-ss", String(seconds)] : []),
        "-i",
        file,
        "-frames:v",
        "1",
        "-vf",
        "scale=1600:1600:force_original_aspect_ratio=decrease",
        "-f",
        "image2pipe",
        "-vcodec",
        "png",
        "pipe:1",
      ],
      {
        encoding: "buffer",
        maxBuffer: 16 * 1024 * 1024,
        timeout: 60000,
        windowsHide: true,
      },
    );
    return `data:image/png;base64,${result.stdout.toString("base64")}`;
  }
  saveCover(id: string, version: number, outputId: string, dataUrl: string) {
    return this.tracked(id, "ذخیرهٔ کاور", (signal) =>
      this.saveCoverFile(id, version, outputId, dataUrl, signal),
    );
  }
  private async saveCoverFile(
    id: string,
    version: number,
    outputId: string,
    dataUrl: string,
    signal: AbortSignal,
  ) {
    const doc = await this.get(id, version);
    if (currentOutput(doc)?.id !== outputId)
      throw new Error("خروجی فعلی رو تأیید کن.");
    if (
      typeof dataUrl !== "string" ||
      dataUrl.length > 12 * 1024 * 1024 ||
      !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(dataUrl)
    )
      throw new Error("تصویر کاور معتبر نیست.");
    const data = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
    if (
      data.length < 24 ||
      data.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" ||
      data.readUInt32BE(16) > 4096 ||
      data.readUInt32BE(20) > 4096
    )
      throw new Error("ابعاد کاور معتبر نیست.");
    const file = path.join(
      await this.directory(id),
      `cover-${randomUUID()}.png`,
    );
    await writeExclusive(file, data);
    await probeMediaFile(file, this.tools());
    signal.throwIfAborted();
    return this.catalog.request<Production>("production", {
      action: "cover",
      id,
      version,
      outputId,
      path: file,
      sha256: await hash(file, signal),
    });
  }
  prepare(id: string, version: number) {
    return this.tracked(id, "آماده‌سازی تدوین", (signal) =>
      this.prepareFiles(id, version, signal),
    );
  }
  private async prepareFiles(id: string, version: number, signal: AbortSignal) {
    const doc = await this.get(id, version);
    const issue = stageIssue(doc, 2);
    if (issue) throw new Error(issue);
    const dir = path.join(await this.directory(id), `handoff-${randomUUID()}`);
    await mkdir(dir);
    const sources = [];
    for (const shot of doc.input.shots) {
      if (shot.sourceKind === "production-output") {
        const source = await this.media(shot.folderId, shot.assetId);
        const checksum = await hash(source.file, signal);
        if (checksum !== source.output.sha256 || source.output.kind !== "video")
          throw new Error("خروجی مبنای ریلز تغییر کرده.");
        const probe = await probeMediaFile(source.file, this.tools());
        sources.push({...shot,path:source.file,sha256:checksum,kind:"video",probe,analysis:null});
        continue;
      }
      const loc = await this.locate(shot.folderId, shot.assetId);
      const file = await resolveMediaLocation(loc.root, loc.relativePath);
      const before = await lstat(file);
      const checksum = await hash(file, signal);
      const after = await lstat(file);
      if (
        checksum !== loc.sha256 ||
        before.size !== loc.sizeBytes ||
        before.mtimeMs !== after.mtimeMs ||
        before.size !== after.size
      )
        throw new Error("رسانه تغییر کرده؛ کتابخانه رو دوباره بررسی کن.");
      const probe = await probeMediaFile(file, this.tools());
      if (
        loc.mediaKind === "video" &&
        probe.durationSeconds !== null &&
        shot.outSeconds > probe.durationSeconds + 0.04
      )
        throw new Error("بازهٔ فیلم تغییر کرده.");
      const analysis = await this.catalog.request<import('../shared/analysis').MediaAnalysis | null>('studio', {action:'analysis-get',assetId:shot.assetId});
      sources.push({
        ...shot,
        path: file,
        sha256: checksum,
        kind: loc.mediaKind,
        probe,
        analysis: analysis?.sourceHash === checksum ? {
          createdAt: analysis.createdAt, sourceHash: analysis.sourceHash,
          coverage: 'sampled-frames-not-full-viewing', model: analysis.model,
          cuts: analysis.cuts.filter(t=>t>=shot.inSeconds&&t<=shot.outSeconds),
          samples: analysis.samples.filter(s=>s.seconds>=shot.inSeconds&&s.seconds<=shot.outSeconds).map(({seconds,description,tags})=>({seconds,description,suggestedTags:tags})),
          captions: analysis.transcript ? {timebase:'full-source-seconds',reviewState:'imported-not-verified',srt:analysis.transcript}:null,
        } : null,
      });
    }
    await writeExclusive(
      path.join(dir, "edit-plan.json"),
      JSON.stringify(
        {
          schemaVersion: 2,
          production: doc,
          sources,
          directorJob: buildDirectorJob(doc, dir),
        },
        null,
        2,
      ),
    );
    const q = (s: string) =>
      '"' +
      s
        .replace(/\\/g, "/")
        .replace(/"/g, '\\"')
        .replace(
          /[\u0000-\u001f\u007f]/g,
          (c) => "\\" + c.charCodeAt(0).toString().padStart(3, "0"),
        ) +
      '"';
    const script =
      `-- Cutora: reviewed local handoff. Run in Resolve Console (Lua). Originals stay read-only.\nlocal pm=resolve:GetProjectManager()\nlocal p=pm:CreateProject(${q("Cutora - " + doc.input.title.slice(0, 60) + " - " + randomUUID().slice(0, 8))})\nassert(p,'Could not create new project')\nassert(p:SetSettings({timelineResolutionWidth='${doc.input.format === "youtube" ? "1920" : "1080"}',timelineResolutionHeight='${doc.input.format === "youtube" ? "1080" : "1920"}',timelineFrameRate='30'}))\nlocal pool=p:GetMediaPool()\nlocal tl=pool:CreateEmptyTimeline('Cutora edit revision ${doc.revision}')\nassert(tl);p:SetCurrentTimeline(tl)\n` +
      sources
        .map(
          (s) =>
            `do\n local items=pool:ImportMedia({${q(s.path)}});assert(items and #items>0,'Media unavailable')\n local fps=${s.kind === "image" ? "30" : "tonumber(items[1]:GetClipProperty('FPS'))"};assert(fps and fps>0,'Unknown source frame rate')\n local clips=pool:AppendToTimeline({{mediaPoolItem=items[1],startFrame=math.floor(${s.kind === "image" ? 0 : s.inSeconds}*fps+0.5),endFrame=math.floor(${s.kind === "image" ? s.outSeconds - s.inSeconds : s.outSeconds}*fps+0.5)-1}});assert(clips and #clips>0,'Append failed')\n clips[1]:AddMarker(0,'Purple',${q(s.role || s.name)},${q(doc.input.style)},1,'')\nend\n`,
        )
        .join("") +
      `assert(pm:SaveProject())\nresolve:OpenPage('edit')\nprint('Cutora: real rough cut created. Follow production-guide.md for sound, captions, color and effects.')\n`;
    if (doc.input.format !== "post")
      await writeExclusive(path.join(dir, "build-in-resolve.lua"), script);
    await writeExclusive(
      path.join(dir, "director-job.json"),
      JSON.stringify(buildDirectorJob(doc, dir), null, 2),
    );
    await writeExclusive(
      path.join(dir, "DIRECTOR_REQUEST.md"),
      directorRequestMarkdown(doc, dir),
    );
    await writeExclusive(
      path.join(dir, "production-guide.md"),
      `# ${doc.input.title}\n\n${doc.input.story}\n\nشروع: ${doc.input.hook}\nپایان: ${doc.input.cta}\n\nسبک: ${doc.input.style}\nحرکت: ${doc.input.motion}\nصدا: ${doc.input.sound}\nزیرنویس درخواست‌شده: ${doc.input.subtitles}\n\nاین بسته تحویل واقعی است؛ خودکار به داوینچی وصل نمی‌شود. فایل Lua را در Console داخل Resolve با dofile و مسیر همین فایل اجرا کن. هر اجرا یک پروژهٔ تازه می‌سازد؛ روی پروژهٔ قبلی نمی‌نویسد. شات‌ها وارد می‌شوند و برش اولیه/marker ساخته می‌شود؛ تنظیم قاب عمودی، صدای نهایی، موشن و زیرنویس واقعی باید در Resolve تکمیل و بررسی شوند. برای پست تصویری، تصویر نهایی را بساز و در کاتورا وارد کن. اصل فیلم‌ها داخل بسته کپی نشده‌اند و باید آنلاین بمانند.\n`,
    );
    await writeExclusive(
      path.join(dir, "COMPLETE.json"),
      JSON.stringify({
        revision: doc.revision,
        createdAt: new Date().toISOString(),
      }),
    );
    signal.throwIfAborted();
    return this.catalog.request<Production>("production", {
      action: "handoff",
      id,
      version,
      path: dir,
      directorProtocol: 1,
    });
  }
  export(id: string, version: number) {
    return this.tracked(id, "بستهٔ انتشار", (signal) =>
      this.exportFiles(id, version, signal),
    );
  }
  async directorPrompt(id: string, version: number) {
    const doc = await this.get(id, version);
    const issue = stageIssue(doc, 2);
    if (issue) throw new Error(issue);
    if (
      !doc.handoff ||
      doc.handoff.revision !== doc.revision ||
      doc.handoff.directorProtocol !== 1
    )
      throw new Error("اول بستهٔ همین نسخه رو بساز.");
    const own = await this.directory(id);
    const relative = path.relative(
      own,
      path.join(doc.handoff.path, "director-job.json"),
    );
    const file = await resolveMediaLocation(own, relative);
    const job = JSON.parse(await readFile(file, "utf8"));
    if (
      job.kind !== "cutora-director-job" ||
      job.productionId !== id ||
      job.editorialRevision !== doc.revision ||
      job.storyApprovalRevision !== doc.revision
    )
      throw new Error("این بسته مربوط به سناریوی فعلی نیست؛ دوباره بسازش.");
    const request = await resolveMediaLocation(
      own,
      path.relative(own, path.join(doc.handoff.path, "DIRECTOR_REQUEST.md")),
    );
    return directorClipboardPrompt(request);
  }
  private async exportFiles(id: string, version: number, signal: AbortSignal) {
    const doc = await this.get(id, version);
    const issue = stageIssue(doc, 4);
    if (issue) throw new Error(issue);
    const { file, output } = await this.media(id, currentOutput(doc)!.id);
    const dir = path.join(await this.directory(id), `publish-${randomUUID()}`);
    await mkdir(dir);
    const total = output.size;
    this.progress({
      id,
      title: "بستهٔ آمادهٔ انتشار",
      phase: "copying",
      bytesDone: 0,
      totalBytes: total,
      filesDone: 0,
      filesTotal: 2,
    });
    try {
      await this.copyVerified(
        file,
        path.join(dir, `media${path.extname(file)}`),
        output.sha256,
        (n) =>
          this.progress({
            id,
            title: "بستهٔ آمادهٔ انتشار",
            phase: "copying",
            bytesDone: n,
            totalBytes: total,
            filesDone: 0,
            filesTotal: 2,
          }),
        signal,
      );
      const coverDir = await this.directory(id);
      const relative = path.relative(coverDir, doc.cover!.path);
      const cover = await resolveMediaLocation(coverDir, relative);
      await this.copyVerified(
        cover,
        path.join(dir, "cover.png"),
        doc.cover!.sha256,
        undefined,
        signal,
      );
      await writeExclusive(
        path.join(dir, "caption.txt"),
        doc.input.caption + "\n\n" + doc.input.hashtags,
      );
      await writeExclusive(path.join(dir, "title.txt"), doc.input.title);
      signal.throwIfAborted();
      const fresh = await this.get(id, version);
      await writeExclusive(
        path.join(dir, "COMPLETE.json"),
        JSON.stringify(
          {
            product: "Cutora",
            productionId: id,
            packageVersion: fresh.packageVersion,
            outputHash: output.sha256,
            coverHash: doc.cover!.sha256,
            format: doc.input.format,
            channel: doc.input.channel,
            exportedAt: new Date().toISOString(),
          },
          null,
          2,
        ),
      );
      this.progress({
        id,
        title: "بسته آماده شد",
        phase: "completed",
        bytesDone: total,
        totalBytes: total,
        filesDone: 2,
        filesTotal: 2,
      });
      return dir;
    } catch (error) {
      this.progress({
        id,
        title: "بسته کامل نشد",
        phase: "failed",
        bytesDone: 0,
        totalBytes: total,
        filesDone: 0,
        filesTotal: 2,
        message: String(error),
      });
      throw error;
    }
  }
  async calendarFile(id:string, version:number) {
    const doc=await this.get(id,version);
    const contents=productionCalendarFile(doc);
    const file=path.join(await this.directory(id),`release-${randomUUID()}.ics`);
    await writeExclusive(file,contents);
    return file;
  }
  async reveal(id: string) {
    return this.directory((await this.get(id)).id);
  }
}
