import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Film, Plus, Search, Trash2 } from "lucide-react";
import type { FolderLibrary, FolderMedia } from "../../shared/studio";
import { productionFormats } from "../../shared/production";
import {
  Field,
  formatNames,
  formatRatio,
  type EditorProps,
  secondsLabel,
  useCopy,
} from "./common";
import { MediaThumb } from "../studio/Primitives";

export function BriefEditor({ input, change, busy }: EditorProps) {
  const t = useCopy();
  const [folders, setFolders] = useState<FolderLibrary[]>([]);
  const [folder, setFolder] = useState("");
  const [search, setSearch] = useState("");
  const [tag, setTag] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [media, setMedia] = useState<FolderMedia[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<FolderMedia | null>(null);
  const [url, setUrl] = useState("");
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(5);
  const [error, setError] = useState("");
  const player = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    Promise.all([
      window.cutora.listFolders(),
      window.cutora.listLibraryLabels(),
    ])
      .then(([f, l]) => {
        setFolders(f);
        setTags(l.map((x) => x.name));
      })
      .catch((e) => setError(String(e)));
  }, []);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      window.cutora
        .listFolderMedia({
          folderId: folder || undefined,
          search,
          tag: tag || undefined,
          offset,
          limit: 18,
        })
        .then((page) => {
          if (active) {
            setMedia(
              page.items.filter((a) =>
                ["video", "image"].includes(a.mediaKind),
              ),
            );
            setTotal(page.total);
          }
        })
        .catch((e) => active && setError(String(e)));
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [folder, search, tag, offset]);
  useEffect(() => {
    setUrl("");
    if (!selected) return;
    let active = true;
    let token = "";
    window.cutora
      .folderPlayback(selected.folderId, selected.assetId)
      .then((p) => {
        token = p.token;
        if (active) setUrl(p.url);
        else void window.cutora.releaseMediaPlayback(token);
      })
      .catch((e) => active && setError(String(e)));
    return () => {
      active = false;
      if (token) void window.cutora.releaseMediaPlayback(token);
    };
  }, [selected?.assetId, selected?.folderId]);
  const choose = (asset: FolderMedia) => {
    setSelected(asset);
    setStart(0);
    setEnd(Math.min(asset.duration || 5, 5));
    setError("");
  };
  const set = (key: keyof typeof input, value: unknown) =>
    change({ ...input, [key]: value });
  const add = () => {
    if (!selected) return;
    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      end <= start ||
      (selected.duration !== null && end > selected.duration)
    ) {
      setError(t("بازهٔ معتبر انتخاب کن.", "Choose a valid range."));
      return;
    }
    set("shots", [
      ...input.shots,
      {
        id: crypto.randomUUID(),
        assetId: selected.assetId,
        folderId: selected.folderId,
        name: selected.fileName,
        inSeconds: start,
        outSeconds: end,
        role: "",
      },
    ]);
  };
  return (
    <div className="p-brief-grid">
      <section className="p-panel">
        <Field label={t("عنوان کاری", "Working title")}>
          <input
            maxLength={160}
            value={input.title}
            onChange={(e) => set("title", e.target.value)}
          />
        </Field>
        <Field label={t("پروژه / پیج یا کانال", "Project / page or channel")}>
          <input
            maxLength={120}
            value={input.channel}
            onChange={(e) => set("channel", e.target.value)}
            placeholder={t("مثلاً آشپزی من", "e.g. My kitchen")}
          />
        </Field>
        <Field label={t("فرمت محتوا", "Content format")}>
          <select
            value={input.format}
            onChange={(e) => set("format", e.target.value)}
          >
            {productionFormats.map((f) => (
              <option key={f} value={f}>
                {t(...formatNames[f])} · {formatRatio[f]}
              </option>
            ))}
          </select>
        </Field>
        <div className="p-two">
          <Field label={t("مدت هدف (ثانیه)", "Target duration (s)")}>
            <input
              type="number"
              min={1}
              max={14400}
              value={input.targetSeconds}
              onChange={(e) => set("targetSeconds", Number(e.target.value))}
            />
          </Field>
          <Field label={t("لحن محتوا", "Tone")}>
            <input
              maxLength={120}
              value={input.tone}
              onChange={(e) => set("tone", e.target.value)}
            />
          </Field>
        </div>
        <Field label={t("برای چه کسانی؟", "Audience")}>
          <input
            maxLength={500}
            value={input.audience}
            onChange={(e) => set("audience", e.target.value)}
          />
        </Field>
        <Field label={t("هدف این محتوا", "What should this content achieve?")}>
          <textarea
            maxLength={1000}
            rows={3}
            value={input.goal}
            onChange={(e) => set("goal", e.target.value)}
            placeholder={t(
              "مخاطب چی ببینه یا یاد بگیره؟",
              "What should viewers see or learn?",
            )}
          />
        </Field>
        <p className="p-hint">
          {t(
            "فایل‌های اصلی دست‌نخورده می‌مونن. هر انتخاب فقط یک بازه از رسانه است.",
            "Originals stay untouched. Each selection references a media range.",
          )}
        </p>
      </section>
      <section className="p-panel">
        <h2>
          {t("کدوم لحظه‌ها رو بیاریم؟", "Which moments should we include?")}
        </h2>
        <div className="p-filters">
          <select
            aria-label={t("کتابخانه", "Library")}
            value={folder}
            onChange={(e) => {
              setFolder(e.target.value);
              setOffset(0);
            }}
          >
            <option value="">{t("همهٔ کتابخانه‌ها", "All libraries")}</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          <select
            aria-label={t("تگ", "Tag")}
            value={tag}
            onChange={(e) => {
              setTag(e.target.value);
              setOffset(0);
            }}
          >
            <option value="">{t("همهٔ تگ‌ها", "All tags")}</option>
            {tags.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <label className="p-inline-search">
            <Search size={16} />
            <input
              aria-label={t("جست‌وجوی رسانه", "Search media")}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setOffset(0);
              }}
            />
          </label>
        </div>
        <div className="p-media-grid">
          {media.map((a) => (
            <button
              className={`p-media-card ${selected?.assetId === a.assetId ? "selected" : ""}`}
              key={`${a.folderId}:${a.assetId}`}
              onClick={() => choose(a)}
            >
              <MediaThumb asset={a} />
              <strong>{a.fileName}</strong>
              <small>{a.folderName}</small>
            </button>
          ))}
        </div>
        {!media.length && (
          <p className="p-empty">
            <Film />
            {t(
              "فیلم یا تصویری پیدا نشد؛ پوشه‌ات رو از کتابخانه‌ها معرفی کن.",
              "No media found. Add a folder in Libraries.",
            )}
          </p>
        )}
        <div className="p-pager">
          <button
            disabled={offset === 0}
            onClick={() => setOffset(Math.max(0, offset - 18))}
          >
            {t("قبلی", "Previous")}
          </button>
          <span>
            {Math.min(offset + 1, total)}–{Math.min(offset + 18, total)} /{" "}
            {total}
          </span>
          <button
            disabled={offset + 18 >= total}
            onClick={() => setOffset(offset + 18)}
          >
            {t("بعدی", "Next")}
          </button>
        </div>
        {selected && (
          <div className="p-trimmer">
            {url &&
              (selected.mediaKind === "image" ? (
                <img className="p-preview" src={url} alt={selected.fileName} />
              ) : (
                <video
                  className="p-preview"
                  ref={player}
                  controls
                  src={url}
                  onLoadedMetadata={() => {
                    const duration = player.current?.duration;
                    if (duration && Number.isFinite(duration))
                      setEnd(Math.min(duration, 5));
                  }}
                />
              ))}
            <div>
              <h3>{t("انتخاب بازه از این ویدئو", "Choose a range")}</h3>
              <div className="p-two">
                <Field label={t("از ثانیه", "From second")}>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    value={start}
                    onChange={(e) => setStart(Number(e.target.value))}
                  />
                </Field>
                <Field label={t("تا ثانیه", "To second")}>
                  <input
                    type="number"
                    min={0.01}
                    step={0.01}
                    value={end}
                    onChange={(e) => setEnd(Number(e.target.value))}
                  />
                </Field>
              </div>
              <button
                className="s-button"
                onClick={() => {
                  if (player.current) {
                    setStart(Number(player.current.currentTime.toFixed(2)));
                  }
                }}
              >
                {t("شروع از همین لحظه", "Start at playhead")}
              </button>
              <button
                className="s-button s-primary"
                disabled={busy || input.shots.length >= 200}
                onClick={add}
              >
                <Plus size={17} />
                {t("افزودن این تکه", "Add this selection")}
              </button>
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="p-error">
            {error}
          </p>
        )}
      </section>
      <section className="p-panel p-span">
        <h3>
          {input.shots.length}{" "}
          {t(
            "تکه انتخاب شده؛ ترتیب با دکمه‌ها قابل تغییره",
            "selections · use arrows to reorder",
          )}
        </h3>
        <div className="p-shot-list">
          {input.shots.map((shot, i) => (
            <div className="p-shot-row" key={shot.id}>
              <span>{i + 1}</span>
              <strong>{shot.name}</strong>
              <span dir="ltr">
                {secondsLabel(shot.inSeconds)} → {secondsLabel(shot.outSeconds)}
              </span>
              <button
                aria-label={t("بالا", "Move up")}
                disabled={i === 0}
                onClick={() => {
                  const shots = [...input.shots];
                  [shots[i - 1], shots[i]] = [shots[i], shots[i - 1]];
                  set("shots", shots);
                }}
              >
                <ArrowUp size={16} />
              </button>
              <button
                aria-label={t("پایین", "Move down")}
                disabled={i === input.shots.length - 1}
                onClick={() => {
                  const shots = [...input.shots];
                  [shots[i + 1], shots[i]] = [shots[i], shots[i + 1]];
                  set("shots", shots);
                }}
              >
                <ArrowDown size={16} />
              </button>
              <button
                aria-label={t("برداشتن انتخاب", "Remove selection")}
                onClick={() =>
                  set(
                    "shots",
                    input.shots.filter((s) => s.id !== shot.id),
                  )
                }
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
