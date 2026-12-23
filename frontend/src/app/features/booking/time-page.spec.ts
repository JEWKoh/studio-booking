import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NavigationCancel, NavigationEnd, NavigationError } from '@angular/router';
import { Observable, filter, firstValueFrom, of } from 'rxjs';
import { openApp, resetBrowserState } from '../../../testing/harness';
import { BookingApi, SessionListParams } from '../../core/api/booking-api';
import { DemoBookingApi } from '../../core/api/demo-booking-api';
import { SessionList, SessionListItem } from '../../core/api/generated';
import { CurrencyService } from '../../core/currency.service';
import { BROWSER_ZONE } from '../../core/format';
import { LiveRegionService } from '../../core/live-region.service';

const WHEEL = { slug: 'wheel-throwing-basics', title: 'Wheel throwing basics', level: 'beginner' } as const;

const item = (id: number, startsAt: string, seatsLeft: number, capacity = 6): SessionListItem => ({
  id,
  starts_at: startsAt,
  capacity,
  seats_left: seatsLeft,
  sold_out: seatsLeft === 0,
  class: { ...WHEEL },
});

/** The demo API, except that the sessions list answers with the given sessions (and records what was asked). */
class FakeSessionsApi extends DemoBookingApi {
  static results: SessionListItem[] = [];
  static asked: SessionListParams[] = [];
  static next: string | null = null;
  override listSessions(params: SessionListParams = {}): Observable<SessionList> {
    FakeSessionsApi.asked.push({ ...params });
    const results = FakeSessionsApi.results;
    return of({ count: results.length, next: FakeSessionsApi.next, previous: null, results, applied: { ordering: 'starts_at', page: 1, page_size: 100 } });
  }
}

const demo = [{ provide: BookingApi, useClass: DemoBookingApi }];
const fake = (results: SessionListItem[], zone = 'Asia/Singapore') => {
  FakeSessionsApi.results = results;
  FakeSessionsApi.asked = [];
  FakeSessionsApi.next = null;
  return [{ provide: BookingApi, useClass: FakeSessionsApi }, { provide: BROWSER_ZONE, useValue: zone }];
};

async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 10; j++) await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
  }
}
const open = async (url: string, providers: unknown[] = demo) => {
  const app = await openApp(url, providers as never[]);
  await settle(app.fixture);
  return app;
};
const radios = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLInputElement>('input[type="radio"][name="session"]'));
const headings = (el: HTMLElement) => Array.from(el.querySelectorAll('main h2')).map((h) => h.textContent!.trim());
const cont = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLButtonElement>('main button')).find((b) => b.textContent!.trim() === 'Continue')!;
const choose = (control: HTMLSelectElement, value: string) => {
  control.value = value;
  control.dispatchEvent(new Event('change', { bubbles: true }));
};

beforeEach(resetBrowserState);

describe('F-SESS-02 step 1 route, class choice, sessions grouped by day', () => {
  it('T-SESS-008: sessions are listed under day headings in date order', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics');
    expect(el.querySelector('main h1')?.textContent?.trim()).toBe('Choose a time');
    expect(el.querySelector('.stepper-summary')?.textContent?.trim()).toBe('Step 1 of 4: Choose a time');
    const days = Array.from(el.querySelectorAll<HTMLElement>('main time[datetime]')).map((t) => t.getAttribute('datetime')!);
    expect(days.length).toBeGreaterThan(3);
    expect([...days].sort()).toEqual(days);
    expect(new Set(days).size).toBe(days.length);
    expect(headings(el).some((h) => /^(Tuesday|Wednesday), \d{1,2} January 2027$/.test(h))).toBe(true);
  });

  it('T-SESS-009: with no class a class choice is shown first and sessions appear after a class is chosen', async () => {
    const { el, fixture, router } = await open('/book/time');
    const select = el.querySelector<HTMLSelectElement>('select#time-class')!;
    expect(el.querySelector('label[for="time-class"]')?.textContent?.trim()).toBe('Class');
    expect(select.options.length).toBe(7);
    expect(radios(el).length).toBe(0);
    choose(select, 'wheel-throwing-basics');
    await settle(fixture);
    expect(router.url).toBe('/book/time?class=wheel-throwing-basics');
    expect(radios(el).length).toBeGreaterThan(3);
  });

  it('T-SESS-010: choosing a session puts its id in the URL and enables Continue', async () => {
    const { el, fixture, router } = await open('/book/time?class=wheel-throwing-basics');
    expect(cont(el).disabled).toBe(true);
    const target = radios(el).find((r) => !r.disabled)!;
    target.click();
    await settle(fixture);
    expect(router.url).toContain(`session=${target.value}`);
    expect(router.url).toContain('class=wheel-throwing-basics');
    expect(cont(el).disabled).toBe(false);
    // /book/details is a lazy route: wait for the navigation itself, not for a fixed number of ticks (a cold chunk import can be slow on CI).
    const ended = firstValueFrom(router.events.pipe(filter((e) => e instanceof NavigationEnd || e instanceof NavigationCancel || e instanceof NavigationError)));
    cont(el).click();
    await ended;
    await settle(fixture);
    expect(router.url).toBe(`/book/details?class=wheel-throwing-basics&session=${target.value}&participants=1`);
  });

  it('T-SESS-011: sessions are radio inputs with a text label and there is no calendar widget', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics');
    const all = radios(el);
    expect(all.length).toBeGreaterThan(3);
    for (const r of all) {
      const label = el.querySelector(`label[for="${r.id}"]`);
      expect(label?.textContent?.trim().length).toBeGreaterThan(3);
    }
    expect(el.querySelector('fieldset.session-days legend')?.textContent?.trim()).toBe('Choose a time');
    expect(el.querySelector('input[type="date"], input[type="datetime-local"], [role="grid"], table:not(.price-table)')).toBeNull(); // the price breakdown (Part 4) is the one table allowed
  });

  it('T-SESS-012: Continue says why it is off', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics');
    const hint = el.querySelector('#continue-hint')!;
    expect(hint.textContent?.trim()).toBe('Choose a time to continue');
    expect(cont(el).getAttribute('aria-describedby')).toBe('continue-hint');
  });
});

describe('F-SESS-03 session filters by level and day', () => {
  it('T-SESS-013: the day filter shows only that weekday, keeps it in the URL and announces the count', async () => {
    const live = { announce: vi.fn(), message: () => '', takeNote: () => '' };
    const { el, fixture, router } = await open('/book/time?class=wheel-throwing-basics', [...demo, { provide: LiveRegionService, useValue: live }]);
    const before = radios(el).length;
    choose(el.querySelector<HTMLSelectElement>('select#time-day')!, 'sat');
    await settle(fixture);
    expect(router.url).toBe('/book/time?class=wheel-throwing-basics&day=sat');
    const after = radios(el).length;
    expect(after).toBeGreaterThan(0);
    expect(after).toBeLessThan(before);
    expect(headings(el).filter((h) => /\d{4}$/.test(h)).every((h) => h.startsWith('Saturday'))).toBe(true);
    expect(live.announce).toHaveBeenCalledWith(`${after} sessions found`);
  });

  it('T-SESS-014: with no class chosen the level filter shows only that level', async () => {
    const { el, fixture, router } = await open('/book/time');
    expect(el.querySelector('select#time-level')).not.toBeNull();
    choose(el.querySelector<HTMLSelectElement>('select#time-level')!, 'advanced');
    await settle(fixture);
    expect(router.url).toBe('/book/time?level=advanced');
    const labels = radios(el).map((r) => el.querySelector(`label[for="${r.id}"]`)!.textContent!);
    expect(labels.length).toBeGreaterThan(2);
    expect(labels.every((l) => l.includes('Advanced vase throwing'))).toBe(true);
  });

  it('T-SESS-014: with a class chosen there is no level filter', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics');
    expect(el.querySelector('select#time-level')).toBeNull();
  });

  it('T-SESS-015: no match says so and Clear filters removes the filters', async () => {
    const { el, fixture, router } = await open('/book/time?class=wheel-throwing-basics&day=mon');
    expect(radios(el).length).toBe(0);
    expect(el.querySelector('main')!.textContent).toContain('No sessions match these filters.');
    const clear = Array.from(el.querySelectorAll<HTMLButtonElement>('main button')).find((b) => b.textContent!.trim() === 'Clear filters')!;
    clear.click();
    await settle(fixture);
    expect(router.url).toBe('/book/time?class=wheel-throwing-basics');
    expect(radios(el).length).toBeGreaterThan(3);
  });
});

describe('F-SESS-04 sold-out sessions stay visible', () => {
  it('T-SESS-016: a sold-out session is visible with the reason, not selectable, with a link to the next available', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics');
    const soldOut = Array.from(el.querySelectorAll('main li')).find((li) => li.textContent!.includes('Sold out'))!;
    expect(soldOut).toBeTruthy();
    expect(soldOut.querySelector<HTMLInputElement>('input[type="radio"]')?.disabled).toBe(true);
    const link = soldOut.querySelector('a')!;
    expect(link.textContent).toContain('Next available');
    expect(link.getAttribute('href')).toMatch(/^\/book\/time\?class=wheel-throwing-basics&session=\d+&participants=1$/);
  });

  it('T-SESS-017: with more participants than seats the session says Only N seats left and is not selectable', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics&participants=3', fake([item(1, '2027-01-05T02:00:00Z', 2), item(2, '2027-01-06T02:00:00Z', 5)]));
    const [first, second] = radios(el);
    expect(first.disabled).toBe(true);
    expect(second.disabled).toBe(false);
    expect(first.closest('li')!.textContent).toContain('Only 2 seats left');
    expect(first.closest('li')!.querySelector('a')?.getAttribute('href')).toContain('session=2');
  });

  it('T-SESS-017: one seat is written in the singular', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics&participants=2', fake([item(1, '2027-01-05T02:00:00Z', 1)]));
    expect(radios(el)[0].closest('li')!.textContent).toContain('Only 1 seat left');
  });

  it('T-SESS-018: the reason is text and an icon, not colour alone', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics', fake([item(1, '2027-01-05T02:00:00Z', 0)]));
    const li = radios(el)[0].closest('li')!;
    const status = li.querySelector('app-status')!;
    expect(status.textContent).toContain('Sold out');
    expect(status.querySelector('svg.status-icon')).not.toBeNull();
    expect(li.textContent).toContain('No later session with seats');
  });
});

describe('review round: honest messages', () => {
  it('T-SESS-016: under a day filter the sold-out line says the later search is limited to that weekday', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics&day=sat', fake([item(1, '2027-01-09T02:00:00Z', 0)]));
    const text = radios(el)[0].closest('li')!.textContent!;
    expect(text).toContain('No later session with seats on a Saturday');
  });

  it('T-SESS-016: without a day filter the sold-out line keeps the plain text', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics', fake([item(1, '2027-01-09T02:00:00Z', 0)]));
    const text = radios(el)[0].closest('li')!.textContent!;
    expect(text).toContain('No later session with seats');
    expect(text).not.toContain('on a');
  });

  it('T-SESS-008: when the list has a next page the page says more sessions match', async () => {
    const results = fake([item(1, '2027-01-05T02:00:00Z', 4)]);
    FakeSessionsApi.next = '/api/v1/sessions/?class=wheel-throwing-basics&page=2';
    const { el } = await open('/book/time?class=wheel-throwing-basics', results);
    expect(el.querySelector('main')!.textContent).toContain('More sessions match. Choose a day to narrow the list.');
  });

  it('T-SESS-008: with no next page there is no more-sessions notice', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics', fake([item(1, '2027-01-05T02:00:00Z', 4)]));
    expect(el.querySelector('main')!.textContent).not.toContain('More sessions match');
  });
});

describe('F-SESS-05 participants control 1 to 4', () => {
  const control = (el: HTMLElement) => el.querySelector<HTMLSelectElement>('select#time-participants')!;

  it('T-SESS-019: the control has a visible label and offers 1 to 4 only', async () => {
    const { el, fixture, router } = await open('/book/time?class=wheel-throwing-basics');
    expect(el.querySelector('label[for="time-participants"]')?.textContent?.trim()).toBe('Participants');
    expect(Array.from(control(el).options).map((o) => o.value)).toEqual(['1', '2', '3', '4']);
    choose(control(el), '3');
    await settle(fixture);
    expect(router.url).toBe('/book/time?class=wheel-throwing-basics&participants=3');
  });

  it('T-SESS-020: the text is plural for 2 and singular for 1', async () => {
    const two = await open('/book/time?class=wheel-throwing-basics&participants=2');
    const selected = (el: HTMLElement) => control(el).selectedOptions[0].textContent!.trim();
    expect(selected(two.el)).toBe('2 people');
    expect(Array.from(control(two.el).options).map((o) => o.textContent!.trim())).toEqual(['1 person', '2 people', '3 people', '4 people']);
  });

  it.each(['9', '0', 'abc', '2.5', '-1'])('T-SESS-021: the URL value %s is replaced by 1 with a note', async (value) => {
    const { el } = await open(`/book/time?class=wheel-throwing-basics&participants=${value}`);
    expect(control(el).value).toBe('1');
    expect(el.querySelector('.note')?.textContent).toContain('The number of participants was changed to 1.');
  });

  it('T-SESS-021: a good value gives no note', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics&participants=4');
    expect(control(el).value).toBe('4');
    expect(el.querySelector('main')!.textContent).not.toContain('was changed');
  });
});

describe('F-TIME-01 studio time and visitor time', () => {
  const text = (el: HTMLElement) => radios(el)[0].closest('li')!.textContent!;

  it('T-TIME-001: the studio time is shown with the zone named', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics', fake([item(1, '2027-01-05T02:00:00Z', 4)]));
    expect(text(el)).toContain('10:00 SGT, Asia/Singapore');
  });

  it('T-TIME-002: the visitor time is also shown when the browser zone differs', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics', fake([item(1, '2027-01-05T02:00:00Z', 4)], 'America/New_York'));
    expect(text(el)).toContain('10:00 SGT, Asia/Singapore');
    expect(text(el)).toMatch(/Your time: Mon 4 Jan, 21:00 \(America\/New_York\)/);
  });

  it('T-TIME-003: no extra time is shown in the studio zone', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics', fake([item(1, '2027-01-05T02:00:00Z', 4)]));
    expect(text(el)).not.toContain('Your time');
  });

  it('T-TIME-004: the day heading uses the studio day', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics', fake([item(1, '2027-01-05T17:00:00Z', 4)], 'America/New_York'));
    const time = el.querySelector('main time[datetime]')!;
    expect(time.getAttribute('datetime')).toBe('2027-01-06');
    expect(time.textContent?.trim()).toBe('Wednesday, 6 January 2027');
  });
});

describe('step 1 states', () => {
  it('T-SESS-008: asks the API for the class, the filters and a full page', async () => {
    await open('/book/time?class=wheel-throwing-basics&day=sat', fake([item(1, '2027-01-09T02:00:00Z', 4)]));
    expect(FakeSessionsApi.asked.at(-1)).toEqual({ class: 'wheel-throwing-basics', day: 'sat', page_size: '100' });
  });

  it('T-SESS-009: an unknown class in the URL is treated as no class', async () => {
    const { el } = await open('/book/time?class=nope-nope');
    expect(el.querySelector<HTMLSelectElement>('select#time-class')!.value).toBe('');
    expect(radios(el).length).toBe(0);
  });

  it('T-SESS-008: a failed list shows a message with Retry', async () => {
    class Failing extends DemoBookingApi {
      override listSessions(): Observable<SessionList> {
        return new Observable((s) => s.error(new Error('down')));
      }
    }
    const { el } = await open('/book/time?class=wheel-throwing-basics', [{ provide: BookingApi, useClass: Failing }]);
    expect(el.querySelector('main')!.textContent).toContain('Something went wrong. Please try again.');
    expect(Array.from(el.querySelectorAll('main button')).some((b) => b.textContent!.trim() === 'Retry')).toBe(true);
  });
});

afterEach(() => TestBed.resetTestingModule());

describe('F-PRICE-09 the price area on step 1', () => {
  it('T-PRICE-039: step 1 shows the breakdown for the chosen class and number of people, and none without a class', async () => {
    const none = await open('/book/time');
    expect(none.el.querySelector('table')).toBeNull();
    TestBed.resetTestingModule();
    const { el, fixture } = await open('/book/time?class=wheel-throwing-basics&participants=3');
    await settle(fixture);
    expect(Array.from(el.querySelectorAll('table tbody td')).map((c) => c.textContent!.trim())).toEqual(['85.00', '3', '255.00', '0.00', '255.00']);
  });

  it('T-PRICE-036: Clear my data returns the display currency to SGD', async () => {
    const { el, fixture, router } = await open('/book/time?class=wheel-throwing-basics');
    choose(el.querySelector<HTMLSelectElement>('select#price-currency')!, 'EUR');
    await settle(fixture);
    expect(localStorage.getItem('kc.currency')).toBe('EUR');
    await router.navigateByUrl('/privacy');
    await settle(fixture);
    Array.from(el.querySelectorAll('main button')).find((b) => b.textContent?.trim() === 'Clear my data')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(localStorage.getItem('kc.currency')).toBeNull();
    expect(TestBed.inject(CurrencyService).choice()).toBe('SGD');
  });
});
