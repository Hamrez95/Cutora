import { useState } from "react";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Download,
  CalendarDays,
} from "lucide-react";
import {
  stageIssue,
  type Production,
  type ProductionTransition,
} from "../../shared/production";
import { useLanguage } from "../i18n";
import { DatePicker } from "../studio/DatePicker";
import {
  calendarGrid,
  calendarMonthName,
  calendarParts,
  formatCalendarDate,
  localToday,
  shiftCalendarMonth,
} from "../studio/calendar";
import { Field } from "./common";

export function ReleaseCalendar({
  docs,
  selected,
  busy,
  onSelect,
  transition,
  exportPackage,
  exportCalendar,
}: {
  docs: Production[];
  selected: Production | null;
  busy: boolean;
  onSelect: (p: Production) => void;
  transition: (
    action: ProductionTransition,
    payload?: Record<string, unknown>,
  ) => Promise<void>;
  exportPackage: () => void;
  exportCalendar?: () => void;
}) {
  const { text: t, locale, number } = useLanguage();
  const [month, setMonth] = useState(localToday);
  const [view, setView] = useState<"month" | "week" | "list">("month");
  const [date, setDate] = useState(
    selected?.schedule?.localDate || localToday(),
  );
  const [time, setTime] = useState(selected?.schedule?.localTime || "18:00");
  const [timezone, setTimezone] = useState(
    selected?.schedule?.timezone ||
      Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  const system = locale === "fa" ? "persian" : "gregory";
  const allDays = calendarGrid(month, system);
  const weekIndex = Math.max(
    0,
    Math.floor(allDays.findIndex((d) => d.iso === date) / 7),
  );
  const days =
    view === "week" ? allDays.slice(weekIndex * 7, weekIndex * 7 + 7) : allDays;
  const scheduled = docs
    .filter((p) => p.schedule)
    .sort((a, b) => a.schedule!.at.localeCompare(b.schedule!.at));
  const zones = Array.from(
    new Set([
      timezone,
      Intl.DateTimeFormat().resolvedOptions().timeZone,
      "Asia/Tehran",
      "UTC",
      ...Intl.supportedValuesOf("timeZone"),
    ]),
  );
  const choose = (p: Production) => {
    onSelect(p);
    if (p.schedule) {
      setDate(p.schedule.localDate);
      setTime(p.schedule.localTime);
      setTimezone(p.schedule.timezone);
    }
  };
  const ready = selected && !stageIssue(selected, 4);
  return (
    <div className="p-calendar-layout">
      <section className="p-panel">
        <div className="p-toolbar">
          <div className="p-inline">
            <CalendarDays />
            <h2>
              {calendarMonthName(month, locale)}{" "}
              {number(calendarParts(month, system).year, {
                useGrouping: false,
              })}
            </h2>
          </div>
          <div className="p-inline">
            <button
              className="s-button"
              aria-label={t("ماه قبل", "Previous month")}
              onClick={() => setMonth(shiftCalendarMonth(month, -1, system))}
            >
              <ChevronRight size={17} />
            </button>
            <button className="s-button" onClick={() => setMonth(localToday())}>
              {t("امروز", "Today")}
            </button>
            <button
              className="s-button"
              aria-label={t("ماه بعد", "Next month")}
              onClick={() => setMonth(shiftCalendarMonth(month, 1, system))}
            >
              <ChevronLeft size={17} />
            </button>
          </div>
          <div className="p-inline">
            <button
              className={view === "month" ? "selected" : ""}
              onClick={() => setView("month")}
            >
              {t("ماه", "Month")}
            </button>
            <button
              className={view === "week" ? "selected" : ""}
              onClick={() => setView("week")}
            >
              {t("هفتهٔ انتخابی", "Selected week")}
            </button>
            <button
              className={view === "list" ? "selected" : ""}
              onClick={() => setView("list")}
            >
              {t("فهرست", "List")}
            </button>
          </div>
        </div>
        {view !== "list" ? (
          <>
            <div className="p-weekdays">
              {(locale === "fa"
                ? [
                    "شنبه",
                    "یکشنبه",
                    "دوشنبه",
                    "سه‌شنبه",
                    "چهارشنبه",
                    "پنجشنبه",
                    "جمعه",
                  ]
                : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
              ).map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            <div className="p-month-grid">
              {days.map((d) => (
                <div
                  key={d.iso}
                  className={`p-day ${d.inMonth ? "" : "muted"} ${d.iso === localToday() ? "today" : ""}`}
                >
                  <button
                    className="p-day-number"
                    onClick={() => setDate(d.iso)}
                  >
                    {number(d.day)}
                  </button>
                  {scheduled
                    .filter((p) => p.schedule!.localDate === d.iso)
                    .map((p) => (
                      <button
                        key={p.id}
                        className={`p-calendar-event ${p.id === selected?.id ? "selected" : ""}`}
                        onClick={() => choose(p)}
                      >
                        <strong>{p.input.title}</strong>
                        <small>
                          {p.schedule!.localTime} · {p.input.channel}
                        </small>
                      </button>
                    ))}
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="p-agenda">
            {scheduled.map((p) => (
              <button
                className="p-agenda-item"
                key={p.id}
                onClick={() => choose(p)}
              >
                <strong>{p.input.title}</strong>
                <span>
                  {formatCalendarDate(p.schedule!.localDate, locale, true)} ·{" "}
                  {p.schedule!.localTime} · {p.schedule!.timezone}
                </span>
                <small>
                  {Date.parse(p.schedule!.at) < Date.now()
                    ? t(
                        "موعد رسیده؛ وضعیت انتشار رو خودت بررسی کن",
                        "Due; check publication manually",
                      )
                    : t("یادآوری تنظیم شده", "Reminder scheduled")}
                </small>
              </button>
            ))}
            {!scheduled.length && (
              <div className="p-empty">
                <Bell />
                <p>{t("هنوز زمانی انتخاب نکردی.", "No release times yet.")}</p>
              </div>
            )}
          </div>
        )}
        <p className="p-hint">
          {t(
            "هر کارت با تاریخ و منطقهٔ زمانی خودش نمایش داده می‌شه. رسیدن موعد به معنی منتشرشدن نیست.",
            "Each card uses its selected date and timezone. A due reminder does not mean the content was published.",
          )}
        </p>
      </section>
      <aside className="p-panel">
        <h2>{t("برای انتشار آماده‌ای؟", "Ready to publish?")}</h2>
        <Field label={t("محتوا", "Content")}>
          <select
            value={selected?.id || ""}
            onChange={(e) => {
              const p = docs.find((d) => d.id === e.target.value);
              if (p) choose(p);
            }}
          >
            <option value="" disabled>
              {t("یک محتوا انتخاب کن", "Select content")}
            </option>
            {docs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.input.title || t("بدون عنوان", "Untitled")}
              </option>
            ))}
          </select>
        </Field>
        {selected && (
          <>
            <span className="p-badge">{selected.input.channel}</span>
            <DatePicker
              label={t("روز انتشار", "Release date")}
              value={date}
              onChange={setDate}
            />
            <Field label={t("ساعت", "Time")}>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </Field>
            <Field label={t("منطقهٔ زمانی", "Timezone")}>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              >
                {zones.map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </select>
            </Field>
            {!ready && (
              <p className="p-hint">
                {t(
                  "اول سناریو، خروجی، کاور و کپشن رو تأیید کن.",
                  "Approve the story, output, cover and caption first.",
                )}
              </p>
            )}
            <button
              className="s-button s-primary"
              disabled={busy || !ready}
              onClick={() =>
                void transition("schedule", { date, time, timezone })
              }
            >
              <Bell size={17} />
              {t("ثبت یادآوری انتشار", "Set release reminder")}
            </button>
            {selected.schedule && exportCalendar && <button className="s-button" disabled={busy} onClick={exportCalendar}>
              <CalendarDays size={17}/>{t("دریافت فایل تقویم (.ics)", "Export calendar file (.ics)")}
            </button>}
            {selected.schedule && (
              <button
                className="s-button"
                disabled={busy}
                onClick={() => void transition("unschedule")}
              >
                {t("حذف یادآوری", "Remove reminder")}
              </button>
            )}
            <button
              className="s-button"
              disabled={busy || !ready}
              onClick={exportPackage}
            >
              <Download size={17} />
              {t("آماده‌کردن پوشهٔ انتشار", "Build publication folder")}
            </button>
          </>
        )}
        <div className="p-callout tint-2">
          <Bell size={21} />
          <p>
            {t(
              "یادآوری محلی است. فایل ICS را می‌توان در Google Calendar وارد کرد. انتشار در Buffer یا حساب اجتماعی خودکار نیست.",
              "Local reminders while Cutora is running. Missed reminders are checked when you reopen it.",
            )}
          </p>
        </div>
        <button className="s-button" disabled>
          {t(
            "انتشار خودکار — حسابی متصل نیست",
            "Auto publishing — no account connected",
          )}
        </button>
      </aside>
    </div>
  );
}
