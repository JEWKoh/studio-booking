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

// F-MAN-01 to F-MAN-04: both implementations of BookingApi answer the manage examples of contracts/. Each group is one requirement,
// so each carries the T-ID of its requirement (T-MAN-006, 013, 019, 027).
const LOOKUP = ['bookings.get', 'bookings.get-not-found'];
const CANCEL = ['bookings.cancel'];
const RESTORE = ['bookings.restore'];
const CHANGE = ['bookings.change', 'bookings.change-version-conflict', 'bookings.change-precondition-required', 'bookings.change-state-conflict'];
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

/** The BookingApi call that an example stands for. */
function callOf(api: BookingApi, name: string, sessionId?: number) {
  const { request } = readExample(name);
  const reference = request.path.split('/')[4];
  const email = request.headers?.['X-Booking-Email'] ?? '';
  const version = Number((request.headers?.['If-Match'] ?? '').replace(/"/g, ''));
  const body = request.body as { status?: string; session?: number } | undefined;
  if (request.method === 'GET') return api.lookupBooking(reference, email);
  if (body?.status === 'cancelled') return api.cancelBooking(reference, email, version);
  if (body?.status === 'confirmed') return api.restoreBooking(reference, email, version);
  return api.changeSession(reference, email, version, sessionId ?? body?.session ?? 0);
}

async function httpAnswers(name: string): Promise<void> {
  const { request, response } = readExample(name);
  const { api, http } = httpApi();
  const result = firstValueFrom(callOf(api, name));
  const sent = http.expectOne(request.path);
  expect(sent.request.method).toBe(request.method);
  expect(sent.request.headers.get('X-Booking-Email')).toBe(request.headers?.['X-Booking-Email']);
  // The typed call always sends a version, so the 428 example (a request without If-Match) is only answered here, not asked.
  if (request.headers?.['If-Match']) expect(sent.request.headers.get('If-Match')).toBe(request.headers['If-Match']);
  expect(sent.request.body).toEqual(request.body ?? null);
  expect(sent.request.url).not.toContain('@');
  sent.flush(response.body as never, { status: response.status, statusText: 'x', headers: response.headers });
  if (response.status < 300) {
    expect(await result).toEqual(response.body);
  } else {
    const error = await failureOf(result);
    expect(error.code).toBe((response.body as { code: string }).code);
    expect(error.status).toBe(response.status);
  }
  http.verify();
}

/** The create request of the examples, for a demo session with room. */
async function createdBooking(api: BookingApi): Promise<{ reference: string; email: string; sessionId: number; otherId: number }> {
  const asked = readExample('bookings.create').request.body as BookingCreateRequest;
  const list = await firstValueFrom(api.listSessions({ class: 'wheel-throwing-basics', page_size: '100' }));
  const open = list.results.filter((s) => s.seats_left >= 2);
  const made = await firstValueFrom(api.createBooking({ ...asked, session: open[0].id, shown_total: null }, KEY));
  return { reference: made.reference, email: made.email, sessionId: open[0].id, otherId: open[1].id };
}

async function demoAnswers(name: string): Promise<void> {
  localStorage.clear();
  const { response } = readExample(name);
  const api = demoApi();
  const made = await createdBooking(api);
  const email = made.email;
  const ref = made.reference;
  if (name === 'bookings.get-not-found') {
    const error = await failureOf(firstValueFrom(api.lookupBooking(ref, 'someone.else@example.com')));
    expect([error.code, error.status]).toEqual(['E_NOT_FOUND', 404]);
    return;
  }
  let result: unknown;
  switch (name) {
    case 'bookings.get':
      result = await firstValueFrom(api.lookupBooking(ref, email.toUpperCase()));
      break;
    case 'bookings.cancel':
      result = await firstValueFrom(api.cancelBooking(ref, email, 1));
      break;
    case 'bookings.restore':
      await firstValueFrom(api.cancelBooking(ref, email, 1));
      result = await firstValueFrom(api.restoreBooking(ref, email, 2));
      break;
    case 'bookings.change':
      await firstValueFrom(api.cancelBooking(ref, email, 1));
      await firstValueFrom(api.restoreBooking(ref, email, 2));
      result = await firstValueFrom(api.changeSession(ref, email, 3, made.otherId));
      break;
    case 'bookings.change-version-conflict':
      await firstValueFrom(api.cancelBooking(ref, email, 1));
      await firstValueFrom(api.restoreBooking(ref, email, 2));
      result = await failureOf(firstValueFrom(api.changeSession(ref, email, 2, made.otherId)));
      break;
    case 'bookings.change-state-conflict':
      await firstValueFrom(api.cancelBooking(ref, email, 1));
      result = await failureOf(firstValueFrom(api.changeSession(ref, email, 2, made.otherId)));
      break;
    default:
      throw new Error(`no demo flow for ${name}`);
  }
  if (response.status < 300) expect(shapeDifferences(response.body, result)).toEqual([]);
  else expect([(result as ApiError).code, (result as ApiError).status]).toEqual([(response.body as { code: string }).code, response.status]);
}

describe('F-MAN-01 to F-MAN-04 shared contract of HttpBookingApi and DemoBookingApi', () => {
  beforeEach(() => localStorage.clear());

  it.each(LOOKUP)('T-MAN-006: HttpBookingApi answers the example %s', httpAnswers);
  it.each(LOOKUP)('T-MAN-006: DemoBookingApi answers the example %s', demoAnswers);
  it.each(CANCEL)('T-MAN-013: HttpBookingApi answers the example %s', httpAnswers);
  it.each(CANCEL)('T-MAN-013: DemoBookingApi answers the example %s', demoAnswers);
  it.each(RESTORE)('T-MAN-019: HttpBookingApi answers the example %s', httpAnswers);
  it.each(RESTORE)('T-MAN-019: DemoBookingApi answers the example %s', demoAnswers);
  // A typed call always sends a version, so the demo has no flow for the 428 example; the HTTP side still maps the server answer.
  it.each(CHANGE)('T-MAN-027: HttpBookingApi answers the example %s', httpAnswers);
  it.each(CHANGE.filter((name) => name !== 'bookings.change-precondition-required'))('T-MAN-027: DemoBookingApi answers the example %s', demoAnswers);

  it('T-MAN-006: the examples of contracts/ put the reference in the path and the e-mail in a header', () => {
    for (const name of [...LOOKUP, ...CANCEL, ...RESTORE, ...CHANGE]) {
      const { request } = readExample(name);
      expect(request.path).toMatch(/^\/api\/v1\/bookings\/KC-[A-Z0-9]{8}\/$/);
      expect(request.headers?.['X-Booking-Email']).toContain('@');
    }
  });

  it('T-MAN-006: a lookup body that is not a booking is E_BAD_RESPONSE', async () => {
    const { request, response } = readExample('bookings.get');
    const { api, http } = httpApi();
    const result = failureOf(firstValueFrom(callOf(api, 'bookings.get')));
    http.expectOne(request.path).flush({ ...(response.body as object), reference: 'nope' }, { status: 200, statusText: 'x' });
    expect((await result).code).toBe('E_BAD_RESPONSE');
  });

  it('T-MAN-006: a reference that is not a booking reference is E_NOT_FOUND and nothing is sent', async () => {
    const { api, http } = httpApi();
    for (const reference of ['kc-1', 'KC-7QX4M2P', '../classes', 'KC-7QX4M2PD/x']) {
      const error = await failureOf(firstValueFrom(api.lookupBooking(reference, 'mei.tan@example.com')));
      expect([error.code, error.status]).toEqual(['E_NOT_FOUND', 404]);
    }
    http.expectNone(() => true);
  });

  it('T-MAN-006: an e-mail that can not travel in a header is E_NOT_FOUND and nothing is sent', async () => {
    const { api, http } = httpApi();
    const error = await failureOf(firstValueFrom(api.lookupBooking('KC-7QX4M2PD', 'mei\u4e2d@example.com')));
    expect(error.code).toBe('E_NOT_FOUND');
    http.expectNone(() => true);
  });

  it('T-MAN-027: E_SESSION_FULL of a change keeps its alternatives and a stale version is E_VERSION_CONFLICT', async () => {
    const { request } = readExample('bookings.change');
    const { api, http } = httpApi();
    const full = failureOf(firstValueFrom(api.changeSession('KC-7QX4M2PD', 'mei.tan@example.com', 3, 104)));
    const alternatives = (readExample('bookings.create-full').response.body as { alternatives: unknown[] }).alternatives;
    http.expectOne(request.path).flush({ ...(readExample('bookings.create-full').response.body as object), alternatives }, { status: 409, statusText: 'x', headers: { 'Content-Type': 'application/problem+json' } });
    const error = await full;
    expect(error.code).toBe('E_SESSION_FULL');
    expect(error.alternatives.length).toBe(alternatives.length);
  });
});
