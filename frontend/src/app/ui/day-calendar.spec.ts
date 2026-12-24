import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LiveRegionService } from '../core/live-region.service';
import { DayCalendar } from './day-calendar';

// Part 10 (F-CAL-02 to F-CAL-04, NF-CAL-01): the month calendar. jsdom has no layout: DOM, names, states and keys are tested here, the look is
// read from the style sheet in calendar-visual.spec.ts, and nothing was seen in a browser.

interface Inputs {
  cutoff?: string;
  counts?: Record<string, number>;
  selected?: string;
  lastDay?: string;
  loading?: boolean;
}

function mount(inputs: Inputs = {}) {
  const fixture: ComponentFixture<DayCalendar> = TestBed.createComponent(DayCalendar);
  document.body.appendChild(fixture.nativeElement);
  const picked: string[] = [];
  fixture.componentInstance.picked.subscribe((day: string) => picked.push(day));
  const set = (next: Inputs) => {
    const { cutoff = '2026-12-24', counts = {}, selected = '', lastDay = '', loading = false } = next;
    fixture.componentRef.setInput('cutoff', cutoff);
    fixture.componentRef.setInput('counts', new Map(Object.entries(counts)));
    fixture.componentRef.setInput('selected', selected);
    fixture.componentRef.setInput('lastDay', lastDay);
    fixture.componentRef.setInput('loading', loading);
    fixture.detectChanges();
  };
  set(inputs);
  const el = fixture.nativeElement as HTMLElement;
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  return { fixture, el, picked, set, settle };
}

const SCENE: Inputs = { cutoff: '2026-12-24', counts: { '2026-12-26': 3, '2026-12-31': 1, '2027-01-02': 2 }, lastDay: '2027-01-13' };
const day = (el: HTMLElement, key: string) => el.querySelector<HTMLButtonElement>(`button.cal-day[data-day="${key}"]`)!;
const title = (el: HTMLElement) => el.querySelector('.cal-title')!.textContent!.trim();
const prev = (el: HTMLElement) => el.querySelector<HTMLButtonElement>('button.cal-prev')!;
const next = (el: HTMLElement) => el.querySelector<HTMLButtonElement>('button.cal-next')!;
const key = (target: HTMLElement, name: string) => {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
};
const focused = () => (document.activeElement as HTMLElement | null)?.getAttribute('data-day') ?? null;

afterEach(() => {
  document.body.replaceChildren();
  TestBed.resetTestingModule();
});

describe('F-CAL-02 the grid and the month buttons', () => {
  it('T-CAL-008: a title with the month, Previous and Next buttons, seven weekday headers and six rows of seven cells', () => {
    const { el } = mount(SCENE);
    expect(title(el)).toBe('December 2026');
    expect(prev(el).getAttribute('aria-label')).toBe('Previous month');
    expect(next(el).getAttribute('aria-label')).toBe('Next month');
    const grid = el.querySelector('[role="grid"]')!;
    expect(grid.getAttribute('aria-labelledby')).toBe(el.querySelector('.cal-title')!.id);
    const headers = Array.from(grid.querySelectorAll('[role="columnheader"]'));
    expect(headers.map((h) => h.textContent!.trim())).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(headers.map((h) => h.querySelector('abbr')?.getAttribute('title'))).toEqual(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
    const rows = Array.from(grid.querySelectorAll('[role="row"]'));
    expect(rows.length).toBe(7); // the header row and six weeks
    expect(rows.slice(1).every((r) => r.querySelectorAll('[role="gridcell"]').length === 7)).toBe(true);
    expect(grid.querySelectorAll('[role="gridcell"]').length).toBe(42);
    // December 2026 starts on a Tuesday: the cell before it is empty, and so are the cells after 31 December.
    const cells = Array.from(grid.querySelectorAll('[role="row"] [role="gridcell"]'));
    expect(cells[0].querySelector('button')).toBeNull();
    expect(cells[1].querySelector('button')?.getAttribute('data-day')).toBe('2026-12-01');
    expect(grid.querySelectorAll('button.cal-day').length).toBe(31);
  });

  it('T-CAL-011: Previous is not available in the cutoff month and Next after the last month with a session; neither moves', () => {
    const { el, fixture } = mount(SCENE);
    expect(prev(el).getAttribute('aria-disabled')).toBe('true');
    expect(next(el).getAttribute('aria-disabled')).toBe(null);
    prev(el).click();
    fixture.detectChanges();
    expect(title(el)).toBe('December 2026');
    next(el).click();
    fixture.detectChanges();
    expect(title(el)).toBe('January 2027');
    expect(next(el).getAttribute('aria-disabled')).toBe('true');
    expect(prev(el).getAttribute('aria-disabled')).toBe(null);
    next(el).click();
    fixture.detectChanges();
    expect(title(el)).toBe('January 2027');
    prev(el).click();
    fixture.detectChanges();
    expect(title(el)).toBe('December 2026');
    // The buttons are never `disabled`: a focus on one of them is not lost at the limit (D-117).
    expect(prev(el).disabled).toBe(false);
    expect(next(el).disabled).toBe(false);
  });

  it('T-CAL-011: with no session loaded Next is not available in the cutoff month', () => {
    const { el } = mount({ cutoff: '2026-12-24' });
    expect(prev(el).getAttribute('aria-disabled')).toBe('true');
    expect(next(el).getAttribute('aria-disabled')).toBe('true');
  });

  it('T-CAL-019: a month change by button is announced in the live region', () => {
    const { el, fixture } = mount(SCENE);
    const announce = vi.spyOn(TestBed.inject(LiveRegionService), 'announce');
    next(el).click();
    fixture.detectChanges();
    expect(announce).toHaveBeenCalledWith('January 2027');
    prev(el).click();
    fixture.detectChanges();
    expect(announce).toHaveBeenLastCalledWith('December 2026');
  });

  it('T-CAL-008: the chosen day opens its own month', () => {
    const { el } = mount({ ...SCENE, selected: '2027-01-02' });
    expect(title(el)).toBe('January 2027');
    expect(day(el, '2027-01-02').getAttribute('aria-pressed')).toBe('true');
  });
});

describe('F-CAL-03 the days', () => {
  it('T-CAL-009: every day of the month is a button with its date and its state in the name', () => {
    const { el } = mount(SCENE);
    expect(day(el, '2026-12-26').getAttribute('aria-label')).toBe('Saturday 26 December 2026, 3 sessions');
    expect(day(el, '2026-12-31').getAttribute('aria-label')).toBe('Thursday 31 December 2026, 1 session');
    expect(day(el, '2026-12-27').getAttribute('aria-label')).toBe('Sunday 27 December 2026, no classes');
    expect(day(el, '2026-12-23').getAttribute('aria-label')).toBe('Wednesday 23 December 2026, not available');
    expect(day(el, '2026-12-24').getAttribute('aria-label')).toBe('Thursday 24 December 2026, no classes, first day you can choose');
    // Each name holds the visible number (WCAG 2.5.3) and every button is a real button.
    for (const b of Array.from(el.querySelectorAll<HTMLButtonElement>('button.cal-day'))) {
      expect(b.tagName).toBe('BUTTON');
      expect(b.getAttribute('type')).toBe('button');
      expect(b.getAttribute('aria-label')).toContain(` ${Number(b.dataset['day']!.slice(8))} `);
      expect(b.textContent!.trim()).toBe(String(Number(b.dataset['day']!.slice(8))));
    }
  });

  it('T-CAL-010: a day before the cutoff is aria-disabled, off the Tab order, reachable by the arrow keys and ignores a press', async () => {
    const { el, picked, settle } = mount(SCENE);
    const past = day(el, '2026-12-23');
    expect(past.getAttribute('aria-disabled')).toBe('true');
    expect(past.disabled).toBe(false);
    expect(past.getAttribute('tabindex')).toBe('-1');
    past.click();
    key(past, 'Enter');
    key(past, ' ');
    expect(picked).toEqual([]);
    // The arrow keys reach it: from the cutoff day one step left.
    const start = day(el, '2026-12-24');
    start.focus();
    key(start, 'ArrowLeft');
    await settle();
    expect(focused()).toBe('2026-12-23');
    expect(day(el, '2026-12-25').getAttribute('aria-disabled')).toBe(null);
  });

  it('T-CAL-012: the chosen day has aria-pressed true, the cutoff day is marked, a day with sessions has a dot, and none of these is colour only', () => {
    const { el } = mount({ ...SCENE, selected: '2026-12-31' });
    expect(day(el, '2026-12-31').getAttribute('aria-pressed')).toBe('true');
    expect(day(el, '2026-12-30').getAttribute('aria-pressed')).toBe('false');
    expect(el.querySelectorAll('button.cal-day[aria-pressed="true"]').length).toBe(1);
    expect(day(el, '2026-12-31').classList.contains('is-selected')).toBe(true);
    expect(day(el, '2026-12-24').classList.contains('is-cutoff')).toBe(true);
    expect(el.querySelectorAll('button.is-cutoff').length).toBe(1);
    expect(day(el, '2026-12-23').classList.contains('is-past')).toBe(true);
    expect(el.querySelectorAll('button.is-past').length).toBe(23);
    expect(day(el, '2026-12-26').querySelector('.cal-dot')).not.toBeNull();
    expect(day(el, '2026-12-27').querySelector('.cal-dot')).toBeNull();
    expect(day(el, '2026-12-26').classList.contains('has-sessions')).toBe(true);
    // The dot and the number are for the eye only: the name says it in words.
    expect(day(el, '2026-12-26').querySelector('.cal-dot')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('T-CAL-009: a day with sessions before the cutoff is still not available', () => {
    const { el } = mount({ cutoff: '2026-12-28', counts: { '2026-12-26': 3 }, lastDay: '2027-01-13' });
    expect(day(el, '2026-12-26').getAttribute('aria-label')).toBe('Saturday 26 December 2026, not available');
    expect(day(el, '2026-12-26').querySelector('.cal-dot')).toBeNull();
  });
});

describe('F-CAL-04 keyboard', () => {
  it('T-CAL-013: the grid is one Tab stop: the chosen day, else the cutoff day', () => {
    const chosen = mount({ ...SCENE, selected: '2026-12-31' });
    const stops = (el: HTMLElement) => Array.from(el.querySelectorAll('[role="grid"] [tabindex="0"]'));
    expect(stops(chosen.el).length).toBe(1);
    expect(stops(chosen.el)[0].getAttribute('data-day')).toBe('2026-12-31');
    document.body.replaceChildren();
    TestBed.resetTestingModule();
    const none = mount(SCENE);
    expect(stops(none.el).length).toBe(1);
    expect(stops(none.el)[0].getAttribute('data-day')).toBe('2026-12-24');
    expect(none.el.querySelectorAll('[role="grid"] button[tabindex="-1"]').length).toBe(30);
  });

  it('T-CAL-014: the arrow keys move the focus by a day and a week, across the edge of the month, and the month follows', async () => {
    const { el, settle } = mount({ ...SCENE, selected: '2026-12-31' });
    const start = day(el, '2026-12-31');
    start.focus();
    const moved = key(start, 'ArrowRight');
    expect(moved.defaultPrevented).toBe(true);
    await settle();
    expect(focused()).toBe('2027-01-01');
    expect(title(el)).toBe('January 2027');
    key(document.activeElement as HTMLElement, 'ArrowLeft');
    await settle();
    expect(focused()).toBe('2026-12-31');
    expect(title(el)).toBe('December 2026');
    key(document.activeElement as HTMLElement, 'ArrowDown');
    await settle();
    expect(focused()).toBe('2027-01-07');
    key(document.activeElement as HTMLElement, 'ArrowUp');
    await settle();
    expect(focused()).toBe('2026-12-31');
    // Only the focus day is a Tab stop after a move.
    expect(el.querySelectorAll('[role="grid"] [tabindex="0"]').length).toBe(1);
    expect(el.querySelector('[role="grid"] [tabindex="0"]')!.getAttribute('data-day')).toBe('2026-12-31');
  });

  it('T-CAL-015: Home and End go to the first and the last day of the week', async () => {
    const { el, settle } = mount({ ...SCENE, selected: '2026-12-30' }); // a Wednesday
    const start = day(el, '2026-12-30');
    start.focus();
    key(start, 'Home');
    await settle();
    expect(focused()).toBe('2026-12-28'); // Monday
    key(document.activeElement as HTMLElement, 'End');
    await settle();
    expect(focused()).toBe('2027-01-03'); // Sunday, in the next month
    expect(title(el)).toBe('January 2027');
  });

  it('T-CAL-016: PageUp and PageDown change the month and stop at the first and the last allowed month', async () => {
    const { el, settle } = mount({ ...SCENE, selected: '2026-12-31' });
    const start = day(el, '2026-12-31');
    start.focus();
    key(start, 'PageDown');
    await settle();
    expect(focused()).toBe('2027-01-31');
    expect(title(el)).toBe('January 2027');
    const stay = key(document.activeElement as HTMLElement, 'PageDown'); // February is after the last month with a session
    await settle();
    expect(stay.defaultPrevented).toBe(true);
    expect(focused()).toBe('2027-01-31');
    expect(title(el)).toBe('January 2027');
    key(document.activeElement as HTMLElement, 'ArrowRight'); // the same limit by a day move
    await settle();
    expect(focused()).toBe('2027-01-31');
    key(document.activeElement as HTMLElement, 'PageUp');
    await settle();
    expect(focused()).toBe('2026-12-31');
    key(document.activeElement as HTMLElement, 'PageUp'); // November is before the cutoff month
    await settle();
    expect(focused()).toBe('2026-12-31');
    expect(title(el)).toBe('December 2026');
    const first = day(el, '2026-12-01');
    first.focus();
    key(first, 'ArrowLeft'); // 30 November: before the cutoff month
    await settle();
    expect(focused()).toBe('2026-12-01');
  });

  it('T-CAL-016: keys that the grid does not use are left alone', () => {
    const { el } = mount(SCENE);
    const start = day(el, '2026-12-24');
    for (const name of ['Tab', 'Enter', ' ', 'Escape', 'a']) expect(key(start, name).defaultPrevented, name).toBe(false);
    const withCtrl = new KeyboardEvent('keydown', { key: 'ArrowRight', ctrlKey: true, bubbles: true, cancelable: true });
    start.dispatchEvent(withCtrl);
    expect(withCtrl.defaultPrevented).toBe(false);
  });

  it('T-CAL-017: a press on an open day, with or without sessions, gives the day; a day before the cutoff gives nothing', () => {
    const { el, picked } = mount(SCENE);
    day(el, '2026-12-26').click();
    day(el, '2026-12-27').click(); // no classes: still a day the visitor may choose
    day(el, '2026-12-24').click(); // the cutoff day itself is open
    day(el, '2026-12-23').click();
    expect(picked).toEqual(['2026-12-26', '2026-12-27', '2026-12-24']);
  });

  it('T-CAL-017: the day buttons are native buttons, so Enter and Space press them', () => {
    const { el } = mount(SCENE);
    for (const b of Array.from(el.querySelectorAll<HTMLButtonElement>('button.cal-day'))) {
      expect(b.hasAttribute('role')).toBe(false);
      expect(b.getAttribute('type')).toBe('button');
    }
  });
});

describe('NF-CAL-01 the loading state', () => {
  it('T-CAL-018: while loading the grid has the same six rows and 42 cells and no day button', () => {
    const loaded = mount(SCENE);
    const cellsLoaded = loaded.el.querySelectorAll('[role="gridcell"]').length;
    const rowsLoaded = loaded.el.querySelectorAll('[role="row"]').length;
    document.body.replaceChildren();
    TestBed.resetTestingModule();
    const loading = mount({ ...SCENE, loading: true });
    expect(loading.el.querySelectorAll('[role="gridcell"]').length).toBe(cellsLoaded);
    expect(loading.el.querySelectorAll('[role="row"]').length).toBe(rowsLoaded);
    expect(loading.el.querySelectorAll('button.cal-day').length).toBe(0);
    expect(loading.el.querySelectorAll('.cal-day-skeleton').length).toBeGreaterThan(27);
    expect(loading.el.querySelector('[role="grid"]')!.getAttribute('aria-busy')).toBe('true');
    expect(loading.el.querySelector('.cal-title')!.textContent!.trim()).toBe('December 2026');
    expect(prev(loading.el).getAttribute('aria-disabled')).toBe('true');
    expect(next(loading.el).getAttribute('aria-disabled')).toBe('true');
  });
});
