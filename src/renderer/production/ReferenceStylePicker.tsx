import { Check, Layers3 } from "lucide-react";
import { referenceStyles, referenceStyle } from "../../shared/reference-styles";
import { useLanguage } from "../i18n";
import type { EditorProps } from "./common";

export function ReferenceStylePicker({
  input,
  change,
}: Pick<EditorProps, "input" | "change">) {
  const { text: t } = useLanguage();
  const selected = referenceStyle(input.referenceStyle);
  return (
    <section className="p-panel p-reference-styles">
      <div className="p-toolbar">
        <h2>
          <Layers3 size={20} />
          {t("از حال‌وهوای نمونه‌ها انتخاب کن", "Choose a reference direction")}
        </h2>
        <button
          className="s-button"
          disabled={!selected}
          onClick={() => change({ ...input, referenceStyle: null })}
        >
          {t("بدون مرجع خاص", "No specific reference")}
        </button>
      </div>
      <p className="p-hint">
        {t(
          "این انتخاب، دستور روایت و گرافیکِ ادیت رو همراه پروژه می‌فرسته. اجرای نهایی با کمک Codex در داوینچی انجام می‌شه.",
          "This selection adds story and graphics instructions to the editing job. Codex supervises the actual Resolve edit.",
        )}
      </p>
      <div className="p-reference-grid">
        {referenceStyles.map((style, i) => (
          <button
            className={`p-reference-card ${selected?.id === style.id ? "selected" : ""}`}
            aria-pressed={selected?.id === style.id}
            key={style.id}
            onClick={() =>
              change({
                ...input,
                referenceStyle: style.id,
                style: style.baseStyle,
                motion: style.motion,
              })
            }
          >
            <span className={`p-style-art tint-${i % 3}`} aria-hidden="true">
              {style.symbol}
            </span>
            <strong>{t(style.title[0], style.title[1])}</strong>
            <small>{t(style.description[0], style.description[1])}</small>
            {selected?.id === style.id && <Check size={18} />}
            <span className="p-badge">
              {t("مرجع", "Reference")} {i + 1} · {style.sourceFile}
            </span>
          </button>
        ))}
      </div>
      {selected && (
        <details className="p-reference-details">
          <summary>
            {t("این سبک چطور اجرا می‌شه؟", "How is this direction executed?")}
          </summary>
          <dl>
            {[
              [t("روایت", "Story"), selected.story],
              [t("گرافیک", "Graphics"), selected.graphics],
              [t("موشن", "Motion"), selected.movement],
              [t("صدا", "Sound"), selected.sound],
              [t("رنگ", "Color"), selected.color],
              [t("زیرنویس", "Captions"), selected.captions],
              [
                t("چه چیزهایی لازم داره؟", "Requirements"),
                selected.requirements,
              ],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p className="p-hint">
            {t(
              "الهام از نمونه‌هاست؛ افکت آماده یا اتصال خودکار نیست. کیفیت نهایی باید با رندر واقعی بررسی بشه.",
              "Inspired by the samples; this is not a finished effect template or an automatic connection. Judge the real rendered preview.",
            )}
          </p>
        </details>
      )}
    </section>
  );
}
