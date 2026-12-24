import { TestBed } from '@angular/core/testing';
import { byText, corpus, wait } from '../../../testing/booking-flow';
import { readExample } from '../../../testing/contract';
import { allCss, mediaBlocks, readSrc } from '../../../testing/files';
import { openApp, resetBrowserState } from '../../../testing/harness';
import { DEMO_MODE } from '../../core/demo-mode';
import { BookingApi } from '../../core/api/booking-api';
import { Booking } from '../../core/api/generated';
import { formatSession, priceText } from '../../core/format';
import { BookingStore } from './booking-store';

// F-BOOK-10 (step 4), NF-DM-08 (print is light) and NF-SEC-17 (corpus in the confirmation).
const created = readExample('bookings.create').response.body as Booking;
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

async function openConfirmation(booking: Booking = created) {
  const app = await openApp('/classes');
  TestBed.inject(BookingStore).complete(booking);
  await app.router.navigateByUrl('/book/confirmation');
  await app.fixture.whenStable();
  return { ...app, store: TestBed.inject(BookingStore) };
}

describe('F-BOOK-10 step 4 confirmation', () => {
  beforeEach(() => resetBrowserState());

  it('T-BOOK-049: the page shows the reference, the frozen class title, the people, the time and the SGD total', async () => {
    const { el } = await openConfirmation();
    const page = text(el.querySelector('main'));
    expect(page).toContain('KC-7QX4M2PD');
    expect(page).toContain('Wheel throwing basics');
    expect(page).toContain('2 people');
    expect(page).toContain(formatSession(created.session.starts_at));
    expect(page).toContain(priceText('SGD', '153.00'));
    expect(page).toContain('SAMPLE10');
    expect(page).toContain('No payment was taken');
  });

  it('T-BOOK-049: the converted estimate from the snapshot is shown and marked as an estimate', async () => {
    const { el } = await openConfirmation();
    const page = text(el.querySelector('main'));
    expect(page).toContain(priceText('USD', '113.22'));
    expect(page).toContain('Estimate');
    expect(page).toContain('Rates are set by the studio and are for guidance only. The studio charges SGD.');
    expect(page).not.toContain('SAMPLE RATES');
    const plain = { ...created, price_snapshot: { ...created.price_snapshot, display_currency: null, rate: null, rate_as_of: null, converted_total: null, rate_is_sample: null } };
    TestBed.resetTestingModule();
    resetBrowserState();
    const again = await openConfirmation(plain);
    expect(text(again.el.querySelector('main'))).not.toContain('Estimate');
  });

  it('T-BOOK-050: "Add to calendar" downloads a file named after the reference with the .ics extension', async () => {
    const { el, fixture } = await openConfirmation();
    const blobs: Blob[] = [];
    const urls = URL as unknown as { createObjectURL: (b: Blob) => string; revokeObjectURL: (u: string) => void };
    const originalCreate = urls.createObjectURL;
    const originalRevoke = urls.revokeObjectURL;
    urls.createObjectURL = (b: Blob) => (blobs.push(b), 'blob:test');
    urls.revokeObjectURL = () => undefined;
    const downloads: string[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      downloads.push(this.download);
    });
    try {
      byText<HTMLButtonElement>(el, 'button', 'Add to calendar').click();
      await fixture.whenStable();
      expect(downloads).toEqual(['KC-7QX4M2PD.ics']);
      expect(blobs.length).toBe(1);
      expect(blobs[0].type).toContain('text/calendar');
      const body = await blobs[0].text();
      expect(body.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
      expect(body).toContain('Wheel throwing basics');
    } finally {
      click.mockRestore();
      urls.createObjectURL = originalCreate;
      urls.revokeObjectURL = originalRevoke;
    }
  });

  it('T-BOOK-051: the page shows the frozen total and asks the API for no price', async () => {
    const frozen = { ...created, price_snapshot: { ...created.price_snapshot, total: '99.00', unit_price: '60.00', discount_code: null, discount_amount: '0.00', subtotal: '120.00' } };
    TestBed.resetTestingModule();
    resetBrowserState();
    const app = await openApp('/classes');
    const api = TestBed.inject(BookingApi);
    const quote = vi.spyOn(api, 'quote');
    const classes = vi.spyOn(api, 'getClass');
    TestBed.inject(BookingStore).complete(frozen);
    await app.router.navigateByUrl('/book/confirmation');
    await app.fixture.whenStable();
    expect(text(app.el.querySelector('main'))).toContain(priceText('SGD', '99.00'));
    expect(quote).not.toHaveBeenCalled();
    expect(classes).not.toHaveBeenCalled();
  });

  it('T-BOOK-052: focus moves to the h1 and the live region holds the reference', async () => {
    const { el } = await openConfirmation();
    await wait(250);
    expect(document.activeElement).toBe(el.querySelector('main h1'));
    const live = el.querySelector('[aria-live="polite"]');
    expect(text(live)).toContain('KC-7QX4M2PD');
  });

  it('T-BOOK-053: the print rules hide the header and the buttons, and print is one page', async () => {
    const css = allCss();
    const print = mediaBlocks(css, /print/);
    expect(print).toMatch(/\.site-header[^{]*\{[^}]*display:\s*none/);
    expect(print).toMatch(/\.site-footer[^{]*\{[^}]*display:\s*none/);
    expect(print).toMatch(/\.no-print[^{]*\{[^}]*display:\s*none/);
    expect(print).toMatch(/break-inside:\s*avoid/);
    const { el } = await openConfirmation();
    expect(el.querySelector('main .confirmation')).not.toBeNull();
    expect(el.querySelector('main .no-print button')).not.toBeNull();
    expect(text(el.querySelector('main'))).toContain('No payment was taken.');
    expect(text(el.querySelector('main'))).not.toMatch(/demo/i);
  });

  it('T-UX-013: the payment line never says pay at the studio, and the storage line shows only when the site runs without the server', async () => {
    const without = await openConfirmation();
    expect(text(without.el.querySelector('main'))).not.toMatch(/pay at the studio|kept in this browser/i);
    TestBed.resetTestingModule();
    resetBrowserState();
    const app = await openApp('/classes', [{ provide: DEMO_MODE, useValue: true }]);
    TestBed.inject(BookingStore).complete(created);
    await app.router.navigateByUrl('/book/confirmation');
    await app.fixture.whenStable();
    const page = text(app.el.querySelector('main'));
    expect(page).toContain('No payment was taken.');
    expect(page).toContain('Your booking is kept in this browser.');
    expect(page).not.toMatch(/pay at the studio|demo/i);
  });

  it('T-BOOK-053: the page is not there when no booking was made', async () => {
    const { router, fixture } = await openApp('/book/confirmation');
    await fixture.whenStable();
    expect(router.url.split('?')[0]).toBe('/book/time');
  });
});

describe('NF-DM-08 print is always light', () => {
  beforeEach(() => resetBrowserState());

  it('T-DM-017: the print rules use the light token values whatever the theme', () => {
    const tokens = readSrc('styles', 'tokens.css').replace(/\/\*[\s\S]*?\*\//g, '');
    const lightBlock = /:root,\s*\[data-theme="light"\]\s*\{([^}]*)\}/.exec(tokens)![1];
    const light = Array.from(lightBlock.matchAll(/(--c-[a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})/g)).map((m) => [m[1], m[2]]);
    expect(light.length).toBeGreaterThanOrEqual(14);
    const print = mediaBlocks(tokens, /print/);
    expect(print).not.toBe('');
    for (const [name, value] of light) expect(print).toContain(`${name}: ${value}`);
    expect(print).toContain('color-scheme: light');
    // The print rules must beat both the dark theme block and the "System" block.
    expect(print).toContain('[data-theme="dark"]');
    expect(print).toContain(':root:not(');
  });
});

describe('NF-SEC-17 the corpus in the confirmation', () => {
  beforeEach(() => resetBrowserState());

  it.each(corpus().map((e) => [e.id, e.value]))('T-SEC-048: corpus %s is text in the confirmation', async (_id, value) => {
    const { el } = await openConfirmation({ ...created, name: value, email: value });
    const main = el.querySelector('main')!;
    const shown = Array.from(main.querySelectorAll('.review-value')).map((e) => e.textContent);
    expect(shown).toContain(value);
    expect(main.querySelector('script, img, iframe, object, embed, svg:not(.status-icon)')).toBeNull();
    expect(main.querySelectorAll('[onerror], [onload], [onmouseover], [onclick]').length).toBe(0);
    expect((window as unknown as Record<string, unknown>)['__pwned']).toBeUndefined();
  });
});
