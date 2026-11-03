import { useId, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useLanguage } from '../i18n';
import {
  addCalendarDays,
  calendarGrid,
  calendarMonthName,
  calendarParts,
  formatCalendarDate,
  localToday,
  monthStart,
  moveCalendarMonth,
  shiftCalendarMonth,
} from './calendar';

/** Date-only ISO stays Gregorian for IPC; the visible calendar follows the UI language. */
export function DatePicker({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (iso: string) => void;
  label: string;
}) {
  const { locale, text: t, number } = useLanguage();
  const calendar = locale === 'fa' ? 'persian' : 'gregory';
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => value || localToday());
  const [focused, setFocused] = useState(() => value || localToday());
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const parts = calendarParts(view, calendar);
  const first = monthStart(view, calendar);
  const days = calendarGrid(view, calendar);
  const close = () => {
    popup.current?.hidePopover();
    trigger.current?.focus();
  };
  const choose = (iso: string) => {
    onChange(iso);
    close();
  };
  const show = () => {
    if (open) return;
    const current = value || localToday();
    setView(current);
    setFocused(current);
    const rect = trigger.current!.getBoundingClientRect();
    const width = Math.min(330, window.innerWidth - 24);
    const height = 400;
    setPosition({
      left: Math.max(
        12,
        Math.min(locale === 'fa' ? rect.right - width : rect.left, window.innerWidth - width - 12),
      ),
      top:
        rect.bottom + height < window.innerHeight - 12
          ? rect.bottom + 8
          : Math.max(12, rect.top - height - 8),
    });
    requestAnimationFrame(() =>
      popup.current?.querySelector<HTMLButtonElement>(`button[data-day="${current}"]`)?.focus(),
    );
  };
  const navigate = (amount: number) => {
    const next = shiftCalendarMonth(view, amount, calendar);
    setView(next);
    setFocused(next);
  };
  const weekdays =
    locale === 'fa'
      ? ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const monthOptions = Array.from({ length: 12 }, (_, i) => {
    const iso = shiftCalendarMonth(first, i + 1 - parts.month, calendar);
    return { value: i + 1, label: calendarMonthName(iso, locale) };
  });
  return (
    <div className="s-date-field">
      <button
        type="button"
        ref={trigger}
        popoverTarget={id}
        popoverTargetAction="toggle"
        className={`s-date-trigger ${value ? 'has-value' : ''}`}
        aria-label={`${label}${value ? `: ${formatCalendarDate(value, locale)}` : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        onClick={show}
      >
        <span>{value ? formatCalendarDate(value, locale) : t('انتخاب روز', 'Choose a day')}</span>
        <CalendarDays size={16} />
      </button>
      <div
        id={id}
        ref={popup}
        popover="auto"
        role="dialog"
        aria-label={t('انتخاب تاریخ شمسی', 'Choose a date')}
        className="s-calendar-popover"
        style={position}
        onToggle={(event) => setOpen((event.nativeEvent as ToggleEvent).newState === 'open')}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            close();
          }
        }}
      >
        <header className="s-calendar-heading">
          <strong>{t('روز فیلم‌برداری', 'Recorded on')}</strong>
          <button
            type="button"
            className="s-icon"
            aria-label={t('بستن تقویم', 'Close calendar')}
            onClick={close}
          >
            <X size={17} />
          </button>
        </header>
        <div className="s-calendar-navigation">
          <button
            type="button"
            className="s-icon"
            aria-label={t('ماه قبل', 'Previous month')}
            onClick={() => navigate(-1)}
          >
            {locale === 'fa' ? <ChevronRight size={19} /> : <ChevronLeft size={19} />}
          </button>
          <select
            aria-label={t('ماه', 'Month')}
            value={parts.month}
            onChange={(event) => navigate(Number(event.target.value) - parts.month)}
          >
            {monthOptions.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          <select
            aria-label={t('سال', 'Year')}
            value={parts.year}
            onChange={(event) => navigate((Number(event.target.value) - parts.year) * 12)}
          >
            {Array.from({ length: 121 }, (_, i) => parts.year - 100 + i).map((year) => (
              <option key={year} value={year}>
                {number(year, { useGrouping: false })}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="s-icon"
            aria-label={t('ماه بعد', 'Next month')}
            onClick={() => navigate(1)}
          >
            {locale === 'fa' ? <ChevronLeft size={19} /> : <ChevronRight size={19} />}
          </button>
        </div>
        <div className="s-calendar-weekdays" aria-hidden="true">
          {weekdays.map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>
        <div
          className="s-calendar-days"
          role="grid"
          aria-label={`${calendarMonthName(view, locale)} ${number(parts.year, { useGrouping: false })}`}
          onKeyDown={(event) => {
            let next: string | undefined;
            if (event.key === 'ArrowLeft')
              next = addCalendarDays(focused, locale === 'fa' ? 1 : -1);
            if (event.key === 'ArrowRight')
              next = addCalendarDays(focused, locale === 'fa' ? -1 : 1);
            if (event.key === 'ArrowUp') next = addCalendarDays(focused, -7);
            if (event.key === 'ArrowDown') next = addCalendarDays(focused, 7);
            if (event.key === 'PageUp')
              next = moveCalendarMonth(focused, event.shiftKey ? -12 : -1, calendar);
            if (event.key === 'PageDown')
              next = moveCalendarMonth(focused, event.shiftKey ? 12 : 1, calendar);
            if (event.key === 'Home' || event.key === 'End') {
              const weekday =
                (new Date(focused + 'T12:00:00Z').getUTCDay() - (locale === 'fa' ? 6 : 0) + 7) % 7;
              next = addCalendarDays(focused, (event.key === 'Home' ? 0 : 6) - weekday);
            }
            if (next) {
              event.preventDefault();
              setFocused(next);
              setView(next);
              requestAnimationFrame(() =>
                popup.current
                  ?.querySelector<HTMLButtonElement>(`button[data-day="${next}"]`)
                  ?.focus(),
              );
            }
          }}
        >
          {Array.from({ length: 6 }, (_, row) => (
            <div role="row" className="s-calendar-week" key={row}>
              {days.slice(row * 7, row * 7 + 7).map((day) => (
                <button
                  type="button"
                  role="gridcell"
                  key={day.iso}
                  data-day={day.iso}
                  tabIndex={focused === day.iso ? 0 : -1}
                  aria-selected={value === day.iso}
                  aria-current={day.iso === localToday() ? 'date' : undefined}
                  aria-label={formatCalendarDate(day.iso, locale, true)}
                  className={`${day.inMonth ? '' : 'outside-month'} ${day.iso === localToday() ? 'is-today' : ''} ${day.iso === value ? 'is-selected' : ''}`}
                  onFocus={() => setFocused(day.iso)}
                  onClick={() => choose(day.iso)}
                >
                  {number(day.day)}
                </button>
              ))}
            </div>
          ))}
        </div>
        <footer className="s-calendar-footer">
          <button type="button" onClick={() => choose(localToday())}>
            {t('امروز', 'Today')}
          </button>
          <span>{t('تقویم شمسی', 'Gregorian calendar')}</span>
          <button type="button" onClick={() => choose('')}>
            {t('پاک کردن', 'Clear')}
          </button>
        </footer>
      </div>
    </div>
  );
}
