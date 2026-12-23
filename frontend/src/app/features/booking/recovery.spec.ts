import { TestBed } from '@angular/core/testing';
import { firstValueFrom, from, switchMap, throwError } from 'rxjs';
import { byText, openSession, stepUrl, wait } from '../../../testing/booking-flow';
import { openApp, resetBrowserState } from '../../../testing/harness';
import { ApiError } from '../../core/api/api-error';
import { BookingApi } from '../../core/api/booking-api';
import { BookingCreateRequest, SessionListItem } from '../../core/api/generated';
import { formatSession } from '../../core/format';
import { BookingStore } from './booking-store';

// F-REC-01, F-REC-02 (features/resilience.feature) and NF-FE-04 (features/quality.feature) on the review page.
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const details = { name: 'Mei Tan', email: 'mei.tan@example.com' };

async function openReview() {
  const app = await openApp('/classes');
  const session = await openSession();
  const store = TestBed.inject(BookingStore);
  store.syncFromUrl(new URLSearchParams(stepUrl('review', session.id).split('?')[1]));
  store.setDetails(details);
  await app.router.navigateByUrl(stepUrl('review', session.id));
  const settle = async () => {
    await app.fixture.whenStable();
    await wait(0);
    await app.fixture.whenStable();
  };
  await settle();
  return { ...app, session, store, api: TestBed.inject(BookingApi), settle };
}

/** Another session of the same class with room for two, to offer as the alternative. */
async function another(than: SessionListItem): Promise<SessionListItem> {
  const list = await firstValueFrom(TestBed.inject(BookingApi).listSessions({ class: than.class.slug, page_size: '100' }));
  return list.results.find((s) => s.id !== than.id && s.seats_left >= 2 && !s.sold_out)!;
}

const full = (s: SessionListItem) =>
  new ApiError('E_SESSION_FULL', 409, 'That time is full. Here are the nearest times with room.', [], null, null, [
    { id: s.id, starts_at: s.starts_at, class_slug: s.class.slug, class_title: s.class.title, seats_left: s.seats_left },
  ]);

const confirmButton = (el: HTMLElement) => el.querySelector<HTMLButtonElement>('.continue-row button')!;

describe('F-REC-01 slot taken: alternatives offered, details kept', () => {
  beforeEach(() => resetBrowserState());

  it('T-REC-001: a full session shows the alternatives and the typed details stay', async () => {
    const { el, api, settle, session, store } = await openReview();
    const other = await another(session);
    vi.spyOn(api, 'createBooking').mockReturnValueOnce(throwError(() => full(other)));
    confirmButton(el).click();
    await settle();
    expect(text(el.querySelector('.problem-box'))).toContain('That time is full');
    const link = byText<HTMLAnchorElement>(el, '.problem-box a', `${formatSession(other.starts_at)}, ${other.seats_left} seats left`);
    expect(link.getAttribute('href')).toContain(`session=${other.id}`);
    expect(link.getAttribute('href')).toContain('participants=2');
    expect(text(el.querySelector('main'))).toContain('Mei Tan');
    expect(store.name()).toBe('Mei Tan');
    expect(store.email()).toBe('mei.tan@example.com');
  });

  it('T-REC-002: picking an alternative leads to a review with the new time and the same details', async () => {
    const { el, api, settle, session, store, router } = await openReview();
    const other = await another(session);
    vi.spyOn(api, 'createBooking').mockReturnValueOnce(throwError(() => full(other)));
    confirmButton(el).click();
    await settle();
    byText<HTMLAnchorElement>(el, '.problem-box a', `${formatSession(other.starts_at)}, ${other.seats_left} seats left`).click();
    await settle();
    expect(router.url.split('?')[0]).toBe('/book/details');
    expect(store.session()).toBe(other.id);
    expect(el.querySelector<HTMLInputElement>('#details-name')!.value).toBe('Mei Tan');
    await router.navigateByUrl(stepUrl('review', other.id));
    await settle();
    const page = text(el.querySelector('main'));
    expect(page).toContain(formatSession(other.starts_at));
    expect(page).not.toContain(formatSession(session.starts_at));
    expect(page).toContain('Mei Tan');
    expect(page).toContain('mei.tan@example.com');
  });

  it('T-REC-003: after the failure the stored draft still holds the details', async () => {
    const { el, api, settle, session } = await openReview();
    vi.spyOn(api, 'createBooking').mockReturnValueOnce(throwError(() => full(session)));
    confirmButton(el).click();
    await settle();
    const draft = JSON.parse(localStorage.getItem('kc.draft.v1')!);
    expect(draft).toMatchObject({ name: 'Mei Tan', email: 'mei.tan@example.com', session: session.id, participants: 2 });
  });
});

describe('F-REC-02 failed request: clear message, Retry with the same key', () => {
  beforeEach(() => resetBrowserState());

  it('T-REC-004: a submit that did not reach the server can be retried and books once', async () => {
    const { el, api, settle, router, store } = await openReview();
    const real = api.createBooking.bind(api);
    const create = vi.spyOn(api, 'createBooking').mockImplementationOnce(() => throwError(() => new ApiError('E_NETWORK'))).mockImplementation(real);
    confirmButton(el).click();
    await settle();
    expect(router.url).toContain('/book/review');
    byText<HTMLButtonElement>(el, '.problem-box button', 'Retry').click();
    await settle();
    await wait(20);
    await settle();
    expect(create).toHaveBeenCalledTimes(2);
    expect(router.url).toBe('/book/confirmation');
    expect(store.booking()?.name).toBe('Mei Tan');
    expect(JSON.parse(localStorage.getItem('kc.demo.v1')!).bookings.length).toBe(1);
  });

  it.each([['E_NETWORK'], ['E_TIMEOUT'], ['E_OFFLINE'], ['E_INTERNAL'], ['E_BUSY']])('T-REC-005: after %s the retry sends the same Idempotency-Key', async (code) => {
    const { el, api, settle, store } = await openReview();
    const key = store.idempotencyKey();
    const create = vi.spyOn(api, 'createBooking').mockReturnValue(throwError(() => new ApiError(code as ApiError['code'], 503, code === 'E_BUSY' ? 'The studio system is busy. Please try again.' : undefined)));
    confirmButton(el).click();
    await settle();
    byText<HTMLButtonElement>(el, '.problem-box button', 'Retry').click();
    await settle();
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[0][1]).toBe(key);
    expect(create.mock.calls[1][1]).toBe(key);
    expect(create.mock.calls[1][0]).toEqual(create.mock.calls[0][0]);
    expect(store.name()).toBe('Mei Tan');
  });

  it('T-REC-006: E_NETWORK says the request did not reach the server and that nothing was booked yet, and it is announced', async () => {
    const { el, api, settle, fixture } = await openReview();
    vi.spyOn(api, 'createBooking').mockReturnValueOnce(throwError(() => new ApiError('E_NETWORK')));
    confirmButton(el).click();
    await settle();
    const box = text(el.querySelector('.problem-box'));
    expect(box).toContain('The request did not reach the server.');
    expect(box).toContain('Nothing was booked yet.');
    await wait(150);
    fixture.detectChanges();
    expect(text(el.querySelector('[aria-live="polite"]'))).toContain('The request did not reach the server.');
  });

  it('T-REC-006: E_TIMEOUT has its own clear message', async () => {
    const { el, api, settle } = await openReview();
    vi.spyOn(api, 'createBooking').mockReturnValueOnce(throwError(() => new ApiError('E_TIMEOUT')));
    confirmButton(el).click();
    await settle();
    expect(text(el.querySelector('.problem-box'))).toContain('The server took too long. Nothing was booked yet.');
  });

  it('T-REC-006: an answer that can not be retried has no Retry button', async () => {
    const { el, api, settle } = await openReview();
    vi.spyOn(api, 'createBooking').mockReturnValueOnce(throwError(() => new ApiError('E_VALIDATION', 400, 'Check the highlighted fields.')));
    confirmButton(el).click();
    await settle();
    expect(Array.from(el.querySelectorAll('.problem-box button')).map((b) => text(b))).not.toContain('Retry');
  });
});

describe('NF-FE-04 double-submit protection', () => {
  beforeEach(() => resetBrowserState());

  it('T-FE-007: a double click on Confirm booking sends one request', async () => {
    const { el, api, settle } = await openReview();
    const create = vi.spyOn(api, 'createBooking');
    const button = confirmButton(el);
    button.click();
    button.click();
    await settle();
    await wait(20);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('T-FE-007: while the request is on its way the button is disabled and says it is busy', async () => {
    const { el, api, settle, fixture } = await openReview();
    let release: () => void = () => undefined;
    const real = api.createBooking.bind(api);
    vi.spyOn(api, 'createBooking').mockImplementation((request: BookingCreateRequest, key: string) =>
      from(new Promise<void>((resolve) => (release = resolve))).pipe(switchMap(() => real(request, key))),
    );
    confirmButton(el).click();
    fixture.detectChanges();
    expect(confirmButton(el).disabled).toBe(true);
    expect(confirmButton(el).getAttribute('aria-busy')).toBe('true');
    release();
    await settle();
  });

  it('T-FE-008: two identical requests with one key make one booking', async () => {
    const { api, session } = await openReview();
    const request: BookingCreateRequest = { session: session.id, participants: 2, name: 'Mei Tan', email: 'mei.tan@example.com', shown_total: '0.00' };
    const quote = await firstValueFrom(api.quote({ class: session.class.slug, participants: 2 }));
    request.shown_total = quote.total;
    const key = '3f2b8c1e-5a47-4d9e-8b21-6c0d9a7e4f10';
    const [first, second] = await Promise.all([firstValueFrom(api.createBooking(request, key)), firstValueFrom(api.createBooking(request, key))]);
    expect(second.reference).toBe(first.reference);
    expect(JSON.parse(localStorage.getItem('kc.demo.v1')!).bookings.length).toBe(1);
  });
});
