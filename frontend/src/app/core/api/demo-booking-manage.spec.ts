import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { FIXED_NOW } from '../../../testing/contract';
import { ApiError } from './api-error';
import { DEMO_OPTIONS, DemoBookingApi } from './demo-booking-api';
import { DEMO_SEED } from './demo-seed';
import { BookingCreateRequest } from './generated';

// F-MAN-01 to F-MAN-04 on the demo implementation: the same rules and the same check order as the Django API (SPEC.md 5.3, D-23).
const EMAIL = 'mei.tan@example.com';
const key = (n: number) => `3f2b8c1e-5a47-4d9e-8b21-6c0d9a7e4f${String(n).padStart(2, '0')}`;
let counter = 0;

function demo(extra: object = {}, now: Date = FIXED_NOW) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: DEMO_OPTIONS, useValue: { now: () => now, ...extra } }, DemoBookingApi] });
  return TestBed.inject(DemoBookingApi);
}
const withUses = (max: number) => ({ seed: { ...DEMO_SEED, discount_codes: DEMO_SEED.discount_codes.map((c) => ({ ...c, max_total_uses: max })) } });

const sessions = async (api: DemoBookingApi, slug = 'wheel-throwing-basics') => (await firstValueFrom(api.listSessions({ class: slug, page_size: '100' }))).results;
const seatsOf = async (api: DemoBookingApi, id: number) => (await sessions(api)).find((s) => s.id === id)?.seats_left;
const body = (session: number, extra: Partial<BookingCreateRequest> = {}): BookingCreateRequest => ({ session, participants: 2, name: 'Mei Tan', email: EMAIL, ...extra });
const book = (api: DemoBookingApi, request: BookingCreateRequest) => firstValueFrom(api.createBooking(request, key(++counter)));
async function refused(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    return error as ApiError;
  }
  throw new Error('not refused');
}
const codeOf = async (promise: Promise<unknown>) => (await refused(promise)).code;

/** Two sessions of the wheel class with 6 free seats each (the first two sessions of the class are the sold-out and the almost full one). */
async function twoOpen(api: DemoBookingApi) {
  const open = (await sessions(api)).filter((s) => s.seats_left === 6);
  return { first: open[0], second: open[1] };
}

describe('DemoBookingApi manage', () => {
  beforeEach(() => localStorage.clear());

  it('T-MAN-001: a match returns the booking, whatever the case of the e-mail', async () => {
    const api = demo();
    const { first } = await twoOpen(api);
    const made = await book(api, body(first.id));
    const found = await firstValueFrom(api.lookupBooking(made.reference, 'MEI.Tan@Example.COM'));
    expect(found).toEqual(made);
  });

  it('T-MAN-002: a wrong e-mail and an unknown reference give the same error', async () => {
    const api = demo();
    const { first } = await twoOpen(api);
    const made = await book(api, body(first.id));
    const wrong = await refused(firstValueFrom(api.lookupBooking(made.reference, 'someone.else@example.com')));
    const unknown = await refused(firstValueFrom(api.lookupBooking('KC-AAAAAAAA', EMAIL)));
    expect([wrong.code, wrong.status, wrong.message]).toEqual([unknown.code, unknown.status, unknown.message]);
    expect(wrong.code).toBe('E_NOT_FOUND');
  });

  it('T-MAN-003: a missing or malformed e-mail is E_VALIDATION on X-Booking-Email', async () => {
    const api = demo();
    for (const email of ['', 'not-an-email', 'a@b', 'x'.repeat(260) + '@example.com', 'a b@example.com']) {
      const error = await refused(firstValueFrom(api.lookupBooking('KC-AAAAAAAA', email)));
      expect([error.code, error.status, error.errors.map((e) => e.field)]).toEqual(['E_VALIDATION', 400, ['X-Booking-Email']]);
    }
  });

  it('T-MAN-004: a malformed reference is not found', async () => {
    const api = demo();
    for (const reference of ['kc-1', 'KC-7QX4M2P', 'KC-7QX4M2PI', '', '<b>']) expect(await codeOf(firstValueFrom(api.lookupBooking(reference, EMAIL)))).toBe('E_NOT_FOUND');
  });

  it('T-PRICE-050: the manage view shows the frozen price', async () => {
    const api = demo();
    const { first } = await twoOpen(api);
    const made = await book(api, body(first.id, { discount_code: 'SAMPLE10', display_currency: 'USD' }));
    const found = await firstValueFrom(demo().lookupBooking(made.reference, EMAIL));
    expect(found.price_snapshot).toEqual(made.price_snapshot);
  });

  it('T-MAN-007: cancel keeps the row, raises the version and keeps the store entry', async () => {
    const api = demo();
    const { first } = await twoOpen(api);
    const made = await book(api, body(first.id));
    const cancelled = await firstValueFrom(api.cancelBooking(made.reference, EMAIL, 1));
    expect([cancelled.status, cancelled.version]).toEqual(['cancelled', 2]);
    const stored = JSON.parse(localStorage.getItem('kc.demo.v1') ?? '{}').bookings;
    expect(stored.length).toBe(1);
    expect(stored[0].status).toBe('cancelled');
    expect((await firstValueFrom(demo().lookupBooking(made.reference, EMAIL))).status).toBe('cancelled');
  });

  it('T-MAN-008: seats are freed', async () => {
    const api = demo();
    const { first } = await twoOpen(api);
    const made = await book(api, body(first.id));
    expect(await seatsOf(api, first.id)).toBe(4);
    await firstValueFrom(api.cancelBooking(made.reference, EMAIL, 1));
    expect(await seatsOf(api, first.id)).toBe(6);
  });

  it('T-MAN-009: the discount use is given back', async () => {
    const api = demo(withUses(1));
    const { first, second } = await twoOpen(api);
    const made = await book(api, body(first.id, { discount_code: 'SAMPLE10' }));
    expect(await codeOf(book(api, body(second.id, { discount_code: 'SAMPLE10' })))).toBe('E_DISCOUNT_INVALID');
    await firstValueFrom(api.cancelBooking(made.reference, EMAIL, 1));
    expect((await book(api, body(second.id, { discount_code: 'SAMPLE10' }))).price_snapshot.discount_code).toBe('SAMPLE10');
  });

  it('T-MAN-010: cancelling twice is E_STATE_CONFLICT', async () => {
    const api = demo();
    const { first } = await twoOpen(api);
    const made = await book(api, body(first.id));
    await firstValueFrom(api.cancelBooking(made.reference, EMAIL, 1));
    const error = await refused(firstValueFrom(api.cancelBooking(made.reference, EMAIL, 2)));
    expect([error.code, error.status]).toEqual(['E_STATE_CONFLICT', 409]);
  });

  it('T-MAN-011: cancel after the start is E_SESSION_CLOSED', async () => {
    const morning = demo({}, new Date('2027-01-05T00:00:00Z'));
    const today = (await firstValueFrom(morning.listSessions({ page_size: '100' }))).results.filter((s) => s.starts_at.startsWith('2027-01-05') && s.seats_left >= 2);
    const made = await book(morning, body(today[0].id));
    const evening = demo({}, new Date('2027-01-05T10:00:00Z'));
    const error = await refused(firstValueFrom(evening.cancelBooking(made.reference, EMAIL, 1)));
    expect([error.code, error.status]).toEqual(['E_SESSION_CLOSED', 409]);
  });

  it('T-MAN-014: restore while seats remain takes the seats and the discount use again', async () => {
    const api = demo(withUses(1));
    const { first } = await twoOpen(api);
    const made = await book(api, body(first.id, { discount_code: 'SAMPLE10' }));
    await firstValueFrom(api.cancelBooking(made.reference, EMAIL, 1));
    const restored = await firstValueFrom(api.restoreBooking(made.reference, EMAIL, 2));
    expect([restored.status, restored.version]).toEqual(['confirmed', 3]);
    expect(await seatsOf(api, first.id)).toBe(4);
    expect(await codeOf(book(api, body(first.id, { discount_code: 'SAMPLE10' })))).toBe('E_DISCOUNT_INVALID');
  });

  it('T-MAN-015: no restore when full, with alternatives', async () => {
    const api = demo();
    const { first } = await twoOpen(api);
    const made = await book(api, body(first.id));
    await firstValueFrom(api.cancelBooking(made.reference, EMAIL, 1));
    for (let i = 0; i < 3; i++) await book(api, body(first.id));
    const error = await refused(firstValueFrom(api.restoreBooking(made.reference, EMAIL, 2)));
    expect([error.code, error.status]).toEqual(['E_SESSION_FULL', 409]);
    expect(error.alternatives.length).toBeGreaterThan(0);
    expect((await firstValueFrom(api.lookupBooking(made.reference, EMAIL))).status).toBe('cancelled');
  });

  it('T-MAN-016: restore of a confirmed booking is E_STATE_CONFLICT', async () => {
    const api = demo();
    const { first } = await twoOpen(api);
    const made = await book(api, body(first.id));
    expect(await codeOf(firstValueFrom(api.restoreBooking(made.reference, EMAIL, 1)))).toBe('E_STATE_CONFLICT');
  });

  it('T-MAN-017: the snapshot stays', async () => {
    const api = demo();
    const { first } = await twoOpen(api);
    const made = await book(api, body(first.id, { discount_code: 'SAMPLE10', display_currency: 'USD' }));
    await firstValueFrom(api.cancelBooking(made.reference, EMAIL, 1));
    const restored = await firstValueFrom(api.restoreBooking(made.reference, EMAIL, 2));
    expect(restored.price_snapshot).toEqual(made.price_snapshot);
  });

  it('T-MAN-018: a used-up code blocks the restore', async () => {
    const api = demo(withUses(1));
    const { first, second } = await twoOpen(api);
    const made = await book(api, body(first.id, { discount_code: 'SAMPLE10' }));
    await firstValueFrom(api.cancelBooking(made.reference, EMAIL, 1));
    await book(api, body(second.id, { discount_code: 'SAMPLE10' }));
    const error = await refused(firstValueFrom(api.restoreBooking(made.reference, EMAIL, 2)));
    expect([error.code, error.status]).toEqual(['E_DISCOUNT_INVALID', 400]);
    expect((await firstValueFrom(api.lookupBooking(made.reference, EMAIL))).status).toBe('cancelled');
  });

  it('T-MAN-020: change to another time of the same class', async () => {
    const api = demo();
    const { first, second } = await twoOpen(api);
    const made = await book(api, body(first.id));
    const changed = await firstValueFrom(api.changeSession(made.reference, EMAIL, 1, second.id));
    expect([changed.session.id, changed.version]).toEqual([second.id, 2]);
    expect([await seatsOf(api, first.id), await seatsOf(api, second.id)]).toEqual([6, 4]);
  });

  it('T-MAN-021: the price is kept', async () => {
    const api = demo();
    const { first, second } = await twoOpen(api);
    const made = await book(api, body(first.id, { discount_code: 'SAMPLE10' }));
    const changed = await firstValueFrom(api.changeSession(made.reference, EMAIL, 1, second.id));
    expect(changed.price_snapshot).toEqual(made.price_snapshot);
  });

  it('T-MAN-023: a stale version is E_VERSION_CONFLICT and the e-mail is checked first', async () => {
    const api = demo();
    const { first, second } = await twoOpen(api);
    const made = await book(api, body(first.id));
    await firstValueFrom(api.cancelBooking(made.reference, EMAIL, 1));
    const stale = await refused(firstValueFrom(api.changeSession(made.reference, EMAIL, 1, second.id)));
    expect([stale.code, stale.status]).toEqual(['E_VERSION_CONFLICT', 412]);
    expect(await codeOf(firstValueFrom(api.changeSession(made.reference, 'someone.else@example.com', 1, second.id)))).toBe('E_NOT_FOUND');
  });

  it('T-MAN-024: another class, an unknown session, the same session and a cancelled booking are refused', async () => {
    const api = demo();
    const { first, second } = await twoOpen(api);
    const made = await book(api, body(first.id));
    const other = (await sessions(api, 'hand-building-bowls'))[0];
    const wrongClass = await refused(firstValueFrom(api.changeSession(made.reference, EMAIL, 1, other.id)));
    expect([wrongClass.code, wrongClass.errors.map((e) => e.field)]).toEqual(['E_VALIDATION', ['session']]);
    expect(await codeOf(firstValueFrom(api.changeSession(made.reference, EMAIL, 1, 99999)))).toBe('E_NOT_FOUND');
    expect((await refused(firstValueFrom(api.changeSession(made.reference, EMAIL, 1, first.id)))).errors.map((e) => e.field)).toEqual(['session']);
    await firstValueFrom(api.cancelBooking(made.reference, EMAIL, 1));
    expect(await codeOf(firstValueFrom(api.changeSession(made.reference, EMAIL, 2, second.id)))).toBe('E_STATE_CONFLICT');
  });

  it('T-MAN-025: a full session offers alternatives', async () => {
    const api = demo();
    const { first } = await twoOpen(api);
    const full = (await sessions(api)).find((s) => s.sold_out);
    const made = await book(api, body(first.id));
    const error = await refused(firstValueFrom(api.changeSession(made.reference, EMAIL, 1, full?.id ?? 0)));
    expect([error.code, error.status]).toEqual(['E_SESSION_FULL', 409]);
    expect(error.alternatives.length).toBeGreaterThan(0);
  });

  it('T-MAN-026: two edits with the same version, one wins', async () => {
    const api = demo();
    const { first, second } = await twoOpen(api);
    const made = await book(api, body(first.id));
    await firstValueFrom(api.changeSession(made.reference, EMAIL, 1, second.id));
    expect(await codeOf(firstValueFrom(api.cancelBooking(made.reference, EMAIL, 1)))).toBe('E_VERSION_CONFLICT');
    expect((await firstValueFrom(api.lookupBooking(made.reference, EMAIL))).status).toBe('confirmed');
  });
});
