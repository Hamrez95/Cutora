import { Check, Sparkles, Volume2 } from "lucide-react";
import { ReferenceStylePicker } from "./ReferenceStylePicker";
import { MotionTitle } from './MotionTitle';
import {
  Field,
  ShotThumb,
  secondsLabel,
  type EditorProps,
  useCopy,
} from "./common";
export function StoryEditor({ input, change }: EditorProps) {
  const t = useCopy();
  const set = (key: keyof typeof input, value: unknown) =>
    change({ ...input, [key]: value });
  const stories = [
    {
      name: t("از نتیجه شروع کنیم", "Open with the result"),
      hook: t("آخرش قراره به چی برسیم؟", "What are we working towards?"),
      story: t(
        "نتیجه یا سؤال اصلی رو اول نشون بده. بعد با لحظه‌های واقعی، مسیر رسیدن به اون رو تعریف کن. آخر، به شروع برگرد و یک جمع‌بندی کوتاه بده.",
        "Show the outcome or central question first. Use real moments to explain the process, then return to the opening for a concise payoff.",
      ),
    },
    {
      name: t("قدم‌به‌قدم بریم جلو", "Step by step"),
      hook: t("از کجا شروع کردیم؟", "Where did we start?"),
      story: t(
        "زمینه و هدف رو معرفی کن. مراحل موجود در فیلم‌ها رو به ترتیب قابل فهم نشان بده. برای هر مرحله یک شاهد تصویری و یک توضیح کوتاه انتخاب کن.",
        "Introduce the goal and context. Explain the recorded stages in a clear order, pairing each with a real visual and a short explanation.",
      ),
    },
    {
      name: t("یه قصهٔ کوتاه تعریف کنیم", "Tell a short story"),
      hook: t("یه تصمیم، چند تا لحظهٔ واقعی", "A decision, a few real moments"),
      story: t(
        "با یک تصمیم یا مسئلهٔ واقعی شروع کن. تجربه و واکنش‌ها رو کنار تصاویر کار قرار بده. با چیزی که واقعاً تغییر کرده یا سؤالی که هنوز بازه تموم کن.",
        "Start with a real decision or problem, combine experience and reactions with action, and end with an observed change or an honest open question.",
      ),
    },
  ];
  return (
    <div className="p-story">
      <ReferenceStylePicker input={input} change={change} />
      <MotionTitle title={input.coverTitle||input.title} ratio={input.format==='youtube'?'16:9':input.format==='post'?'4:5':'9:16'}/>
      <div className="p-story-options">
        {stories.map((s, i) => (
          <button
            key={s.name}
            className={`p-story-option tint-${i} ${input.story === s.story ? "selected" : ""}`}
            onClick={() => change({ ...input, story: s.story, hook: s.hook })}
          >
            <strong>{s.name}</strong>
            <p>{s.hook}</p>
            <small>{t("انتخاب پیشنهاد ساختاری", "Use this structure")}</small>
          </button>
        ))}
      </div>
      <p className="p-hint">
        <Sparkles size={15} />
        {t(
          "این پیشنهادها قالب محلی‌اند؛ متن و اتفاقات واقعی رو خودت اصلاح کن.",
          "These are local structure templates. Adapt them to the actual footage.",
        )}
      </p>
      <div className="p-two">
        <section className="p-panel">
          <h2>{t("داستان خودت رو بنویس", "Your story")}</h2>
          <Field label={t("شروع جذاب", "Opening hook")}>
            <input
              maxLength={500}
              value={input.hook}
              onChange={(e) => set("hook", e.target.value)}
            />
          </Field>
          <Field label={t("روایت و توضیحات تدوین", "Story and editing notes")}>
            <textarea
              rows={7}
              maxLength={12000}
              value={input.story}
              onChange={(e) => set("story", e.target.value)}
            />
          </Field>
          <Field label={t("پایان / دعوت مخاطب", "Ending / call to action")}>
            <input
              maxLength={500}
              value={input.cta}
              onChange={(e) => set("cta", e.target.value)}
            />
          </Field>
        </section>
        <section className="p-panel">
          <h2>{t("ادیت چه حسی داشته باشه؟", "How should the edit feel?")}</h2>
          <div className="p-styles">
            {(["playful", "cinematic", "explainer"] as const).map(
              (style, i) => (
                <button
                  className={input.style === style ? "selected" : ""}
                  key={style}
                  onClick={() => set("style", style)}
                >
                  <span className={`p-style-art tint-${i}`}>
                    {["Aa ✨", "◐", "① → ②"][i]}
                  </span>
                  <strong>
                    {
                      [
                        t("پرانرژی و تایپوگرافی", "Playful typography"),
                        t("آروم و سینمایی", "Calm cinematic"),
                        t("آموزشی و واضح", "Clear explainer"),
                      ][i]
                    }
                  </strong>
                  {input.style === style && <Check size={16} />}
                </button>
              ),
            )}
          </div>
          <Field label={t("حرکت و ریتم تدوین", "Motion & rhythm")}>
            <select
              value={input.motion}
              onChange={(e) => set("motion", e.target.value)}
            >
              <option value="low">{t("ملایم", "Gentle")}</option>
              <option value="medium">{t("متعادل", "Balanced")}</option>
              <option value="high">{t("پرانرژی", "Energetic")}</option>
            </select>
          </Field>
          <Field label={t("صدا", "Sound")}>
            <select
              value={input.sound}
              onChange={(e) => set("sound", e.target.value)}
            >
              <option value="original">
                {t("صدای واقعی ویدئو", "Original sound")}
              </option>
              <option value="music">
                {t("موسیقی منتخب در داوینچی", "Choose music in Resolve")}
              </option>
              <option value="voice">
                {t("گویندگی خودم در داوینچی", "My narration in Resolve")}
              </option>
            </select>
          </Field>
          <label className="p-checkbox">
            <input
              type="checkbox"
              checked={input.subtitles}
              onChange={(e) => set("subtitles", e.target.checked)}
            />
            {t(
              "در تدوین، زیرنویس فارسی واقعی اضافه شود",
              "Add reviewed Persian speech subtitles during editing",
            )}
          </label>
          <p className="p-hint">
            <Volume2 size={16} />
            {t(
              "صدا و زیرنویس در داوینچی ساخته و بازبینی می‌شن؛ این انتخاب، تولید خودکار صدا نیست.",
              "Sound and captions are finished and reviewed in Resolve. This choice does not synthesize audio.",
            )}
          </p>
        </section>
      </div>
      <section className="p-panel">
        <h3>{t("منابع و ترتیب نماها", "Shot order")}</h3>
        <div className="p-story-shots">
          {input.shots.map((s, i) => (
            <div key={s.id}>
              <ShotThumb shot={s} />
              <strong>
                {i + 1}. {s.name}
              </strong>
              <small dir="ltr">
                {secondsLabel(s.inSeconds)} – {secondsLabel(s.outSeconds)}
              </small>
              <input
                maxLength={120}
                aria-label={t("نقش این نما", "Shot role")}
                placeholder={t(
                  "مثلاً شروع جذاب، مدرک، نتیجه",
                  "e.g. Hook, evidence, payoff",
                )}
                value={s.role}
                onChange={(e) =>
                  set(
                    "shots",
                    input.shots.map((x) =>
                      x.id === s.id ? { ...x, role: e.target.value } : x,
                    ),
                  )
                }
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
