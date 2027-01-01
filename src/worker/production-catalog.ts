import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import {
  coverCurrent,
  coverSignature,
  currentOutput,
  emptyProductionInput,
  productionFormats,
  scheduleInstant,
  stageIssue,
  validateProductionInput,
  type Production,
  type ProductionFormat,
  type ProductionOutput,
} from "../shared/production";

export function initializeProduction(db: Database.Database) {
  db.exec(`CREATE TABLE IF NOT EXISTS production_documents(id TEXT PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL,updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS production_history(production_id TEXT NOT NULL,version INTEGER NOT NULL,revision INTEGER NOT NULL,body TEXT NOT NULL,saved_at TEXT NOT NULL,PRIMARY KEY(production_id,version));
    INSERT OR IGNORE INTO schema_migrations(version,applied_at) VALUES(10,datetime('now'));`);
}
export function productionCommand(
  db: Database.Database,
  p: Record<string, unknown>,
): unknown {
  if (p.action === "list")
    return db
      .prepare("SELECT body FROM production_documents ORDER BY updated_at DESC")
      .all()
      .map((r) => JSON.parse((r as { body: string }).body));
  if (p.action === "create") {
    if (!productionFormats.includes(p.format as ProductionFormat))
      throw new Error("فرمت معتبر نیست.");
    const now = new Date().toISOString();
    const doc: Production = {
      id: randomUUID(),
      version: 1,
      revision: 1,
      packageVersion: 1,
      createdAt: now,
      updatedAt: now,
      input: emptyProductionInput(p.format as ProductionFormat),
      storyApproved: null,
      outputApproved: null,
      packageApproved: null,
      outputs: [],
      cover: null,
      notes: [],
      schedule: null,
      handoff: null,
    };
    if (p.sourceId !== undefined) {
      if (
        typeof p.sourceId !== "string" ||
        !/^[a-f0-9-]{36}$/i.test(p.sourceId)
      )
        throw new Error("محتوای مبنا معتبر نیست.");
      const source = db
        .prepare("SELECT body FROM production_documents WHERE id=?")
        .get(p.sourceId) as { body: string } | undefined;
      if (!source) throw new Error("محتوای مبنا پیدا نشد.");
      const previous = JSON.parse(source.body) as Production;
      doc.input = {
        ...previous.input,
        format: doc.input.format,
        coverRatio: doc.input.coverRatio,
        title: previous.input.title.slice(0, 150) + " — " + doc.input.format,
      };
    }
    db.prepare("INSERT INTO production_documents VALUES(?,?,?,?)").run(
      doc.id,
      doc.version,
      JSON.stringify(doc),
      now,
    );
    return doc;
  }
  if (typeof p.id !== "string" || !/^[a-f0-9-]{36}$/i.test(p.id))
    throw new Error("شناسهٔ محتوا معتبر نیست.");
  return db.transaction(() => {
    const row = db
      .prepare("SELECT body FROM production_documents WHERE id=?")
      .get(p.id) as { body: string } | undefined;
    if (!row) throw new Error("محتوا پیدا نشد.");
    const doc = JSON.parse(row.body) as Production;
    if (p.action === "get") return doc;
    if (p.action === "create-reels") {
      if (p.version !== doc.version) throw new Error("نسخهٔ محتوا تغییر کرده.");
      const output = currentOutput(doc);
      if (!output || output.kind !== "video" || !output.duration || output.duration < 3)
        throw new Error("اول یک خروجی ویدئویی حداقل سه‌ثانیه‌ای رو تأیید کن.");
      const duration = output.duration;
      const angles = [
        ["شروع جذاب", "از جذاب‌ترین لحظه شروع کن؛ وعده را با تصویر واقعی نشان بده."],
        ["نکتهٔ آموزشی", "یک نکتهٔ قابل مشاهده را توضیح بده؛ متن را با تصویر تطبیق بده."],
        ["نتیجه", "نتیجه را نشان بده و با یک دعوت کوتاه تمام کن."]
      ];
      return angles.map(([title,story], index) => {
        const draft = productionCommand(db,{action:"create",format:"reel"}) as Production;
        const start = Math.min(duration - 1, index * duration / 3);
        const end = Math.min(duration, start + Math.min(15, duration / 3));
        return productionCommand(db,{action:"save",id:draft.id,version:draft.version,input:{
          ...draft.input, title:(doc.input.title.slice(0,120)+" · "+title),channel:doc.input.channel,
          goal:doc.input.goal, audience:doc.input.audience, tone:doc.input.tone, story, hook:title,
          targetSeconds:Math.max(1,end-start),
          shots:[{id:randomUUID(),sourceKind:"production-output",folderId:doc.id,assetId:output.id,
            name:output.name,inSeconds:start,outSeconds:end,role:title}]
        }});
      });
    }
    if (p.action === "history") return db.prepare(
      "SELECT version,revision,saved_at AS savedAt FROM production_history WHERE production_id=? ORDER BY version DESC"
    ).all(doc.id);
    if (p.action === "restore") {
      if (p.version !== doc.version || !Number.isSafeInteger(p.restoreVersion))
        throw new Error("نسخهٔ محتوا تغییر کرده؛ تاریخچه رو دوباره باز کن.");
      const snapshot = db.prepare("SELECT body FROM production_history WHERE production_id=? AND version=?")
        .get(doc.id, Number(p.restoreVersion)) as {body:string} | undefined;
      if (!snapshot) throw new Error("نسخهٔ قبلی پیدا نشد.");
      // Restore as a new revision; never resurrect approvals or overwrite media.
      return productionCommand(db, {action:"save", id:doc.id, version:doc.version,
        input:(JSON.parse(snapshot.body) as Production).input});
    }
    if (p.version !== doc.version)
      throw new Error("نسخهٔ جدیدتری ذخیره شده؛ صفحه رو دوباره باز کن.");
    if (p.action === "save") {
      const input = validateProductionInput(p.input);
      for (const shot of input.shots) {
        if (shot.sourceKind === "production-output") {
          const parent = db.prepare("SELECT body FROM production_documents WHERE id=?").get(shot.folderId) as {body:string}|undefined;
          const output = parent && (JSON.parse(parent.body) as Production).outputs.find(o=>o.id===shot.assetId);
          if (!output || output.kind!=="video" || !output.duration || shot.outSeconds>output.duration+0.04 || shot.folderId===doc.id)
            throw new Error("خروجی مبنای ریلز معتبر نیست.");
          continue;
        }
        const media = db
          .prepare(
            "SELECT f.duration,a.media_kind AS kind FROM studio_files f JOIN assets a ON a.asset_id=f.asset_id WHERE f.asset_id=? AND f.folder_id=?",
          )
          .get(shot.assetId, shot.folderId) as
          { duration: number | null; kind: string } | undefined;
        if (!media || !["video", "image"].includes(media.kind))
          throw new Error("رسانهٔ انتخابی در کتابخانه پیدا نشد.");
        if (
          media.kind === "video" &&
          media.duration !== null &&
          shot.outSeconds > media.duration + 0.04
        )
          throw new Error("پایان تکه از مدت فیلم بیشتر است.");
      }
      const editorial = (i: Production["input"]) =>
        JSON.stringify([
          i.title,
          i.channel,
          i.format,
          i.goal,
          i.audience,
          i.tone,
          i.targetSeconds,
          i.story,
          i.hook,
          i.cta,
          i.style,
          i.referenceStyle ?? null,
          i.motion,
          i.sound,
          i.subtitles,
          i.shots,
        ]);
      const packaging = (i: Production["input"]) =>
        JSON.stringify([
          i.caption,
          i.hashtags,
          i.coverTitle,
          i.coverColor,
          i.coverRatio,
          i.coverLayout,
          i.coverFrameSeconds,
        ]);
      if (JSON.stringify(input) !== JSON.stringify(doc.input)) {
        db.prepare("INSERT OR IGNORE INTO production_history VALUES(?,?,?,?,?)")
          .run(doc.id, doc.version, doc.revision, JSON.stringify(doc), new Date().toISOString());
      }
      if (editorial(input) !== editorial(doc.input)) {
        doc.revision++;
        doc.storyApproved = null;
        doc.outputApproved = null;
        doc.packageApproved = null;
        doc.schedule = null;
        doc.packageVersion++;
      } else if (packaging(input) !== packaging(doc.input)) {
        doc.packageVersion++;
        doc.packageApproved = null;
        doc.schedule = null;
      }
      doc.input = input;
    } else if (p.action === "approve-story") {
      const issue = stageIssue(doc, 1);
      if (issue) throw new Error(issue);
      doc.storyApproved = doc.revision;
    } else if (p.action === "attach-output") {
      if (doc.storyApproved !== doc.revision)
        throw new Error("اول سناریوی فعلی رو تأیید کن.");
      const output = p.output as ProductionOutput;
      if (
        !output ||
        output.revision !== doc.revision ||
        !/^[a-f0-9]{64}$/.test(output.sha256)
      )
        throw new Error("خروجی معتبر نیست.");
      doc.outputs.unshift(output);
      doc.outputApproved = null;
      doc.packageApproved = null;
      doc.schedule = null;
      doc.packageVersion++;
    } else if (p.action === "approve-output") {
      const output = doc.outputs.find(
        (o) => o.id === p.outputId && o.revision === doc.revision,
      );
      if (!output || doc.storyApproved !== doc.revision)
        throw new Error("خروجی این نسخه پیدا نشد.");
      if (doc.outputApproved !== output.id) {
        doc.packageVersion++;
        doc.packageApproved = null;
        doc.schedule = null;
      }
      doc.outputApproved = output.id;
    } else if (p.action === "cover") {
      if (!currentOutput(doc) || p.outputId !== currentOutput(doc)?.id)
        throw new Error("کاور باید از خروجی تأییدشده ساخته بشه.");
      if (typeof p.path !== "string" || typeof p.sha256 !== "string")
        throw new Error("کاور معتبر نیست.");
      doc.cover = {
        path: p.path,
        sha256: p.sha256,
        sourceOutputId: String(p.outputId),
        signature: coverSignature(doc.input),
      };
      doc.packageVersion++;
      doc.packageApproved = null;
      doc.schedule = null;
    } else if (p.action === "approve-package") {
      const issue = stageIssue(doc, 3);
      if (issue) throw new Error(issue);
      if (
        !doc.input.caption.trim() ||
        !doc.input.coverTitle.trim() ||
        !coverCurrent(doc)
      )
        throw new Error("کپشن و کاور فعلی رو کامل و ذخیره کن.");
      doc.packageApproved = doc.packageVersion;
    } else if (p.action === "schedule") {
      const issue = stageIssue(doc, 4);
      if (issue) throw new Error(issue);
      if (
        typeof p.date !== "string" ||
        typeof p.time !== "string" ||
        typeof p.timezone !== "string"
      )
        throw new Error("زمان انتشار معتبر نیست.");
      const at = scheduleInstant(p.date, p.time, p.timezone);
      if (Date.parse(at) <= Date.now())
        throw new Error("زمان آینده انتخاب کن.");
      doc.schedule = {
        at,
        timezone: p.timezone,
        localDate: p.date,
        localTime: p.time,
        packageVersion: doc.packageVersion,
        notifiedAt: null,
      };
    } else if (p.action === "unschedule") doc.schedule = null;
    else if (p.action === "notify") {
      if (
        !doc.schedule ||
        doc.schedule.notifiedAt ||
        doc.schedule.packageVersion !== doc.packageVersion ||
        Date.parse(doc.schedule.at) > Date.now()
      )
        return doc;
      doc.schedule.notifiedAt = new Date().toISOString();
    } else if (p.action === "note") {
      if (
        typeof p.text !== "string" ||
        !p.text.trim() ||
        p.text.length > 2000 ||
        typeof p.seconds !== "number" ||
        !Number.isFinite(p.seconds) ||
        p.seconds < 0
      )
        throw new Error("متن یا زمان یادداشت معتبر نیست.");
      const out = doc.outputs.find((o) => o.id === p.outputId);
      if (!out || (out.duration !== null && p.seconds > out.duration))
        throw new Error("نسخه یا زمان خروجی معتبر نیست.");
      if (doc.notes.length >= 1000)
        throw new Error("تعداد یادداشت‌ها به سقف رسیده.");
      doc.notes.push({
        id: randomUUID(),
        outputId: out.id,
        seconds: p.seconds,
        text: p.text.trim(),
        createdAt: new Date().toISOString(),
      });
    } else if (p.action === "handoff") {
      if (doc.storyApproved !== doc.revision || typeof p.path !== "string")
        throw new Error("سناریوی فعلی رو تأیید کن.");
      doc.handoff = {
        path: p.path,
        revision: doc.revision,
        ...(p.directorProtocol === 1 ? { directorProtocol: 1 as const } : {}),
      };
    } else throw new Error("عملیات محتوا شناخته نشد.");
    doc.version++;
    doc.updatedAt = new Date().toISOString();
    db.prepare(
      "UPDATE production_documents SET version=?,body=?,updated_at=? WHERE id=?",
    ).run(doc.version, JSON.stringify(doc), doc.updatedAt, doc.id);
    return doc;
  })();
}
