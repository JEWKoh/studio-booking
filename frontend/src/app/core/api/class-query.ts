import { ApiError, FieldError } from './api-error';
import { ClassListParams } from './booking-api';
import { AppliedClassFilters } from './generated';
import { DAYS, LEVELS } from '../validation/validators';

// The query rules of SPEC.md 5.5 for GET /api/v1/classes/, the same as backend/booking/catalog.py. DemoBookingApi answers
// by these rules, so the demo and the Django API refuse and cut the same input.
export const PARAMETERS = ['q', 'level', 'max_price', 'min_duration', 'max_duration', 'day', 'ordering', 'page', 'page_size'] as const;
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const SEARCH_MAX = 64;
export const DEFAULT_ORDERING = 'title';
export const DEFAULT_PAGE_SIZE = 12;
export const MAX_PAGE_SIZE = 50;
export const SAFE_NAME = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;
const PRICE = /^\d{1,6}(\.\d{1,2})?$/;
export const WHOLE = /^\d{1,9}$/;

export const isSlug = (value: string): boolean => value.length <= 60 && SLUG_PATTERN.test(value);

/** NFC, whitespace runs to one space, control characters removed, trimmed, cut to 64 characters. */
export function normaliseSearch(value: string): { text: string; truncated: boolean } {
  const cleaned = value.normalize('NFC').replace(/\s+/gu, ' ').replace(/\p{Cc}/gu, '').trim();
  const characters = Array.from(cleaned);
  if (characters.length > SEARCH_MAX) return { text: characters.slice(0, SEARCH_MAX).join('').trimEnd(), truncated: true };
  return { text: cleaned, truncated: false };
}

export interface ClassQuery {
  q: string;
  qTruncated: boolean;
  level: string | null;
  maxPriceCents: number | null;
  minDuration: number | null;
  maxDuration: number | null;
  day: string | null;
  ordering: string;
  page: number;
  pageSize: number;
}

const DECIMAL = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
/** The API's decimal text for an amount in cents: 7000 is "70.00" (NF-FE-07: Intl, no hand-built format). */
export const formatCents = (cents: number): string => DECIMAL.format(cents / 100);

export function appliedFilters(query: ClassQuery): AppliedClassFilters {
  return {
    q: query.q,
    q_truncated: query.qTruncated,
    ...(query.level ? { level: query.level as AppliedClassFilters['level'] } : {}),
    ...(query.maxPriceCents !== null ? { max_price: formatCents(query.maxPriceCents) } : {}),
    ...(query.minDuration !== null ? { min_duration: query.minDuration } : {}),
    ...(query.maxDuration !== null ? { max_duration: query.maxDuration } : {}),
    ...(query.day ? { day: query.day as AppliedClassFilters['day'] } : {}),
    ordering: query.ordering,
    page: query.page,
    page_size: query.pageSize,
  };
}

const VALIDATION_DETAIL = 'Some details need fixing.';

/** Unknown and repeated names are refused; a name is shown only when it is a plain identifier (never raw input). */
export function parseClassQuery(params: ClassListParams): ClassQuery {
  const errors: FieldError[] = [];
  const add = (field: string, code: string, message: string) => errors.push({ field, code, message });
  const query: ClassQuery = {
    q: '', qTruncated: false, level: null, maxPriceCents: null, minDuration: null, maxDuration: null, day: null,
    ordering: DEFAULT_ORDERING, page: 1, pageSize: DEFAULT_PAGE_SIZE,
  };
  const given = new Map<string, string>();
  for (const [name, value] of Object.entries(params)) {
    if (!(PARAMETERS as readonly string[]).includes(name)) add(SAFE_NAME.test(name) ? name : '_unknown', 'unknown_parameter', 'This parameter is not accepted.');
    else if (value !== '') given.set(name, value);
  }
  const duration = (name: string): number | null => {
    const v = given.get(name);
    if (v === undefined) return null;
    if (!WHOLE.test(v) || Number(v) < 1 || Number(v) > 1440) add(name, 'out_of_range', 'Use whole minutes from 1 to 1440.');
    return Number(v);
  };
  const positive = (name: string, fallback: number, max = Infinity): number => {
    const v = given.get(name);
    if (v === undefined) return fallback;
    if (!WHOLE.test(v) || Number(v) < 1) add(name, 'invalid_page', 'Use a whole number from 1.');
    else if (Number(v) > max) add(name, 'too_large', `Use at most ${max}.`);
    return Number(v);
  };

  const level = given.get('level');
  if (level !== undefined) {
    if ((LEVELS as readonly string[]).includes(level)) query.level = level;
    else add('level', 'invalid_choice', 'Choose beginner, intermediate or advanced.');
  }
  const price = given.get('max_price');
  if (price !== undefined) {
    if (PRICE.test(price)) {
      query.maxPriceCents = Math.round(Number(price) * 100); // at most 6 digits and 2 decimals: exact after rounding
    } else add('max_price', 'invalid_price', 'Use an amount like 70 or 70.00.');
  }
  query.minDuration = duration('min_duration');
  query.maxDuration = duration('max_duration');
  const day = given.get('day');
  if (day !== undefined) {
    if ((DAYS as readonly string[]).includes(day)) query.day = day;
    else add('day', 'invalid_choice', 'Choose mon, tue, wed, thu, fri, sat or sun.');
  }
  const ordering = given.get('ordering');
  if (ordering !== undefined) {
    if (['title', 'price', 'next_session'].includes(ordering.replace(/^-/, '')) && !ordering.startsWith('--')) query.ordering = ordering;
    else add('ordering', 'invalid_choice', 'Choose title, price or next_session, with an optional minus.');
  }
  query.page = positive('page', 1);
  query.pageSize = positive('page_size', DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
  const q = given.get('q');
  if (q !== undefined) {
    const searched = normaliseSearch(q);
    query.q = searched.text;
    query.qTruncated = searched.truncated;
  }
  if (errors.length > 0) throw new ApiError('E_VALIDATION', 400, VALIDATION_DETAIL, errors);
  return query;
}

/** A relative link to another page: the parameters as given (q as normalised), page last. */
export function pageLink(params: ClassListParams, normalisedQ: string, page: number): string {
  const pairs: [string, string][] = [];
  for (const [name, value] of Object.entries(params)) {
    if (name === 'page' || value === '') continue;
    const shown = name === 'q' ? normalisedQ : value;
    if (name === 'q' && shown === '') continue;
    pairs.push([name, shown]);
  }
  pairs.push(['page', String(page)]);
  return `/api/v1/classes/?${new URLSearchParams(pairs).toString()}`;
}
