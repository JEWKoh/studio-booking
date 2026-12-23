import { TestBed } from '@angular/core/testing';
import { throwError } from 'rxjs';
import { byText, openSession, stepUrl, typeInto, wait } from '../../testing/booking-flow';
import { openApp, resetBrowserState } from '../../testing/harness';
import { BookingStore } from '../features/booking/booking-store';
import { ApiError } from './api/api-error';
import { BookingApi } from './api/booking-api';

// F-RATE-04: the client reads Retry-After, says how long to wait, disables the repeated action, announces it, enables it again and never retries by itself.
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const limited = (seconds: number) => throwError(() => new ApiError('E_RATE_LIMIT', 429, 'Too many requests. Please wait and try again.', [], seconds));

async function openReview() {
  const app = await openApp('/classes');
  const session = await openSession();
  const store = TestBed.inject(BookingStore);
  store.syncFromUrl(new URLSearchParams(stepUrl('review', session.id).split('?')[1]));
  store.setDetails({ name: 'Mei Tan', email: 'mei.tan@example.com' });
  await app.router.navigateByUrl(stepUrl('review', session.id));
  await app.fixture.whenStable();
  await wait(0);
  await app.fixture.whenStable();
  const live = async () => (await wait(150), app.fixture.detectChanges(), text(app.el.querySelector('[aria-live="polite"]')));
  const confirm = () => byText<HTMLButtonElement>(app.el, 'button', 'Confirm booking');
  const press = async () => {
    confirm().click();
    await app.fixture.whenStable();
    app.fixture.detectChanges();
  };
  return { ...app, api: TestBed.inject(BookingApi), live, confirm, press };
}

describe('F-RATE-04 the wait after E_RATE_LIMIT, booking review', () => {
  beforeEach(() => resetBrowserState());

  it('T-RATE-010: the wait is shown in a message, the button is disabled and the message is announced', async () => {
    const { el, api, press, confirm, live } = await openReview();
    vi.spyOn(api, 'createBooking').mockReturnValue(limited(20));
    await press();
    expect(text(el.querySelector('.problem-box'))).toContain('Please wait 20 seconds');
    expect(confirm().disabled).toBe(true);
    expect(await live()).toContain('Please wait 20 seconds');
  });

  it('T-RATE-011: the button is enabled again after the wait and the message goes away', async () => {
    const { el, api, press, confirm, live, fixture } = await openReview();
    vi.spyOn(api, 'createBooking').mockReturnValue(limited(1));
    await press();
    expect(text(el.querySelector('.problem-box'))).toContain('Please wait 1 second');
    expect(confirm().disabled).toBe(true);
    await wait(1200);
    fixture.detectChanges();
    expect(confirm().disabled).toBe(false);
    expect(el.querySelector('.problem-box')).toBeNull();
    expect(await live()).toContain('You can try again now');
  });

  it('T-RATE-012: nothing is sent while waiting, and nothing is sent by itself when the wait ends', async () => {
    const { api, press, confirm, fixture } = await openReview();
    const create = vi.spyOn(api, 'createBooking').mockReturnValue(limited(1));
    await press();
    confirm().click();
    confirm().click();
    expect(create).toHaveBeenCalledTimes(1);
    await wait(1200);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(create).toHaveBeenCalledTimes(1);
    expect(confirm().disabled).toBe(false);
  });
});

describe('F-RATE-04 the wait after E_RATE_LIMIT, manage page', () => {
  beforeEach(() => resetBrowserState());

  it('T-RATE-010: a limited lookup shows the wait and disables Find my booking until it has passed', async () => {
    const app = await openApp('/manage');
    const api = TestBed.inject(BookingApi);
    const lookup = vi.spyOn(api, 'lookupBooking').mockReturnValue(limited(1));
    typeInto(app.el.querySelector<HTMLInputElement>('#manage-reference')!, 'KC-AAAAAAAA');
    typeInto(app.el.querySelector<HTMLInputElement>('#manage-email')!, 'mei.tan@example.com');
    const find = () => byText<HTMLButtonElement>(app.el, 'button', 'Find my booking');
    find().click();
    await app.fixture.whenStable();
    app.fixture.detectChanges();
    expect(text(app.el.querySelector('main'))).toContain('Please wait 1 second');
    expect(find().disabled).toBe(true);
    find().click();
    expect(lookup).toHaveBeenCalledTimes(1);
    await wait(1200);
    app.fixture.detectChanges();
    expect(find().disabled).toBe(false);
    expect(lookup).toHaveBeenCalledTimes(1);
  });
});
