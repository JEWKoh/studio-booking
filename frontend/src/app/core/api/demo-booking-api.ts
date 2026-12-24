import { Injectable, InjectionToken, inject } from '@angular/core';
import { Observable, defer } from 'rxjs';
import { STORAGE_KEYS } from '../storage';
import { DemoStore, DemoStoreBooking, REFERENCE, validateDemoStore } from '../validation/booking-validators';
import { SeedClass, SeedCode, validateExchangeRateList, validateSeed, validateSeedCodes } from '../validation/validators';
import { ApiError } from './api-error';
import { BookingInput, parseBookingRequest, parseProofEmail } from './booking-request';
import { BookingApi, ClassListParams, SessionListParams } from './booking-api';
import { DEMO_RATES } from './demo-rates';
import { STUDIO_CURRENCY, breakdown, convert, convertedText, parseUnits, sgdText } from './demo-pricing';
import { APPLY_FIELDS, NO_CODE, QUOTE_FIELDS, QuoteInput, normaliseCode, parseQuoteRequest } from './quote-request';
import { ClassQuery, appliedFilters, isSlug, pageLink, parseClassQuery } from './class-query';
import { DEMO_SEED } from './demo-seed';
import { appliedSessionFilters, parseSessionQuery, sessionPageLink } from './session-query';
import { AlternativeSession, ApplyCodeRequest, Booking, BookingCreateRequest, ClassDetail, ClassList, ClassListItem, ExchangeRateList, Health, NextSession, Quote, QuoteRequest, SessionList, SessionListItem, UpcomingSession } from './generated';

/** Options for tests and for the demo build; every one has a default. */
export interface DemoOptions {
  now?: () => Date;
  /** The first day of the 14 days of sessions, `YYYY-MM-DD` in the studio zone. Without it they start on the studio day of `now` (D-118). */
  firstDay?: string;
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  seed?: unknown;
  rates?: unknown;
}
export const DEMO_OPTIONS = new InjectionToken<DemoOptions>('DEMO_OPTIONS');

// The same weekly schedule as `manage.py seed` (SPEC.md 5.7): 14 days from today in the studio zone, closed on Mondays,
// start times 10:00, 14:00 or 18:30 studio time. The studio zone is UTC+8 all year.
const STUDIO_OFFSET_MS = 8 * 3_600_000;
const DAY_MS = 86_400_000;
const SLOTS = [[10, 0], [14, 0], [18, 30]] as const;
const DAYS_AHEAD = 14;
const ORDINAL_OF_UNIX_EPOCH = 719_163; // Python's date.toordinal() of 1970-01-01, so slots match the seed command

interface DemoSession {
  id: number;
  classIndex: number;
  startsAt: number;
  capacity: number;
  taken: number;
}

function generateSessions(classes: readonly SeedClass[], today: number): DemoSession[] {
  const sessions: DemoSession[] = [];
  for (let offset = 0; offset < DAYS_AHEAD; offset++) {
    const day = today + offset * DAY_MS; // midnight of the studio day, as UTC milliseconds
    if (new Date(day).getUTCDay() === 1) continue;
    const ordinal = Math.floor(day / DAY_MS) + ORDINAL_OF_UNIX_EPOCH;
    classes.forEach((c, classIndex) => {
      const [hours, minutes] = SLOTS[(classIndex + ordinal) % SLOTS.length];
      sessions.push({ id: sessions.length + 1, classIndex, startsAt: day + (hours * 60 + minutes) * 60_000 - STUDIO_OFFSET_MS, capacity: c.seats_per_session, taken: 0 });
    });
  }
  // As in the seed command: the first session of the first class is sold out, the second has one seat left.
  const first = sessions.filter((s) => s.classIndex === 0);
  if (first.length >= 2) {
    first[0].taken = first[0].capacity;
    first[1].taken = first[1].capacity - 1;
  }
  return sessions;
}

const REFERENCE_ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
const MAX_ALTERNATIVES = 3;

/** KC- and 8 characters of the alphabet of SPEC.md 5.5 from the browser's random source; bytes that would skew the draw are dropped. */
function drawReference(): string {
  const limit = 256 - (256 % REFERENCE_ALPHABET.length);
  let text = '';
  while (text.length < 8) {
    for (const byte of crypto.getRandomValues(new Uint8Array(16))) {
      if (byte < limit && text.length < 8) text += REFERENCE_ALPHABET[byte % REFERENCE_ALPHABET.length];
    }
  }
  return `KC-${text}`;
}

const instant = (ms: number): string => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const notFound = () => new ApiError('E_NOT_FOUND', 404, 'We could not find that.');

/** BookingApi in the browser alone (the Pages demo build): data from contracts/seed.json, bookings in kc.demo.v1. */
@Injectable()
export class DemoBookingApi extends BookingApi {
  private readonly options = inject(DEMO_OPTIONS, { optional: true }) ?? {};
  /** The store of this page when browser storage can not be written; storage itself stays the owner when it works. */
  private memory: DemoStore | null = null;

  listClasses(params: ClassListParams = {}): Observable<ClassList> {
    return defer(async () => this.classList(params));
  }

  getClass(slug: string): Observable<ClassDetail> {
    return defer(async () => this.classDetail(slug));
  }

  listSessions(params: SessionListParams = {}): Observable<SessionList> {
    return defer(async () => this.sessionList(params));
  }

  listExchangeRates(): Observable<ExchangeRateList> {
    return defer(async () => this.rates());
  }

  quote(request: QuoteRequest): Observable<Quote> {
    return defer(async () => this.makeQuote(parseQuoteRequest(request, QUOTE_FIELDS)));
  }

  applyCode(request: ApplyCodeRequest): Observable<Quote> {
    return defer(async () => this.makeQuote(parseQuoteRequest(request, APPLY_FIELDS)));
  }

  createBooking(request: BookingCreateRequest, idempotencyKey: string): Observable<Booking> {
    return defer(async () => this.makeBooking(request, idempotencyKey));
  }

  lookupBooking(reference: string, email: string): Observable<Booking> {
    return defer(async () => this.find(reference, parseProofEmail(email)).booking);
  }

  cancelBooking(reference: string, email: string, version: number): Observable<Booking> {
    return defer(async () => this.manage(reference, email, version, { status: 'cancelled' }));
  }

  restoreBooking(reference: string, email: string, version: number): Observable<Booking> {
    return defer(async () => this.manage(reference, email, version, { status: 'confirmed' }));
  }

  changeSession(reference: string, email: string, version: number, session: number): Observable<Booking> {
    return defer(async () => this.manage(reference, email, version, { session }));
  }

  health(): Observable<Health> {
    return defer(async () => ({ status: 'ok', database: 'ok' }));
  }

  private get now(): number {
    return (this.options.now ?? (() => new Date()))().getTime();
  }

  private data(): { classes: readonly SeedClass[]; sessions: DemoSession[] } {
    const { classes, sessions } = this.world();
    return { classes, sessions: sessions.filter((s) => s.startsAt > this.now) };
  }

  /** Midnight of the first studio day of the window, as UTC milliseconds: the option `firstDay`, else the studio day of `now`. */
  private firstDayMs(): number {
    const given = this.options.firstDay;
    if (given !== undefined) {
      const parsed = /^\d{4}-\d{2}-\d{2}$/.test(given) ? Date.parse(`${given}T00:00:00Z`) : NaN;
      if (Number.isNaN(parsed)) throw new Error('The first day option must be a day like 2027-01-04.');
      return parsed;
    }
    return Math.floor((this.now + STUDIO_OFFSET_MS) / DAY_MS) * DAY_MS;
  }

  /** Every generated session of the window, started ones too, with the seats the stored bookings take. */
  private world(): { classes: readonly SeedClass[]; sessions: DemoSession[] } {
    const classes = validateSeed(this.options.seed ?? DEMO_SEED);
    const sessions = generateSessions(classes, this.firstDayMs());
    const taken = new Map<number, number>();
    for (const b of this.readStore().bookings) if (b.status === 'confirmed') taken.set(b.session, (taken.get(b.session) ?? 0) + b.participants);
    for (const s of sessions) s.taken += taken.get(s.id) ?? 0;
    return { classes, sessions };
  }

  /** kc.demo.v1 is validated like a response; a value of the wrong shape is discarded (NF-SEC-04). */
  private readStore(): DemoStore {
    const empty: DemoStore = { version: 1, bookings: [] };
    const storage = this.storage();
    try {
      const raw = storage?.getItem(STORAGE_KEYS.demo);
      return raw == null ? (this.memory ?? empty) : validateDemoStore(JSON.parse(raw));
    } catch {
      try {
        storage?.removeItem(STORAGE_KEYS.demo);
      } catch {
        /* storage is not available; nothing to remove */
      }
      return empty;
    }
  }

  private storage() {
    return this.options.storage === undefined ? safeLocalStorage() : this.options.storage;
  }

  private writeStore(store: DemoStore): void {
    try {
      this.storage()?.setItem(STORAGE_KEYS.demo, JSON.stringify(store));
      this.memory = this.storage() === null ? store : null;
    } catch {
      this.memory = store; // storage is full or blocked: the booking still stands for this page
    }
  }

  private rates(): ExchangeRateList {
    return validateExchangeRateList(this.options.rates ?? DEMO_RATES);
  }

  /** Steps 7 to 9 of SPEC.md 5.3 for a quote: the class, the discount, then the total the client was shown. */
  private makeQuote(input: QuoteInput): Quote {
    const seed = this.options.seed ?? DEMO_SEED;
    const classes = validateSeed(seed);
    const c = classes.find((row) => row.slug === input.classSlug);
    if (!c) throw notFound();
    const code = input.code === NO_CODE ? null : this.usableCode(validateSeedCodes(seed), input, c.slug);
    const figures = breakdown(c.price_per_person, input.participants, code);
    const quote: Quote = {
      class: c.slug,
      class_title: c.title,
      unit_price: sgdText(figures.unit),
      currency: STUDIO_CURRENCY,
      participants: input.participants,
      subtotal: sgdText(figures.subtotal),
      discount_code: code ? code.code : null,
      discount_amount: sgdText(figures.discount),
      total: sgdText(figures.total),
      quoted_at: instant(this.now),
      display: this.display(figures.total, input.displayCurrency),
    };
    if (input.shownCents !== null && input.shownCents !== figures.total) {
      throw new ApiError('E_PRICE_CHANGED', 409, 'The price changed. Please check the new price.', [], null, quote);
    }
    return quote;
  }

  private usableCode(codes: readonly SeedCode[], input: QuoteInput, classSlug: string): SeedCode {
    const text = normaliseCode(input.code);
    const code = text === null ? undefined : codes.find((row) => row.code === text);
    const now = this.now;
    // One answer for every reason, as the server gives it (F-PRICE-05), the used-up code included (SPEC.md 5.6).
    if (
      !code ||
      this.usesOf(code.code) >= code.max_total_uses ||
      !(Date.parse(code.valid_from) <= now && now <= Date.parse(code.valid_until)) ||
      (code.class_slug != null && code.class_slug !== classSlug) ||
      (code.min_participants !== null && input.participants < code.min_participants)
    ) {
      throw new ApiError('E_DISCOUNT_INVALID', 400, 'This code can not be used.');
    }
    return code;
  }

  /** The uses of a code: the confirmed bookings of kc.demo.v1 that took it. A cancelled booking gives its use back (SPEC.md 5.6). */
  private usesOf(code: string): number {
    return this.readStore().bookings.filter((b) => b.status === 'confirmed' && b.discount_code === code).length;
  }

  /** Steps 7 to 12 of SPEC.md 5.3 for a booking; a refused booking leaves kc.demo.v1 as it was. */
  private makeBooking(request: BookingCreateRequest, key: string): Booking {
    const input = parseBookingRequest(request, key);
    const store = this.readStore();
    const original = store.bookings.find((b) => b.key === input.key && b.booking);
    if (original?.booking) {
      if (original.fingerprint !== input.fingerprint) throw new ApiError('E_IDEMPOTENCY_CONFLICT', 409, 'This request was already used for a different booking.');
      return original.booking;
    }
    const { classes, sessions } = this.world();
    const session = sessions.find((s) => s.id === input.session);
    if (!session) throw notFound();
    if (session.startsAt <= this.now) throw new ApiError('E_SESSION_CLOSED', 409, 'That session has already started.');
    const c = classes[session.classIndex];
    const quote = this.makeQuote({ classSlug: c.slug, participants: input.participants, code: input.code, displayCurrency: input.displayCurrency, shownCents: input.shownCents });
    if (seatsLeft(session) < input.participants) {
      throw new ApiError('E_SESSION_FULL', 409, 'That time is full. Here are the nearest times with room.', [], null, null, this.alternatives(session, classes, sessions, input.participants));
    }
    const taken = new Set(store.bookings.map((b) => b.booking?.reference));
    let reference = drawReference();
    while (taken.has(reference)) reference = drawReference();
    const booking = this.bookingOf(input, reference, session, c, quote);
    const row: DemoStoreBooking = { session: session.id, participants: input.participants, status: 'confirmed', key: input.key, fingerprint: input.fingerprint, discount_code: quote.discount_code, booking };
    this.writeStore({ version: 1, bookings: [...store.bookings, row] });
    return booking;
  }

  /** Steps 4 and 8 of SPEC.md 5.3: a malformed or unknown reference and a wrong e-mail all fail the same way. */
  private find(reference: string, email: string): { store: DemoStore; index: number; booking: Booking } {
    const store = this.readStore();
    const index = REFERENCE.test(reference) ? store.bookings.findIndex((b) => b.booking?.reference === reference) : -1;
    const booking = index < 0 ? undefined : store.bookings[index].booking;
    if (!booking || booking.email.toLowerCase() !== email.toLowerCase()) throw notFound();
    return { store, index, booking };
  }

  /** Steps 7 to 14 of SPEC.md 5.3 for a change: the same order as the server; a refused change leaves kc.demo.v1 as it was. */
  private manage(reference: string, email: string, version: number, action: { status: 'cancelled' | 'confirmed' } | { session: number }): Booking {
    const { store, index, booking } = this.find(reference, parseProofEmail(email));
    if (booking.version !== version) throw new ApiError('E_VERSION_CONFLICT', 412, 'This booking changed. Please load the latest and try again.');
    const { classes, sessions } = this.world();
    let target: DemoSession | null = null;
    if ('session' in action) {
      target = sessions.find((s) => s.id === action.session) ?? null;
      if (!target) throw notFound();
      if (classes[target.classIndex].slug !== booking.session.class_slug || target.id === booking.session.id) {
        throw new ApiError('E_VALIDATION', 400, 'Some details need fixing.', [{ field: 'session', code: 'invalid_session', message: 'Choose another time of the same class.' }]);
      }
    }
    const restore = 'status' in action && action.status === 'confirmed';
    if (booking.status !== (restore ? 'cancelled' : 'confirmed')) throw new ApiError('E_STATE_CONFLICT', 409, 'This booking can not do that in its current state.');
    const current = sessions.find((s) => s.id === booking.session.id);
    if (!current || Date.parse(booking.session.starts_at) <= this.now || (target && target.startsAt <= this.now)) {
      throw new ApiError('E_SESSION_CLOSED', 409, 'That session has already started.');
    }
    const seatSession = target ?? current;
    if ((restore || target) && seatsLeft(seatSession) < booking.participants) {
      throw new ApiError('E_SESSION_FULL', 409, 'That time is full. Here are the nearest times with room.', [], null, null, this.alternatives(seatSession, classes, sessions, booking.participants));
    }
    const row = store.bookings[index];
    const seed = this.options.seed ?? DEMO_SEED;
    const code = restore && row.discount_code ? validateSeedCodes(seed).find((c) => c.code === row.discount_code) : undefined;
    if (code && this.usesOf(code.code) >= code.max_total_uses) throw new ApiError('E_DISCOUNT_INVALID', 400, 'This code can not be used.');

    const changed: Booking = { ...booking, version: booking.version + 1, updated_at: instant(this.now) };
    if (target) changed.session = { id: target.id, starts_at: instant(target.startsAt), class_slug: booking.session.class_slug, class_title: booking.session.class_title };
    else changed.status = restore ? 'confirmed' : 'cancelled';
    const bookings = store.bookings.slice();
    bookings[index] = { ...row, status: changed.status, session: changed.session.id, booking: changed };
    this.writeStore({ version: 1, bookings });
    return changed;
  }

  private bookingOf(input: BookingInput, reference: string, session: DemoSession, c: SeedClass, quote: Quote): Booking {
    const display = quote.display;
    const at = instant(this.now);
    return {
      reference,
      status: 'confirmed',
      version: 1,
      name: input.name,
      email: input.email,
      participants: input.participants,
      session: { id: session.id, starts_at: instant(session.startsAt), class_slug: c.slug, class_title: c.title },
      price_snapshot: {
        class_title: quote.class_title,
        unit_price: quote.unit_price,
        currency: quote.currency,
        participants: quote.participants,
        subtotal: quote.subtotal,
        discount_code: quote.discount_code,
        discount_amount: quote.discount_amount,
        total: quote.total,
        display_currency: display ? display.currency : null,
        rate: display ? display.rate : null,
        rate_as_of: display ? display.rate_as_of : null,
        converted_total: display ? display.converted_total : null,
        rate_is_sample: display ? display.is_sample : null,
      },
      created_at: at,
      updated_at: at,
    };
  }

  /** Up to 3 later or earlier sessions of the same class with room for the group: the nearest in time, listed by start (F-BOOK-04). */
  private alternatives(session: DemoSession, classes: readonly SeedClass[], sessions: DemoSession[], participants: number): AlternativeSession[] {
    const c = classes[session.classIndex];
    return sessions
      .filter((s) => s.classIndex === session.classIndex && s.id !== session.id && s.startsAt > this.now && seatsLeft(s) >= participants)
      .sort((a, b) => Math.abs(a.startsAt - session.startsAt) - Math.abs(b.startsAt - session.startsAt) || a.startsAt - b.startsAt || a.id - b.id)
      .slice(0, MAX_ALTERNATIVES)
      .sort((a, b) => a.startsAt - b.startsAt || a.id - b.id)
      .map((s) => ({ id: s.id, starts_at: instant(s.startsAt), class_slug: c.slug, class_title: c.title, seats_left: seatsLeft(s) }));
  }

  /** The converted estimate, for display only (NF-PRICE-02). Null when the table has no rate for the currency. */
  private display(totalCents: bigint, currency: QuoteInput['displayCurrency']): Quote['display'] {
    const rate = currency === null ? undefined : this.rates().results.find((r) => r.currency === currency);
    if (currency === null || !rate) return null;
    return {
      currency,
      rate: rate.rate,
      rate_as_of: rate.as_of,
      converted_total: convertedText(convert(totalCents, rate.rate, currency), currency),
      is_sample: rate.is_sample,
      estimate: true,
    };
  }

  private classList(params: ClassListParams): ClassList {
    const query = parseClassQuery(params);
    const { classes, sessions } = this.data();
    const withRoom = (index: number) => sessions.filter((s) => s.classIndex === index && s.capacity - s.taken > 0);
    const rows = classes.map((c, index) => ({ c, index, next: withRoom(index)[0] ?? null })).filter((r) => matches(r.c, r.index, query, sessions));
    rows.sort(compareBy(query.ordering));
    const start = (query.page - 1) * query.pageSize;
    const lastPage = Math.max(1, Math.ceil(rows.length / query.pageSize));
    return {
      count: rows.length,
      next: query.page * query.pageSize < rows.length ? pageLink(params, query.q, query.page + 1) : null,
      previous: query.page > 1 ? pageLink(params, query.q, Math.min(query.page - 1, lastPage)) : null,
      results: rows.slice(start, start + query.pageSize).map((r) => listItem(r.c, r.next)),
      applied: appliedFilters(query),
    };
  }

  private sessionList(params: SessionListParams): SessionList {
    const query = parseSessionQuery(params);
    const { classes, sessions } = this.data();
    const wantedDay = query.day ? ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].indexOf(query.day) : -1;
    const rows = sessions.filter((s) => {
      const c = classes[s.classIndex];
      const studioStart = new Date(s.startsAt + STUDIO_OFFSET_MS);
      if (query.classSlug && c.slug !== query.classSlug) return false;
      if (query.level && c.level !== query.level) return false;
      if (query.availableOnly && seatsLeft(s) === 0) return false;
      if (query.date && studioStart.toISOString().slice(0, 10) !== query.date) return false;
      return wantedDay < 0 || (studioStart.getUTCDay() + 6) % 7 === wantedDay;
    }).sort((a, b) => a.startsAt - b.startsAt || a.id - b.id);
    const start = (query.page - 1) * query.pageSize;
    const lastPage = Math.max(1, Math.ceil(rows.length / query.pageSize));
    return {
      count: rows.length,
      next: query.page * query.pageSize < rows.length ? sessionPageLink(params, query.page + 1) : null,
      previous: query.page > 1 ? sessionPageLink(params, Math.min(query.page - 1, lastPage)) : null,
      results: rows.slice(start, start + query.pageSize).map((s) => sessionItem(s, classes[s.classIndex])),
      applied: appliedSessionFilters(query),
    };
  }

  private classDetail(slug: string): ClassDetail {
    const { classes, sessions } = this.data();
    const index = isSlug(slug) ? classes.findIndex((c) => c.slug === slug) : -1;
    if (index < 0) throw notFound();
    const c = classes[index];
    return {
      ...facts(c),
      description: c.description,
      min_age: c.min_age,
      max_group_size: c.max_group_size,
      included: c.included,
      what_to_bring: c.what_to_bring,
      accessibility_notes: c.accessibility_notes,
      cancellation_policy: c.cancellation_policy,
      sessions: sessions.filter((s) => s.classIndex === index).map(upcoming),
    };
  }
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function facts(c: SeedClass) {
  return {
    slug: c.slug, title: c.title, summary: c.summary, level: c.level, duration_minutes: c.duration_minutes,
    price_per_person: c.price_per_person, currency: c.currency, picture: c.picture, tags: c.tags.split(' ').filter(Boolean),
  };
}

const seatsLeft = (s: DemoSession): number => Math.max(s.capacity - s.taken, 0);
const nextSession = (s: DemoSession | null): NextSession | null => (s ? { id: s.id, starts_at: instant(s.startsAt), seats_left: seatsLeft(s) } : null);
const listItem = (c: SeedClass, next: DemoSession | null): ClassListItem => ({ ...facts(c), next_session: nextSession(next) });
const upcoming = (s: DemoSession): UpcomingSession => ({
  id: s.id, starts_at: instant(s.startsAt), capacity: s.capacity, seats_left: seatsLeft(s), sold_out: seatsLeft(s) === 0,
});

const sessionItem = (s: DemoSession, c: SeedClass): SessionListItem => ({ ...upcoming(s), class: { slug: c.slug, title: c.title, level: c.level } });

const cents = (price: string): number => Math.round(Number(price) * 100);

function matches(c: SeedClass, index: number, query: ClassQuery, sessions: DemoSession[]): boolean {
  if (query.q) {
    const needle = query.q.toLowerCase();
    if (![c.title, c.summary, c.tags, c.description].some((field) => field.toLowerCase().includes(needle))) return false;
  }
  if (query.level && c.level !== query.level) return false;
  if (query.maxPriceCents !== null && cents(c.price_per_person) > query.maxPriceCents) return false;
  if (query.minDuration !== null && c.duration_minutes < query.minDuration) return false;
  if (query.maxDuration !== null && c.duration_minutes > query.maxDuration) return false;
  if (query.day) {
    const wanted = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].indexOf(query.day);
    const onDay = (s: DemoSession) => (new Date(s.startsAt + STUDIO_OFFSET_MS).getUTCDay() + 6) % 7 === wanted;
    if (!sessions.some((s) => s.classIndex === index && onDay(s))) return false;
  }
  return true;
}

type Row = { c: SeedClass; index: number; next: DemoSession | null };

function compareBy(ordering: string): (a: Row, b: Row) => number {
  const sign = ordering.startsWith('-') ? -1 : 1;
  const name = ordering.replace(/^-/, '');
  const byTitle = (a: Row, b: Row) => (a.c.title < b.c.title ? -1 : a.c.title > b.c.title ? 1 : a.index - b.index);
  return (a, b) => {
    if (name === 'next_session') {
      if (a.next === null || b.next === null) return a.next === b.next ? byTitle(a, b) : a.next === null ? 1 : -1; // no session last
      return a.next.startsAt === b.next.startsAt ? byTitle(a, b) : sign * (a.next.startsAt - b.next.startsAt);
    }
    const key = name === 'price' ? cents(a.c.price_per_person) - cents(b.c.price_per_person) : a.c.title < b.c.title ? -1 : a.c.title > b.c.title ? 1 : 0;
    return key === 0 ? byTitle(a, b) : sign * key;
  };
}
