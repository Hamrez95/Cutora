import { describe, expect, it } from 'vitest';
import {
  addCalendarDays,
  calendarGrid,
  calendarParts,
  formatCalendarDate,
  monthStart,
  moveCalendarMonth,
  shiftCalendarMonth,
} from '../src/renderer/studio/calendar';

describe('localized date-only calendar', () => {
  it('shows Persian dates while keeping the Gregorian ISO filter value unchanged', () => {
    expect(calendarParts('2026-11-02', 'persian')).toEqual({ year: 1405, month: 8, day: 11 });
    expect(formatCalendarDate('2026-11-02', 'fa')).toBe('۱۴۰۵/۰۸/۱۱');
    expect(calendarParts('2026-11-02', 'gregory')).toEqual({ year: 2026, month: 11, day: 2 });
    expect(monthStart('2026-11-02', 'persian')).toBe('2026-10-23');
  });
  it('crosses Nowruz and the Persian leap-year boundary without losing a day', () => {
    expect(calendarParts('2024-03-20', 'persian')).toEqual({ year: 1403, month: 1, day: 1 });
    expect(calendarParts('2025-03-20', 'persian')).toEqual({ year: 1403, month: 12, day: 30 });
    expect(calendarParts(addCalendarDays('2025-03-20', 1), 'persian')).toEqual({
      year: 1404,
      month: 1,
      day: 1,
    });
    expect(shiftCalendarMonth('2025-03-20', 1, 'persian')).toBe('2025-03-21');
    expect(shiftCalendarMonth('2025-03-21', -1, 'persian')).toBe('2025-02-19');
  });
  it('clamps keyboard month navigation in shorter months and respects Gregorian leap days', () => {
    expect(moveCalendarMonth('2024-01-31', 1, 'gregory')).toBe('2024-02-29');
    expect(moveCalendarMonth('2025-03-20', 12, 'persian')).toBe('2026-03-20');
    expect(calendarParts(moveCalendarMonth('2025-03-20', 12, 'persian'), 'persian')).toEqual({
      year: 1404,
      month: 12,
      day: 29,
    });
  });
  it('starts Persian weeks on Saturday, Gregorian weeks on Sunday and includes every date once', () => {
    for (const calendar of ['persian', 'gregory'] as const) {
      const cells = calendarGrid('2026-11-02', calendar);
      expect(cells).toHaveLength(42);
      expect(new Set(cells.map((c) => c.iso)).size).toBe(42);
      expect(new Date(cells[0].iso + 'T12:00:00Z').getUTCDay()).toBe(
        calendar === 'persian' ? 6 : 0,
      );
      expect(cells.filter((c) => c.inMonth).length).toBe(30);
      expect(cells.find((c) => c.iso === '2026-11-02')?.day).toBe(calendar === 'persian' ? 11 : 2);
    }
  });
  it('rejects invalid ISO values and keeps date-only arithmetic stable across timezone changes', () => {
    for (const iso of ['2026-02-30', '1405/08/11', 'bad', '2026-13-01'])
      expect(() => calendarParts(iso, 'persian')).toThrow();
    expect(addCalendarDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addCalendarDays('2026-03-21', -1)).toBe('2026-03-20');
  });
});
