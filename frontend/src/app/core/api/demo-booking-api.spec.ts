import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { ClassDetail, ClassList } from './generated';
import { ApiError } from './api-error';
import { DEMO_OPTIONS, DemoBookingApi } from './demo-booking-api';

// F-CAT-01, F-CAT-02 on the demo implementation: the same rules as the Django API (SPEC.md 5.5, D-23).
function demo(now = '2027-01-04T02:00:00Z', extra: object = {}) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: DEMO_OPTIONS, useValue: { now: () => new Date(now), ...extra } }, DemoBookingApi] });
  return TestBed.inject(DemoBookingApi);
}
const list = (params: Record<string, string> = {}, now?: string) => firstValueFrom(demo(now).listClasses(params));
const slugs = (page: ClassList) => page.results.map((r) => r.slug);
async function refused(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    return error as ApiError;
  }
  throw new Error('not refused');
}

describe('DemoBookingApi class list', () => {
  beforeEach(() => localStorage.clear());

  it('T-CAT-001: search matches the title', async () => {
    const page = await list({ q: 'wheel' });
    expect(slugs(page)).toEqual(['wheel-throwing-basics']);
    expect(page.applied.q).toBe('wheel');
  });

  it('T-CAT-002: search matches tags and descriptions', async () => {
    expect(slugs(await list({ q: 'coil' }))).toEqual(['hand-building-bowls']);
    expect(slugs(await list({ q: 'tall vase from two' }))).toEqual(['advanced-vase-throwing']);
  });

  it('T-CAT-003: filters combine', async () => {
    const page = await list({ level: 'beginner', max_price: '70.00' });
    expect(new Set(slugs(page))).toEqual(new Set(['hand-building-bowls', 'little-hands-clay']));
    expect(page.applied.level).toBe('beginner');
    expect(page.applied.max_price).toBe('70.00');
    expect(new Set(slugs(await list({ min_duration: '90', max_duration: '120' })))).toEqual(
      new Set(['wheel-throwing-basics', 'hand-building-bowls', 'glaze-and-finish']),
    );
  });

  it('T-CAT-004: the day filter uses the studio zone and the studio is closed on Mondays', async () => {
    expect((await list({ day: 'tue' })).count).toBeGreaterThan(0);
    expect((await list({ day: 'mon' })).count).toBe(0);
  });

  it('T-CAT-005: a percent sign matches literally', async () => {
    expect((await list({ q: '%' })).count).toBe(0);
    expect((await list({ q: '_' })).count).toBe(0);
  });

  it.each<Record<string, string>>([{ level: 'expert' }, { max_price: '1.234' }, { min_duration: '0' }, { day: 'funday' }, { page: '0' }, { page_size: '51' }, { ordering: 'slug' }, { admin: '1' }])(
    'T-CAT-006: %j is refused with E_VALIDATION naming the parameter',
    async (params) => {
      const error = await refused(list(params));
      expect(error.code).toBe('E_VALIDATION');
      expect(error.status).toBe(400);
      expect(error.errors[0].field).toBe(Object.keys(params)[0]);
    },
  );

  it('T-CAT-007: a long query is cut to 64 characters and says so', async () => {
    const page = await list({ q: 'x'.repeat(100) });
    expect(page.applied.q).toBe('x'.repeat(64));
    expect(page.applied.q_truncated).toBe(true);
    expect((await list({ q: '  hand \t  building  ' })).applied.q).toBe('hand building');
  });

  it('T-CAT-008: ordering and pages with a relative next link', async () => {
    const first = await list({ ordering: '-price', page_size: '2' });
    expect(slugs(first)).toEqual(['advanced-vase-throwing', 'mug-making-evening']);
    expect(first.count).toBe(6);
    expect(first.next).toBe('/api/v1/classes/?ordering=-price&page_size=2&page=2');
    expect(first.previous).toBeNull();
    const second = await list({ ordering: '-price', page_size: '2', page: '2' });
    expect(second.results.map((r) => r.price_per_person)).toEqual(['85.00', '65.00']);
    expect((await list({ page: '9' })).results).toEqual([]);
  });

  it('T-API-015: the default page size is 12 and the cap is 50', async () => {
    expect((await list()).applied.page_size).toBe(12);
    expect((await list({ page_size: '50' })).applied.page_size).toBe(50);
  });

  it('T-CAT-008: the next session of a class is its earliest one with seats left', async () => {
    const wheel = (await list({ q: 'wheel' })).results[0];
    expect(wheel.next_session?.starts_at).toBe('2027-01-06T06:00:00Z');
    expect(wheel.next_session?.seats_left).toBe(1);
  });
});

describe('DemoBookingApi class by slug', () => {
  beforeEach(() => localStorage.clear());
  const detail = (slug: string, now?: string) => firstValueFrom(demo(now).getClass(slug));

  it('T-CAT-011: a class with sessions, seats left and sold out', async () => {
    const wheel: ClassDetail = await detail('wheel-throwing-basics');
    expect(wheel.price_per_person).toBe('85.00');
    expect(wheel.tags).toEqual(['wheel', 'throwing', 'beginner']);
    expect(wheel.sessions.slice(0, 3).map((s) => [s.starts_at, s.seats_left, s.sold_out])).toEqual([
      ['2027-01-05T02:00:00Z', 0, true],
      ['2027-01-06T06:00:00Z', 1, false],
      ['2027-01-07T10:30:00Z', 6, false],
    ]);
    expect(wheel.sessions).toHaveLength(12);
  });

  it('T-CAT-012: sessions that have started are hidden', async () => {
    const wheel = await detail('wheel-throwing-basics', '2027-01-05T08:00:00Z');
    expect(wheel.sessions[0].starts_at).toBe('2027-01-06T06:00:00Z');
  });

  it('T-CAT-013: an unknown slug is E_NOT_FOUND', async () => {
    const error = await refused(detail('nope'));
    expect([error.code, error.status]).toEqual(['E_NOT_FOUND', 404]);
  });

  it.each(['A B', 'UPPER', 'a--b', 'x'.repeat(61), '<script>'])('T-CAT-014: the malformed slug %j answers like an unknown one', async (slug) => {
    const unknown = await refused(detail('nope'));
    const error = await refused(detail(slug));
    expect([error.code, error.status, error.message]).toEqual([unknown.code, unknown.status, unknown.message]);
  });

  it('T-CAT-011: sessions of the visitor in kc.demo.v1 take seats, and a cancelled one gives them back', async () => {
    const before = await detail('hand-building-bowls');
    const session = before.sessions[0];
    const store = (status: string) => localStorage.setItem('kc.demo.v1', JSON.stringify({ version: 1, bookings: [{ session: session.id, participants: 2, status }] }));
    store('confirmed');
    expect((await detail('hand-building-bowls')).sessions[0].seats_left).toBe(session.seats_left - 2);
    store('cancelled');
    expect((await detail('hand-building-bowls')).sessions[0].seats_left).toBe(session.seats_left);
  });

  it('T-SEC-014: a corrupt demo store is discarded and the data is the seed', async () => {
    localStorage.setItem('kc.demo.v1', '{"version":1,"bookings":"nope"}');
    const wheel = await detail('wheel-throwing-basics');
    expect(wheel.sessions[0].seats_left).toBe(0);
    expect(localStorage.getItem('kc.demo.v1')).toBeNull();
    localStorage.setItem('kc.demo.v1', 'not json');
    await detail('wheel-throwing-basics');
    expect(localStorage.getItem('kc.demo.v1')).toBeNull();
  });
});
