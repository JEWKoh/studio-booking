import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { FIXED_NOW, readExample } from '../../../testing/contract';
import { ApiError } from './api-error';
import { DEMO_OPTIONS, DemoBookingApi } from './demo-booking-api';
import { SessionList } from './generated';
import { HttpBookingApi } from './http-booking-api';

// F-SESS-01 on both BookingApi implementations: the same rules as the Django API (SPEC.md 5.5, 5.8, D-51, T-SESS-001..007).
function demo(extra: object = {}) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: DEMO_OPTIONS, useValue: { now: () => FIXED_NOW, ...extra } }, DemoBookingApi] });
  return TestBed.inject(DemoBookingApi);
}
const sessions = (params: Record<string, string> = {}) => firstValueFrom(demo().listSessions(params));
const ids = (page: SessionList) => page.results.map((r) => r.id);
async function refused(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    return error as ApiError;
  }
  throw new Error('not refused');
}

describe('DemoBookingApi sessions list', () => {
  beforeEach(() => localStorage.clear());

  it('T-SESS-001: sessions carry class, capacity and seats left, in start order', async () => {
    const page = await sessions({ class: 'wheel-throwing-basics' });
    expect(page.count).toBeGreaterThan(0);
    for (const s of page.results) {
      expect(s.class.slug).toBe('wheel-throwing-basics');
      expect(Object.keys(s.class).sort()).toEqual(['level', 'slug', 'title']);
      expect(s.seats_left).toBeGreaterThanOrEqual(0);
      expect(s.seats_left).toBeLessThanOrEqual(s.capacity);
    }
    const starts = (await sessions()).results.map((r) => r.starts_at);
    expect(starts).toEqual([...starts].sort());
    expect(page.applied).toEqual({ class: 'wheel-throwing-basics', ordering: 'starts_at', page: 1, page_size: 20 });
    expect((await sessions({ class: 'no-such-class' })).count).toBe(0);
  });

  it('T-SESS-002: a cancelled booking frees its seats', async () => {
    const first = (await sessions({ class: 'hand-building-bowls' })).results[0];
    const store = (status: string) =>
      localStorage.setItem('kc.demo.v1', JSON.stringify({ version: 1, bookings: [{ session: first.id, participants: 2, status }] }));
    store('confirmed');
    expect((await sessions({ class: 'hand-building-bowls' })).results[0].seats_left).toBe(first.seats_left - 2);
    store('cancelled');
    expect((await sessions({ class: 'hand-building-bowls' })).results[0].seats_left).toBe(first.seats_left);
  });

  it('T-SESS-003: the date filter uses the studio zone', async () => {
    const day = await sessions({ date: '2027-01-05' });
    expect(day.count).toBe(6);
    expect(day.applied.date).toBe('2027-01-05');
    // 2027-01-05T02:00:00Z is 10:00 on 5 January in the studio, so the studio day is not the UTC day.
    const early = day.results.find((r) => r.starts_at === '2027-01-05T02:00:00Z');
    expect(early).toBeDefined();
    expect(ids(await sessions({ date: '2027-01-04' }))).toEqual([]);
  });

  it('T-SESS-003: day and level filters combine', async () => {
    const page = await sessions({ day: 'tue', level: 'beginner' });
    expect(page.count).toBeGreaterThan(0);
    expect(page.results.every((r) => r.class.level === 'beginner')).toBe(true);
    expect((await sessions({ day: 'mon' })).count).toBe(0);
  });

  it('T-SESS-004: available_only hides sold-out sessions', async () => {
    const all = await sessions({ class: 'wheel-throwing-basics' });
    const soldOut = all.results.filter((r) => r.sold_out);
    expect(soldOut.length).toBe(1);
    expect(soldOut[0].seats_left).toBe(0);
    const open = await sessions({ class: 'wheel-throwing-basics', available_only: 'true' });
    expect(open.count).toBe(all.count - 1);
    expect(ids(open)).not.toContain(soldOut[0].id);
    expect(open.applied.available_only).toBe(true);
    expect((await sessions({ class: 'wheel-throwing-basics', available_only: 'false' })).count).toBe(all.count);
  });

  it.each(['2027-13-45', '2027-1-5', 'yesterday', '٢٠٢٧-٠١-٠٥', '2027-02-30'])('T-SESS-005: the date %j is refused', async (date) => {
    const error = await refused(firstValueFrom(demo().listSessions({ date })));
    expect([error.code, error.status]).toEqual(['E_VALIDATION', 400]);
    expect(error.errors.map((e) => [e.field, e.code])).toEqual([['date', 'invalid_date']]);
  });

  it.each(['9999-12-31', '0050-01-01', '0999-12-31', '0001-01-01'])('T-SESS-005: the date %j is outside years 1000 to 9998 and is refused', async (date) => {
    const error = await refused(firstValueFrom(demo().listSessions({ date })));
    expect(error.errors.map((e) => [e.field, e.code])).toEqual([['date', 'invalid_date']]);
  });

  it.each(['1000-01-01', '9998-12-31'])('T-SESS-005: the date %j is inside the range and is accepted', async (date) => {
    expect((await sessions({ date })).results).toEqual([]);
  });

  it.each<[Record<string, string>, string]>([
    [{ class: 'Bad Slug' }, 'class'], [{ level: 'expert' }, 'level'], [{ day: 'xyz' }, 'day'], [{ available_only: 'yes' }, 'available_only'],
    [{ ordering: '-starts_at' }, 'ordering'], [{ page: '0' }, 'page'], [{ page_size: '101' }, 'page_size'], [{ nope: '1' }, 'nope'],
  ])('T-SESS-005: %j is refused naming %s', async (params, field) => {
    const error = await refused(firstValueFrom(demo().listSessions(params)));
    expect([error.code, error.errors[0].field]).toEqual(['E_VALIDATION', field]);
  });

  it('T-SESS-005: ordering=starts_at is accepted', async () => {
    expect((await sessions({ ordering: 'starts_at' })).applied.ordering).toBe('starts_at');
  });

  it('T-SESS-006: sessions are paginated with 20 by default and a cap of 100', async () => {
    const page = await sessions();
    expect(page.applied.page_size).toBe(20);
    expect(page.count).toBeGreaterThan(20);
    expect(page.results.length).toBe(20);
    expect([page.previous, page.next]).toEqual([null, '/api/v1/sessions/?page=2']);
    const second = await sessions({ page: '2', page_size: '5', class: 'wheel-throwing-basics' });
    expect(second.previous).toBe('/api/v1/sessions/?page_size=5&class=wheel-throwing-basics&page=1');
    expect(second.results.length).toBe(5);
    expect((await sessions({ page_size: '100' })).results.length).toBe(Math.min(100, page.count));
  });
});

describe('HttpBookingApi sessions list', () => {
  function http() {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), HttpBookingApi] });
    return { api: TestBed.inject(HttpBookingApi), controller: TestBed.inject(HttpTestingController) };
  }

  it('T-SESS-007: it asks /api/v1/sessions/ with the parameters and returns the validated body', async () => {
    const { response } = readExample('sessions.list');
    const { api, controller } = http();
    const result = firstValueFrom(api.listSessions({ class: 'wheel-throwing-basics', available_only: 'true' }));
    const sent = controller.expectOne((r) => r.url === '/api/v1/sessions/');
    expect(sent.request.params.get('class')).toBe('wheel-throwing-basics');
    expect(sent.request.params.get('available_only')).toBe('true');
    sent.flush(response.body as never);
    expect(await result).toEqual(response.body);
  });

  it('T-SESS-007: a session body with a missing field is E_BAD_RESPONSE', async () => {
    const body = structuredClone(readExample('sessions.list').response.body) as { results: Record<string, unknown>[] };
    delete body.results[0]['class'];
    const { api, controller } = http();
    const result = refused(firstValueFrom(api.listSessions()));
    controller.expectOne('/api/v1/sessions/').flush(body);
    expect((await result).code).toBe('E_BAD_RESPONSE');
  });

  it('T-SESS-005: an E_VALIDATION problem keeps its field errors', async () => {
    const { response } = readExample('sessions.list-invalid');
    const { api, controller } = http();
    const result = refused(firstValueFrom(api.listSessions({ date: '2027-13-45' })));
    controller.expectOne((r) => r.url === '/api/v1/sessions/').flush(response.body as never, { status: 400, statusText: 'x', headers: response.headers });
    const error = await result;
    expect([error.code, error.errors.map((e) => e.field)]).toEqual(['E_VALIDATION', ['date']]);
  });
});
