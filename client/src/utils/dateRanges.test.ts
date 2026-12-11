import { describe, expect, it } from 'vitest';
import {
  formatCalendarDate,
  getPresetRange,
  getTodayLocal,
  isValidDateRange,
  parseCalendarDate,
} from './dateRanges';

describe('dateRanges', () => {
  it('returns today as the current local calendar date', () => {
    const now = new Date(2026, 11, 11, 23, 45, 0); // local Dec 11, 2026
    expect(formatCalendarDate(getTodayLocal(now))).toBe('2026-12-11');
  });

  it('returns yesterday as the previous calendar date', () => {
    const now = new Date(2026, 2, 1, 9, 0, 0); // Mar 1, 2026
    expect(getPresetRange('yesterday', now)).toEqual({
      startDate: '2026-02-28',
      endDate: '2026-02-28',
    });
  });

  it('returns last week as the previous complete Monday-to-Sunday week', () => {
    // Wed Dec 11, 2026 => current week Mon Dec 7..Sun Dec 13, previous week Mon Nov 30..Sun Dec 6
    const now = new Date(2026, 11, 11);
    expect(getPresetRange('last_week', now)).toEqual({
      startDate: '2026-11-30',
      endDate: '2026-12-06',
    });
  });

  it('returns last week correctly when today is Monday', () => {
    // Mon Dec 7, 2026 => previous week Mon Nov 30..Sun Dec 6
    const now = new Date(2026, 11, 7);
    expect(getPresetRange('last_week', now)).toEqual({
      startDate: '2026-11-30',
      endDate: '2026-12-06',
    });
  });

  it('returns last week correctly when today is Sunday', () => {
    // Sun Dec 13, 2026 => current week Mon Dec 7..Sun Dec 13, previous week Mon Nov 30..Sun Dec 6
    const now = new Date(2026, 11, 13);
    expect(getPresetRange('last_week', now)).toEqual({
      startDate: '2026-11-30',
      endDate: '2026-12-06',
    });
  });

  it('returns last 28 days as 28 complete days excluding today', () => {
    const now = new Date(2026, 11, 11); // Dec 11, 2026
    expect(getPresetRange('last_28_days', now)).toEqual({
      startDate: '2026-11-13',
      endDate: '2026-12-10',
    });
  });

  it('handles month and year boundaries correctly', () => {
    const newYearsDay = new Date(2026, 0, 1); // Jan 1, 2026
    expect(getPresetRange('yesterday', newYearsDay)).toEqual({
      startDate: '2025-12-31',
      endDate: '2025-12-31',
    });
    expect(getPresetRange('last_28_days', newYearsDay)).toEqual({
      startDate: '2025-12-04',
      endDate: '2025-12-31',
    });

    // Leap year boundary (2028 is a leap year)
    const afterLeapDay = new Date(2028, 2, 1); // Mar 1, 2028
    expect(getPresetRange('yesterday', afterLeapDay)).toEqual({
      startDate: '2028-02-29',
      endDate: '2028-02-29',
    });
  });

  it('passes through and validates custom dates', () => {
    expect(parseCalendarDate('2026-01-01')).toEqual({ year: 2026, month: 1, day: 1 });
    expect(parseCalendarDate('2026-02-31')).toBeNull();
    expect(isValidDateRange('2026-01-01', '2026-12-31')).toBe(true);
    expect(isValidDateRange('2026-01-01', '2026-01-01')).toBe(true);
  });

  it('rejects invalid date ranges', () => {
    expect(isValidDateRange('2026-12-31', '2026-01-01')).toBe(false);
    expect(isValidDateRange('invalid', '2026-01-01')).toBe(false);
    expect(isValidDateRange('2026-01-01', '')).toBe(false);
  });
});
