import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { FIXED_NOW, readExample, shapeDifferences } from '../../../testing/contract';
import { ApiError } from './api-error';
import { BookingApi } from './booking-api';
import { DEMO_OPTIONS, DemoBookingApi } from './demo-booking-api';
import { BookingCreateRequest } from './generated';
import { HttpBookingApi } from './http-booking-api';

// F-BOOK-01 to F-BOOK-04: both implementations of BookingApi answer the create examples of contracts/ (T-BOOK-008, 013, 019, 024).
// Each group is one requirement, so each carries the T-ID of its requirement.
const CREATE = ['bookings.create', 'bookings.create-invalid', 'bookings.create-closed'];
const REPLAY = ['bookings.create-replay', 'bookings.create-idempotency-conflict'];
const PRICE = ['bookings.create-price-changed'];
const FULL = ['bookings.create-full'];
const ALL = [...CREATE, ...REPLAY, ...PRICE, ...FULL];
const KEY = '3f2b8c1e-5a47-4d9e-8b21-6c0d9a7e4f10';

async function failureOf(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    return error as ApiError;
  }
  throw new Error('the call did not fail');
}

function httpApi() {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), HttpBookingApi] });
  return { api: TestBed.inject(HttpBookingApi) as BookingApi, http: TestBed.inject(HttpTestingController) };
}

function demoApi(now: Date = FIXED_NOW): BookingApi {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: DEMO_OPTIONS, useValue: { now: () => now } }, DemoBookingApi] });
  return TestBed.inject(DemoBookingApi);
}

async function httpAnswers(name: string): Promise<void> {
  const { request, response } = readExample(name);
  const { api, http } = httpApi();
  const result = firstValueFrom(api.createBooking(request.body as BookingCreateRequest, request.headers?.['Idempotency-Key'] ?? ''));
  const sent = http.expectOne(request.path);
  expect(sent.request.method).toBe('POST');
  expect(sent.request.headers.get('Idempotency-Key')).toBe(request.headers?.['Idempotency-Key']);
  expect(sent.request.body).toEqual(request.body);
  sent.flush(response.body as never, { status: response.status, statusText: 'x', headers: response.headers });
  if (response.status < 300) {
    expect(await result).toEqual(response.body);
  } else {
    const error = await failureOf(result);
    const body = response.body as { code: string; quote?: unknown; alternatives?: unknown[]; errors?: { field: string }[] };
    expect(error.code).toBe(body.code);
    expect(error.status).toBe(response.status);
    expect(error.quote).toEqual(body.quote ?? null);
    expect(error.alternatives).toEqual(body.alternatives ?? []);
    expect(error.errors.map((e) => e.field)).toEqual((body.errors ?? []).map((e) => e.field));
  }
  http.verify();
}

/** A demo session of the class of the examples: with room for `seats`, or the sold-out one. */
async function sessionOf(api: BookingApi, wanted: 'room' | 'sold-out', seats = 2): Promise<number> {
  const list = await firstValueFrom(api.listSessions({ class: 'wheel-throwing-basics', page_size: '100' }));
  const found = list.results.find((s) => (wanted === 'sold-out' ? s.sold_out : s.seats_left >= seats));
  if (!found) throw new Error('no such demo session');
  return found.id;
}

async function demoAnswers(name: string): Promise<void> {
  localStorage.clear();
  const { request, response } = readExample(name);
  const body = response.body as { code?: string; errors?: { field: string }[]; quote?: object; alternatives?: unknown[] };
  const key = request.headers?.['Idempotency-Key'] ?? '';
  const asked = request.body as BookingCreateRequest;
  let api = demoApi();
  if (name === 'bookings.create-closed') {
    // Tuesday morning lists today's sessions; in the evening the first of them has started.
    const morning = demoApi(new Date('2027-01-05T00:00:00Z'));
    const day = (await firstValueFrom(morning.listSessions({ page_size: '100' }))).results.filter((s) => s.starts_at.startsWith('2027-01-05'));
    api = demoApi(new Date('2027-01-05T10:00:00Z'));
    const error = await failureOf(firstValueFrom(api.createBooking({ ...asked, session: day[0].id, shown_total: null }, key)));
    expect(error.code).toBe(body.code);
    expect(error.status).toBe(response.status);
    return;
  }
  const session = await sessionOf(api, name === 'bookings.create-full' ? 'sold-out' : 'room');
  const sent: BookingCreateRequest = { ...asked, session };
  if (name === 'bookings.create-price-changed') sent.shown_total = '160.00';
  if (name === 'bookings.create-replay' || name === 'bookings.create-idempotency-conflict') {
    // The conflict example asks for 3 people; the first booking under the key was for 2, so the bodies differ.
    const first = name === 'bookings.create-replay' ? asked : { ...asked, participants: 2, shown_total: '153.00' };
    await firstValueFrom(api.createBooking({ ...first, session }, key));
  }
  if (response.status < 300) {
    const made = await firstValueFrom(api.createBooking(sent, key));
    expect(shapeDifferences(response.body, made)).toEqual([]);
    return;
  }
  const error = await failureOf(firstValueFrom(api.createBooking(sent, key)));
  expect(error.code).toBe(body.code);
  expect(error.status).toBe(response.status);
  expect(error.errors.map((e) => e.field)).toEqual((body.errors ?? []).map((e) => e.field));
  if (body.quote) expect(Object.keys(error.quote ?? {}).sort()).toEqual(Object.keys(body.quote).sort());
  else expect(error.quote).toBeNull();
  if (body.alternatives) {
    expect(error.alternatives.length).toBeGreaterThan(0);
    expect(shapeDifferences(body.alternatives, error.alternatives)).toEqual([]);
  }
}

describe('F-BOOK-01 to F-BOOK-04 shared contract of HttpBookingApi and DemoBookingApi', () => {
  beforeEach(() => localStorage.clear());

  it.each(CREATE)('T-BOOK-008: HttpBookingApi answers the example %s', httpAnswers);
  it.each(CREATE)('T-BOOK-008: DemoBookingApi answers the example %s', demoAnswers);
  it.each(REPLAY)('T-BOOK-013: HttpBookingApi answers the example %s', httpAnswers);
  it.each(REPLAY)('T-BOOK-013: DemoBookingApi answers the example %s', demoAnswers);
  it.each(PRICE)('T-BOOK-019: HttpBookingApi answers the example %s', httpAnswers);
  it.each(PRICE)('T-BOOK-019: DemoBookingApi answers the example %s', demoAnswers);
  it.each(FULL)('T-BOOK-024: HttpBookingApi answers the example %s', httpAnswers);
  it.each(FULL)('T-BOOK-024: DemoBookingApi answers the example %s', demoAnswers);

  it('T-BOOK-008: the list of examples holds every create file of contracts/', () => {
    expect(ALL.length).toBe(7);
    for (const name of ALL) expect(readExample(name).request.path).toBe('/api/v1/bookings/');
  });

  it('T-BOOK-008: a body that is not a booking is E_BAD_RESPONSE', async () => {
    const { request, response } = readExample('bookings.create');
    const { api, http } = httpApi();
    const result = failureOf(firstValueFrom(api.createBooking(request.body as BookingCreateRequest, KEY)));
    http.expectOne('/api/v1/bookings/').flush({ ...(response.body as object), reference: 'nope' }, { status: 201, statusText: 'x' });
    expect((await result).code).toBe('E_BAD_RESPONSE');
  });

  it('T-BOOK-024: alternatives that fail their validator are E_BAD_RESPONSE', async () => {
    const { request, response } = readExample('bookings.create-full');
    const { api, http } = httpApi();
    const result = failureOf(firstValueFrom(api.createBooking(request.body as BookingCreateRequest, KEY)));
    const bad = { ...(response.body as object), alternatives: [{ id: '<script>' }] };
    http.expectOne('/api/v1/bookings/').flush(bad, { status: 409, statusText: 'x', headers: { 'Content-Type': 'application/problem+json' } });
    expect((await result).code).toBe('E_BAD_RESPONSE');
  });

  it('T-BOOK-013: a network failure is E_NETWORK and the same key can be sent again', async () => {
    const { request } = readExample('bookings.create');
    const { api, http } = httpApi();
    const first = failureOf(firstValueFrom(api.createBooking(request.body as BookingCreateRequest, KEY)));
    http.expectOne('/api/v1/bookings/').error(new ProgressEvent('error'), { status: 0 });
    expect((await first).code).toBe('E_NETWORK');
    const again = firstValueFrom(api.createBooking(request.body as BookingCreateRequest, KEY));
    const sent = http.expectOne('/api/v1/bookings/');
    expect(sent.request.headers.get('Idempotency-Key')).toBe(KEY);
    sent.flush(readExample('bookings.create-replay').response.body as never, { status: 200, statusText: 'x' });
    expect((await again).reference).toBe('KC-7QX4M2PD');
  });
});
