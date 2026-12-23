import { AlternativeSession, Booking, Quote } from '../api/generated';
import { CODE, CONVERTED, CURRENCY_CODES, INSTANT, QUOTE_MONEY, RATE, SLUG, fail, flag, list, matching, obj, oneOf, text, validateQuote, whole } from './validators';

// Validators of the booking flow (F-BOOK-01, F-BOOK-07): the create answer, the alternatives, kc.demo.v1 and kc.draft.v1.
export const REFERENCE = /^KC-[ABCDEFGHJKMNPQRSTVWXYZ23456789]{8}$/;
const KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The up to 3 nearest sessions of an E_SESSION_FULL answer (F-BOOK-04). */
export function validateAlternatives(value: unknown): AlternativeSession[] {
  if (!Array.isArray(value) || value.length > 3) return fail();
  for (const entry of value) {
    const o = obj(entry);
    whole(o, 'id', 1);
    matching(o, 'starts_at', INSTANT);
    matching(o, 'class_slug', SLUG);
    text(o, 'class_title');
    whole(o, 'seats_left', 1);
  }
  return value as AlternativeSession[];
}

/** A booking as the create call answers (F-BOOK-01): the reference, the session and the write-once snapshot (SPEC.md 5.6). */
export function validateBooking(value: unknown): Booking {
  const o = obj(value);
  matching(o, 'reference', REFERENCE);
  oneOf(o, 'status', ['confirmed', 'cancelled'] as const);
  whole(o, 'version', 1);
  text(o, 'name');
  text(o, 'email');
  whole(o, 'participants', 1);
  const session = obj(o['session']);
  whole(session, 'id', 1);
  matching(session, 'starts_at', INSTANT);
  matching(session, 'class_slug', SLUG);
  text(session, 'class_title');
  const snapshot = obj(o['price_snapshot']);
  text(snapshot, 'class_title');
  matching(snapshot, 'unit_price', QUOTE_MONEY);
  text(snapshot, 'currency');
  whole(snapshot, 'participants', 1);
  matching(snapshot, 'subtotal', QUOTE_MONEY);
  if (snapshot['discount_code'] !== null) matching(snapshot, 'discount_code', CODE);
  matching(snapshot, 'discount_amount', QUOTE_MONEY);
  matching(snapshot, 'total', QUOTE_MONEY);
  if (snapshot['display_currency'] === null) {
    for (const key of ['rate', 'rate_as_of', 'converted_total', 'rate_is_sample']) if (snapshot[key] !== null) fail();
  } else {
    oneOf(snapshot, 'display_currency', CURRENCY_CODES);
    matching(snapshot, 'rate', RATE);
    matching(snapshot, 'rate_as_of', DAY);
    matching(snapshot, 'converted_total', CONVERTED);
    flag(snapshot, 'rate_is_sample');
  }
  matching(o, 'created_at', INSTANT);
  matching(o, 'updated_at', INSTANT);
  return o as unknown as Booking;
}

/**
 * kc.demo.v1 (SPEC.md 5.10): the visitor's demo bookings. `session`, `participants` and `status` give the seats taken (Part 2). A
 * booking made by the create call also keeps its idempotency key, the text of its request, the code it used and the booking itself.
 */
export interface DemoStoreBooking {
  session: number;
  participants: number;
  status: 'confirmed' | 'cancelled';
  key?: string;
  fingerprint?: string;
  discount_code?: string | null;
  booking?: Booking;
}
export interface DemoStore {
  version: 1;
  bookings: DemoStoreBooking[];
}

export function validateDemoStore(value: unknown): DemoStore {
  const o = obj(value);
  if (o['version'] !== 1) fail();
  for (const entry of list(o, 'bookings')) {
    const b = obj(entry);
    whole(b, 'session', 1);
    whole(b, 'participants', 1);
    oneOf(b, 'status', ['confirmed', 'cancelled'] as const);
    if ('key' in b) matching(b, 'key', KEY);
    if ('fingerprint' in b) text(b, 'fingerprint');
    if ('discount_code' in b && b['discount_code'] !== null) matching(b, 'discount_code', CODE);
    if ('booking' in b) validateBooking(b['booking']);
  }
  return o as unknown as DemoStore;
}

/** The draft booking of kc.draft.v1 (SPEC.md 5.10): the choice of step 1, the details, the idempotency key and the last quote. */
export interface Draft {
  version: 1;
  class: string;
  session: number | null;
  participants: number;
  name: string;
  email: string;
  key: string;
  quote: Quote | null;
}

const DRAFT_TEXT_CAP = 1000;

/** A stored draft is checked like a response (NF-SEC-04): the wrong version or any wrong type is E_BAD_RESPONSE and the draft is dropped. */
export function validateDraft(value: unknown): Draft {
  const o = obj(value);
  if (o['version'] !== 1) fail();
  if (o['class'] !== '') matching(o, 'class', SLUG);
  if (o['session'] !== null) whole(o, 'session', 1);
  const participants = whole(o, 'participants', 1);
  if (participants > 4) fail();
  for (const key of ['name', 'email']) if (text(o, key).length > DRAFT_TEXT_CAP) fail();
  matching(o, 'key', KEY);
  if (o['quote'] !== null) validateQuote(o['quote']);
  return {
    version: 1,
    class: o['class'] as string,
    session: o['session'] as number | null,
    participants,
    name: o['name'] as string,
    email: o['email'] as string,
    key: o['key'] as string,
    quote: o['quote'] as Quote | null,
  };
}
