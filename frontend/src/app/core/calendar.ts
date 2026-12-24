import { count } from './plural';

/**
 * Date functions of the calendar (F-CAL-02 to F-CAL-04, D-117). A day is the text `YYYY-MM-DD` and a month is `YYYY-MM`. Nothing here reads the
 * clock or a time zone: the studio day of an instant is decided where an instant becomes a day (cutoff.ts, format.ts), so the same input gives the
 * same grid in every zone. The calendar of the site starts its week on Monday, as the day list of the site does (`DAYS` starts with `mon`).
 */
export type DayKey = string;

/** 0 is Sunday, 1 is Monday, as `Date.getUTCDay`. Monday: the site lists its days from `mon` (validators.ts). */
export const WEEK_START = 1;

export interface GridCell {
  day: DayKey;
  /** False for a day of the month before or after the shown month; the calendar leaves such a cell empty. */
  inMonth: boolean;
}

const DAY_MS = 86_400_000;
const PARTS = /^(\d{4})-(\d{2})-(\d{2})$/;
const WEEK_FORMAT = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long' });
const LONG_FORMAT = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const TITLE_FORMAT = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' });

function split(day: DayKey): { y: number; m: number; d: number } {
  const hit = PARTS.exec(day);
  if (!hit) throw new Error(`not a day: ${day}`);
  return { y: Number(hit[1]), m: Number(hit[2]), d: Number(hit[3]) };
}

const toTime = (day: DayKey): number => {
  const { y, m, d } = split(day);
  return Date.UTC(y, m - 1, d);
};
const toDay = (time: number): DayKey => new Date(time).toISOString().slice(0, 10);
const daysIn = (y: number, m: number): number => new Date(Date.UTC(y, m, 0)).getUTCDate();
const pad = (n: number): string => String(n).padStart(2, '0');

export const addDays = (day: DayKey, n: number): DayKey => toDay(toTime(day) + n * DAY_MS);

/** The same day number in another month; a month that is too short gives its last day (31 January plus one month is 28 February). */
export function addMonths(day: DayKey, n: number): DayKey {
  const { y, m, d } = split(day);
  const total = y * 12 + (m - 1) + n;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  return `${year}-${pad(month)}-${pad(Math.min(d, daysIn(year, month)))}`;
}

export const monthOf = (day: DayKey): string => day.slice(0, 7);
export const monthStart = (month: string): DayKey => `${month}-01`;
export const dayNumber = (day: DayKey): number => split(day).d;

export function monthEnd(month: string): DayKey {
  const { y, m } = split(monthStart(month));
  return `${month}-${pad(daysIn(y, m))}`;
}

/** The place of a day in its week, 0 for the first day of the week. */
const placeInWeek = (day: DayKey, weekStart: number): number => (new Date(toTime(day)).getUTCDay() - weekStart + 7) % 7;

/** The month as six rows of seven cells, always six, so the calendar never changes its height. */
export function monthGrid(month: string, weekStart: number = WEEK_START): GridCell[][] {
  const first = monthStart(month);
  const start = addDays(first, -placeInWeek(first, weekStart));
  const rows: GridCell[][] = [];
  for (let row = 0; row < 6; row++) {
    rows.push(
      Array.from({ length: 7 }, (_, col) => {
        const day = addDays(start, row * 7 + col);
        return { day, inMonth: monthOf(day) === month };
      }),
    );
  }
  return rows;
}

/** The weekday names, starting with the first day of the week: "Monday" and "Mon". */
export function weekdayNames(weekStart: number = WEEK_START): { short: string; long: string }[] {
  const sunday = Date.UTC(2024, 0, 7); // a Sunday
  return Array.from({ length: 7 }, (_, i) => {
    const long = WEEK_FORMAT.format(new Date(sunday + ((weekStart + i) % 7) * DAY_MS));
    return { long, short: long.slice(0, 3) };
  });
}

/** "December 2026". */
export const monthTitle = (month: string): string => TITLE_FORMAT.format(new Date(toTime(monthStart(month))));

/** "Saturday 26 December 2026", written from the parts so that no browser adds a comma. */
export function dayLong(day: DayKey): string {
  const part = (type: string): string => LONG_FORMAT.formatToParts(new Date(toTime(day))).find((p) => p.type === type)?.value ?? '';
  return `${part('weekday')} ${part('day')} ${part('month')} ${part('year')}`;
}

export interface DayState {
  /** The number of sessions of the day (every class that is shown). */
  sessions: number;
  /** True for a day before the cutoff date. */
  disabled: boolean;
  /** True for the cutoff day itself. */
  cutoff: boolean;
}

/** The accessible name of a day: the date and what the visitor can do with it. The chosen state is `aria-pressed`, not part of the name. */
export function dayName(day: DayKey, state: DayState): string {
  if (state.disabled) return `${dayLong(day)}, not available`;
  const what = state.sessions > 0 ? count(state.sessions, 'session', 'sessions') : 'no classes';
  return `${dayLong(day)}, ${what}${state.cutoff ? ', first day you can choose' : ''}`;
}

/** The day that a key moves the focus to, or null when the grid does not use the key. */
export function moveFocus(day: DayKey, key: string, weekStart: number = WEEK_START): DayKey | null {
  switch (key) {
    case 'ArrowLeft':
      return addDays(day, -1);
    case 'ArrowRight':
      return addDays(day, 1);
    case 'ArrowUp':
      return addDays(day, -7);
    case 'ArrowDown':
      return addDays(day, 7);
    case 'Home':
      return addDays(day, -placeInWeek(day, weekStart));
    case 'End':
      return addDays(day, 6 - placeInWeek(day, weekStart));
    case 'PageUp':
      return addMonths(day, -1);
    case 'PageDown':
      return addMonths(day, 1);
    default:
      return null;
  }
}
