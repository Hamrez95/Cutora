import { useEffect, useState } from "react";
import { Check, ImagePlus, Sparkles } from "lucide-react";
import {
  currentOutput,
  coverCurrent,
  coverSignature,
  type Production,
} from "../../shared/production";
import { renderCover } from "./cover-render";
import { Field, formatNames, type EditorProps, useCopy } from "./common";

export function Packaging({
  doc,
  input,
  change,
  busy,
  perform,
  approve,
}: {
  doc: Production;
  perform: (
    op: (latest: Production) => Promise<Production | null | void>,
  ) => Promise<void>;
  approve: () => Promise<void>;
} & EditorProps) {
  const t = useCopy();
  const output = currentOutput(doc);
  const [frame, setFrame] = useState("");
  const seconds = input.coverFrameSeconds;
  const [loadedAt, setLoadedAt] = useState<number | null>(null);
  const [renderedKey, setRenderedKey] = useState("");
  const [error, setError] = useState("");
  const [guides, setGuides] = useState(true);
  const [preview, setPreview] = useState("");
  const [coverOptions, setCoverOptions] = useState<Record<string, string>>({});
  const [rendering, setRendering] = useState(false);
  const ratio = input.coverRatio;
  const previewKey = coverSignature(input) + "|" + loadedAt;
  const set = (key: keyof typeof input, value: unknown) =>
    change({ ...input, [key]: value });
  useEffect(() => {
    if (!output) return;
    let active = true;
    window.cutora
      .productionFrame(doc.id, output.id, doc.input.coverFrameSeconds)
      .then((v) => {
        if (active) {
          setFrame(v);
          setLoadedAt(doc.input.coverFrameSeconds);
        }
      })
      .catch((e) => active && setError(String(e)));
    return () => {
      active = false;
    };
  }, [doc.id, output?.id, doc.input.coverFrameSeconds]);
  useEffect(() => {
    let active = true;
    if (!frame) return;
    setRendering(true);
    setError("");
    const layouts = ["ribbons", "minimal", "bold"] as const;
    void Promise.all(
      layouts.map(
        async (layout) =>
          [
            layout,
            await renderCover(
              frame,
              { ...input, coverLayout: layout },
              document.documentElement.dir === "rtl" ? "rtl" : "ltr",
            ),
          ] as const,
      ),
    )
      .then((values) => {
        if (active) {
          const options = Object.fromEntries(values);
          setCoverOptions(options);
          setPreview(options[input.coverLayout]);
          setRenderedKey(previewKey);
        }
      })
      .catch((e) => active && setError(String(e)))
      .finally(() => active && setRendering(false));
    return () => {
      active = false;
    };
  }, [
    frame,
    input.coverTitle,
    input.coverColor,
    input.coverLayout,
    ratio,
    loadedAt,
  ]);
  const suggest = (mode: number) => {
    const intro = [
      t("یه تجربهٔ تازه برای شما ✨", "A fresh experience for you ✨"),
      t("این لحظه رو ببین!", "Take a look at this moment!"),
      t("امروز دربارهٔ این موضوع صحبت می‌کنیم:", "Today we are exploring:"),
    ][mode];
    set("caption", [intro, input.goal, input.cta].filter(Boolean).join("\n\n"));
  };
  return (
    <div className="p-packaging">
      <section className="p-panel">
        <h2>{t("مشخصات انتشار", "Publication details")}</h2>
        <span className="p-badge">
          {t(...formatNames[input.format])} · {input.channel}
        </span>
        <Field label={t("عنوان محتوا", "Content title")}>
          <input
            value={input.title}
            disabled
            title={t(
              "عنوان را در مرحلهٔ ایده تغییر بده",
              "Edit this in the idea step",
            )}
          />
        </Field>
        <Field
          label={t(
            input.format === "youtube" ? "توضیحات یوتیوب" : "کپشن",
            input.format === "youtube" ? "YouTube description" : "Caption",
          )}
        >
          <textarea
            rows={8}
            maxLength={12000}
            value={input.caption}
            onChange={(e) => set("caption", e.target.value)}
          />
        </Field>
        <div className="p-caption-options">
          {[
            t("خودمونی", "Friendly"),
            t("کوتاه", "Short"),
            t("توضیحی", "Informative"),
          ].map((x, i) => (
            <button key={x} onClick={() => suggest(i)}>
              <Sparkles size={14} />
              {x}
            </button>
          ))}
        </div>
        <p className="p-hint">
          {t(
            "پیشنهادهای متنی محلی؛ قبل از تأیید، متن رو متناسب با خروجی اصلاح کن.",
            "Local text suggestions. Adapt them to the finished content before approval.",
          )}
        </p>
        <Field label={t("هشتگ‌ها", "Hashtags")}>
          <textarea
            rows={2}
            maxLength={2000}
            value={input.hashtags}
            onChange={(e) => set("hashtags", e.target.value)}
          />
        </Field>
        <button
          className="s-button s-primary"
          disabled={busy || !coverCurrent(doc)}
          onClick={() => void approve()}
        >
          <Check size={17} />
          {t("تأیید بستهٔ انتشار", "Approve publication package")}
        </button>
      </section>
      <section className="p-panel p-cover-panel">
        <h2>{t("کاور محتوات", "Your cover")}</h2>
        <div
          className={`p-cover-preview ${guides ? "with-guides" : ""}`}
          style={{ aspectRatio: ratio.replace(":", "/") }}
        >
          {preview ? (
            <img src={preview} alt={t("پیش‌نمایش کاور", "Cover preview")} />
          ) : (
            <ImagePlus size={40} />
          )}
        </div>
        <label className="p-checkbox">
          <input
            type="checkbox"
            checked={guides}
            onChange={(e) => setGuides(e.target.checked)}
          />
          {t(
            "راهنمای ترکیب‌بندی؛ محدودهٔ قطعی پلتفرم نیست",
            "Composition guide; not a verified platform safe zone",
          )}
        </label>
      </section>
      <section className="p-panel">
        <h2>{t("کاورهای جایگزین", "Cover layouts")}</h2>
        <div className="p-cover-options">
          {(["ribbons", "minimal", "bold"] as const).map((layout, i) => (
            <button
              className={input.coverLayout === layout ? "selected" : ""}
              key={layout}
              onClick={() => set("coverLayout", layout)}
            >
              {coverOptions[layout] && (
                <img src={coverOptions[layout]} alt="" />
              )}
              <span>
                {
                  [
                    t("پاستیلی و بازیگوش", "Playful pastel"),
                    t("ساده و شفاف", "Clean"),
                    t("پررنگ و جسور", "Bold"),
                  ][i]
                }
              </span>
            </button>
          ))}
        </div>
        <Field label={t("فریم در ثانیه", "Frame at second")}>
          <input
            type="number"
            min={0}
            max={output?.duration ?? 0}
            step={0.1}
            value={seconds}
            onChange={(e) => set("coverFrameSeconds", Number(e.target.value))}
          />
        </Field>
        <button
          className="s-button"
          disabled={busy || !output}
          onClick={() =>
            void perform(async () => {
              setFrame(
                await window.cutora.productionFrame(
                  doc.id,
                  output!.id,
                  seconds,
                ),
              );
              setLoadedAt(seconds);
            })
          }
        >
          {t("انتخاب فریم خروجی", "Get output frame")}
        </button>
        <Field label={t("نسبت کاور", "Cover ratio")}>
          <select
            value={ratio}
            onChange={(e) => set("coverRatio", e.target.value)}
          >
            <option>9:16</option>
            <option>4:5</option>
            <option>16:9</option>
          </select>
        </Field>
        <Field label={t("متن روی کاور", "Cover title")}>
          <textarea
            maxLength={200}
            rows={3}
            value={input.coverTitle}
            onChange={(e) => set("coverTitle", e.target.value)}
          />
        </Field>
        <Field label={t("رنگ زمینهٔ متن", "Title background color")}>
          <input
            type="color"
            value={input.coverColor}
            onChange={(e) => set("coverColor", e.target.value)}
          />
        </Field>
        <p>
          {t("وزیر / اینتر • قلم محلی برنامه", "Vazir / Inter • bundled fonts")}
        </p>
        <button
          className="s-button s-primary"
          disabled={
            busy ||
            rendering ||
            loadedAt !== seconds ||
            renderedKey !== previewKey ||
            !preview ||
            !output ||
            !input.coverTitle.trim()
          }
          onClick={() =>
            void perform((latest) =>
              window.cutora.saveProductionCover(
                latest.id,
                latest.version,
                output!.id,
                preview,
              ),
            )
          }
        >
          {t("ذخیرهٔ کاور PNG", "Save PNG cover")}
        </button>
        {coverCurrent(doc) && (
          <p className="p-success">
            ✓ {t("کاور فعلی ذخیره شده", "Current cover saved")}
          </p>
        )}
        {error && (
          <p role="alert" className="p-error">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}
