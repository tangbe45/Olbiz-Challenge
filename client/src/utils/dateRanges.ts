export type PeriodPreset = 'today' | 'yesterday' | 'last_week' | 'last_28_days' | 'custom';

export type DateRange = {
  startDate: string;
  endDate: string;
};

type CalendarDate = {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
};

const pad2 = (value: number): string => String(value).padStart(2, '0');

export const formatCalendarDate = ({ year, month, day }: CalendarDate): string =>
  `${year}-${pad2(month)}-${pad2(day)}`;

export const parseCalendarDate = (value: string): CalendarDate | null => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
};

export const isValidDateRange = (startDate: string, endDate: string): boolean => {
  const start = parseCalendarDate(startDate);
  const end = parseCalendarDate(endDate);
  if (!start || !end) return false;
  return formatCalendarDate(start) <= formatCalendarDate(end);
};

const toCalendarDate = (date: Date): CalendarDate => ({
  year: date.getFullYear(),
  month: date.getMonth() + 1,
  day: date.getDate(),
});

const fromCalendarDateUtc = ({ year, month, day }: CalendarDate): Date =>
  new Date(Date.UTC(year, month - 1, day));

export const addDays = (calendarDate: CalendarDate, days: number): CalendarDate => {
  const date = fromCalendarDateUtc(calendarDate);
  date.setUTCDate(date.getUTCDate() + days);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
};

const startOfWeekMonday = (calendarDate: CalendarDate): CalendarDate => {
  // JS/UTC getUTCDay(): Sunday=0, Monday=1, ..., Saturday=6
  const dayOfWeek = fromCalendarDateUtc(calendarDate).getUTCDay();
  const diffFromMonday = (dayOfWeek + 6) % 7; // Monday -> 0, Sunday -> 6
  return addDays(calendarDate, -diffFromMonday);
};

export const getTodayLocal = (now: Date = new Date()): CalendarDate => toCalendarDate(now);

export const getPresetRange = (preset: Exclude<PeriodPreset, 'custom'>, now: Date = new Date()): DateRange => {
  const today = getTodayLocal(now);

  switch (preset) {
    case 'today': {
      const date = formatCalendarDate(today);
      return { startDate: date, endDate: date };
    }
    case 'yesterday': {
      const yesterday = addDays(today, -1);
      const date = formatCalendarDate(yesterday);
      return { startDate: date, endDate: date };
    }
    case 'last_week': {
      const currentWeekStart = startOfWeekMonday(today);
      const previousWeekStart = addDays(currentWeekStart, -7);
      const previousWeekEnd = addDays(previousWeekStart, 6);
      return {
        startDate: formatCalendarDate(previousWeekStart),
        endDate: formatCalendarDate(previousWeekEnd),
      };
    }
    case 'last_28_days': {
      const end = addDays(today, -1); // exclude today
      const start = addDays(end, -27); // 28 complete days total
      return {
        startDate: formatCalendarDate(start),
        endDate: formatCalendarDate(end),
      };
    }
  }
};

export const getPeriodLabel = (preset: PeriodPreset): string => {
  switch (preset) {
    case 'today':
      return 'Today';
    case 'yesterday':
      return 'Yesterday';
    case 'last_week':
      return 'Last week';
    case 'last_28_days':
      return 'Last 28 days';
    case 'custom':
      return 'Custom dates';
  }
};
