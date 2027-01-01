import { useEffect, useRef, useState } from "react";
import { ClipboardCopy } from "lucide-react";
import { referenceStyle } from "../../shared/reference-styles";
import {
  Check,
  Download,
  ExternalLink,
  FolderOpen,
  MessageSquare,
  Upload,
} from "lucide-react";
import type { Production, ProductionTransition } from "../../shared/production";
import { ShotThumb, secondsLabel, useCopy } from "./common";
export function useOutputPlayback(doc: Production, outputId: string) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    setUrl("");
    setError("");
    if (!outputId) return;
    let active = true;
    let token = "";
    window.cutora
      .productionPlayback(doc.id, outputId)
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
  }, [doc.id, outputId]);
  return { url, error };
}
export function ResolveReview({
  doc,
  busy,
  perform,
  transition,
  createReels,
}: {
  doc: Production;
  busy: boolean;
  createReels: () => void;
  perform: (
    op: (latest: Production) => Promise<Production | null | void>,
  ) => Promise<void>;
  transition: (
    action: ProductionTransition,
    payload?: Record<string, unknown>,
  ) => Promise<void>;
}) {
  const t = useCopy();
  const chosenReference = referenceStyle(doc.input.referenceStyle);
  const [requestCopied, setRequestCopied] = useState(false);
  const [selected, setSelected] = useState(doc.outputs[0]?.id || "");
  const [note, setNote] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const player = useRef<HTMLVideoElement>(null);
  const output = doc.outputs.find((o) => o.id === selected) || doc.outputs[0];
  const playback = useOutputPlayback(doc, output?.id || "");
  useEffect(() => {
    setLoaded(false);
    setMediaError("");
  }, [output?.id]);
  useEffect(() => {
    setSelected(doc.outputs[0]?.id || "");
  }, [doc.outputs[0]?.id]);
  return (
    <div className="p-two p-resolve">
      <section className="p-panel">
        <h2>{t("بستهٔ تدوینت رو آماده کن", "Prepare your editing package")}</h2>
        <div className="p-filmstrip">
          {doc.input.shots.slice(0, 6).map((s) => (
            <ShotThumb key={s.id} shot={s} />
          ))}
        </div>
        <div className="p-badge">
          {doc.input.shots.length} {t("تکه", "selections")} ·{" "}
          {t("سناریوی تأییدشده", "Approved story")} · {doc.input.targetSeconds}s
        </div>
        <div className="p-check-row tint-2">
          <Check />
          {t("فیلم‌ها و بازه‌ها", "Media & ranges")}
          <small>
            {t("انتخاب و ترتیب ذخیره شده", "Saved selections and order")}
          </small>
        </div>
        <div className="p-check-row tint-0">
          <Check />
          {t("متن و سبک", "Story & style")}
          <small>
            {t("دستور تدوین نسخه‌دار", "Versioned production notes")}
          </small>
        </div>
        <div className="p-check-row tint-1">
          <MessageSquare />
          {t("صدا، رنگ و زیرنویس", "Sound, color & subtitles")}
          <small>
            {t("برای تکمیل در داوینچی", "To be finished in Resolve")}
          </small>
        </div>
        <button
          className="s-button s-primary"
          disabled={busy}
          onClick={() =>
            void perform((latest) =>
              window.cutora.prepareProduction(latest.id, latest.version),
            )
          }
        >
          <Download size={19} />
          {t("ساخت بستهٔ تدوین", "Build editing package")}
        </button>
        <div className="p-director-handoff">
          <h3>{t("تدوین با Codex و Resolve", "Codex & Resolve editing")}</h3>
          <p className="p-hint">{t("وضعیت این مسیر: اتصال مستقیم مدل فعال نیست. کاتورا بسته و دستور را آماده می‌کند؛ اجرای تدوین در Codex/Resolve انجام می‌شود.",
            "Direct model connection is not active in this workflow. Cutora prepares the handoff; editing runs in Codex/Resolve.")}</p>
          <p>
            {chosenReference
              ? t(chosenReference.title[0], chosenReference.title[1])
              : t("سبک عمومی پروژه", "General project direction")}
          </p>
          <button
            className="s-button"
            disabled={busy}
            onClick={() =>
              void perform(async (latest) => {
                const built =
                  latest.handoff?.revision === latest.revision &&
                  latest.handoff.directorProtocol === 1
                    ? latest
                    : await window.cutora.prepareProduction(
                        latest.id,
                        latest.version,
                      );
                await window.cutora.copyProductionDirectorRequest(
                  built.id,
                  built.version,
                );
                setRequestCopied(true);
                return built;
              })
            }
          >
            <ClipboardCopy size={18} />
            {t(
              "کپی درخواست تدوین برای جارویس یا Codex",
              "Copy editing request for Codex",
            )}
          </button>
          <p className="p-hint">
            {requestCopied
              ? t(
                  "درخواست کپی شد؛ در همین گفت‌وگوی Codex پیستش کن تا از پروندهٔ تأییدشده شروع کنم.",
                  "Request copied. Paste it into this Codex chat to start from the approved job.",
                )
              : t(
                  "این دکمه فیلمی ارسال نمی‌کنه و ادیت رو خودکار شروع نمی‌کنه؛ درخواست شامل مسیر بسته و دستور سبک انتخابی است.",
                  "This copies the job path and selected direction. It uploads no footage and does not start an agent automatically.",
                )}
          </p>
        </div>
        {doc.handoff?.revision === doc.revision && (
          <p className="p-success">
            {t(
              "بستهٔ این نسخه ساخته شده. راهنما و اسکریپت داخل پوشه‌اند.",
              "This revision has an editing package with a guide and script.",
            )}
          </p>
        )}
        <div className="p-two">
          <button
            className="s-button"
            disabled={busy}
            onClick={() =>
              void perform(() => window.cutora.openProductionResolve())
            }
          >
            <ExternalLink size={17} />
            {t("باز کردن داوینچی", "Open Resolve")}
          </button>
          <button
            className="s-button"
            disabled={busy}
            onClick={() =>
              void perform(() => window.cutora.revealProduction(doc.id))
            }
          >
            <FolderOpen size={17} />
            {t("دیدن پوشه و راهنما", "Folder & guide")}
          </button>
        </div>
        <p className="p-hint">
          {t(
            "اجرای اسکریپت داخل داوینچی، برش اولیه می‌سازه. اتصال خودکار فعال نیست؛ موشن، صدا و زیرنویس رو در داوینچی کامل کن و خروجی رو برگردون.",
            "Run the package script inside Resolve to assemble a rough cut. Automatic connection is unavailable. Finish motion, sound and captions in Resolve, then import the render.",
          )}
        </p>
      </section>
      <section className="p-panel">
        <h2>{t("خروجی رو اینجا ببین", "Review the output here")}</h2>
        <button
          className="s-button"
          disabled={busy}
          onClick={() =>
            void perform((latest) =>
              window.cutora.importProductionOutput(latest.id, latest.version),
            )
          }
        >
          <Upload size={17} />
          {t("آوردن خروجی نهایی", "Import finished output")}
        </button>
        <div className="p-version-tabs">
          {doc.outputs.map((o, i) => (
            <button
              className={output?.id === o.id ? "selected" : ""}
              key={o.id}
              onClick={() => setSelected(o.id)}
            >
              {t("نسخه", "Version")} {doc.outputs.length - i}
              {o.revision !== doc.revision ? " · " + t("قدیمی", "Earlier") : ""}
              {doc.outputApproved === o.id ? " ✓" : ""}
            </button>
          ))}
        </div>
        {output && playback.url ? (
          output.kind === "image" ? (
            <img
              className="p-render-preview"
              src={playback.url}
              alt={output.name}
              onLoad={() => setLoaded(true)}
              onError={() =>
                setMediaError(
                  t("تصویر خروجی باز نشد.", "Could not decode this image."),
                )
              }
            />
          ) : (
            <video
              className="p-render-preview"
              controls
              src={playback.url}
              ref={player}
              onLoadedData={() => setLoaded(true)}
              onError={() =>
                setMediaError(
                  t(
                    "پخش این خروجی ممکن نیست؛ از داوینچی MP4 با H.264 بگیر.",
                    "This render cannot be played. Export an H.264 MP4 from Resolve.",
                  ),
                )
              }
              onTimeUpdate={() =>
                setSeconds(Number(player.current?.currentTime.toFixed(2) || 0))
              }
            />
          )
        ) : (
          <div className="p-empty p-output-empty">
            <Upload size={36} />
            <p>
              {t(
                "وقتی تدوین آماده شد، فایل خروجی رو اینجا بیار.",
                "Import the output file after finishing the edit.",
              )}
            </p>
          </div>
        )}
        {(playback.error || mediaError) && (
          <p className="p-error">{playback.error || mediaError}</p>
        )}
        {output && (
          <>
            <p className="p-hint">
              {output.name} · {output.duration?.toFixed(2) || "—"}s ·{" "}
              {t(
                "کپی و هش بررسی شده؛ بازبینی تصویر و صدا با شماست.",
                "Copy and hash checked. Review the picture and sound before approval.",
              )}
            </p>
            <button
              className="s-button s-primary"
              disabled={
                busy ||
                output.revision !== doc.revision ||
                !!playback.error ||
                !!mediaError ||
                !loaded
              }
              onClick={() =>
                void transition("approve-output", { outputId: output.id })
              }
            >
              <Check size={18} />
              {t("این نسخه رو تأیید می‌کنم", "Approve this version")}
            </button>
            {doc.outputApproved === output.id && output.kind === "video" && (output.duration ?? 0) >= 3 &&
              <button className="s-button" disabled={busy} onClick={createReels}>
                {t("ساخت ۳ پیش‌نویس ریلز از همین خروجی", "Create 3 reel drafts from this output")}
              </button>}
            <div className="p-note-entry">
              <input
                aria-label={t("ثانیهٔ یادداشت", "Note time (seconds)")}
                type="number"
                step={0.01}
                min={0}
                max={output.duration ?? 0}
                value={seconds}
                onChange={(e) => setSeconds(Number(e.target.value))}
              />
              <input
                maxLength={2000}
                aria-label={t("یادداشت بازبینی", "Review note")}
                placeholder={t("کجاش رو تغییر بدیم؟", "What should change?")}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <button
                className="s-button"
                disabled={busy || !note.trim()}
                onClick={() => {
                  void transition("note", {
                    outputId: output.id,
                    text: note,
                    seconds,
                  });
                }}
              >
                {t("ثبت", "Save")}
              </button>
            </div>
            <div className="p-notes">
              {doc.notes
                .filter((n) => n.outputId === output.id)
                .map((n) => (
                  <p key={n.id}>
                    <strong dir="ltr">{secondsLabel(n.seconds)}</strong> —{" "}
                    {n.text}
                  </p>
                ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
