import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Observable, defer, firstValueFrom, throwError } from 'rxjs';
import { openApp, resetBrowserState } from '../../../testing/harness';
import { ApiError } from '../../core/api/api-error';
import { BookingApi, ClassListParams } from '../../core/api/booking-api';
import { DemoBookingApi } from '../../core/api/demo-booking-api';
import { ClassList } from '../../core/api/generated';
import { LiveRegionService } from '../../core/live-region.service';
import { SEARCH_PAUSE_MS } from './classes-page';

/** The demo API with a record of the calls, a switch for failure and a gate that holds the answer back. */
class TestApi extends DemoBookingApi {
  calls: ClassListParams[] = [];
  fail = false;
  gate: Promise<void> | null = null;

  override listClasses(params: ClassListParams = {}): Observable<ClassList> {
    this.calls.push({ ...params });
    if (this.fail) return throwError(() => new ApiError('E_NETWORK'));
    const answer = super.listClasses(params);
    const gate = this.gate;
    return gate ? defer(async () => { await gate; return firstValueFrom(answer); }) : answer;
  }
  /** The last search of the page. The popular classes list is asked for with a page_size and is not a search. */
  get last(): ClassListParams {
    const searches = this.calls.filter((c) => c['page_size'] === undefined);
    return searches[searches.length - 1] ?? {};
  }
}

const provide = [{ provide: BookingApi, useClass: TestApi }];
const api = () => TestBed.inject(BookingApi) as TestApi;

/**
 * Let promises, the navigation and the render finish. With fake timers only microtasks are awaited (Angular's own
 * scheduler waits on a timer, so whenStable would never end); with real timers one macrotask is awaited as well.
 */
async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 10; j++) await Promise.resolve();
    if (!vi.isFakeTimers()) await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
  }
}

const open = async (url: string) => {
  const app = await openApp(url, provide);
  await settle(app.fixture);
  return app;
};
const field = (el: HTMLElement, id: string) => el.querySelector<HTMLInputElement & HTMLSelectElement>(`#${id}`)!;
const type = (input: HTMLInputElement, value: string) => {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
};
const choose = (control: HTMLInputElement | HTMLSelectElement, value: string) => {
  control.value = value;
  control.dispatchEvent(new Event('change', { bubbles: true }));
};
const button = (el: HTMLElement, name: string) => Array.from(el.querySelectorAll('button')).find((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim().startsWith(name))!;
const cards = (el: HTMLElement) => Array.from(el.querySelectorAll('[data-testid="class-card"]'));
const titles = (el: HTMLElement) => cards(el).map((c) => c.querySelector('h2')?.textContent?.trim());
const search = (url: string) => new URL(url, 'http://x.invalid').searchParams;

beforeEach(resetBrowserState);
afterEach(() => vi.useRealTimers());

describe('F-SRCH-01 search box and URL state', () => {
  it('T-SRCH-001: the search has a visible label that is not only a placeholder', async () => {
    const { el } = await open('/classes');
    const landmark = el.querySelector('[role="search"]')!;
    expect(landmark).not.toBeNull();
    const input = landmark.querySelector<HTMLInputElement>('input#class-search')!;
    const label = landmark.querySelector(`label[for="class-search"]`)!;
    expect(label.textContent?.trim()).toBe('Search classes');
    expect(label.classList.contains('visually-hidden')).toBe(false);
    expect(input.getAttribute('aria-label')).toBeNull();
  });

  it('T-SRCH-002: typing searches after a pause and updates the URL', async () => {
    const { el, fixture, router } = await open('/classes');
    vi.useFakeTimers();
    type(field(el, 'class-search'), 'bowl');
    await vi.advanceTimersByTimeAsync(SEARCH_PAUSE_MS - 1);
    expect(router.url).toBe('/classes');
    await vi.advanceTimersByTimeAsync(1);
    await settle(fixture);
    expect(router.url).toBe('/classes?q=bowl');
    expect(api().last['q']).toBe('bowl');
    expect(titles(el)).toContain('Hand-building bowls');
    expect(titles(el).length).toBeLessThan(6);
  });

  it('T-SRCH-003: Enter searches at once', async () => {
    const { el, fixture, router } = await open('/classes');
    vi.useFakeTimers();
    const input = field(el, 'class-search');
    type(input, 'mug');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await settle(fixture);
    expect(router.url).toBe('/classes?q=mug');
    expect(titles(el)).toContain('Mug making evening');
    expect(titles(el).length).toBeLessThan(6);
  });

  it('T-SRCH-004: a shared URL restores the box, the filter and the results', async () => {
    const { el } = await open('/classes?q=glaze&level=intermediate');
    expect(field(el, 'class-search').value).toBe('glaze');
    expect(field(el, 'class-level').value).toBe('intermediate');
    expect(api().last).toEqual({ q: 'glaze', level: 'intermediate' });
    expect(titles(el)).toContain('Glaze and finish');
    expect(titles(el).every((t) => t !== 'Hand-building bowls')).toBe(true);
  });

  it('T-SRCH-005: Back restores the earlier search', async () => {
    const { el, fixture, router } = await open('/classes');
    vi.useFakeTimers();
    const input = field(el, 'class-search');
    type(input, 'bowl');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await settle(fixture);
    type(input, 'mug');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await settle(fixture);
    expect(field(el, 'class-search').value).toBe('mug');
    await router.navigateByUrl('/classes?q=bowl'); // what the Back button does to the URL
    await settle(fixture);
    expect(field(el, 'class-search').value).toBe('bowl');
    expect(titles(el)).toContain('Hand-building bowls');
    expect(titles(el)).not.toContain('Mug making evening');
  });

  it('T-SRCH-006: Clear search empties the query and keeps focus in the box', async () => {
    const { el, fixture, router } = await open('/classes?q=bowl');
    expect(el.querySelector('button[aria-label="Clear search"], button.clear-search')).not.toBeNull();
    button(el, 'Clear search').click();
    await settle(fixture);
    expect(router.url).toBe('/classes');
    expect(field(el, 'class-search').value).toBe('');
    expect(document.activeElement).toBe(field(el, 'class-search'));
    expect(button(el, 'Clear search')).toBeUndefined();
  });
});

describe('F-SRCH-02 filters and sorting', () => {
  it('T-SRCH-007: the level filter narrows the list and goes into the URL', async () => {
    const { el, fixture, router } = await open('/classes');
    choose(field(el, 'class-level'), 'beginner');
    await settle(fixture);
    expect(router.url).toBe('/classes?level=beginner');
    expect(titles(el)).toEqual(['Hand-building bowls', 'Little hands clay play', 'Wheel throwing basics']);
    expect(el.querySelector('[aria-label="Active filters"]')?.textContent).toContain('Level: Beginner');
  });

  it('T-SRCH-008: price and duration filters apply together', async () => {
    const { el, fixture } = await open('/classes');
    choose(field(el, 'class-max-price'), '70');
    choose(field(el, 'class-max-duration'), '100');
    await settle(fixture);
    expect(api().last).toEqual({ max_price: '70', max_duration: '100' });
    expect(titles(el)).toEqual(['Glaze and finish', 'Hand-building bowls', 'Little hands clay play']);
    for (const card of cards(el)) {
      const facts = card.textContent ?? '';
      expect(Number(/SGD (\d+)\.\d\d per person/.exec(facts)![1])).toBeLessThanOrEqual(70);
      expect(Number(/(\d+) minutes/.exec(facts)![1])).toBeLessThanOrEqual(100);
    }
  });

  it('T-SRCH-009: the day filter asks for the chosen weekday', async () => {
    const { el, fixture, router } = await open('/classes');
    const day = field(el, 'class-day');
    expect(Array.from(day.options).map((o) => o.textContent)).toContain('Saturday');
    choose(day, 'sat');
    await settle(fixture);
    expect(router.url).toBe('/classes?day=sat');
    expect(api().last).toEqual({ day: 'sat' });
    expect(cards(el).length).toBeGreaterThan(0);
  });

  it('T-SRCH-010: sort by lowest price gives ascending prices', async () => {
    const { el, fixture, router } = await open('/classes');
    const sort = field(el, 'class-sort');
    expect(Array.from(sort.options).map((o) => o.textContent)).toEqual(['Name', 'Lowest price', 'Highest price', 'Next available session']);
    choose(sort, 'price');
    await settle(fixture);
    expect(router.url).toBe('/classes?ordering=price');
    const prices = cards(el).map((c) => Number(/SGD (\d+\.\d\d) per person/.exec(c.textContent!)![1]));
    expect(prices.length).toBe(6);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  it('T-SRCH-011: Clear all filters removes the chips and shows every class', async () => {
    const { el, fixture, router } = await open('/classes?level=beginner&day=sat');
    expect(el.querySelectorAll('[aria-label="Active filters"] li').length).toBe(2);
    expect(titles(el).length).toBe(3);
    button(el, 'Clear all filters').click();
    await settle(fixture);
    expect(router.url).toBe('/classes');
    expect(el.querySelector('[aria-label="Active filters"]')).toBeNull();
    expect(titles(el).length).toBe(6);
  });

  it('T-SRCH-011: a chip removes only its own filter', async () => {
    const { el, fixture, router } = await open('/classes?level=beginner&day=sat');
    button(el, 'Remove Level: Beginner').click();
    await settle(fixture);
    expect(router.url).toBe('/classes?day=sat');
  });
});

describe('F-SRCH-03 cards and the announced count', () => {
  it('T-SRCH-012: a card shows name, level, duration, price, next session and a Book button', async () => {
    const { el } = await open('/classes?q=wheel');
    const card = cards(el)[0];
    const text = card.textContent!;
    expect(card.querySelector('h2')?.textContent?.trim()).toBe('Wheel throwing basics');
    expect(text).toContain('Beginner');
    expect(text).toContain('120 minutes');
    expect(text).toContain('SGD 85.00 per person');
    expect(text).toMatch(/Next session: .+\d{1,2}:\d{2}/);
    expect(text).toMatch(/\d+ seats? left/);
    expect(card.querySelector('a[href^="/book/time"]')?.textContent?.trim()).toBe('Book');
  });

  // Part 9b (D-100, F-VIS-03): a card has one tab stop. The title is no longer a link to the details; the one link names the class and
  // carries a validated slug. The details are reached from Home, from the time page (T-VIS-029) and from the sitemap.
  it('T-SRCH-012: a card has one link, and its slug is validated', async () => {
    const { el } = await open('/classes?q=wheel');
    const links = cards(el)[0].querySelectorAll('a');
    expect(links.length).toBe(1);
    expect(links[0].getAttribute('href')).toBe('/book/time?class=wheel-throwing-basics');
  });

  it('T-SRCH-013: the count is announced as plural', async () => {
    const { fixture } = await open('/classes?level=beginner');
    await vi.waitFor(() => expect(TestBed.inject(LiveRegionService).message()).toBe('3 classes found'));
    expect(fixture.nativeElement.querySelector('[data-testid="result-count"]').textContent.trim()).toBe('3 classes found');
  });

  it('T-SRCH-014: one result uses the singular', async () => {
    await open('/classes?level=advanced');
    await vi.waitFor(() => expect(TestBed.inject(LiveRegionService).message()).toBe('1 class found'));
  });

  it('T-SRCH-015: Book starts the flow with the class chosen', async () => {
    const { el, fixture, router } = await open('/classes?q=wheel');
    (cards(el)[0].querySelector('a[href^="/book/time"]') as HTMLElement).click();
    // The route to step 1 loads its guard with a dynamic import, which settle() does not wait for, so wait for the URL itself.
    await vi.waitFor(() => expect(router.url).toBe('/book/time?class=wheel-throwing-basics'));
    await settle(fixture);
  });
});

describe('F-SRCH-04 states', () => {
  it('T-SRCH-016: while loading a skeleton is shown and aria-busy is true', async () => {
    let release!: () => void;
    const { el, fixture } = await openApp('/classes', [{ provide: BookingApi, useClass: TestApi }]);
    const held = new Promise<void>((resolve) => (release = resolve));
    api().gate = held;
    await TestBed.inject(Router).navigateByUrl('/classes?q=bowl');
    await settle(fixture);
    const region = el.querySelector('[data-testid="results"]')!;
    expect(region.getAttribute('aria-busy')).toBe('true');
    expect(region.querySelector('.skeleton-card')).not.toBeNull();
    release();
    await settle(fixture);
    expect(region.getAttribute('aria-busy')).toBe('false');
    expect(region.querySelector('.skeleton-card')).toBeNull();
  });

  it('T-SRCH-017: an error shows Retry, keeps the query in the URL and announces the error', async () => {
    const { el, fixture, router } = await openApp('/classes', provide);
    vi.useFakeTimers();
    api().fail = true;
    await router.navigateByUrl('/classes?q=bowl');
    await settle(fixture);
    await vi.advanceTimersByTimeAsync(200);
    expect(el.querySelector('[data-testid="results"]')?.textContent).toContain('We could not reach the studio system');
    expect(button(el, 'Retry')).toBeDefined();
    expect(router.url).toBe('/classes?q=bowl');
    expect(TestBed.inject(LiveRegionService).message()).toContain('We could not reach the studio system');
  });

  it('T-SRCH-018: Retry works once the API answers', async () => {
    const { el, fixture, router } = await openApp('/classes', provide);
    api().fail = true;
    await router.navigateByUrl('/classes?q=bowl');
    await settle(fixture);
    api().fail = false;
    button(el, 'Retry').click();
    await settle(fixture);
    expect(button(el, 'Retry')).toBeUndefined();
    expect(titles(el)).toContain('Hand-building bowls');
  });

  it('T-SRCH-019: an empty result names the search, offers Clear all filters and lists popular classes', async () => {
    const { el, fixture, router } = await open('/classes?q=zzzz');
    const text = el.querySelector('[data-testid="results"]')!.textContent!;
    expect(text).toContain('No classes match “zzzz”');
    expect(el.querySelector('[data-testid="result-count"]')?.textContent?.trim()).toBe('0 classes found');
    expect(el.querySelectorAll('[data-testid="popular"] [data-testid="class-card"]').length).toBeGreaterThan(0);
    expect(el.querySelector('[data-testid="popular"] h2')?.textContent).toBe('Popular classes');
    button(el, 'Clear all filters').click();
    await settle(fixture);
    expect(router.url).toBe('/classes');
  });

  it('T-SRCH-020: a long query is cut to 64 characters with a message', async () => {
    const { el } = await open(`/classes?q=${'a'.repeat(100)}`);
    expect(field(el, 'class-search').value).toBe('a'.repeat(64));
    expect(api().last['q']).toBe('a'.repeat(64));
    expect(el.textContent).toContain('Your search was shortened to 64 characters.');
  });
});

describe('F-SRCH-05 highlighting as text spans', () => {
  it('T-SRCH-021: a match is a span and the whole title text is unchanged', async () => {
    const { el } = await open('/classes?q=bowl');
    const h2 = cards(el)[0].querySelector('h2')!;
    expect(h2.textContent?.trim()).toBe('Hand-building bowls');
    const span = h2.querySelector('span.match')!;
    expect(span.textContent).toBe('bowl');
    expect(h2.querySelector('mark, b, strong, em')).toBeNull();
  });

  it('T-SRCH-022: markup in the query is shown as text and creates no element', async () => {
    const { el } = await open(`/classes?q=${encodeURIComponent('<b>bowl</b>')}`);
    expect(field(el, 'class-search').value).toBe('<b>bowl</b>');
    expect(el.querySelector('main b')).toBeNull();
    expect(el.querySelector('[data-testid="results"]')!.textContent).toContain('No classes match “<b>bowl</b>”');
    expect(search(api().last['q'] ? `/x?q=${api().last['q']}` : '/x').get('q')).toBe('<b>bowl</b>');
  });
});
