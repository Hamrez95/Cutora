import { useEffect, useRef, useState } from "react";
import type { FolderMedia } from "../../shared/studio";
import { ProductionHistory } from "./ProductionHistory";
import {
  ArrowRight,
  Check,
  Clapperboard,
  Plus,
  Save,
  Sparkles,
  RefreshCw,
  CirclePlus,
  Image as ImageIcon,
  TvMinimal,
  SquarePlay,
} from "lucide-react";
import {
  productionFormats,
  productionStage,
  productionSteps,
  stageIssue,
  type Production,
  type ProductionFormat,
  type ProductionInput,
  type ProductionTransition,
} from "../../shared/production";
import { useLanguage } from "../i18n";
import { BriefEditor } from "./BriefEditor";
import { StoryEditor } from "./StoryEditor";
import { ResolveReview } from "./ResolveReview";
import { Packaging } from "./Packaging";
import { ReleaseCalendar } from "./ReleaseCalendar";
import { formatNames, ShotThumb } from "./common";
import "./production.css";

export default function ProductionStudio({
  mode,
  search,
  onQuickStart,
  initialSources,
  onSourcesUsed,
}: {
  mode: "desk" | "calendar";
  search: string;
  onQuickStart?: () => void;
  initialSources?: {sources: FolderMedia[]; tags: string[]};
  onSourcesUsed?: () => void;
}) {
  const { text: t, number } = useLanguage();
  const [docs, setDocs] = useState<Production[]>([]);
  const [doc, setDoc] = useState<Production | null>(null);
  const [input, setInput] = useState<ProductionInput | null>(null);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [variant, setVariant] = useState<ProductionFormat>("story");
  const [channel, setChannel] = useState("");
  const accept = (p: Production) => {
    setDoc(p);
    setInput(p.input);
    setDocs((d) => [p, ...d.filter((x) => x.id !== p.id)]);
  };
  const reload = () =>
    window.cutora.listProductions().then((p) => {
      setDocs(p);
      return p;
    });
  useEffect(() => {
    let active = true;
    window.cutora
      .listProductions()
      .then((p) => {
        if (active) setDocs(p);
      })
      .catch((e) => active && setError(String(e)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);
  const consumed = useRef(false);
  useEffect(() => {
    if (!initialSources?.sources.length || mode !== "desk" || consumed.current) return;
    consumed.current = true;
    const sources = initialSources.sources;
    lock.current = true;
    setBusy(true);
    void (async () => {
      try {
        const draft = await window.cutora.createProduction("reel");
        const first = sources[0].fileName.replace(/\.[^.]+$/, "");
        const saved = await window.cutora.saveProduction(draft.id, draft.version, {
          ...draft.input,
          title: first.slice(0, 160),
          goal: initialSources.tags.join("، "),
          shots: sources.filter(s => s.mediaKind === "video" || s.mediaKind === "image").map(s => ({
            id: crypto.randomUUID(), assetId:s.assetId, folderId:s.folderId, name:s.fileName,
            inSeconds:0, outSeconds: Math.min(s.duration || 5, 15), role:"",
          })),
        });
        accept(saved);
        setStep(0);
        setNotice("پروژه ساخته شد؛ عنوان و هدف رو بررسی کن و ادامه بده.");
      } catch (e) {
        setError(String(e));
        await reload().catch(()=>{});
      } finally {
        lock.current = false;
        setBusy(false);
        onSourcesUsed?.();
      }
    })();
  }, [initialSources, mode]);
  const dirty = !!doc && JSON.stringify(doc.input) !== JSON.stringify(input);
  const save = async () => {
    if (!doc || !input)
      throw new Error(t("یک محتوا انتخاب کن.", "Select content."));
    if (!dirty) return doc;
    const p = await window.cutora.saveProduction(doc.id, doc.version, input);
    accept(p);
    return p;
  };
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ waits: Promise<void>[] }>).detail;
      if (lock.current) {
        detail.waits.push(
          Promise.reject(
            new Error(
              t(
                "صبر کن کار فعلی تموم بشه.",
                "Wait for the current operation to finish.",
              ),
            ),
          ),
        );
        return;
      }
      if (dirty) {
        lock.current = true;
        setBusy(true);
        detail.waits.push(
          save()
            .then(() => {})
            .finally(() => {
              lock.current = false;
              setBusy(false);
            }),
        );
      }
    };
    window.addEventListener("cutora:before-navigation", handler);
    return () =>
      window.removeEventListener("cutora:before-navigation", handler);
  }, [doc, input, dirty]);
  const run = async (op: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await op();
    } catch (e) {
      setError(String(e).replace(/^Error.*?: /, ""));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const perform = (
    op: (latest: Production) => Promise<Production | null | void>,
  ) =>
    run(async () => {
      const latest = await save();
      const p = await op(latest);
      if (p) accept(p);
    });
  const transition = (
    action: ProductionTransition,
    payload?: Record<string, unknown>,
  ) =>
    perform(async (latest) => {
      const p = await window.cutora.transitionProduction(
        latest.id,
        latest.version,
        action,
        payload,
      );
      setNotice(t("ذخیره شد.", "Saved."));
      return p;
    });
  const choose = (p: Production) => {
    void run(async () => {
      let next = p;
      if (doc && dirty) {
        const saved = await save();
        if (saved.id === p.id) next = saved;
      }
      accept(next);
      setStep(productionStage(next));
    });
  };
  const create = (format: ProductionFormat) =>
    void run(async () => {
      if (doc && dirty) await save();
      const p = await window.cutora.createProduction(format);
      accept(p);
      setStep(0);
    });
  const duplicate = () =>
    void run(async () => {
      const saved = await save();
      const p = await window.cutora.createProduction(variant, saved.id);
      accept(p);
      setStep(0);
    });
  const back = () =>
    void run(async () => {
      await save();
      setDoc(null);
      setInput(null);
    });
  const go = (target: number) =>
    void run(async () => {
      const p = await save();
      if (target > 0) {
        const issue = stageIssue(
          p,
          target === 1 ? 0 : target === 2 ? 2 : target === 3 ? 3 : 4,
        );
        if (issue) throw new Error(issue);
      }
      setStep(target);
    });
  const approveStory = () =>
    void run(async () => {
      const p = await save();
      const next = await window.cutora.transitionProduction(
        p.id,
        p.version,
        "approve-story",
      );
      accept(next);
      setStep(2);
    });
  const exportPackage = () =>
    void perform(async (latest) => {
      const output = await window.cutora.exportProduction(
        latest.id,
        latest.version,
      );
      setNotice(
        t("بستهٔ واقعی ساخته شد: ", "Publication folder created: ") + output,
      );
      await window.cutora.revealProduction(latest.id);
    });
  const exportCalendar = () => void perform(async latest => {
    const file = await window.cutora.productionCalendarFile(latest.id, latest.version);
    setNotice(t("فایل تقویم آماده شد؛ آن را در Google Calendar وارد کن: ", "Calendar file ready to import: ") + file);
  });
  const visible = docs.filter(
    (p) =>
      (!channel || p.input.channel === channel) &&
      [p.input.title, p.input.channel, p.input.goal]
        .join(" ")
        .toLocaleLowerCase()
        .includes(search.toLocaleLowerCase()),
  );
  const formatIcons = [
    Clapperboard,
    CirclePlus,
    ImageIcon,
    TvMinimal,
    SquarePlay,
  ];
  const editor = mode === "desk" && doc && input;
  return (
    <div className="p-studio" aria-busy={busy}>
      {error && (
        <div className="p-error" role="alert">
          {error}
          <button
            className="s-button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const list = await reload();
                if (doc) {
                  const fresh = list.find((p) => p.id === doc.id);
                  if (fresh) accept(fresh);
                }
              })
            }
          >
            <RefreshCw size={15} />
            {t("خواندن نسخهٔ ذخیره‌شده", "Reload saved version")}
          </button>
        </div>
      )}
      {notice && (
        <p className="p-success" role="status">
          {notice}
        </p>
      )}
      <header className="p-heading">
        <div>
          <div className="p-eyebrow">
            <Sparkles size={17} />
            {t("استودیوی محتوای کاتورا", "Cutora content studio")}
          </div>
          <h1>
            {mode === "calendar"
              ? t("وقتِ دیده‌شدنه", "Time to share")
              : editor
                ? input.title || t("محتوای تازه", "New content")
                : t(
                    "از ایده، تا آمادهٔ انتشار ✨",
                    "From idea to ready to share ✨",
                  )}
          </h1>
          <p>
            {mode === "calendar"
              ? t(
                  "برنامهٔ انتشار پیج‌هات، یک‌جا",
                  "Your pages’ release plans, together",
                )
              : t(
                  "فیلم‌هات رو انتخاب کن، داستانش رو بچین و خروجی رو آماده کن.",
                  "Choose your footage, shape the story and prepare the finished content.",
                )}
          </p>
        </div>
        {editor && (
          <button className="s-button" disabled={busy} onClick={back}>
            <ArrowRight size={17} />
            {t("میز محتوا", "Content desk")}
          </button>
        )}
      </header>
      {loading ? (
        <div className="p-empty">
          {t("داریم محتواهات رو می‌خونیم…", "Loading your content…")}
        </div>
      ) : mode === "calendar" ? (
        <ReleaseCalendar
          key={doc?.id || "calendar"}
          docs={docs}
          selected={doc}
          busy={busy}
          onSelect={choose}
          transition={transition}
          exportPackage={exportPackage}
          exportCalendar={exportCalendar}
        />
      ) : editor ? (
        <>
          <ProductionHistory doc={doc} busy={busy} restore={(version) => {
            void run(async () => {
              const latest = await save();
              const restored = await window.cutora.restoreProduction(latest.id, latest.version, version);
              accept(restored);
              setStep(productionStage(restored));
              setNotice(t("نسخهٔ قبلی به‌عنوان نسخهٔ تازه برگشت؛ تأییدهای تدوین دوباره بررسی می‌شن.", "Restored as a new revision; approvals must be reviewed."));
            });
          }} />
          <div className="p-variant-row">
            <span className="p-hint">
              {t(
                "از همین ایده، یک نسخهٔ مستقل بساز",
                "Create an independent version from this idea",
              )}
            </span>
            <select
              aria-label={t("فرمت نسخهٔ تازه", "New version format")}
              value={variant}
              onChange={(e) => setVariant(e.target.value as ProductionFormat)}
            >
              {productionFormats.map((f) => (
                <option key={f} value={f}>
                  {t(...formatNames[f])}
                </option>
              ))}
            </select>
            <button className="s-button" disabled={busy} onClick={duplicate}>
              <Plus size={16} />
              {t("ساخت نسخهٔ تازه", "Create variant")}
            </button>
          </div>
          <nav
            className="p-stepper"
            aria-label={t("مراحل ساخت محتوا", "Content workflow")}
          >
            {productionSteps.map((s, i) => (
              <button
                key={i}
                className={`${step === i ? "active" : ""} ${productionStage(doc) > i ? "complete" : ""}`}
                disabled={busy}
                aria-current={step === i ? "step" : undefined}
                onClick={() => go(i)}
              >
                <span>
                  {productionStage(doc) > i ? (
                    <Check size={16} />
                  ) : (
                    number(i + 1)
                  )}
                </span>
                {t(s[0], s[1])}
              </button>
            ))}
          </nav>
          <div className="p-version-line">
            <span>
              {t("نسخهٔ تدوین", "Edit revision")} {number(doc.revision)} ·{" "}
              {t("بستهٔ انتشار", "Publication package")}{" "}
              {number(doc.packageVersion)}
            </span>
            <span>
              {dirty
                ? t("تغییرات ذخیره‌نشده", "Unsaved changes")
                : t("ذخیره شده روی دستگاه", "Saved on this device")}
            </span>
          </div>
          <fieldset className="p-editor-lock" disabled={busy}>
            <div key={step} className="p-stage">
              {step === 0 ? (
                <BriefEditor
                  doc={doc}
                  input={input}
                  change={setInput}
                  busy={busy}
                />
              ) : step === 1 ? (
                <StoryEditor
                  doc={doc}
                  input={input}
                  change={setInput}
                  busy={busy}
                />
              ) : step === 2 ? (
                <ResolveReview
                  doc={doc}
                  busy={busy}
                  perform={perform}
                  transition={transition}
                  createReels={() => void run(async () => {
                    const latest=await save();
                    const reels=await window.cutora.createProductionReels(latest.id,latest.version);
                    setDocs(old=>[...reels,...old.filter(p=>!reels.some(r=>r.id===p.id))]);
                    setNotice(t("۳ پیش‌نویس مستقل ساخته شد؛ در میز محتوا بازشون کن و برش‌ها رو بازبینی کن.",
                      "Three independent drafts created. Open them from the content desk to review their cuts."));
                  })}
                />
              ) : step === 3 ? (
                <Packaging
                  doc={doc}
                  input={input}
                  change={setInput}
                  busy={busy}
                  perform={perform}
                  approve={() => transition("approve-package")}
                />
              ) : (
                <ReleaseCalendar
                  key={doc.id}
                  docs={docs}
                  selected={doc}
                  busy={busy}
                  onSelect={choose}
                  transition={transition}
                  exportPackage={exportPackage}
                  exportCalendar={exportCalendar}
                />
              )}
            </div>
          </fieldset>
          <footer className="p-editor-footer">
            <button
              className="s-button"
              disabled={busy || !dirty}
              onClick={() =>
                void perform(async () => {
                  setNotice(t("تغییرات ذخیره شد.", "Changes saved."));
                })
              }
            >
              <Save size={17} />
              {t("ذخیرهٔ تغییرات", "Save changes")}
            </button>
            <span className="p-hint">
              {t(
                "تغییر سناریو، تأیید تدوین قبلی رو باطل می‌کنه.",
                "Changing the story invalidates previous edit approval.",
              )}
            </span>
            {step === 0 ? (
              <button
                className="s-button s-primary"
                disabled={busy}
                onClick={() => go(1)}
              >
                {t("بریم سراغ سناریو", "Shape the story")}
              </button>
            ) : step === 1 ? (
              <button
                className="s-button s-primary"
                disabled={busy}
                onClick={approveStory}
              >
                <Check size={18} />
                {t("تأیید سناریو و ادامه", "Approve story & continue")}
              </button>
            ) : step < 4 ? (
              <button
                className="s-button s-primary"
                disabled={busy}
                onClick={() => go(step + 1)}
              >
                {t("مرحلهٔ بعد", "Next step")}
              </button>
            ) : null}
          </footer>
        </>
      ) : (
        <>
          {onQuickStart && <section className="p-panel p-quick-start">
            <div><h2>{t('از یک ویدئو شروع کن', 'Start with a video')}</h2>
              <p>{t('یک یا چند کلیپ انتخاب کن، پیش‌نمایش بگیر و خروجی را تأیید کن. نیازی به ساخت پرونده یا پرکردن فرم نیست.', 'Pick one or more clips, preview and approve the export. No project form required.')}</p></div>
            <button className="s-button s-primary" onClick={onQuickStart}><Clapperboard size={20}/>{t('انتخاب ویدئو و شروع تدوین', 'Select video and start editing')}</button>
          </section>}
          <details className="p-manual-planning" open={!onQuickStart}><summary>{t('برنامه‌ریزی پیشرفته و تدوین در Resolve', 'Advanced planning and Resolve editing')}</summary>
          <section className="p-create-grid">
            {productionFormats.map((f, i) => (
              <button
                key={f}
                className={`p-create tint-${i % 3}`}
                disabled={busy}
                onClick={() => create(f)}
              >
                <span className="p-format-icon">
                  {(() => {
                    const Icon = formatIcons[i];
                    return <Icon size={27} />;
                  })()}
                </span>
                <strong>{t(...formatNames[f])}</strong>
                <small>{t("یک داستان تازه بساز", "Create a new story")}</small>
                <Plus size={20} />
              </button>
            ))}
          </section>
          </details>
          <div className="p-toolbar">
            <h2>
              {t("محتواهای من", "My content")}{" "}
              <span className="p-badge">{number(visible.length)}</span>
            </h2>
            <select
              aria-label={t("فیلتر پیج", "Filter by page")}
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
            >
              <option value="">{t("همهٔ پیج‌ها", "All pages")}</option>
              {Array.from(
                new Set(docs.map((p) => p.input.channel).filter(Boolean)),
              ).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          {!visible.length ? (
            <div className="p-panel p-empty">
              <Clapperboard size={44} />
              <h2>
                {t(
                  "داستان بعدی از همین‌جا شروع می‌شه",
                  "Your next story starts here",
                )}
              </h2>
              <p>
                {t(
                  "برای تدوین سریع، انتخاب ویدئو را بزن. برای برنامه‌ریزی دستی، بخش پیشرفته را باز کن.",
                  "Select video for quick editing, or open advanced planning for a manual project.",
                )}
              </p>
            </div>
          ) : (
            <div className="p-board">
              {[
                t("در حال آماده‌سازی", "Preparing"),
                t("در حال تدوین", "Editing"),
                t("کاور و انتشار", "Cover & release"),
              ].map((label, column) => (
                <section className="p-board-column" key={column}>
                  <h3>
                    <i className={`p-dot tint-${column}`} />
                    {label}
                  </h3>
                  {visible
                    .filter((p) => {
                      const s = productionStage(p);
                      return column === 0
                        ? s < 2
                        : column === 1
                          ? s === 2
                          : s > 2;
                    })
                    .map((p) => (
                      <button
                        className="p-content-card"
                        key={p.id}
                        disabled={busy}
                        onClick={() => choose(p)}
                      >
                        <div className="p-card-art">
                          {p.input.shots[0] ? (
                            <ShotThumb shot={p.input.shots[0]} />
                          ) : (
                            <div
                              className={`p-card-placeholder tint-${column}`}
                            >
                              <Clapperboard size={38} />
                              <span>Cutora</span>
                            </div>
                          )}
                          <span className="p-badge">
                            {t(...formatNames[p.input.format])}
                          </span>
                        </div>
                        <div className="p-card-copy">
                          <h3>
                            {p.input.title ||
                              t("محتوای بدون عنوان", "Untitled content")}
                          </h3>
                          <p>
                            {p.input.channel ||
                              t("پیج رو انتخاب کن", "Choose a page")}
                          </p>
                          <span className="p-badge">
                            {t(
                              productionSteps[productionStage(p)][0],
                              productionSteps[productionStage(p)][1],
                            )}
                          </span>
                          {p.schedule && (
                            <small>
                              {t("یادآوری", "Reminder")} ·{" "}
                              {new Intl.DateTimeFormat(
                                document.documentElement.lang === "fa"
                                  ? "fa-IR"
                                  : "en-US",
                                {
                                  dateStyle: "medium",
                                  timeStyle: "short",
                                  timeZone: p.schedule.timezone,
                                },
                              ).format(new Date(p.schedule.at))}
                            </small>
                          )}
                        </div>
                      </button>
                    ))}
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
