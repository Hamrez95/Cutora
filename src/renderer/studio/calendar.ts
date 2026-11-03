export type CalendarSystem = 'persian' | 'gregory';
const formatters = new Map<CalendarSystem, Intl.DateTimeFormat>();
function dateOnly(iso: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error('Invalid calendar date');
  const date = new Date(`${iso}T12:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== iso)
    throw new Error('Invalid calendar date');
  return date;
}
export function calendarParts(iso: string, calendar: CalendarSystem) {
  let formatter = formatters.get(calendar);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US-u-nu-latn', {
      calendar,
      timeZone: 'UTC',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    });
    formatters.set(calendar, formatter);
  }
  const parts = formatter.formatToParts(dateOnly(iso));
  const part = (name: string) => Number(parts.find((p) => p.type === name)!.value);
  return { year: part('year'), month: part('month'), day: part('day') };
}
export function addCalendarDays(iso: string, amount: number): string {
  const date = dateOnly(iso);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}
export function monthStart(iso: string, calendar: CalendarSystem): string {
  return addCalendarDays(iso, 1 - calendarParts(iso, calendar).day);
}
export function shiftCalendarMonth(iso: string, amount: number, calendar: CalendarSystem): string {
  let start = monthStart(iso, calendar);
  for (let i = 0; i < Math.abs(amount); i++)
    start = monthStart(addCalendarDays(start, amount > 0 ? 32 : -1), calendar);
  return start;
}
export function moveCalendarMonth(iso: string, amount: number, calendar: CalendarSystem): string {
  const start = shiftCalendarMonth(iso, amount, calendar);
  const next = shiftCalendarMonth(start, 1, calendar);
  const length = Math.round((dateOnly(next).getTime() - dateOnly(start).getTime()) / 86400000);
  return addCalendarDays(start, Math.min(calendarParts(iso, calendar).day, length) - 1);
}
export function calendarGrid(iso: string, calendar: CalendarSystem) {
  const first = monthStart(iso, calendar);
  const target = calendarParts(first, calendar);
  const offset = (dateOnly(first).getUTCDay() - (calendar === 'persian' ? 6 : 0) + 7) % 7;
  return Array.from({ length: 42 }, (_, i) => {
    const value = addCalendarDays(first, i - offset);
    const parts = calendarParts(value, calendar);
    return {
      iso: value,
      ...parts,
      inMonth: parts.year === target.year && parts.month === target.month,
    };
  });
}
export function formatCalendarDate(iso: string, locale: 'fa' | 'en', long = false) {
  return new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR' : 'en-US', {
    calendar: locale === 'fa' ? 'persian' : 'gregory',
    timeZone: 'UTC',
    year: 'numeric',
    month: long ? 'long' : '2-digit',
    day: '2-digit',
  }).format(dateOnly(iso));
}
export function calendarMonthName(iso: string, locale: 'fa' | 'en') {
  return new Intl.DateTimeFormat(locale === 'fa' ? 'fa-IR' : 'en-US', {
    calendar: locale === 'fa' ? 'persian' : 'gregory',
    timeZone: 'UTC',
    month: 'long',
  }).format(dateOnly(iso));
}
export function localToday() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
