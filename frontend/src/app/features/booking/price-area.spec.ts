import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, throwError } from 'rxjs';
import { ApiError } from '../../core/api/api-error';
import { BookingApi } from '../../core/api/booking-api';
import { DEMO_OPTIONS, DemoBookingApi } from '../../core/api/demo-booking-api';
import { ApplyCodeRequest, Quote, QuoteRequest } from '../../core/api/generated';
import { CurrencyService } from '../../core/currency.service';
import { MINOR_UNITS } from '../../core/format';
import { LiveRegionService } from '../../core/live-region.service';
import { STORAGE_KEYS } from '../../core/storage';
import { PriceArea } from './price-area';
import { FIXED_NOW } from '../../../testing/contract';
import { resetBrowserState } from '../../../testing/harness';

// F-PRICE-08 (currency selector, Intl formatting, estimate) and F-PRICE-09 ("Have a code?", breakdown table).
class RecordingApi extends DemoBookingApi {
  static quotes: QuoteRequest[] = [];
  static failing = false;
  override quote(request: QuoteRequest): Observable<Quote> {
    RecordingApi.quotes.push({ ...request });
    return RecordingApi.failing ? throwError(() => new ApiError('E_NETWORK')) : super.quote(request);
  }
  override applyCode(request: ApplyCodeRequest): Observable<Quote> {
    return RecordingApi.failing ? throwError(() => new ApiError('E_NETWORK')) : super.applyCode(request);
  }
}

async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 10; j++) await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
  }
}

async function mount(participants = 2, classSlug = 'wheel-throwing-basics') {
  TestBed.configureTestingModule({ providers: [{ provide: DEMO_OPTIONS, useValue: { now: () => FIXED_NOW } }, { provide: BookingApi, useClass: RecordingApi }] });
  const fixture = TestBed.createComponent(PriceArea);
  fixture.componentRef.setInput('classSlug', classSlug);
  fixture.componentRef.setInput('participants', participants);
  fixture.detectChanges();
  await settle(fixture);
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const button = (el: HTMLElement, name: string) => Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent!.trim() === name)!;
const cells = (el: HTMLElement) => Array.from(el.querySelectorAll('table tbody td')).map((c) => c.textContent!.trim());
const click = (target: HTMLElement) => target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
const choose = (control: HTMLSelectElement, value: string) => {
  control.value = value;
  control.dispatchEvent(new Event('change', { bubbles: true }));
};
const type = (input: HTMLInputElement, value: string) => {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
};
const currencySelect = (el: HTMLElement) => el.querySelector<HTMLSelectElement>('select')!;

beforeEach(() => {
  resetBrowserState();
  RecordingApi.quotes = [];
  RecordingApi.failing = false;
});

describe('F-PRICE-08 currency selector, Intl formatting, minor units, estimate wording', () => {
  it('T-PRICE-034: a display currency shows the estimate with the rate, its date and the word estimate', async () => {
    const { el, fixture } = await mount();
    choose(currencySelect(el), 'USD');
    await settle(fixture);
    const line = el.querySelector('.price-estimate')!.textContent!;
    expect(line).toContain('USD 125.80');
    expect(line).toContain('0.7400');
    expect(line).toContain('1 January 2027');
    expect(line.toLowerCase()).toContain('estimate');
    expect(line).toContain('Rates are set by the studio and are for guidance only. The studio charges SGD.');
    expect(line).not.toContain('SAMPLE RATES');
    expect(line).not.toMatch(/demo|not real/i);
    expect(RecordingApi.quotes.at(-1)?.display_currency).toBe('USD');
  });

  it('T-PRICE-034: with SGD no estimate is shown and no display currency is asked for', async () => {
    const { el } = await mount();
    expect(el.querySelector('.price-estimate')).toBeNull();
    expect(RecordingApi.quotes.every((q) => q.display_currency === undefined)).toBe(true);
    expect(Array.from(currencySelect(el).options).map((o) => o.value)).toEqual(['SGD', 'USD', 'EUR', 'GBP', 'JPY']);
    expect(el.querySelector('label[for="price-currency"]')?.textContent?.trim()).toBe('Show prices in');
  });

  it('T-PRICE-035: JPY has no decimal digits and the minor units agree with Intl', async () => {
    for (const [currency, digits] of Object.entries(MINOR_UNITS)) {
      expect(new Intl.NumberFormat('en-SG', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits).toBe(digits);
    }
    const { el, fixture } = await mount();
    choose(currencySelect(el), 'JPY');
    await settle(fixture);
    const line = el.querySelector('.price-estimate')!.textContent!;
    expect(line).toContain('JPY 18,700');
    expect(line).not.toMatch(/JPY 18,700\./);
    expect(cells(el).join(' ')).toContain('170.00');
  });

  it('T-PRICE-036: the choice is saved in kc.currency', async () => {
    const { el, fixture } = await mount();
    choose(currencySelect(el), 'EUR');
    await settle(fixture);
    expect(localStorage.getItem(STORAGE_KEYS.currency)).toBe('EUR');
    expect(TestBed.inject(CurrencyService).choice()).toBe('EUR');
  });

  it('T-PRICE-036: a saved choice is shown when the page opens', async () => {
    localStorage.setItem(STORAGE_KEYS.currency, 'GBP');
    const { el } = await mount();
    expect(currencySelect(el).value).toBe('GBP');
    expect(el.querySelector('.price-estimate')!.textContent).toContain('GBP 98.60');
  });

  it('T-PRICE-037: a tampered stored value is ignored', async () => {
    localStorage.setItem(STORAGE_KEYS.currency, 'XXX');
    const { el } = await mount();
    expect(TestBed.inject(CurrencyService).choice()).toBe('SGD');
    expect(currencySelect(el).value).toBe('SGD');
    expect(el.querySelector('.price-estimate')).toBeNull();
  });

  it('T-PRICE-037: a value that is not one of the five codes is refused when set', async () => {
    await mount();
    const service = TestBed.inject(CurrencyService);
    service.set('USD');
    service.set('<script>');
    service.set('usd');
    expect(service.choice()).toBe('USD');
    expect(localStorage.getItem(STORAGE_KEYS.currency)).toBe('USD');
    service.reset();
    expect(service.choice()).toBe('SGD');
    expect(localStorage.getItem(STORAGE_KEYS.currency)).toBeNull();
  });

  it('T-PRICE-038: the amount handed on for a booking is the SGD total, never the converted one', async () => {
    const { fixture, el } = await mount();
    const sent: (Quote | null)[] = [];
    fixture.componentInstance.quoted.subscribe((q) => sent.push(q));
    choose(currencySelect(el), 'USD');
    await settle(fixture);
    const last = sent.at(-1)!;
    expect([last.total, last.currency]).toEqual(['170.00', 'SGD']);
    expect(last.display?.converted_total).toBe('125.80');
    expect(JSON.stringify(RecordingApi.quotes)).not.toContain('125.80');
  });
});

describe('F-PRICE-09 "Have a code?" field and breakdown table', () => {
  it('T-PRICE-039: the breakdown is a table with headers for every column', async () => {
    const { el } = await mount();
    const table = el.querySelector('table')!;
    expect(table.querySelector('caption')?.textContent?.trim()).toBe('Price breakdown');
    const heads = Array.from(table.querySelectorAll('thead th'));
    expect(heads.map((h) => h.textContent!.trim())).toEqual(['Price per person (SGD)', 'People', 'Subtotal (SGD)', 'Discount (SGD)', 'Total (SGD)']);
    expect(heads.every((h) => h.getAttribute('scope') === 'col')).toBe(true);
    expect(cells(el)).toEqual(['85.00', '2', '170.00', '0.00', '170.00']);
    expect(el.textContent).toContain('No payment is taken. This is the amount the studio would charge.');
  });

  it('T-PRICE-039: when the backend is unreachable the price area shows an error with Retry and no figure', async () => {
    RecordingApi.failing = true;
    const { el, fixture } = await mount();
    expect(el.querySelector('table')).toBeNull();
    expect(el.textContent).toContain('We could not reach the studio system');
    RecordingApi.failing = false;
    click(button(el, 'Retry'));
    await settle(fixture);
    expect(cells(el)).toEqual(['85.00', '2', '170.00', '0.00', '170.00']);
  });

  it('T-PRICE-039: the table follows the number of participants', async () => {
    const { el, fixture } = await mount();
    fixture.componentRef.setInput('participants', 3);
    await settle(fixture);
    expect(cells(el)).toEqual(['85.00', '3', '255.00', '0.00', '255.00']);
  });

  it('T-PRICE-040: apply a code shows the discount and announces the new total', async () => {
    vi.useRealTimers();
    const { el, fixture } = await mount();
    click(button(el, 'Have a code?'));
    fixture.detectChanges();
    const input = el.querySelector<HTMLInputElement>('input#price-code')!;
    expect(el.querySelector('label[for="price-code"]')?.textContent?.trim()).toBe('Discount code');
    type(input, '  sample10 ');
    click(button(el, 'Apply'));
    await settle(fixture);
    expect(cells(el)).toEqual(['85.00', '2', '170.00', '-17.00', '153.00']);
    expect(RecordingApi.quotes.at(-1)?.discount_code).toBe('SAMPLE10');
    expect(button(el, 'Remove code')).toBeTruthy();
    await vi.waitFor(() => expect(TestBed.inject(LiveRegionService).message()).toBe('Code applied: SAMPLE10. The total is SGD 153.00.'));
  });

  it('T-PRICE-041: remove a code returns the discount to 0.00 and announces it', async () => {
    vi.useRealTimers();
    const { el, fixture } = await mount();
    click(button(el, 'Have a code?'));
    fixture.detectChanges();
    type(el.querySelector<HTMLInputElement>('input#price-code')!, 'SAMPLE10');
    click(button(el, 'Apply'));
    await settle(fixture);
    click(button(el, 'Remove code'));
    await settle(fixture);
    expect(cells(el)).toEqual(['85.00', '2', '170.00', '0.00', '170.00']);
    expect(RecordingApi.quotes.at(-1)?.discount_code).toBeUndefined();
    expect(Array.from(el.querySelectorAll('button')).some((b) => b.textContent!.trim() === 'Remove code')).toBe(false);
    await vi.waitFor(() => expect(TestBed.inject(LiveRegionService).message()).toBe('Code removed. The total is SGD 170.00.'));
  });

  it('T-PRICE-042: an unusable code shows one message that does not say why, linked to the field', async () => {
    vi.useRealTimers();
    const { el, fixture } = await mount();
    click(button(el, 'Have a code?'));
    fixture.detectChanges();
    const input = el.querySelector<HTMLInputElement>('input#price-code')!;
    const messages: string[] = [];
    for (const text of ['NOSUCHCODE', 'SAMPLEGROUP', '<script>alert(1)</script>']) {
      type(input, text);
      click(button(el, 'Apply'));
      await settle(fixture);
      const message = el.querySelector('#price-code-error')!;
      messages.push(message.textContent!.trim());
      expect(input.getAttribute('aria-describedby')).toBe('price-code-error');
      expect(input.getAttribute('aria-invalid')).toBe('true');
    }
    expect(new Set(messages).size).toBe(1);
    expect(messages[0]).toContain('This code can not be used');
    expect(el.textContent).not.toContain('script');
    expect(cells(el)).toEqual(['85.00', '2', '170.00', '0.00', '170.00']);
    await vi.waitFor(() => expect(TestBed.inject(LiveRegionService).message()).toContain('This code can not be used'));
  });

  it('T-PRICE-042: an empty field is asked for before any request', async () => {
    const { el, fixture } = await mount();
    click(button(el, 'Have a code?'));
    fixture.detectChanges();
    const before = RecordingApi.quotes.length;
    click(button(el, 'Apply'));
    await settle(fixture);
    expect(el.querySelector('#price-code-error')?.textContent).toContain('Enter a code');
    expect(RecordingApi.quotes.length).toBe(before);
  });

  it('T-PRICE-043: the section opens with a keyboard and aria-expanded follows', async () => {
    const { el, fixture } = await mount();
    const toggle = button(el, 'Have a code?');
    expect(toggle.tagName).toBe('BUTTON');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('input#price-code')).toBeNull();
    toggle.focus();
    toggle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    click(toggle); // a button turns Enter into a click
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('aria-controls')).toBe('price-code-panel');
    expect(el.querySelector('#price-code-panel input#price-code')).not.toBeNull();
    click(toggle);
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('T-PRICE-043: Enter in the field applies the code', async () => {
    const { el, fixture } = await mount();
    click(button(el, 'Have a code?'));
    fixture.detectChanges();
    const input = el.querySelector<HTMLInputElement>('input#price-code')!;
    type(input, 'SAMPLE5OFF');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await settle(fixture);
    expect(cells(el)[3]).toBe('-5.00');
  });

  it('T-PRICE-040: an applied code that no longer fits the group is dropped and the message is shown', async () => {
    const { el, fixture } = await mount(3);
    click(button(el, 'Have a code?'));
    fixture.detectChanges();
    type(el.querySelector<HTMLInputElement>('input#price-code')!, 'SAMPLEGROUP');
    click(button(el, 'Apply'));
    await settle(fixture);
    expect(cells(el)[3]).toBe('-38.25');
    fixture.componentRef.setInput('participants', 2);
    await settle(fixture);
    expect(cells(el)).toEqual(['85.00', '2', '170.00', '0.00', '170.00']);
    expect(el.querySelector('#price-code-error')?.textContent).toContain('This code can not be used');
  });
});
