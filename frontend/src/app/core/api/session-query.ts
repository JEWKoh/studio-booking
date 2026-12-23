import { ApiError, FieldError } from './api-error';
import { SessionListParams } from './booking-api';
import { SAFE_NAME, WHOLE, isSlug } from './class-query';
import { AppliedSessionFilters } from './generated';
import { DAYS, LEVELS } from '../validation/validators';

// The query rules of SPEC.md 5.5 for GET /api/v1/sessions/, the same as backend/booking/catalog.py (D-51: ordering is
// starts_at only). DemoBookingApi answers by these rules, so the demo and the Django API refuse the same input.
export const SESSION_PARAMETERS = ['class', 'date', 'day', 'level', 'available_only', 'ordering', 'page', 'page_size'] as const;
export const SESSION_ORDERING = 'starts_at';
export const DEFAULT_SESSION_PAGE_SIZE = 20;
export const MAX_SESSION_PAGE_SIZE = 100;
// Same range as backend/booking/catalog.py: years below 100 would be read as 19xx by Date.UTC, and year 9999 overflows the day window.
const MIN_YEAR = 1000;
const MAX_YEAR = 9998;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface SessionQuery {
  classSlug: string | null;
  date: string | null;
  day: string | null;
  level: string | null;
  availableOnly: boolean;
  page: number;
  pageSize: number;
}

/** True for a day that exists in the calendar, in years 1000 to 9998, given as YYYY-MM-DD with ASCII digits. */
export function isCalendarDate(value: string): boolean {
  const m = DATE.exec(value);
  if (!m) return false;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (year < MIN_YEAR || year > MAX_YEAR) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
}

export function appliedSessionFilters(query: SessionQuery): AppliedSessionFilters {
  return {
    ...(query.classSlug ? { class: query.classSlug } : {}),
    ...(query.date ? { date: query.date } : {}),
    ...(query.day ? { day: query.day as AppliedSessionFilters['day'] } : {}),
    ...(query.level ? { level: query.level as AppliedSessionFilters['level'] } : {}),
    ...(query.availableOnly ? { available_only: true } : {}),
    ordering: SESSION_ORDERING,
    page: query.page,
    page_size: query.pageSize,
  };
}

/** Unknown names are refused; a name is shown only when it is a plain identifier (never raw input). */
export function parseSessionQuery(params: SessionListParams): SessionQuery {
  const errors: FieldError[] = [];
  const add = (field: string, code: string, message: string) => errors.push({ field, code, message });
  const query: SessionQuery = { classSlug: null, date: null, day: null, level: null, availableOnly: false, page: 1, pageSize: DEFAULT_SESSION_PAGE_SIZE };
  const given = new Map<string, string>();
  for (const [name, value] of Object.entries(params)) {
    if (!(SESSION_PARAMETERS as readonly string[]).includes(name)) add(SAFE_NAME.test(name) ? name : '_unknown', 'unknown_parameter', 'This parameter is not accepted.');
    else if (value !== '') given.set(name, value);
  }
  const positive = (name: string, fallback: number, max = Infinity): number => {
    const v = given.get(name);
    if (v === undefined) return fallback;
    if (!WHOLE.test(v) || Number(v) < 1) add(name, 'invalid_page', 'Use a whole number from 1.');
    else if (Number(v) > max) add(name, 'too_large', `Use at most ${max}.`);
    return Number(v);
  };
  const slug = given.get('class');
  if (slug !== undefined) {
    if (isSlug(slug)) query.classSlug = slug;
    else add('class', 'invalid_slug', 'Use a class slug such as wheel-throwing-basics.');
  }
  const date = given.get('date');
  if (date !== undefined) {
    if (isCalendarDate(date)) query.date = date;
    else add('date', 'invalid_date', 'Use the form YYYY-MM-DD.');
  }
  const day = given.get('day');
  if (day !== undefined) {
    if ((DAYS as readonly string[]).includes(day)) query.day = day;
    else add('day', 'invalid_choice', 'Choose mon, tue, wed, thu, fri, sat or sun.');
  }
  const level = given.get('level');
  if (level !== undefined) {
    if ((LEVELS as readonly string[]).includes(level)) query.level = level;
    else add('level', 'invalid_choice', 'Choose beginner, intermediate or advanced.');
  }
  const available = given.get('available_only');
  if (available !== undefined) {
    if (available === 'true' || available === 'false') query.availableOnly = available === 'true';
    else add('available_only', 'invalid_choice', 'Use true or false.');
  }
  const ordering = given.get('ordering');
  if (ordering !== undefined && ordering !== SESSION_ORDERING) add('ordering', 'invalid_choice', 'Choose starts_at.');
  query.page = positive('page', 1);
  query.pageSize = positive('page_size', DEFAULT_SESSION_PAGE_SIZE, MAX_SESSION_PAGE_SIZE);
  if (errors.length > 0) throw new ApiError('E_VALIDATION', 400, 'Some details need fixing.', errors);
  return query;
}

/** A relative link to another page of the sessions list: the parameters as given, page last. */
export function sessionPageLink(params: SessionListParams, page: number): string {
  const pairs = Object.entries(params).filter(([name, value]) => name !== 'page' && value !== '');
  pairs.push(['page', String(page)]);
  return `/api/v1/sessions/?${new URLSearchParams(pairs).toString()}`;
}
