import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError } from 'rxjs';
import { byText, typeInto, wait } from '../../../testing/booking-flow';
import { readExample } from '../../../testing/contract';
import { readSrc } from '../../../testing/files';
import { openApp, resetBrowserState } from '../../../testing/harness';
import { ApiError } from '../../core/api/api-error';
import { BookingApi } from '../../core/api/booking-api';
import { Booking, SessionListItem } from '../../core/api/generated';
import { formatSession, priceText } from '../../core/format';

// F-MAN-05 to F-MAN-08 (the manage page) and NF-A11Y-09. The demo BookingApi is the server here; its rules are tested in demo-booking-manage.spec.ts.
const EMAIL = 'mei.tan@example.com';
const SLUG = 'wheel-throwing-basics';
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
let counter = 0;
const key = () => `3f2b8c1e-5a47-4d9e-8b21-6c0d9a7e4f${String(++counter).padStart(2, '0')}`;

async function setup() {
  const app = await openApp('/manage');
  const api = TestBed.inject(BookingApi);
  const open = (await firstValueFrom(api.listSessions({ class: SLUG, page_size: '100' }))).results.filter((s) => s.seats_left === 6);
  const make = (session: number, participants = 2, email = EMAIL) => firstValueFrom(api.createBooking({ session, participants, name: 'Mei Tan', email }, key()));
  const booking = await make(open[0].id);
  const settle = async () => {
    await app.fixture.whenStable();
    app.fixture.detectChanges();
  };
  const find = async (reference = booking.reference, email = EMAIL) => {
    typeInto(app.el.querySelector<HTMLInputElement>('#manage-reference')!, reference);
    typeInto(app.el.querySelector<HTMLInputElement>('#manage-email')!, email);
    byText<HTMLButtonElement>(app.el, 'button', 'Find my booking').click();
    await settle();
    await settle();
  };
  const press = async (label: string) => {
    byText<HTMLButtonElement>(app.el, 'button', label).click();
    await settle();
    await settle();
  };
  const main = () => text(app.el.querySelector('main'));
  const live = async () => (await wait(150), app.fixture.detectChanges(), text(app.el.querySelector('[aria-live="polite"]')));
  return { ...app, api, open, make, booking, find, press, main, live, settle };
}

/** Fills the session with other visitors, so that nobody else can take a seat there. */
async function fill(s: Awaited<ReturnType<typeof setup>>, session: SessionListItem) {
  await s.make(session.id, 3, 'a.one@example.com');
  await s.make(session.id, 3, 'b.two@example.com');
}

describe('F-MAN-05 manage page lookup', () => {
  beforeEach(() => resetBrowserState());

  it('T-MAN-028: a found booking is shown from its snapshot with its status', async () => {
    const s = await setup();
    expect(s.main()).toContain('Find my booking');
    await s.find();
    expect(s.main()).toContain(s.booking.reference);
    expect(s.main()).toContain('Wheel throwing basics');
    expect(s.main()).toContain(formatSession(s.booking.session.starts_at));
    expect(s.main()).toContain(priceText('SGD', s.booking.price_snapshot.total));
    expect(s.main()).toContain('Confirmed');
    expect(s.el.querySelector('label[for="manage-reference"]')).not.toBeNull();
    expect(s.el.querySelector('label[for="manage-email"]')).not.toBeNull();
  });

  it('T-MAN-029: a wrong e-mail gives one message that names neither field, and the typed values stay', async () => {
    const s = await setup();
    await s.find(s.booking.reference, 'someone.else@example.com');
    const wrong = s.main();
    expect(wrong).toContain('We could not find a booking with those details');
    expect(s.el.querySelector<HTMLInputElement>('#manage-reference')!.value).toBe(s.booking.reference);
    expect(s.el.querySelector<HTMLInputElement>('#manage-email')!.value).toBe('someone.else@example.com');
    await s.find('KC-AAAAAAAA', EMAIL);
    expect(s.main()).toContain('We could not find a booking with those details');
    expect(s.main()).not.toContain(s.booking.reference);
  });

  it('T-MAN-030: the typed reference and e-mail are not stored in the browser', async () => {
    const s = await setup();
    const example = readExample('bookings.get').response.body as Booking;
    vi.spyOn(s.api, 'lookupBooking').mockReturnValue(of(example));
    localStorage.clear();
    await s.find(example.reference, example.email);
    expect(s.main()).toContain(example.reference);
    const stored = Array.from({ length: localStorage.length }, (_, i) => localStorage.getItem(localStorage.key(i)!) ?? '').join('\n') + JSON.stringify(sessionStorage);
    expect(stored).not.toContain(example.reference);
    expect(stored).not.toContain(example.email);
    expect(readSrc('app/features/manage/manage-page.ts')).not.toMatch(/localStorage|sessionStorage|document\.cookie/);
  });

  it('T-MAN-031: the page is noindex', async () => {
    await setup();
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain('noindex');
  });
});

describe('F-MAN-06 cancel dialog and toast', () => {
  beforeEach(() => resetBrowserState());

  it('T-MAN-032: the dialog names the booking and traps focus both ways', async () => {
    const s = await setup();
    await s.find();
    await s.press('Cancel booking');
    const dialog = s.el.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(text(dialog)).toContain(s.booking.reference);
    expect(text(dialog)).toContain('Wheel throwing basics');
    const controls = Array.from(dialog.querySelectorAll<HTMLElement>('button'));
    expect(controls.length).toBeGreaterThanOrEqual(2);
    expect(dialog.contains(document.activeElement)).toBe(true);
    controls[controls.length - 1].focus();
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    controls[controls.length - 1].dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(controls[0]);
    const back = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
    controls[0].dispatchEvent(back);
    expect(document.activeElement).toBe(controls[controls.length - 1]);
  });

  it('T-MAN-033: Escape closes the dialog and focus returns to "Cancel booking"', async () => {
    const s = await setup();
    await s.find();
    await s.press('Cancel booking');
    s.el.querySelector('[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await s.settle();
    await s.settle();
    expect(s.el.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(byText(s.el, 'button', 'Cancel booking'));
    expect(text(s.el.querySelector('main'))).toContain('Confirmed');
  });

  it('T-MAN-034: the toast and its Undo are still there after 60 seconds', async () => {
    const s = await setup();
    await s.find();
    await s.press('Cancel booking');
    await s.press('Yes, cancel booking');
    expect(s.main()).toContain('Cancelled');
    vi.useFakeTimers();
    try {
      vi.advanceTimersByTime(60_000);
      s.fixture.detectChanges();
      expect(byText(s.el, 'button', 'Undo')).toBeTruthy();
      expect(text(s.el.querySelector('.toast'))).toContain(s.booking.reference);
    } finally {
      vi.useRealTimers();
    }
  });

  it('T-MAN-035: Undo confirms the booking again and the live region says so', async () => {
    const s = await setup();
    await s.find();
    await s.press('Cancel booking');
    await s.press('Yes, cancel booking');
    await s.press('Undo');
    expect(s.main()).toContain('Confirmed');
    expect(s.el.querySelector('.toast')).toBeNull();
    expect(await s.live()).toContain(`Booking ${s.booking.reference} is confirmed again`);
    const seen = await firstValueFrom(s.api.lookupBooking(s.booking.reference, EMAIL));
    expect(seen.status).toBe('confirmed');
  });

  it('T-MAN-036: a cancel is announced in the live region', async () => {
    const s = await setup();
    await s.find();
    await s.press('Cancel booking');
    await s.press('Yes, cancel booking');
    expect(await s.live()).toContain(`Booking ${s.booking.reference} was cancelled`);
    expect((await firstValueFrom(s.api.lookupBooking(s.booking.reference, EMAIL))).status).toBe('cancelled');
  });
});

describe('F-MAN-07 restore action', () => {
  beforeEach(() => resetBrowserState());

  async function cancelled() {
    const s = await setup();
    await s.find();
    await s.press('Cancel booking');
    await s.press('Yes, cancel booking');
    return s;
  }

  it('T-MAN-037: "Restore booking" stays after the toast is dismissed', async () => {
    const s = await cancelled();
    await s.press('Dismiss');
    expect(s.el.querySelector('.toast')).toBeNull();
    expect(byText(s.el, 'button', 'Restore booking')).toBeTruthy();
  });

  it('T-MAN-038: when the session has no room the page says so in text and links to book again', async () => {
    const s = await cancelled();
    await s.press('Dismiss');
    await fill(s, s.open[0]);
    await s.find();
    expect(s.main()).toContain('Cancelled');
    expect([...s.el.querySelectorAll('button')].some((b) => text(b) === 'Restore booking')).toBe(false);
    expect(s.main()).toContain('no room');
    const link = byText<HTMLAnchorElement>(s.el, 'a', 'Book again');
    expect(link.getAttribute('href')).toContain(`/book/time?class=${SLUG}`);
  });

  it('T-MAN-039: "Restore booking" confirms the booking and announces it', async () => {
    const s = await cancelled();
    await s.press('Dismiss');
    await s.press('Restore booking');
    expect(s.main()).toContain('Confirmed');
    expect(await s.live()).toContain(`Booking ${s.booking.reference} is confirmed again`);
  });
});

describe('F-MAN-08 change time', () => {
  beforeEach(() => resetBrowserState());

  const choose = async (s: Awaited<ReturnType<typeof setup>>, session: number) => {
    const radio = s.el.querySelector<HTMLInputElement>(`input[type="radio"][value="${session}"]`)!;
    radio.click();
    await s.settle();
  };

  it('T-MAN-040: another session of the class is chosen and the booking shows the new time at the same price', async () => {
    const s = await setup();
    await s.find();
    await s.press('Change time');
    const radios = Array.from(s.el.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    expect(radios.length).toBeGreaterThan(0);
    expect(radios.some((r) => r.value === String(s.booking.session.id))).toBe(false);
    const target = s.open[1];
    await choose(s, target.id);
    await s.press('Confirm new time');
    expect(s.main()).toContain(formatSession(target.starts_at));
    expect(s.main()).toContain(priceText('SGD', s.booking.price_snapshot.total));
    const stored = await firstValueFrom(s.api.lookupBooking(s.booking.reference, EMAIL));
    expect(stored.session.id).toBe(target.id);
  });

  it('T-MAN-041: a version conflict says the booking changed, shows the latest and keeps the choice', async () => {
    const s = await setup();
    await s.find();
    await s.press('Change time');
    await choose(s, s.open[1].id);
    const elsewhere = await firstValueFrom(s.api.changeSession(s.booking.reference, EMAIL, s.booking.version, s.open[2].id));
    await s.press('Confirm new time');
    expect(s.main()).toContain('changed');
    expect(s.main()).toContain(formatSession(elsewhere.session.starts_at));
    expect(s.el.querySelector<HTMLInputElement>(`input[type="radio"][value="${s.open[1].id}"]`)?.checked).toBe(true);
    await s.press('Confirm new time');
    expect(s.main()).toContain(formatSession(s.open[1].starts_at));
  });

  it('T-MAN-042: a session that became full offers alternatives and leaves the booking unchanged', async () => {
    const s = await setup();
    await s.find();
    await s.press('Change time');
    await choose(s, s.open[1].id);
    await fill(s, s.open[1]);
    await s.press('Confirm new time');
    expect(s.main()).toContain('full');
    const radios = Array.from(s.el.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    expect(radios.length).toBeGreaterThan(0);
    expect(radios.some((r) => r.value === String(s.open[1].id))).toBe(false);
    const stored = await firstValueFrom(s.api.lookupBooking(s.booking.reference, EMAIL));
    expect(stored.session.id).toBe(s.booking.session.id);
    expect(stored.version).toBe(s.booking.version);
  });

  it('T-MAN-042: a failure of another kind shows the server text and keeps the booking', async () => {
    const s = await setup();
    await s.find();
    await s.press('Change time');
    await choose(s, s.open[1].id);
    vi.spyOn(s.api, 'changeSession').mockReturnValue(throwError(() => new ApiError('E_SESSION_CLOSED', 409, 'That session has already started.')));
    await s.press('Confirm new time');
    expect(s.main()).toContain('That session has already started.');
  });
});

describe('NF-A11Y-09 no timeouts, no drag-only interaction', () => {
  it('T-A11Y-016: the manage page has no timer, so the Undo has no time limit', () => {
    const source = readSrc('app/features/manage/manage-page.ts');
    expect(source).not.toMatch(/setTimeout|setInterval|timer\(|interval\(|delay\(|debounceTime|timeout\(/);
  });

  it('T-A11Y-017: every action of the manage page is a button, a link or a radio, never a drag', () => {
    const source = readSrc('app/features/manage/manage-page.ts');
    expect(source).not.toMatch(/drag|drop|pointermove|mousemove|touchmove|cdk-drag/i);
  });
});
