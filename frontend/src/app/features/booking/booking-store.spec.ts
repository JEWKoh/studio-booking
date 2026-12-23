import { isSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { convertToParamMap } from '@angular/router';
import { patchState } from '@ngrx/signals';
import { openApp, resetBrowserState } from '../../../testing/harness';
import { CLIENT_MESSAGES } from '../../core/api/api-error';
import { Booking, Quote } from '../../core/api/generated';
import { LiveRegionService } from '../../core/live-region.service';
import { STORAGE_KEYS } from '../../core/storage';
import { readExample } from '../../../testing/contract';
import { BookingStore } from './booking-store';

// F-BOOK-06 (store and step guard) and F-BOOK-07 (draft) and NF-ST-01 (one owner): SPEC.md 5.10 and 6.
const SELECTED = '/book/details?class=wheel-throwing-basics&session=12&participants=2';
const KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const DRAFT_KEY = STORAGE_KEYS.draft;
const params = (query: string) => convertToParamMap(Object.fromEntries(new URLSearchParams(query)));
const draftOnDisk = () => JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null');
const quote = readExample('quotes.ok').response.body as Quote;
const booking = readExample('bookings.create').response.body as Booking;

const savedDraft = (extra: object = {}) => ({
  version: 1, class: 'wheel-throwing-basics', session: 12, participants: 2, name: 'Mei Tan', email: 'mei.tan@example.com',
  key: '3f2b8c1e-5a47-4d9e-8b21-6c0d9a7e4f10', quote: null, ...extra,
});

/** A new page: the test bed is rebuilt, so a root store is created again and reads kc.draft.v1 once. */
function reload(): InstanceType<typeof BookingStore> {
  TestBed.resetTestingModule();
  return TestBed.inject(BookingStore);
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('F-BOOK-06 the store', () => {
  beforeEach(() => resetBrowserState());

  it('T-BOOK-030: syncFromUrl reads the class, session and participants', () => {
    const store = TestBed.inject(BookingStore);
    store.syncFromUrl(params('class=wheel-throwing-basics&session=12&participants=2'));
    expect([store.classSlug(), store.session(), store.participants()]).toEqual(['wheel-throwing-basics', 12, 2]);
  });

  it('T-BOOK-030: a value that breaks its rule is replaced by a safe default', () => {
    const store = TestBed.inject(BookingStore);
    store.syncFromUrl(params('class=Not%20A%20Slug&session=%3Cscript%3E&participants=9'));
    expect([store.classSlug(), store.session(), store.participants()]).toEqual(['', null, 1]);
    expect(store.hasSelection()).toBe(false);
  });

  it('T-BOOK-030: a URL with none of the three values leaves the store as it is', () => {
    const store = TestBed.inject(BookingStore);
    store.syncFromUrl(params('class=wheel-throwing-basics&session=12&participants=3'));
    store.syncFromUrl(params(''));
    expect([store.classSlug(), store.session(), store.participants()]).toEqual(['wheel-throwing-basics', 12, 3]);
  });

  it('T-BOOK-031: the typed details stay when the visitor goes to step 1 and comes back', async () => {
    const { router } = await openApp(SELECTED);
    const store = TestBed.inject(BookingStore);
    store.setDetails({ name: 'Mei Tan', email: 'mei.tan@example.com' });
    await router.navigateByUrl('/book/time?class=wheel-throwing-basics&session=12&participants=2');
    await router.navigateByUrl(SELECTED);
    expect([store.name(), store.email()]).toEqual(['Mei Tan', 'mei.tan@example.com']);
  });

  it('T-BOOK-031: a new choice on step 1 keeps the details, clears the quote and gives a new key', () => {
    const store = TestBed.inject(BookingStore);
    store.syncFromUrl(params('class=wheel-throwing-basics&session=12&participants=2'));
    store.setDetails({ name: 'Mei Tan', email: 'mei.tan@example.com' });
    store.setQuote(quote);
    const key = store.idempotencyKey();
    store.syncFromUrl(params('class=wheel-throwing-basics&session=12&participants=2'));
    expect([store.quote(), store.idempotencyKey()]).toEqual([quote, key]);
    store.syncFromUrl(params('class=wheel-throwing-basics&session=13&participants=2'));
    expect(store.quote()).toBeNull();
    expect(store.idempotencyKey()).not.toBe(key);
    expect(store.name()).toBe('Mei Tan');
  });

  it('T-BOOK-032: state is read-only signals and changes are named methods', () => {
    const store = TestBed.inject(BookingStore) as unknown as Record<string, unknown>;
    const methods = Object.keys(store).filter((name) => typeof store[name] === 'function' && !isSignal(store[name]));
    expect(methods.sort()).toEqual(['complete', 'dismissNotice', 'setDetails', 'setQuote', 'startOver', 'syncFromUrl']);
    const signals = Object.keys(store).filter((name) => isSignal(store[name]));
    expect(signals.sort()).toEqual(
      ['booking', 'classSlug', 'detailsComplete', 'email', 'firstOpenStep', 'hasSelection', 'idempotencyKey', 'name', 'notice', 'participants', 'quote', 'session'].sort(),
    );
  });

  it('T-BOOK-032: the types refuse a write from outside the store', () => {
    const store = TestBed.inject(BookingStore);
    // Each line below must be a compile error; if the store let a caller write, "@ts-expect-error" would itself fail the build.
    const attempts = () => {
      // @ts-expect-error a state signal has no set
      store.name.set('x');
      // @ts-expect-error a state signal has no update
      store.session.update(() => 1);
      // @ts-expect-error the state is protected from patchState outside the store
      patchState(store, { name: 'x' });
    };
    expect(typeof attempts).toBe('function');
  });

  it('T-BOOK-032: the key is a version 4 UUID and a quote is only held, never invented', () => {
    const store = TestBed.inject(BookingStore);
    expect(store.idempotencyKey()).toMatch(KEY_PATTERN);
    expect(store.quote()).toBeNull();
  });
});

describe('F-BOOK-07 the draft', () => {
  beforeEach(() => resetBrowserState());

  it('T-BOOK-033: the draft is saved with the details and the schema version', () => {
    const store = TestBed.inject(BookingStore);
    store.syncFromUrl(params('class=wheel-throwing-basics&session=12&participants=2'));
    store.setDetails({ name: 'Mei Tan', email: 'mei.tan@example.com' });
    const saved = draftOnDisk();
    expect(saved.version).toBe(1);
    expect(saved).toMatchObject({ class: 'wheel-throwing-basics', session: 12, participants: 2, name: 'Mei Tan', email: 'mei.tan@example.com', quote: null });
    expect(saved.key).toBe(store.idempotencyKey());
  });

  it('T-BOOK-033: a store with nothing in it writes no draft', () => {
    TestBed.inject(BookingStore);
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it('T-BOOK-033: the quote is part of the draft', () => {
    const store = TestBed.inject(BookingStore);
    store.setQuote(quote);
    expect(draftOnDisk().quote.total).toBe(quote.total);
  });

  it('T-BOOK-034: the draft is restored after a reload and a notice says so', () => {
    const first = TestBed.inject(BookingStore);
    first.syncFromUrl(params('class=wheel-throwing-basics&session=12&participants=2'));
    first.setDetails({ name: 'Mei Tan', email: 'mei.tan@example.com' });
    const key = first.idempotencyKey();
    const store = reload();
    expect([store.classSlug(), store.session(), store.participants(), store.name(), store.email(), store.idempotencyKey()]).toEqual([
      'wheel-throwing-basics', 12, 2, 'Mei Tan', 'mei.tan@example.com', key,
    ]);
    expect(store.notice()).toBe('restored');
  });

  it('T-BOOK-034: step 2 shows Draft restored and the page keeps the details', async () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(savedDraft()));
    const { el } = await openApp('/book/details');
    expect(el.querySelector('app-draft-notice')?.textContent).toContain('Draft restored');
    expect(TestBed.inject(BookingStore).name()).toBe('Mei Tan');
  });

  it('T-BOOK-035: Start over removes the draft and empties the store', () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(savedDraft()));
    const store = reload();
    const key = store.idempotencyKey();
    store.startOver();
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    expect([store.classSlug(), store.session(), store.participants(), store.name(), store.email(), store.quote(), store.notice()]).toEqual(['', null, 1, '', '', null, 'none']);
    expect(store.idempotencyKey()).not.toBe(key);
  });

  it('T-BOOK-035: the Start over button of the notice empties the draft and goes to step 1', async () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(savedDraft()));
    const { el, router, fixture } = await openApp('/book/details');
    const button = Array.from(el.querySelectorAll('app-draft-notice button')).find((b) => b.textContent?.trim() === 'Start over') as HTMLButtonElement;
    button.click();
    await fixture.whenStable();
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    expect(router.url).toBe('/book/time');
    expect(TestBed.inject(BookingStore).name()).toBe('');
  });

  it.each([
    ['a script tag as session', savedDraft({ session: '<script>alert(1)</script>' })],
    ['a participants value out of range', savedDraft({ participants: 9 })],
    ['a class that is not a slug', savedDraft({ class: '"><img src=x onerror=alert(1)>' })],
    ['a key that is not a UUID', savedDraft({ key: 'abc' })],
    ['a quote with a number for a total', savedDraft({ quote: { ...quote, total: 170 } })],
    ['a name that is not text', savedDraft({ name: { toString: 'x' } })],
  ])('T-BOOK-036: a tampered draft with %s is discarded and a message says so', (_name, draft) => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    const store = reload();
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    expect([store.classSlug(), store.session(), store.name()]).toEqual(['', null, '']);
    expect(store.notice()).toBe('discarded');
  });

  it('T-BOOK-036: text that is not JSON is discarded', () => {
    localStorage.setItem(DRAFT_KEY, '{not json');
    const store = reload();
    expect(store.notice()).toBe('discarded');
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it('T-BOOK-036: the page shows the fixed message as text and builds no element from the draft', async () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(savedDraft({ name: '<img src=x onerror=alert(1)>', session: '<script>' })));
    const { el } = await openApp('/book/details?class=wheel-throwing-basics&session=12&participants=2');
    expect(el.querySelector('app-draft-notice')?.textContent).toContain(CLIENT_MESSAGES.E_DRAFT_INVALID);
    expect(el.querySelector('main img, main script')).toBeNull();
  });

  it('T-BOOK-037: a draft of an old schema version is discarded and a message says so', () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(savedDraft({ version: 0 })));
    const store = reload();
    expect(store.notice()).toBe('discarded');
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it('T-BOOK-037: a draft of a newer schema version is discarded too', () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(savedDraft({ version: 2 })));
    expect(reload().notice()).toBe('discarded');
  });

  it('T-BOOK-038: after a booking the draft is removed and the result is held', () => {
    const store = TestBed.inject(BookingStore);
    store.syncFromUrl(params('class=wheel-throwing-basics&session=12&participants=2'));
    store.setDetails({ name: 'Mei Tan', email: 'mei.tan@example.com' });
    expect(localStorage.getItem(DRAFT_KEY)).not.toBeNull();
    store.complete(booking);
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    expect(store.booking()).toEqual(booking);
    expect([store.name(), store.email()]).toEqual(['', '']);
  });

  it('T-BOOK-038: after a booking a reload shows no draft', () => {
    const store = TestBed.inject(BookingStore);
    store.setDetails({ name: 'Mei Tan', email: 'mei.tan@example.com' });
    store.complete(booking);
    const again = reload();
    expect([again.notice(), again.name(), again.booking()]).toEqual(['none', '', null]);
  });

  it('T-BOOK-034: blocked storage does not stop the store', () => {
    const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const store = TestBed.inject(BookingStore);
    store.setDetails({ name: 'Mei Tan', email: 'mei.tan@example.com' });
    expect(store.name()).toBe('Mei Tan');
    blocked.mockRestore();
  });
});

describe('F-BOOK-06 the step guard', () => {
  beforeEach(() => resetBrowserState());

  it('T-BOOK-029: /book/review without a chosen session goes to step 1 and the live region says why', async () => {
    const { router } = await openApp('/book/review');
    expect(router.url).toBe('/book/time');
    await wait(150);
    expect(TestBed.inject(LiveRegionService).message()).toBe('Choose a time. Choose a class and a time first.');
  });

  it.each(['/book/details', '/book/confirmation', '/book/details?class=wheel-throwing-basics', '/book/review?session=12&participants=2'])(
    'T-BOOK-029: %s with no complete choice goes to step 1',
    async (url) => {
      const { router } = await openApp(url);
      expect(router.url.startsWith('/book/time')).toBe(true);
    },
  );

  it('T-BOOK-029: review without details goes back to step 2 with the choice kept', async () => {
    const { router } = await openApp('/book/review?class=wheel-throwing-basics&session=12&participants=2');
    expect(router.url).toBe('/book/details?class=wheel-throwing-basics&session=12&participants=2');
    await wait(150);
    expect(TestBed.inject(LiveRegionService).message()).toBe('Your details. Fill in your details first.');
  });

  it('T-BOOK-029: confirmation without a booking goes to the first open step', async () => {
    const { router } = await openApp('/book/confirmation?class=wheel-throwing-basics&session=12&participants=2');
    expect(router.url.startsWith('/book/details')).toBe(true);
  });

  it('T-BOOK-029: review opens when the choice and the details are there', async () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(savedDraft()));
    const { router } = await openApp('/book/review');
    expect(router.url).toBe('/book/review');
  });

  it('T-BOOK-030: opening step 2 by its URL fills the store from the URL', async () => {
    const { router } = await openApp(SELECTED);
    const store = TestBed.inject(BookingStore);
    expect(router.url).toBe(SELECTED);
    expect([store.classSlug(), store.session(), store.participants()]).toEqual(['wheel-throwing-basics', 12, 2]);
  });

  it('T-BOOK-030: Back and Forward to another choice are read again', async () => {
    const { router } = await openApp(SELECTED);
    await router.navigateByUrl('/book/details?class=wheel-throwing-basics&session=13&participants=3');
    expect(TestBed.inject(BookingStore).session()).toBe(13);
    await router.navigateByUrl(SELECTED);
    expect(TestBed.inject(BookingStore).session()).toBe(12);
  });

  it('T-BOOK-031: a choice with an invalid number in the URL is replaced by the default', async () => {
    const { router } = await openApp('/book/details?class=wheel-throwing-basics&session=12&participants=9');
    expect(TestBed.inject(BookingStore).participants()).toBe(1);
    expect(router.url).toContain('/book/details');
  });
});

describe('NF-ST-01 the store reads the URL only through syncFromUrl', () => {
  beforeEach(() => resetBrowserState());

  it('T-ST-002: the store does not change when the URL changes until syncFromUrl is called', async () => {
    const { router } = await openApp('/book/time');
    const store = TestBed.inject(BookingStore);
    await router.navigateByUrl('/book/time?class=wheel-throwing-basics&session=12&participants=3');
    expect([store.classSlug(), store.session(), store.participants()]).toEqual(['', null, 1]);
    store.syncFromUrl(router.parseUrl(router.url).queryParamMap);
    expect([store.classSlug(), store.session(), store.participants()]).toEqual(['wheel-throwing-basics', 12, 3]);
  });
});
