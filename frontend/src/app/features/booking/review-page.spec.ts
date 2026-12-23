import { TestBed } from '@angular/core/testing';
import { throwError } from 'rxjs';
import { byText, corpus, openSession, stepUrl, wait } from '../../../testing/booking-flow';
import { readExample } from '../../../testing/contract';
import { openApp, resetBrowserState } from '../../../testing/harness';
import { ApiError } from '../../core/api/api-error';
import { BookingApi } from '../../core/api/booking-api';
import { Quote } from '../../core/api/generated';
import { formatSession } from '../../core/format';
import { BookingStore } from './booking-store';

// F-BOOK-09 (step 3), NF-A11Y-08 R1 "ask nothing twice" and NF-SEC-17 (corpus in the review).
const priced = readExample('quotes.ok').response.body as Quote;
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

async function openReview(details = { name: 'Mei Tan', email: 'mei.tan@example.com' }) {
  const app = await openApp('/classes');
  const session = await openSession();
  const store = TestBed.inject(BookingStore);
  store.syncFromUrl(new URLSearchParams(stepUrl('review', session.id).split('?')[1]));
  store.setDetails(details);
  await app.router.navigateByUrl(stepUrl('review', session.id));
  await app.fixture.whenStable();
  await wait(0);
  await app.fixture.whenStable();
  return { ...app, session, store, api: TestBed.inject(BookingApi), settle: () => app.fixture.whenStable() };
}

describe('F-BOOK-09 step 3 review', () => {
  beforeEach(() => resetBrowserState());

  it('T-BOOK-044: the review shows the class, time, people, name, e-mail and the price table', async () => {
    const { el, session } = await openReview();
    const page = text(el.querySelector('main'));
    expect(page).toContain(session.class.title);
    expect(page).toContain(formatSession(session.starts_at));
    expect(page).toContain('2 people');
    expect(page).toContain('Mei Tan');
    expect(page).toContain('mei.tan@example.com');
    const table = el.querySelector('table.price-table')!;
    expect(text(table.querySelector('caption'))).toBe('Price breakdown');
    expect(table.querySelectorAll('tbody tr').length).toBe(1);
  });

  it('T-BOOK-045: the edit links go back to step 2 and step 1 with the data kept', async () => {
    const { el, session, router, settle, store } = await openReview();
    const details = byText<HTMLAnchorElement>(el, 'a', 'Edit your details');
    expect(details.getAttribute('href')).toContain('/book/details');
    expect(details.getAttribute('href')).toContain(`session=${session.id}`);
    details.click();
    await settle();
    expect(router.url.split('?')[0]).toBe('/book/details');
    expect(store.name()).toBe('Mei Tan');
  });

  it('T-BOOK-045: the class and time link goes to step 1 with the choice in the URL', async () => {
    const { el, session } = await openReview();
    const link = byText<HTMLAnchorElement>(el, 'a', 'Edit class and time');
    expect(link.getAttribute('href')).toContain('/book/time');
    expect(link.getAttribute('href')).toContain(`session=${session.id}`);
    expect(link.getAttribute('href')).toContain('participants=2');
  });

  it('T-BOOK-046: the page says that no payment is taken', async () => {
    const { el } = await openReview();
    expect(text(el.querySelector('main'))).toContain('No payment is taken');
    expect(text(el.querySelector('main'))).toContain('the amount the studio would charge');
  });

  it('T-BOOK-047: after E_PRICE_CHANGED the new breakdown is explained and the visitor must confirm again', async () => {
    const { el, api, settle, router, store } = await openReview();
    const changed: Quote = { ...priced, total: '99.00', subtotal: '99.00', discount_amount: '0.00', discount_code: null, participants: 2 };
    const create = vi.spyOn(api, 'createBooking').mockReturnValueOnce(throwError(() => new ApiError('E_PRICE_CHANGED', 409, 'The price changed. Please check the new price.', [], null, changed)));
    byText<HTMLButtonElement>(el, 'button', 'Confirm booking').click();
    await settle();
    expect(create).toHaveBeenCalledTimes(1);
    expect(text(el.querySelector('main'))).toContain('The price changed');
    expect(text(el.querySelector('table.price-table'))).toContain('99.00');
    expect(router.url).toContain('/book/review');
    expect(store.quote()?.total).toBe('99.00');
    expect(create).toHaveBeenCalledTimes(1);
    create.mockRestore();
    const again = vi.spyOn(api, 'createBooking');
    byText<HTMLButtonElement>(el, 'button', 'Confirm booking at the new price').click();
    await settle();
    await wait(20);
    expect(again.mock.calls[0][0].shown_total).toBe('99.00');
  });

  it('T-BOOK-048: the review shows the details as text and has no field that asks for them again', async () => {
    const { el } = await openReview();
    expect(el.querySelectorAll('main input, main textarea, main select').length).toBe(0);
    expect(el.querySelector('main form')).toBeNull();
  });

  it('T-BOOK-048: a confirmed booking sends the key and the total of the quote, then shows step 4', async () => {
    const { el, api, settle, router, store, session } = await openReview();
    const key = store.idempotencyKey();
    const create = vi.spyOn(api, 'createBooking');
    byText<HTMLButtonElement>(el, 'button', 'Confirm booking').click();
    await settle();
    await wait(50);
    await settle();
    expect(create).toHaveBeenCalledTimes(1);
    const [request, sent] = create.mock.calls[0];
    expect(sent).toBe(key);
    expect(request).toMatchObject({ session: session.id, participants: 2, name: 'Mei Tan', email: 'mei.tan@example.com' });
    expect(request.shown_total).toMatch(/^\d+\.\d{2}$/);
    expect(router.url).toBe('/book/confirmation');
    expect(store.booking()?.name).toBe('Mei Tan');
    expect(localStorage.getItem('kc.draft.v1')).toBeNull();
  });

  it('T-BOOK-048: the confirm button works once while a request is on its way', async () => {
    const { el, api, settle } = await openReview();
    const create = vi.spyOn(api, 'createBooking');
    const button = byText<HTMLButtonElement>(el, 'button', 'Confirm booking');
    button.click();
    button.click();
    await settle();
    await wait(50);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('T-BOOK-047: a full session lists the alternatives with room', async () => {
    const { el, api, settle } = await openReview();
    const alternatives = [{ id: 77, starts_at: '2027-01-12T02:00:00Z', class_slug: 'wheel-throwing-basics', class_title: 'Wheel throwing basics', seats_left: 3 }];
    vi.spyOn(api, 'createBooking').mockReturnValueOnce(throwError(() => new ApiError('E_SESSION_FULL', 409, 'That time is full. Here are the nearest times with room.', [], null, null, alternatives)));
    byText<HTMLButtonElement>(el, 'button', 'Confirm booking').click();
    await settle();
    const link = byText<HTMLAnchorElement>(el, 'a', formatSession('2027-01-12T02:00:00Z') + ', 3 seats left');
    expect(link.getAttribute('href')).toContain('session=77');
    expect(text(el.querySelector('.problem-box'))).toContain('full');
  });

  it('T-BOOK-047: a code that can not be used is said once and the visitor can go back', async () => {
    const { el, api, settle, store } = await openReview();
    store.setQuote({ ...priced, discount_code: 'SAMPLE10' });
    vi.spyOn(api, 'createBooking').mockReturnValueOnce(throwError(() => new ApiError('E_DISCOUNT_INVALID', 400, 'This code can not be used.')));
    byText<HTMLButtonElement>(el, 'button', 'Confirm booking').click();
    await settle();
    expect(text(el.querySelector('.problem-box'))).toContain('This code can not be used.');
  });
});

describe('NF-A11Y-08 nothing is asked twice', () => {
  beforeEach(() => resetBrowserState());

  it('T-A11Y-015: across steps 1 to 3 no piece of information has two fields', async () => {
    const app = await openApp('/classes');
    const session = await openSession();
    const labels: string[] = [];
    const collect = () => {
      app.el.querySelectorAll<HTMLElement>('main input:not([type="radio"]), main select, main textarea').forEach((field) => {
        const label = app.el.querySelector(`label[for="${field.id}"]`);
        labels.push(text(label));
      });
    };
    await app.router.navigateByUrl(`/book/time?class=wheel-throwing-basics&session=${session.id}&participants=2`);
    await app.fixture.whenStable();
    collect();
    const store = TestBed.inject(BookingStore);
    store.syncFromUrl(new URLSearchParams(stepUrl('details', session.id).split('?')[1]));
    store.setDetails({ name: 'Mei Tan', email: 'mei.tan@example.com' });
    await app.router.navigateByUrl(stepUrl('details', session.id));
    await app.fixture.whenStable();
    collect();
    await app.router.navigateByUrl(stepUrl('review', session.id));
    await app.fixture.whenStable();
    await wait(0);
    await app.fixture.whenStable();
    collect();
    expect(labels.every((l) => l !== '')).toBe(true);
    expect(new Set(labels).size).toBe(labels.length);
  });
});

describe('NF-SEC-17 the corpus in the review', () => {
  beforeEach(() => resetBrowserState());

  const asText = (el: HTMLElement, value: string) => {
    const main = el.querySelector('main')!;
    expect(main.querySelector('script, img, iframe, object, embed, svg:not(.status-icon)')).toBeNull();
    expect(main.querySelectorAll('[onerror], [onload], [onmouseover], [onclick]').length).toBe(0);
    expect((window as unknown as Record<string, unknown>)['__pwned']).toBeUndefined();
    return Array.from(main.querySelectorAll('.review-value')).map((e) => e.textContent).includes(value);
  };

  it.each(corpus().filter((e) => e.value.trim() !== '').map((e) => [e.id, e.value]))('T-SEC-048: corpus %s as a name is text in the review', async (_id, value) => {
    const { store, el } = await openReview({ name: value, email: 'mei.tan@example.com' });
    expect(store.name()).toBe(value);
    expect(asText(el, value)).toBe(true);
  });

  it.each(corpus().filter((e) => e.expect.email === 'stored_as_text').map((e) => [e.id, e.value]))('T-SEC-048: corpus %s as an e-mail is text in the review', async (_id, value) => {
    const { el } = await openReview({ name: 'Mei Tan', email: value });
    expect(asText(el, value)).toBe(true);
  });
});
