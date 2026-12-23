import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { FIXED_NOW } from '../../../testing/contract';
import { ApiError } from './api-error';
import { DEMO_OPTIONS, DemoBookingApi } from './demo-booking-api';
import { DEMO_SEED } from './demo-seed';
import { Booking, BookingCreateRequest } from './generated';

// F-BOOK-01 to F-BOOK-04 on the demo implementation: the same rules as the Django API (SPEC.md 5.3, 5.5, 5.6, D-23).
const KEY = '3f2b8c1e-5a47-4d9e-8b21-6c0d9a7e4f10';
const KEY_2 = '9c1d7e52-0b3a-4f6e-a1d4-2e8b5c7f9a03';

function demo(extra: object = {}, now: Date = FIXED_NOW) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: DEMO_OPTIONS, useValue: { now: () => now, ...extra } }, DemoBookingApi] });
  return TestBed.inject(DemoBookingApi);
}
const withUses = (max: number) => ({ seed: { ...DEMO_SEED, discount_codes: DEMO_SEED.discount_codes.map((c) => ({ ...c, max_total_uses: max })) } });

async function sessions(api: DemoBookingApi, slug = 'wheel-throwing-basics') {
  return (await firstValueFrom(api.listSessions({ class: slug, page_size: '100' }))).results;
}
async function open(api: DemoBookingApi, seats = 1) {
  const found = (await sessions(api)).find((s) => s.seats_left >= seats);
  if (!found) throw new Error('no session');
  return found;
}
const body = (session: number, extra: Partial<BookingCreateRequest> = {}): BookingCreateRequest => ({ session, participants: 2, name: 'Mei Tan', email: 'mei.tan@example.com', ...extra });
const create = (api: DemoBookingApi, request: BookingCreateRequest, key = KEY) => firstValueFrom(api.createBooking(request, key));
async function refused(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    return error as ApiError;
  }
  throw new Error('not refused');
}

describe('DemoBookingApi create', () => {
  beforeEach(() => localStorage.clear());

  it('T-BOOK-008: a booking is confirmed with a reference and the seats are taken', async () => {
    const api = demo();
    const s = await open(api, 2);
    const booking = await create(api, body(s.id));
    expect(booking.reference).toMatch(/^KC-[ABCDEFGHJKMNPQRSTVWXYZ23456789]{8}$/);
    expect(booking.status).toBe('confirmed');
    expect(booking.version).toBe(1);
    expect(booking.session).toEqual({ id: s.id, starts_at: s.starts_at, class_slug: 'wheel-throwing-basics', class_title: 'Wheel throwing basics' });
    const after = (await sessions(demo())).find((x) => x.id === s.id);
    expect(after?.seats_left).toBe(s.seats_left - 2);
  });

  it('T-BOOK-008: the booking is kept in kc.demo.v1 and survives a new page', async () => {
    const api = demo();
    const s = await open(api, 2);
    const booking = await create(api, body(s.id));
    expect(JSON.parse(localStorage.getItem('kc.demo.v1') ?? '{}').bookings[0].booking.reference).toBe(booking.reference);
    const later = await create(demo(), body(s.id));
    expect(later.reference).toBe(booking.reference);
  });

  it('T-BOOK-008: references differ', async () => {
    const api = demo();
    const s = await open(api, 2);
    const keys = [KEY, KEY_2];
    const refs = await Promise.all(keys.map((k) => create(api, body(s.id, { participants: 1 }), k).then((b) => b.reference)));
    expect(new Set(refs).size).toBe(2);
  });

  it('T-BOOK-008: refused fields are listed and nothing is booked', async () => {
    const api = demo();
    const s = await open(api);
    const error = await refused(create(api, { ...body(s.id), participants: 5, name: 'Sam\nBcc: x', email: 'nope' }));
    expect(error.code).toBe('E_VALIDATION');
    expect(error.errors.map((e) => e.field)).toEqual(['participants', 'name', 'email']);
    expect(localStorage.getItem('kc.demo.v1')).toBeNull();
  });

  it('T-BOOK-008: a missing or malformed key and an unknown field are E_VALIDATION', async () => {
    const api = demo();
    const s = await open(api);
    expect((await refused(create(api, body(s.id), 'not-a-uuid'))).errors[0].field).toBe('Idempotency-Key');
    expect((await refused(create(api, body(s.id), ''))).code).toBe('E_VALIDATION');
    const extra = await refused(create(api, { ...body(s.id), total: '1.00' } as BookingCreateRequest));
    expect(extra.errors.map((e) => e.field)).toEqual(['total']);
  });

  it('T-BOOK-008: an unknown session is E_NOT_FOUND and one that has started is E_SESSION_CLOSED', async () => {
    const api = demo();
    expect((await refused(create(api, body(999999)))).code).toBe('E_NOT_FOUND');
    const morning = demo({}, new Date('2027-01-05T00:00:00Z'));
    const today = (await firstValueFrom(morning.listSessions({ page_size: '100' }))).results.filter((s) => s.starts_at.startsWith('2027-01-05'));
    expect((await refused(create(demo({}, new Date('2027-01-05T10:00:00Z')), body(today[0].id)))).code).toBe('E_SESSION_CLOSED');
  });
});

describe('DemoBookingApi idempotency', () => {
  beforeEach(() => localStorage.clear());

  it('T-BOOK-013: the same key and body return the same booking and take the seats once', async () => {
    const api = demo();
    const s = await open(api, 2);
    const first = await create(api, body(s.id));
    const again = await create(api, body(s.id));
    expect(again).toEqual(first);
    expect(JSON.parse(localStorage.getItem('kc.demo.v1') ?? '{}').bookings.length).toBe(1);
    expect((await sessions(demo())).find((x) => x.id === s.id)?.seats_left).toBe(s.seats_left - 2);
  });

  it('T-BOOK-013: the order of the fields does not matter', async () => {
    const api = demo();
    const s = await open(api, 2);
    const first = await create(api, body(s.id));
    const reordered = { email: 'mei.tan@example.com', name: 'Mei Tan', participants: 2, session: s.id } as BookingCreateRequest;
    expect(await create(api, reordered)).toEqual(first);
  });

  it('T-BOOK-013: the same key with another body is E_IDEMPOTENCY_CONFLICT', async () => {
    const api = demo();
    const s = await open(api, 3);
    await create(api, body(s.id));
    const error = await refused(create(api, body(s.id, { participants: 3 })));
    expect(error.code).toBe('E_IDEMPOTENCY_CONFLICT');
    expect(error.status).toBe(409);
  });

  it('T-BOOK-013: a replay is answered again in a new page', async () => {
    const api = demo();
    const s = await open(api, 1);
    const first = await create(api, body(s.id, { participants: 1 }));
    expect(await create(demo(), body(s.id, { participants: 1 }))).toEqual(first);
  });
});

describe('DemoBookingApi write-once snapshot and price check', () => {
  beforeEach(() => localStorage.clear());

  it('T-BOOK-019: the snapshot holds the price, the discount and the converted total', async () => {
    const api = demo();
    const s = await open(api, 2);
    const booking = await create(api, body(s.id, { discount_code: 'sample10', shown_total: '153.00', display_currency: 'USD' }));
    expect(booking.price_snapshot).toEqual({
      class_title: 'Wheel throwing basics', unit_price: '85.00', currency: 'SGD', participants: 2, subtotal: '170.00', discount_code: 'SAMPLE10',
      discount_amount: '17.00', total: '153.00', display_currency: 'USD', rate: '0.7400', rate_as_of: '2027-01-01', converted_total: '113.22', rate_is_sample: true,
    });
  });

  it('T-BOOK-019: no display currency gives null display fields', async () => {
    const api = demo();
    const s = await open(api, 2);
    const snapshot = (await create(api, body(s.id))).price_snapshot;
    expect([snapshot.display_currency, snapshot.rate, snapshot.rate_as_of, snapshot.converted_total, snapshot.rate_is_sample]).toEqual([null, null, null, null, null]);
    expect(snapshot.discount_code).toBeNull();
  });

  it('T-BOOK-019: a stale total is E_PRICE_CHANGED with the new quote and nothing is booked', async () => {
    const api = demo();
    const s = await open(api, 2);
    const error = await refused(create(api, body(s.id, { shown_total: '160.00' })));
    expect(error.code).toBe('E_PRICE_CHANGED');
    expect(error.status).toBe(409);
    expect(error.quote?.total).toBe('170.00');
    expect(localStorage.getItem('kc.demo.v1')).toBeNull();
  });

  it('T-BOOK-019: an unusable code is E_DISCOUNT_INVALID before the price is compared', async () => {
    const api = demo();
    const s = await open(api, 2);
    expect((await refused(create(api, body(s.id, { discount_code: 'NOPE', shown_total: '1.00' })))).code).toBe('E_DISCOUNT_INVALID');
  });

  it('T-BOOK-019: a discount use is counted in kc.demo.v1 and a used-up code is refused', async () => {
    const api = demo(withUses(1));
    const s = await open(api, 4);
    await create(api, body(s.id, { discount_code: 'SAMPLE10' }));
    const error = await refused(create(demo(withUses(1)), body(s.id, { discount_code: 'SAMPLE10' }), KEY_2));
    expect(error.code).toBe('E_DISCOUNT_INVALID');
    expect((await refused(firstValueFrom(demo(withUses(1)).applyCode({ class: 'wheel-throwing-basics', participants: 2, code: 'SAMPLE10' })))).code).toBe('E_DISCOUNT_INVALID');
    expect(await create(demo(withUses(1)), body(s.id, { discount_code: 'SAMPLE5OFF' }), KEY_2)).toBeTruthy();
  });

  it('T-BOOK-019: a replay does not take a second use', async () => {
    const api = demo(withUses(1));
    const s = await open(api, 2);
    const first = await create(api, body(s.id, { discount_code: 'SAMPLE10' }));
    expect(await create(demo(withUses(1)), body(s.id, { discount_code: 'SAMPLE10' }))).toEqual(first);
  });

  it('T-BOOK-019: a refused booking does not take a use', async () => {
    const api = demo(withUses(1));
    const s = await open(api, 2);
    await refused(create(api, body(s.id, { discount_code: 'SAMPLE10', shown_total: '1.00' })));
    expect((await create(demo(withUses(1)), body(s.id, { discount_code: 'SAMPLE10' }), KEY_2)).price_snapshot.discount_code).toBe('SAMPLE10');
  });
});

describe('DemoBookingApi full session', () => {
  beforeEach(() => localStorage.clear());

  it('T-BOOK-024: a sold-out session is E_SESSION_FULL with up to 3 later alternatives of the class', async () => {
    const api = demo();
    const full = (await sessions(api)).find((s) => s.sold_out);
    expect(full).toBeDefined();
    const error = await refused(create(api, body(full?.id ?? 0)));
    expect(error.code).toBe('E_SESSION_FULL');
    expect(error.status).toBe(409);
    expect(error.alternatives.length).toBe(3);
    for (const a of error.alternatives) {
      expect(a.class_slug).toBe('wheel-throwing-basics');
      expect(a.seats_left).toBeGreaterThanOrEqual(2);
      expect(a.id).not.toBe(full?.id);
    }
    const times = error.alternatives.map((a) => a.starts_at);
    expect([...times].sort()).toEqual(times);
    expect(localStorage.getItem('kc.demo.v1')).toBeNull();
  });

  it('T-BOOK-024: the alternatives have room for the whole group', async () => {
    const api = demo();
    const list = await sessions(api);
    const oneLeft = list.find((s) => s.seats_left === 1);
    const error = await refused(create(api, body(oneLeft?.id ?? 0, { participants: 3 })));
    expect(error.code).toBe('E_SESSION_FULL');
    expect(error.alternatives.every((a) => a.seats_left >= 3)).toBe(true);
  });

  it('T-BOOK-024: booking the last seats fills the session', async () => {
    const api = demo();
    const list = await sessions(api);
    const oneLeft = list.find((s) => s.seats_left === 1);
    await create(api, body(oneLeft?.id ?? 0, { participants: 1 }));
    const error = await refused(create(demo(), body(oneLeft?.id ?? 0, { participants: 1 }), KEY_2));
    expect(error.code).toBe('E_SESSION_FULL');
  });

  it('T-BOOK-024: with no other session of the class that has room the list is empty', async () => {
    const api = demo();
    const list = await sessions(api);
    // Fill every session except the sold-out one by booking them all up, four people at a time.
    let n = 0;
    for (const s of list.filter((x) => !x.sold_out)) {
      let left = s.seats_left;
      while (left > 0) {
        const take = Math.min(left, 4);
        const key = `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
        await create(demo(), body(s.id, { participants: take }), key);
        left -= take;
      }
    }
    const full = list.find((s) => s.sold_out);
    const error = await refused(create(demo(), body(full?.id ?? 0), KEY_2));
    expect(error.code).toBe('E_SESSION_FULL');
    expect(error.alternatives).toEqual([]);
  });
});

describe('DemoBookingApi stored data', () => {
  beforeEach(() => localStorage.clear());

  it('T-BOOK-008: a kc.demo.v1 of the wrong shape is discarded and the demo still books', async () => {
    localStorage.setItem('kc.demo.v1', JSON.stringify({ version: 1, bookings: [{ session: '<script>', participants: 1, status: 'confirmed' }] }));
    const api = demo();
    const s = await open(api);
    const booking: Booking = await create(api, body(s.id, { participants: 1 }));
    expect(booking.status).toBe('confirmed');
    expect(JSON.parse(localStorage.getItem('kc.demo.v1') ?? '{}').bookings.length).toBe(1);
  });

  it('T-BOOK-008: with no usable storage the booking still works for the page', async () => {
    const api = demo({ storage: null });
    const s = await open(api, 2);
    const first = await create(api, body(s.id));
    expect(await create(api, body(s.id))).toEqual(first);
  });
});
