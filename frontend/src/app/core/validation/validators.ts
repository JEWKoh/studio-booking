import { SERVER_CODES, ServerErrorCode, badResponse } from '../api/api-error';
import { ClassDetail, ClassList, ClassListItem, Health, NextSession, Problem, SessionList, SessionListItem, UpcomingSession } from '../api/generated';

// One hand-written validator per shape (D-14, NF-SEC-04). A value that does not fit is E_BAD_RESPONSE and is never used.
// Text is returned exactly as it came: validation never escapes or strips (NF-SEC-02).
type Obj = Record<string, unknown>;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const MONEY = /^\d{1,6}\.\d{2}$/;
export const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export const PICTURES = ['wheel', 'bowl', 'glaze', 'kids', 'mug', 'vase'] as const;

const fail = (): never => {
  throw badResponse();
};

function obj(value: unknown): Obj {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Obj) : fail();
}
const text = (o: Obj, key: string): string => (typeof o[key] === 'string' ? (o[key] as string) : fail());
const whole = (o: Obj, key: string, min = 0): number =>
  Number.isInteger(o[key]) && (o[key] as number) >= min ? (o[key] as number) : fail();
const flag = (o: Obj, key: string): boolean => (typeof o[key] === 'boolean' ? (o[key] as boolean) : fail());
const oneOf = <T extends string>(o: Obj, key: string, allowed: readonly T[]): T =>
  typeof o[key] === 'string' && (allowed as readonly string[]).includes(o[key] as string) ? (o[key] as T) : fail();
const matching = (o: Obj, key: string, pattern: RegExp): string => (pattern.test(text(o, key)) ? (o[key] as string) : fail());
const list = (o: Obj, key: string): unknown[] => (Array.isArray(o[key]) ? (o[key] as unknown[]) : fail());
const link = (o: Obj, key: string): void => {
  if (o[key] !== null && typeof o[key] !== 'string') fail();
};

function nextSession(value: unknown): NextSession | null {
  if (value === null) return null;
  const o = obj(value);
  whole(o, 'id', 1);
  matching(o, 'starts_at', INSTANT);
  whole(o, 'seats_left');
  return o as unknown as NextSession;
}

function classFacts(o: Obj): void {
  matching(o, 'slug', SLUG);
  text(o, 'title');
  text(o, 'summary');
  oneOf(o, 'level', LEVELS);
  whole(o, 'duration_minutes', 1);
  matching(o, 'price_per_person', MONEY);
  text(o, 'currency');
  oneOf(o, 'picture', PICTURES);
  if (!list(o, 'tags').every((t) => typeof t === 'string')) fail();
}

export function validateClassListItem(value: unknown): ClassListItem {
  const o = obj(value);
  classFacts(o);
  if (!('next_session' in o)) fail();
  nextSession(o['next_session']);
  return o as unknown as ClassListItem;
}

function appliedFilters(value: unknown): void {
  const o = obj(value);
  text(o, 'q');
  flag(o, 'q_truncated');
  if ('level' in o) oneOf(o, 'level', LEVELS);
  if ('max_price' in o) matching(o, 'max_price', MONEY);
  if ('min_duration' in o) whole(o, 'min_duration', 1);
  if ('max_duration' in o) whole(o, 'max_duration', 1);
  if ('day' in o) oneOf(o, 'day', DAYS);
  text(o, 'ordering');
  whole(o, 'page', 1);
  whole(o, 'page_size', 1);
}

export function validateClassList(value: unknown): ClassList {
  const o = obj(value);
  whole(o, 'count');
  link(o, 'next');
  link(o, 'previous');
  if (!('next' in o) || !('previous' in o)) fail();
  list(o, 'results').forEach(validateClassListItem);
  appliedFilters(o['applied']);
  return o as unknown as ClassList;
}

function upcomingSession(value: unknown): UpcomingSession {
  const o = obj(value);
  whole(o, 'id', 1);
  matching(o, 'starts_at', INSTANT);
  whole(o, 'capacity');
  whole(o, 'seats_left');
  flag(o, 'sold_out');
  return o as unknown as UpcomingSession;
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export function validateSessionListItem(value: unknown): SessionListItem {
  const o = obj(value);
  upcomingSession(o);
  const c = obj(o['class']);
  matching(c, 'slug', SLUG);
  text(c, 'title');
  oneOf(c, 'level', LEVELS);
  return o as unknown as SessionListItem;
}

function appliedSessionFilters(value: unknown): void {
  const o = obj(value);
  if ('class' in o) matching(o, 'class', SLUG);
  if ('date' in o) matching(o, 'date', DATE_ONLY);
  if ('day' in o) oneOf(o, 'day', DAYS);
  if ('level' in o) oneOf(o, 'level', LEVELS);
  if ('available_only' in o) flag(o, 'available_only');
  text(o, 'ordering');
  whole(o, 'page', 1);
  whole(o, 'page_size', 1);
}

export function validateSessionList(value: unknown): SessionList {
  const o = obj(value);
  whole(o, 'count');
  link(o, 'next');
  link(o, 'previous');
  if (!('next' in o) || !('previous' in o)) fail();
  list(o, 'results').forEach(validateSessionListItem);
  appliedSessionFilters(o['applied']);
  return o as unknown as SessionList;
}

export function validateClassDetail(value: unknown): ClassDetail {
  const o = obj(value);
  classFacts(o);
  for (const key of ['description', 'included', 'what_to_bring', 'accessibility_notes', 'cancellation_policy']) text(o, key);
  whole(o, 'min_age');
  whole(o, 'max_group_size', 1);
  list(o, 'sessions').forEach(upcomingSession);
  return o as unknown as ClassDetail;
}

export function validateHealth(value: unknown): Health {
  const o = obj(value);
  text(o, 'status');
  text(o, 'database');
  return o as unknown as Health;
}

/** A problem body (RFC 9457 with the stable code, SPEC.md 5.3). Unknown extra members are ignored. */
export function validateProblem(value: unknown): Problem {
  const o = obj(value);
  text(o, 'type');
  text(o, 'title');
  whole(o, 'status', 100);
  text(o, 'detail');
  oneOf<ServerErrorCode>(o, 'code', SERVER_CODES);
  if ('errors' in o) {
    for (const entry of list(o, 'errors')) {
      const e = obj(entry);
      text(e, 'field');
      text(e, 'code');
      text(e, 'message');
    }
  }
  if ('retry_after' in o) whole(o, 'retry_after');
  return o as unknown as Problem;
}

/** One class of contracts/seed.json (the data of DemoBookingApi, D-23). */
export interface SeedClass {
  slug: string;
  title: string;
  summary: string;
  description: string;
  level: (typeof LEVELS)[number];
  duration_minutes: number;
  price_per_person: string;
  currency: string;
  min_age: number;
  max_group_size: number;
  seats_per_session: number;
  included: string;
  what_to_bring: string;
  accessibility_notes: string;
  cancellation_policy: string;
  tags: string;
  picture: (typeof PICTURES)[number];
}

export function validateSeed(value: unknown): readonly SeedClass[] {
  const classes = list(obj(value), 'classes');
  for (const entry of classes) {
    const o = obj(entry);
    classFacts({ ...o, tags: text(o, 'tags').split(' ') });
    for (const key of ['description', 'included', 'what_to_bring', 'accessibility_notes', 'cancellation_policy']) text(o, key);
    whole(o, 'min_age');
    whole(o, 'max_group_size', 1);
    whole(o, 'seats_per_session', 1);
  }
  return classes as SeedClass[];
}

/** The part of kc.demo.v1 that Part 2 reads: the seats the visitor's demo bookings take (SPEC.md 5.10). */
export interface DemoStore {
  version: 1;
  bookings: { session: number; participants: number; status: 'confirmed' | 'cancelled' }[];
}

export function validateDemoStore(value: unknown): DemoStore {
  const o = obj(value);
  if (o['version'] !== 1) fail();
  for (const entry of list(o, 'bookings')) {
    const b = obj(entry);
    whole(b, 'session', 1);
    whole(b, 'participants', 1);
    oneOf(b, 'status', ['confirmed', 'cancelled'] as const);
  }
  return o as unknown as DemoStore;
}
