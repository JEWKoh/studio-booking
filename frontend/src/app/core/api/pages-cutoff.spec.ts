import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { listSrc, readSrc } from '../../../testing/files';
import { CUTOFF_DAY } from '../cutoff';
import { studioDayKey } from '../format';
import { provideBookingApi } from './api.provider.demo';
import { ApiError } from './api-error';
import { BookingApi } from './booking-api';
import { DEMO_OPTIONS, DemoBookingApi } from './demo-booking-api';
import { PAGES_CLOCK, PAGES_CUTOFF_DAY, PAGES_FIRST_DAY } from './pages-cutoff';
import { SessionList } from './generated';

// Part 10 (F-CAL-06, D-118): the static Pages build has one fixed cutoff date and its data does not depend on the real clock.

const days = (list: SessionList) => [...new Set(list.results.map((s) => studioDayKey(s.starts_at)))];
async function pagesApi(): Promise<BookingApi> {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [provideBookingApi()] });
  return TestBed.inject(BookingApi);
}
const all = (api: BookingApi) => firstValueFrom(api.listSessions({ page_size: '100' }));

describe('F-CAL-06 the cutoff of the Pages build', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('T-CAL-038: PAGES_CUTOFF_DAY is one named constant with a comment, imported by the Pages provider only', () => {
    const file = readSrc('app/core/api/pages-cutoff.ts');
    expect(file.match(/export const PAGES_CUTOFF_DAY\s*=\s*'(\d{4}-\d{2}-\d{2})'/)).not.toBeNull();
    expect(file).toMatch(/\/\*\*[^]*?\*\/\s*export const PAGES_CUTOFF_DAY/); // a comment sits right above it
    expect(PAGES_CUTOFF_DAY).toBe('2026-12-28');
    // The date is written once in the sources of the app, and only the Pages provider reads the constants.
    const files = listSrc('app').filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'));
    const users = files.filter((f) => /PAGES_(CUTOFF_DAY|FIRST_DAY|CLOCK)/.test(readSrc(f)));
    expect(users.sort()).toEqual(['app/core/api/api.provider.demo.ts', 'app/core/api/pages-cutoff.ts']);
    expect(files.filter((f) => readSrc(f).includes('2026-12-28'))).toEqual(['app/core/api/pages-cutoff.ts']);
    expect(readSrc('app/core/api/api.provider.ts')).not.toMatch(/pages-cutoff|PAGES_/);
    expect(readSrc('app/core/cutoff.ts')).not.toMatch(/pages-cutoff|PAGES_/);
  });

  it('T-CAL-039: the Pages sessions are the same days whatever the real clock says', async () => {
    const first = days(await all(await pagesApi()));
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2031-06-15T10:00:00Z'));
    const later = await all(await pagesApi());
    expect(days(later)).toEqual(first);
    vi.setSystemTime(new Date('2019-01-01T00:00:00Z'));
    expect(days(await all(await pagesApi()))).toEqual(first);
    expect(later.results.length).toBeGreaterThan(40);
  });

  it('T-CAL-040: the first Pages session is three days after the cutoff, the studio is closed on Mondays, 14 days in all', async () => {
    const api = await pagesApi();
    expect(TestBed.inject(CUTOFF_DAY)).toBe(PAGES_CUTOFF_DAY);
    expect(PAGES_FIRST_DAY).toBe('2026-12-31');
    const list = days(await all(api));
    expect(list[0]).toBe('2026-12-31');
    expect(list[list.length - 1]).toBe('2027-01-13');
    expect(list.every((d) => d >= PAGES_CUTOFF_DAY)).toBe(true);
    expect(list.includes('2027-01-04')).toBe(false); // a Monday
    expect(list.includes('2027-01-11')).toBe(false); // a Monday
    expect(list.length).toBe(12);
    expect(new Date(PAGES_CLOCK).toISOString()).toBe('2026-12-27T16:00:00.000Z'); // the start of 28 December in Asia/Singapore
  });

  it('T-CAL-041: a session at or before the clock of the data is not listed and a booking of it is refused with E_SESSION_CLOSED', async () => {
    const first = (await all(await pagesApi())).results[0]; // the first session of the Pages world, in start order
    const clock = Date.parse(first.starts_at); // the clock stands exactly at its start
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: DEMO_OPTIONS, useValue: { now: () => new Date(clock), firstDay: PAGES_FIRST_DAY } }, DemoBookingApi] });
    const api = TestBed.inject(DemoBookingApi);
    const list = await firstValueFrom(api.listSessions({ page_size: '100' }));
    expect(list.results.some((s) => s.id === first.id)).toBe(false);
    expect(list.results.every((s) => Date.parse(s.starts_at) > clock)).toBe(true);
    const request = { session: first.id, participants: 1, name: 'Mei Tan', email: 'mei.tan@example.com' };
    const error = await firstValueFrom(api.createBooking(request, '3f2b8c1e-5a47-4d9e-8b21-6c0d9a7e4f10')).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe('E_SESSION_CLOSED');
  });

  it('T-CAL-041: the booking rule itself is unchanged in the source (a session that started is closed)', () => {
    expect(readSrc('app/core/api/demo-booking-api.ts')).toMatch(/session\.startsAt <= this\.now\) throw new ApiError\('E_SESSION_CLOSED', 409/);
  });

  it('T-CAL-042: the new files hold no demo, sample or test wording that a visitor could read', () => {
    const files = ['app/core/calendar.ts', 'app/core/cutoff.ts', 'app/ui/day-calendar.ts', 'app/features/booking/time-page.ts'];
    for (const f of files) {
      const text = readSrc(f)
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|\s)\/\/.*$/gm, '$1');
      const strings = [...text.matchAll(/'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`/g)].map((m) => m[1] ?? m[2] ?? m[3]).join('\n');
      expect(strings, f).not.toMatch(/\b(demo|sample|samples|fictional|fake|test|tests)\b/i);
    }
  });
});
