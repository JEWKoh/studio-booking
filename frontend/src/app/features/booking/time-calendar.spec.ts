import { ComponentFixture, TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { Observable, of } from 'rxjs';
import { readExample } from '../../../testing/contract';
import { openApp, resetBrowserState } from '../../../testing/harness';
import { BookingApi, SessionListParams } from '../../core/api/booking-api';
import { DemoBookingApi } from '../../core/api/demo-booking-api';
import { Quote, SessionList, SessionListItem } from '../../core/api/generated';
import { BROWSER_ZONE } from '../../core/format';
import { LiveRegionService } from '../../core/live-region.service';
import { BookingStore } from './booking-store';

// Part 10 (F-CAL-01, F-CAL-05, F-CAL-07, NF-CAL-02): the time page with the calendar. The harness clock is Monday 4 January 2027, 09:00 in the studio,
// so the cutoff day is 2027-01-04 and the demo sessions run from 5 to 17 January (the studio is closed on 11 January). jsdom has no layout:
// the DOM, the names, the keys and the requests are tested here; nothing was seen in a browser.

type Level = 'beginner' | 'intermediate' | 'advanced';
const CLASSES = {
  wheel: { slug: 'wheel-throwing-basics', title: 'Wheel throwing basics', level: 'beginner' as Level },
  glaze: { slug: 'glaze-and-finish', title: 'Glaze and finish', level: 'intermediate' as Level },
  vase: { slug: 'advanced-vase-throwing', title: 'Advanced vase throwing', level: 'advanced' as Level },
};
const item = (id: number, startsAt: string, seatsLeft: number, cls: keyof typeof CLASSES = 'wheel', capacity = 6): SessionListItem => ({
  id,
  starts_at: startsAt,
  capacity,
  seats_left: seatsLeft,
  sold_out: seatsLeft === 0,
  class: { ...CLASSES[cls] },
});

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
const fake = (results: SessionListItem[]) => {
  FakeSessionsApi.results = results;
  FakeSessionsApi.asked = [];
  FakeSessionsApi.next = null;
  return [{ provide: BookingApi, useClass: FakeSessionsApi }, { provide: BROWSER_ZONE, useValue: 'Asia/Singapore' }];
};

async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 10; j++) await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
  }
}
const open = async (url: string, providers: unknown[] = []) => {
  const app = await openApp(url, providers as never[]);
  await settle(app.fixture);
  return app;
};
const radios = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLInputElement>('input[type="radio"][name="session"]'));
const calDay = (el: HTMLElement, day: string) => el.querySelector<HTMLButtonElement>(`button.cal-day[data-day="${day}"]`)!;
const pressed = (el: HTMLElement) => el.querySelector<HTMLButtonElement>('button.cal-day[aria-pressed="true"]')?.getAttribute('data-day') ?? null;
const status = (el: HTMLElement) => (el.querySelector('.day-status')?.textContent ?? '').replace(/\s+/g, ' ').trim();
const cont = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLButtonElement>('main button')).find((b) => b.textContent!.trim() === 'Continue')!;
const choose = (control: HTMLSelectElement, value: string) => {
  control.value = value;
  control.dispatchEvent(new Event('change', { bubbles: true }));
};
const before = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

beforeEach(resetBrowserState);
afterEach(() => TestBed.resetTestingModule());

const WHEEL_DAYS = [item(1, '2027-01-05T02:00:00Z', 0), item(2, '2027-01-06T02:00:00Z', 1), item(3, '2027-01-07T02:00:00Z', 5), item(4, '2027-01-09T06:00:00Z', 5), item(5, '2027-02-02T02:00:00Z', 4)];

describe('F-CAL-01 order of the page and the booking summary', () => {
  it('T-CAL-023: top to bottom: stepper, filters, calendar, list of the day, summary, price area, Continue', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics', fake(WHEEL_DAYS));
    const parts = ['app-stepper', '.time-controls', 'app-day-calendar', 'section.day-panel', 'app-booking-summary', 'app-price-area', '.continue-row'].map((s) => [s, el.querySelector(s)] as const);
    for (const [selector, found] of parts) expect(found, selector).not.toBeNull();
    for (let i = 1; i < parts.length; i++) expect(before(parts[i - 1][1]!, parts[i][1]!), `${parts[i - 1][0]} comes before ${parts[i][0]}`).toBe(true);
    expect(el.querySelector('main h1')!.textContent!.trim()).toBe('Choose a time');
    expect(before(el.querySelector('main h1')!, el.querySelector('app-stepper')!)).toBe(true);
    expect(el.querySelector('app-booking-summary')!.parentElement!.classList.contains('flow')).toBe(true);
  });

  it('T-CAL-024: the summary is closed by default on step 1 and below the list', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics', fake(WHEEL_DAYS));
    const toggle = el.querySelector<HTMLButtonElement>('app-booking-summary button.summary-toggle')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('#summary-panel')!.classList.contains('is-closed')).toBe(true);
    expect(before(el.querySelector('section.day-panel')!, el.querySelector('app-booking-summary')!)).toBe(true);
    expect(before(el.querySelector('app-day-calendar')!, el.querySelector('app-booking-summary')!)).toBe(true);
  });

  it('T-CAL-024: on step 2 the summary is still above the form', async () => {
    const { el, fixture } = await open('/book/details?class=wheel-throwing-basics&session=3&participants=2');
    TestBed.inject(BookingStore).setQuote(readExample('quotes.ok').response.body as Quote);
    fixture.detectChanges();
    const summary = el.querySelector('main app-booking-summary')!;
    expect(summary).not.toBeNull();
    expect(before(summary, el.querySelector('main form')!)).toBe(true);
    expect(before(el.querySelector('app-stepper')!, summary)).toBe(true);
    expect(el.querySelector('main .flow > app-booking-summary')).not.toBeNull();
    expect(summary.nextElementSibling!.classList.contains('flow-main')).toBe(true);
  });

  it('T-CAL-025: no session is chosen at first: Continue is disabled and says why', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics', fake(WHEEL_DAYS));
    expect(radios(el).some((r) => r.checked)).toBe(false);
    expect(cont(el).disabled).toBe(true);
    expect(el.querySelector('#continue-hint')!.textContent!.trim()).toBe('Choose a time to continue');
    expect(cont(el).getAttribute('aria-describedby')).toBe('continue-hint');
    // The same with "All classes" and with the real demo data.
    TestBed.resetTestingModule();
    const all = await open('/book/time');
    expect(radios(all.el).length).toBeGreaterThan(0);
    expect(radios(all.el).some((r) => r.checked)).toBe(false);
    expect(cont(all.el).disabled).toBe(true);
  });

  it('T-CAL-026: a link with ?session= chooses that session and its day, and Continue is enabled', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics&session=4', fake(WHEEL_DAYS));
    expect(pressed(el)).toBe('2027-01-09');
    expect(radios(el).map((r) => r.id)).toEqual(['session-4']);
    expect(radios(el)[0].checked).toBe(true);
    expect(cont(el).disabled).toBe(false);
    expect(el.querySelector('#continue-hint')).toBeNull();
    // A link of "Book again" or of the Home strip has a session and a class; a link with a session only works too.
    TestBed.resetTestingModule();
    const bare = await open('/book/time?session=3', fake(WHEEL_DAYS));
    expect(pressed(bare.el)).toBe('2027-01-07');
    expect(radios(bare.el)[0].checked).toBe(true);
    expect(cont(bare.el).disabled).toBe(false);
  });

  it('T-CAL-026: the arrival day wins over the first day', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics&session=5', fake(WHEEL_DAYS));
    expect(pressed(el)).toBe('2027-02-02');
    expect(el.querySelector('.cal-title')!.textContent!.trim()).toBe('February 2027');
  });
});

describe('F-CAL-05 the list of the chosen day', () => {
  it('T-CAL-027: with no session the first day that has a session is chosen, and no earlier day', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics', fake([item(9, '2027-01-03T02:00:00Z', 4), item(10, '2027-01-07T02:00:00Z', 4), item(11, '2027-01-09T02:00:00Z', 4)]));
    expect(pressed(el)).toBe('2027-01-07');
    expect(radios(el).map((r) => r.id)).toEqual(['session-10']);
    expect(el.querySelector('main time[datetime]')!.getAttribute('datetime')).toBe('2027-01-07');
  });

  it('T-CAL-028: only the sessions of the chosen day are listed, and another day changes the list', async () => {
    const { el, fixture } = await open('/book/time?class=wheel-throwing-basics', fake([item(1, '2027-01-05T02:00:00Z', 4), item(2, '2027-01-06T02:00:00Z', 4), item(3, '2027-01-06T06:00:00Z', 4), item(4, '2027-01-06T10:30:00Z', 4)]));
    expect(radios(el).map((r) => r.id)).toEqual(['session-1']);
    calDay(el, '2027-01-06').click();
    await settle(fixture);
    expect(pressed(el)).toBe('2027-01-06');
    expect(radios(el).map((r) => r.id)).toEqual(['session-2', 'session-3', 'session-4']);
    expect(el.querySelector('main time[datetime]')!.getAttribute('datetime')).toBe('2027-01-06');
    expect(Array.from(el.querySelectorAll('section.day-panel h2')).length).toBe(1);
    expect(calDay(el, '2027-01-06').getAttribute('aria-label')).toBe('Wednesday 6 January 2027, 3 sessions');
    expect(calDay(el, '2027-01-05').getAttribute('aria-label')).toBe('Tuesday 5 January 2027, 1 session');
  });

  it('T-CAL-028: pressing another day drops the chosen session (Continue never holds a time that the list does not show); pressing the same day keeps it', async () => {
    const { el, fixture, router } = await open('/book/time?class=wheel-throwing-basics&session=3', fake(WHEEL_DAYS));
    expect(pressed(el)).toBe('2027-01-07');
    expect(cont(el).disabled).toBe(false);
    calDay(el, '2027-01-07').click();
    await settle(fixture);
    expect(router.url).toBe('/book/time?class=wheel-throwing-basics&session=3');
    expect(cont(el).disabled).toBe(false);
    calDay(el, '2027-01-09').click();
    await settle(fixture);
    expect(router.url).toBe('/book/time?class=wheel-throwing-basics');
    expect(pressed(el)).toBe('2027-01-09');
    expect(radios(el).map((r) => r.id)).toEqual(['session-4']);
    expect(radios(el)[0].checked).toBe(false);
    expect(cont(el).disabled).toBe(true);
    expect(el.querySelector('#continue-hint')!.textContent!.trim()).toBe('Choose a time to continue');
    expect(FakeSessionsApi.asked.length).toBe(1);
  });

  it('T-CAL-029: with "All classes" the day is grouped by class with the name, level, duration and price per person', async () => {
    const { el } = await open('/book/time');
    expect(el.querySelector<HTMLSelectElement>('select#time-class')!.value).toBe('');
    expect(pressed(el)).toBe('2027-01-05');
    const groups = Array.from(el.querySelectorAll('section.day-panel .class-group'));
    expect(groups.length).toBe(6);
    // The groups follow the order of the Class select (the catalog order), so the visitor finds a class in the same place in both.
    const options = Array.from(el.querySelectorAll<HTMLOptionElement>('select#time-class option')).slice(1).map((o) => o.textContent!.trim());
    expect(groups.map((g) => g.querySelector('h3')!.textContent!.trim())).toEqual(options);
    const facts = (title: string) => groups.find((g) => g.querySelector('h3')!.textContent!.trim() === title)!.querySelector('.facts')!.textContent!.replace(/\s+/g, ' ').trim();
    expect(facts('Wheel throwing basics')).toContain('Beginner');
    expect(facts('Wheel throwing basics')).toContain('120 minutes');
    expect(facts('Wheel throwing basics')).toContain('SGD 85.00 per person');
    expect(facts('Advanced vase throwing')).toContain('Advanced');
    expect(facts('Advanced vase throwing')).toContain('SGD 120.00 per person');
    for (const g of groups) {
      expect(g.getAttribute('role')).toBe('group');
      expect(g.getAttribute('aria-labelledby')).toBe(g.querySelector('h3')!.id);
      expect(g.querySelectorAll('input[type="radio"][name="session"]').length).toBe(1);
    }
    // The day name of the calendar counts the sessions of every class.
    expect(calDay(el, '2027-01-05').getAttribute('aria-label')).toBe('Tuesday 5 January 2027, 6 sessions');
  });

  it('T-CAL-029: with one class chosen there are no class groups, the radio rows keep their texts', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics', fake([item(1, '2027-01-05T02:00:00Z', 4)]));
    expect(el.querySelector('.class-group')).toBeNull();
    const label = el.querySelector('label[for="session-1"]')!.textContent!.replace(/\s+/g, ' ').trim();
    expect(label).toContain('10:00 SGT, Asia/Singapore');
    expect(label).toContain('4 seats left');
  });

  // The visible message is plain text; it is said in the one polite live region of the page (LiveRegionService, T-ST-001: a component owns no region).
  it('T-CAL-030: a day without a session says so, says it in the live region, and gives only the hints that are true', async () => {
    const live = { announce: vi.fn(), message: () => '', takeNote: () => '' };
    const { el, fixture } = await open('/book/time?class=wheel-throwing-basics', [...fake(WHEEL_DAYS), { provide: LiveRegionService, useValue: live }]);
    calDay(el, '2027-01-08').click();
    await settle(fixture);
    expect(status(el)).toBe('No classes on this day. Choose another day, or try another class.');
    expect(live.announce).toHaveBeenLastCalledWith('No classes on this day. Choose another day, or try another class.');
    expect(radios(el).length).toBe(0);
    expect(el.querySelector('main time[datetime]')!.getAttribute('datetime')).toBe('2027-01-08');
    expect(pressed(el)).toBe('2027-01-08');
    // "All classes": there is no other class to try.
    TestBed.resetTestingModule();
    const all = await open('/book/time');
    calDay(all.el, '2027-01-11').click(); // a Monday, closed
    await settle(all.fixture);
    expect(status(all.el)).toBe('No classes on this day. Choose another day.');
    // No session at all for the class: only the class hint is true.
    TestBed.resetTestingModule();
    const none = await open('/book/time?class=wheel-throwing-basics', fake([]));
    expect(status(none.el)).toBe('No classes on this day. Try another class.');
    TestBed.resetTestingModule();
    const nothing = await open('/book/time', fake([]));
    expect(status(nothing.el)).toBe('No classes on this day.');
  });

  it('T-CAL-031: the count of the day is said in the live region when the day changes', async () => {
    const live = { announce: vi.fn(), message: () => '', takeNote: () => '' };
    const { el, fixture } = await open('/book/time?class=wheel-throwing-basics', [...fake([item(1, '2027-01-05T02:00:00Z', 4), item(2, '2027-01-06T02:00:00Z', 4), item(3, '2027-01-06T06:00:00Z', 4)]), { provide: LiveRegionService, useValue: live }]);
    expect(status(el)).toBe('1 session on Tuesday 5 January 2027');
    // The first text after the page opens is on the screen and not said: the route announcer and a step guard say their own sentence then (T-BOOK-029).
    const said = () => live.announce.mock.calls.map((c) => c[0]).filter((text: string) => text !== 'Choose a time');
    expect(said()).toEqual([]);
    calDay(el, '2027-01-06').click();
    await settle(fixture);
    expect(status(el)).toBe('2 sessions on Wednesday 6 January 2027');
    expect(said()).toEqual(['2 sessions on Wednesday 6 January 2027']);
    calDay(el, '2027-01-05').click();
    await settle(fixture);
    expect(said()).toEqual(['2 sessions on Wednesday 6 January 2027', '1 session on Tuesday 5 January 2027']);
    // The page owns no live region of its own (T-ST-001): the message above is plain text and the service says it.
    expect(el.querySelector('main [aria-live], main [role="status"]')).toBeNull();
  });

  it('T-CAL-032: "Day of the week" is gone; Class, Participants and Level keep their ids and labels; the first option is "All classes"', async () => {
    const { el } = await open('/book/time');
    expect(el.querySelector('select#time-day')).toBeNull();
    expect(el.textContent).not.toContain('Day of the week');
    const select = el.querySelector<HTMLSelectElement>('select#time-class')!;
    expect(el.querySelector('label[for="time-class"]')!.textContent!.trim()).toBe('Class');
    expect(select.options[0].textContent!.trim()).toBe('All classes');
    expect(select.options[0].value).toBe('');
    expect(select.options.length).toBe(7);
    expect(el.querySelector('label[for="time-participants"]')!.textContent!.trim()).toBe('Participants');
    expect(el.querySelector('label[for="time-level"]')!.textContent!.trim()).toBe('Level');
    // With a class chosen the Level select is not shown, as before (D-52).
    TestBed.resetTestingModule();
    const one = await open('/book/time?class=wheel-throwing-basics');
    expect(one.el.querySelector('select#time-level')).toBeNull();
    expect(one.el.querySelector<HTMLSelectElement>('select#time-class')!.value).toBe('wheel-throwing-basics');
  });

  it('T-CAL-035: the level filter works in the browser: the groups and the day counts follow it', async () => {
    const day = '2027-01-06T02:00:00Z';
    const { el, fixture } = await open('/book/time', fake([item(1, day, 4, 'wheel'), item(2, day, 4, 'glaze'), item(3, day, 4, 'vase'), item(4, '2027-01-08T02:00:00Z', 4, 'vase')]));
    expect(el.querySelectorAll('.class-group').length).toBe(3);
    expect(calDay(el, '2027-01-08').getAttribute('aria-label')).toBe('Friday 8 January 2027, 1 session');
    choose(el.querySelector<HTMLSelectElement>('select#time-level')!, 'beginner');
    await settle(fixture);
    expect(Array.from(el.querySelectorAll('.class-group h3')).map((h) => h.textContent!.trim())).toEqual(['Wheel throwing basics']);
    expect(calDay(el, '2027-01-08').getAttribute('aria-label')).toBe('Friday 8 January 2027, no classes');
    expect(calDay(el, '2027-01-06').getAttribute('aria-label')).toBe('Wednesday 6 January 2027, 1 session');
    expect(FakeSessionsApi.asked.length).toBe(1);
  });

  it('T-CAL-035: a level that no session has says so and Clear filters removes it', async () => {
    const { el, fixture, router } = await open('/book/time?level=intermediate', fake([item(1, '2027-01-06T02:00:00Z', 4, 'wheel')]));
    expect(status(el)).toContain('No sessions match these filters.');
    const clear = Array.from(el.querySelectorAll<HTMLButtonElement>('main button')).find((b) => b.textContent!.trim() === 'Clear filters')!;
    clear.click();
    await settle(fixture);
    expect(router.url).toBe('/book/time');
    expect(radios(el).length).toBe(1);
  });

  it('T-CAL-036: a sold-out session keeps its reason and its link; following the link moves the calendar to the day of the next session', async () => {
    const { el, fixture, router } = await open('/book/time?class=wheel-throwing-basics', fake(WHEEL_DAYS));
    expect(pressed(el)).toBe('2027-01-05');
    const row = radios(el)[0].closest('li')!;
    expect(radios(el)[0].disabled).toBe(true);
    expect(row.textContent).toContain('Sold out');
    expect(row.textContent).toContain('no seats left');
    const link = row.querySelector<HTMLAnchorElement>('a')!;
    expect(link.textContent).toContain('Next available');
    expect(link.getAttribute('href')).toBe('/book/time?class=wheel-throwing-basics&session=2&participants=1');
    link.click();
    await settle(fixture);
    expect(router.url).toBe('/book/time?class=wheel-throwing-basics&session=2&participants=1');
    expect(pressed(el)).toBe('2027-01-06');
    expect(radios(el).map((r) => r.id)).toEqual(['session-2']);
    expect(radios(el)[0].checked).toBe(true);
  });

  it('T-CAL-036: fewer seats than participants: the row says so and stays on the day list', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics&participants=3', fake([item(1, '2027-01-05T02:00:00Z', 2), item(2, '2027-01-06T02:00:00Z', 5)]));
    expect(radios(el)[0].disabled).toBe(true);
    expect(radios(el)[0].closest('li')!.textContent).toContain('Only 2 seats left');
    expect(radios(el)[0].closest('li')!.querySelector('a')!.getAttribute('href')).toContain('session=2');
  });

  it('T-CAL-051: the day heading and the radio rows keep the studio time, the zone and the visitor time', async () => {
    FakeSessionsApi.results = [item(1, '2027-01-05T17:00:00Z', 4)];
    FakeSessionsApi.asked = [];
    const providers = [{ provide: BookingApi, useClass: FakeSessionsApi }, { provide: BROWSER_ZONE, useValue: 'America/New_York' }];
    const { el } = await open('/book/time?class=wheel-throwing-basics', providers);
    expect(pressed(el)).toBe('2027-01-06');
    expect(el.querySelector('main time[datetime]')!.getAttribute('datetime')).toBe('2027-01-06');
    const text = radios(el)[0].closest('li')!.textContent!;
    expect(text).toContain('01:00 SGT, Asia/Singapore');
    expect(text).toMatch(/Your time: Tue 5 Jan, 12:00 \(America\/New_York\)/);
  });
});

describe('F-CAL-07 requests', () => {
  it('T-CAL-033: one sessions request for a class, none for a month, a day, the participants or a click on a session', async () => {
    const { el, fixture } = await open('/book/time?class=wheel-throwing-basics', fake(WHEEL_DAYS));
    expect(FakeSessionsApi.asked).toEqual([{ class: 'wheel-throwing-basics', page_size: '100' }]);
    el.querySelector<HTMLButtonElement>('button.cal-next')!.click();
    await settle(fixture);
    expect(el.querySelector('.cal-title')!.textContent!.trim()).toBe('February 2027');
    calDay(el, '2027-02-02').click();
    await settle(fixture);
    expect(radios(el).map((r) => r.id)).toEqual(['session-5']);
    choose(el.querySelector<HTMLSelectElement>('select#time-participants')!, '3');
    await settle(fixture);
    radios(el)[0].click();
    await settle(fixture);
    expect(FakeSessionsApi.asked.length).toBe(1);
    // A different class is a different selection: one more request.
    choose(el.querySelector<HTMLSelectElement>('select#time-class')!, 'glaze-and-finish');
    await settle(fixture);
    expect(FakeSessionsApi.asked.length).toBe(2);
    expect(FakeSessionsApi.asked[1]).toEqual({ class: 'glaze-and-finish', page_size: '100' });
  });

  it('T-CAL-034: "All classes" is one request without a class, a level or a day', async () => {
    const { el, fixture } = await open('/book/time', fake([item(1, '2027-01-06T02:00:00Z', 4, 'wheel'), item(2, '2027-01-06T02:00:00Z', 4, 'glaze')]));
    expect(FakeSessionsApi.asked).toEqual([{ page_size: '100' }]);
    // Back to "All classes" from a class is again one request, not one per class.
    choose(el.querySelector<HTMLSelectElement>('select#time-class')!, 'glaze-and-finish');
    await settle(fixture);
    choose(el.querySelector<HTMLSelectElement>('select#time-class')!, '');
    await settle(fixture);
    expect(FakeSessionsApi.asked).toEqual([{ page_size: '100' }, { class: 'glaze-and-finish', page_size: '100' }, { page_size: '100' }]);
  });

  it('T-CAL-034: an old ?day= link is ignored: no day parameter is sent and the first day is chosen', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics&day=sat', fake(WHEEL_DAYS));
    expect(FakeSessionsApi.asked).toEqual([{ class: 'wheel-throwing-basics', page_size: '100' }]);
    expect(pressed(el)).toBe('2027-01-05');
  });

  it('T-CAL-053: when the list has a next page the page says more sessions exist than the calendar shows', async () => {
    const providers = fake([item(1, '2027-01-06T02:00:00Z', 4)]);
    FakeSessionsApi.next = '/api/v1/sessions/?class=wheel-throwing-basics&page=2';
    const { el } = await open('/book/time?class=wheel-throwing-basics', providers);
    expect(el.querySelector('main')!.textContent).toContain('More sessions exist than the calendar shows. Choose one class to see its days.');
    TestBed.resetTestingModule();
    const plain = await open('/book/time?class=wheel-throwing-basics', fake([item(1, '2027-01-06T02:00:00Z', 4)]));
    expect(plain.el.querySelector('main')!.textContent).not.toContain('More sessions exist');
  });
});

describe('F-CAL-06 the cutoff in the page', () => {
  it('T-CAL-052: the calendar offers no day before the cutoff, and a session before it is neither listed nor chosen', async () => {
    const { el } = await open('/book/time?class=wheel-throwing-basics&session=9', fake([item(9, '2027-01-03T02:00:00Z', 4), item(10, '2027-01-07T02:00:00Z', 4)]));
    expect(calDay(el, '2027-01-03').getAttribute('aria-disabled')).toBe('true');
    expect(calDay(el, '2027-01-03').getAttribute('aria-label')).toBe('Sunday 3 January 2027, not available');
    expect(calDay(el, '2027-01-04').getAttribute('aria-label')).toBe('Monday 4 January 2027, no classes, first day you can choose');
    expect(pressed(el)).toBe('2027-01-07');
    expect(radios(el).map((r) => r.id)).toEqual(['session-10']);
    expect(radios(el).some((r) => r.checked)).toBe(false);
    expect(cont(el).disabled).toBe(true);
    expect(el.querySelector<HTMLButtonElement>('button.cal-prev')!.getAttribute('aria-disabled')).toBe('true');
  });
});

describe('NF-CAL-02 headings and axe', () => {
  it('T-CAL-049: the headings stay in order: h1, the month, the day, then the class names', async () => {
    const { el } = await open('/book/time');
    const levels = Array.from(el.querySelectorAll('main h1, main h2, main h3')).filter((h) => !h.closest('app-booking-summary')).map((h) => Number(h.tagName[1]));
    expect(levels[0]).toBe(1);
    levels.forEach((l, i) => i > 0 && expect(l).toBeLessThanOrEqual(levels[i - 1] + 1));
    expect(el.querySelector('app-day-calendar h2.cal-title')).not.toBeNull();
    expect(el.querySelector('section.day-panel > h2 time[datetime]')).not.toBeNull();
    expect(el.querySelectorAll('section.day-panel h3').length).toBe(6);
    expect(levels.slice(0, 3)).toEqual([1, 2, 2]);
  });

  it.each(['light', 'dark'])('T-CAL-050: axe finds no violation on the time page with the calendar in the %s theme', async (theme: string) => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.lang = 'en';
    const { el } = await open('/book/time?class=wheel-throwing-basics', fake(WHEEL_DAYS));
    const result = await axe.run(el.ownerDocument.documentElement, { rules: { 'color-contrast': { enabled: false } } });
    expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`)).toEqual([]);
  });

  it('T-CAL-050: axe finds no violation with All classes and an empty day', async () => {
    document.documentElement.lang = 'en';
    const { el, fixture } = await open('/book/time');
    calDay(el, '2027-01-11').click();
    await settle(fixture);
    const result = await axe.run(el.ownerDocument.documentElement, { rules: { 'color-contrast': { enabled: false } } });
    expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`)).toEqual([]);
  });
});
