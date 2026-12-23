import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { FIXED_NOW, readContract, readExample } from '../../../testing/contract';
import { ApiError } from './api-error';
import { DEMO_SEED } from './demo-seed';
import { DEMO_OPTIONS, DemoBookingApi } from './demo-booking-api';
import { ApplyCodeRequest, Quote, QuoteRequest } from './generated';

// F-PRICE-02 to 07 inside DemoBookingApi: the demo build computes the quote with the same rules as Django (SPEC.md 4.5, 5.6).
type Seed = { classes: Record<string, unknown>[]; discount_codes: Record<string, unknown>[] };
const WHEEL = 'wheel-throwing-basics';
const INVALID = { status: 400, code: 'E_DISCOUNT_INVALID', message: 'This code can not be used.' };

function seedWith(change: (seed: Seed) => void): Seed {
  const seed = JSON.parse(JSON.stringify(DEMO_SEED)) as Seed;
  change(seed);
  return seed;
}

function api(seed?: unknown, now = FIXED_NOW): DemoBookingApi {
  TestBed.resetTestingModule(); // a test may build several demos, each with its own seed
  TestBed.configureTestingModule({ providers: [{ provide: DEMO_OPTIONS, useValue: { now: () => now, seed } }, DemoBookingApi] });
  return TestBed.inject(DemoBookingApi);
}

const quote = (demo: DemoBookingApi, fields: Partial<QuoteRequest> = {}): Promise<Quote> =>
  firstValueFrom(demo.quote({ class: WHEEL, participants: 2, ...fields }));
const apply = (demo: DemoBookingApi, fields: Partial<ApplyCodeRequest> = {}): Promise<Quote> =>
  firstValueFrom(demo.applyCode({ class: WHEEL, participants: 2, code: 'SAMPLE10', ...fields }));

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    return error as ApiError;
  }
  throw new Error('the call did not fail');
}

const priced = (price: string) => seedWith((seed) => (seed.classes[0]['price_per_person'] = price));

describe('F-PRICE DemoBookingApi rules', () => {
  beforeEach(() => localStorage.clear());

  it('T-PRICE-005: a quote for two people', async () => {
    const body = await quote(api());
    expect([body.unit_price, body.subtotal, body.discount_amount, body.total, body.currency, body.class_title]).toEqual(['85.00', '170.00', '0.00', '170.00', 'SGD', 'Wheel throwing basics']);
    expect([body.discount_code, body.display]).toEqual([null, null]);
  });

  it('T-PRICE-006: the quote has an ISO 8601 UTC timestamp from the clock', async () => {
    expect((await quote(api())).quoted_at).toBe('2027-01-04T02:00:00Z');
  });

  it.each([0, 5, '2', 2.5, true, null, -1])('T-PRICE-007: participants %j are refused', async (participants) => {
    const error = await failure(quote(api(), { participants } as never));
    expect([error.status, error.code, error.errors.map((e) => e.field)]).toEqual([400, 'E_VALIDATION', ['participants']]);
  });

  it.each([
    [{ class: 'Not A Slug' }, 'class'],
    [{ shown_total: '170' }, 'shown_total'],
    [{ shown_total: '170.5' }, 'shown_total'],
    [{ shown_total: 170 }, 'shown_total'],
    [{ shown_total: '1234567.00' }, 'shown_total'],
    [{ display_currency: 'XXX' }, 'display_currency'],
    [{ display_currency: 'usd' }, 'display_currency'],
    [{ surprise: 1 }, 'surprise'],
  ])('T-PRICE-007: the fields %j are refused and named', async (fields, field) => {
    const error = await failure(quote(api(), fields as never));
    expect([error.status, error.code, error.errors.map((e) => e.field)]).toEqual([400, 'E_VALIDATION', [field]]);
  });

  it('T-PRICE-007: an unknown class is E_NOT_FOUND', async () => {
    const error = await failure(quote(api(), { class: 'no-such-class' }));
    expect([error.status, error.code]).toEqual([404, 'E_NOT_FOUND']);
  });

  it('T-PRICE-008: a quote, an apply and the rates write nothing to the browser', async () => {
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const demo = api();
    await quote(demo, { discount_code: 'sample10', display_currency: 'USD', shown_total: '153.00' });
    await apply(demo);
    await firstValueFrom(demo.listExchangeRates());
    expect(write).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
    vi.restoreAllMocks();
  });

  it('T-PRICE-010: half rounds up', async () => {
    const body = await quote(api(priced('27.45')), { participants: 1, discount_code: 'SAMPLE10' });
    expect(body.discount_amount).toBe('2.75'); // 27.45 x 10 / 100 = 2.745
  });

  it('T-PRICE-011: the discount is rounded before the total and the conversion last', async () => {
    const body = await quote(api(priced('27.45')), { participants: 1, discount_code: 'SAMPLE10', display_currency: 'USD' });
    expect([body.subtotal, body.discount_amount, body.total, body.display?.converted_total]).toEqual(['27.45', '2.75', '24.70', '18.28']);
    const group = await quote(api(), { participants: 3, discount_code: 'SAMPLEGROUP', display_currency: 'USD' });
    expect([group.discount_amount, group.total, group.display?.converted_total]).toEqual(['38.25', '216.75', '160.40']);
  });

  it('T-PRICE-012: JPY has no decimals', async () => {
    const body = await quote(api(priced('11.25')), { participants: 1, display_currency: 'JPY' });
    expect([body.total, body.display?.converted_total, body.display?.rate]).toEqual(['11.25', '1238', '110.0000']);
  });

  it('T-PRICE-013: the money code of the demo uses no float function', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/app/core/api/demo-pricing.ts'), 'utf8');
    for (const word of ['parseFloat', 'toFixed', 'Math.round', 'Math.floor', 'Math.ceil']) expect(source).not.toContain(word);
  });

  it('T-PRICE-015: a percentage discount', async () => {
    const body = await quote(api(), { discount_code: 'SAMPLE10' });
    expect([body.discount_code, body.discount_amount, body.total]).toEqual(['SAMPLE10', '17.00', '153.00']);
  });

  it('T-PRICE-016: a fixed discount is capped at the subtotal', async () => {
    const seed = seedWith((s) => Object.assign(s.discount_codes[1], { value: '500.00' }));
    const body = await quote(api(seed), { participants: 1, discount_code: 'SAMPLE5OFF' });
    expect([body.subtotal, body.discount_amount, body.total]).toEqual(['85.00', '85.00', '0.00']);
    expect((await quote(api(), { discount_code: 'SAMPLE5OFF' })).total).toBe('165.00');
  });

  it('T-PRICE-017: the group code needs three participants', async () => {
    for (const participants of [1, 2]) expect((await failure(quote(api(), { participants, discount_code: 'SAMPLEGROUP' }))).code).toBe('E_DISCOUNT_INVALID');
    expect((await quote(api(), { participants: 3, discount_code: 'SAMPLEGROUP' })).total).toBe('216.75');
  });

  it('T-PRICE-018: a code outside its dates, inactive or for another class is not applicable', async () => {
    const expired = seedWith((s) => Object.assign(s.discount_codes[0], { valid_until: '2026-12-31T23:59:59Z' }));
    const future = seedWith((s) => Object.assign(s.discount_codes[0], { valid_from: '2027-06-01T00:00:00Z' }));
    for (const seed of [expired, future]) expect((await failure(quote(api(seed), { discount_code: 'SAMPLE10' }))).code).toBe('E_DISCOUNT_INVALID');
    const other = seedWith((s) => Object.assign(s.discount_codes[0], { class_slug: 'hand-building-bowls' }));
    expect((await failure(quote(api(other), { discount_code: 'SAMPLE10' }))).code).toBe('E_DISCOUNT_INVALID');
    expect((await quote(api(other), { class: 'hand-building-bowls', discount_code: 'SAMPLE10' })).discount_code).toBe('SAMPLE10');
  });

  it('T-PRICE-020: a code is trimmed and read in any case', async () => {
    const body = await apply(api(), { code: '  sample10 ' });
    expect([body.discount_code, body.discount_amount, body.total, body.display]).toEqual(['SAMPLE10', '17.00', '153.00', null]);
  });

  it('T-PRICE-020: apply names a missing code and the other bad fields', async () => {
    const missing = await failure(firstValueFrom(api().applyCode({ class: WHEEL, participants: 2 } as never)));
    expect(missing.errors.map((e) => e.field)).toEqual(['code']);
    const extra = await failure(firstValueFrom(api().applyCode({ class: WHEEL, participants: 2, code: 'SAMPLE10', shown_total: '1.00' } as never)));
    expect(extra.errors.map((e) => e.field)).toEqual(['shown_total']);
  });

  it('T-PRICE-021: every failure looks the same', async () => {
    const answers = [];
    for (const code of ['NOSUCHCODE', 'SAMPLEGROUP', 'bad code!', '', '   ', 12345, ['SAMPLE10'], { a: 1 }]) {
      const error = await failure(apply(api(), { code: code as never }));
      answers.push({ status: error.status, code: error.code, message: error.message });
      expect(error.errors).toEqual([]);
    }
    expect(answers.every((a) => JSON.stringify(a) === JSON.stringify(INVALID))).toBe(true);
  });

  it('T-PRICE-022: the hostile corpus is refused the same way and never echoed', async () => {
    const entries = (readContract('hostile-inputs.json') as { entries: { value?: string; generate?: { repeat: string; times: number } }[] }).entries;
    for (const entry of entries) {
      const value = entry.generate ? entry.generate.repeat.repeat(entry.generate.times) : (entry.value as string);
      const error = await failure(apply(api(), { code: value }));
      expect({ status: error.status, code: error.code, message: error.message }).toEqual(INVALID);
      expect(JSON.stringify(error)).not.toContain(value.length > 3 ? value : '\u0000');
    }
  });

  it('T-PRICE-023: a long code is refused the same way', async () => {
    for (const length of [33, 500, 10000]) expect((await failure(apply(api(), { code: 'A'.repeat(length) }))).code).toBe('E_DISCOUNT_INVALID');
  });

  it('T-PRICE-025: the rates are the sample rates with dates', async () => {
    const body = await firstValueFrom(api().listExchangeRates());
    expect(body).toEqual(readExample('exchange-rates.list').response.body);
    expect(body.results.every((r) => r.is_sample && r.as_of === '2027-01-01')).toBe(true);
  });

  it('T-PRICE-026: the label says SAMPLE RATES', async () => {
    expect((await firstValueFrom(api().listExchangeRates())).label).toContain('SAMPLE RATES');
  });

  it('T-PRICE-027: only the five currencies, and a quote in each', async () => {
    const body = await firstValueFrom(api().listExchangeRates());
    expect(body.results.map((r) => r.currency)).toEqual(['SGD', 'USD', 'EUR', 'GBP', 'JPY']);
    const converted: Record<string, string> = { SGD: '170.00', USD: '125.80', EUR: '115.60', GBP: '98.60', JPY: '18700' };
    for (const [currency, amount] of Object.entries(converted)) {
      const display = (await quote(api(), { display_currency: currency as never })).display;
      expect([display?.currency, display?.converted_total, display?.is_sample, display?.estimate, display?.rate_as_of]).toEqual([currency, amount, true, true, '2027-01-01']);
    }
  });

  it('T-PRICE-029: a matching total proceeds', async () => {
    expect((await quote(api(), { shown_total: '170.00' })).total).toBe('170.00');
    expect((await quote(api(), { shown_total: '153.00', discount_code: 'SAMPLE10' })).total).toBe('153.00');
    expect((await quote(api(), { shown_total: '0170.00' })).total).toBe('170.00');
  });

  it('T-PRICE-030: a different total is E_PRICE_CHANGED with the new breakdown', async () => {
    const error = await failure(quote(api(), { shown_total: '160.00', display_currency: 'USD' }));
    expect([error.status, error.code, error.message]).toEqual([409, 'E_PRICE_CHANGED', 'The price changed. Please check the new price.']);
    expect([error.quote?.total, error.quote?.display?.converted_total]).toEqual(['170.00', '125.80']);
  });

  it('T-PRICE-031: a code that expired is refused before the total is compared, and without it the total has changed', async () => {
    const expired = seedWith((s) => Object.assign(s.discount_codes[0], { valid_until: '2026-12-31T23:59:59Z' }));
    expect((await failure(quote(api(expired), { shown_total: '153.00', discount_code: 'SAMPLE10' }))).code).toBe('E_DISCOUNT_INVALID');
    const stale = await failure(quote(api(expired), { shown_total: '153.00' }));
    expect([stale.code, stale.quote?.total]).toEqual(['E_PRICE_CHANGED', '170.00']);
  });

  it('T-PRICE-046: the display currency changes no amount', async () => {
    const plain = await quote(api(), { discount_code: 'SAMPLE10' });
    for (const currency of ['SGD', 'USD', 'EUR', 'GBP', 'JPY']) {
      const shown = await quote(api(), { discount_code: 'SAMPLE10', display_currency: currency as never });
      expect([shown.unit_price, shown.subtotal, shown.discount_amount, shown.total]).toEqual([plain.unit_price, plain.subtotal, plain.discount_amount, plain.total]);
    }
    expect((await failure(quote(api(), { shown_total: '125.80' }))).code).toBe('E_PRICE_CHANGED');
  });

  it('T-PRICE-007: a seed whose codes have the wrong shape is E_BAD_RESPONSE', async () => {
    const seed = seedWith((s) => Object.assign(s.discount_codes[0], { value: 10 }));
    expect((await failure(quote(api(seed), { discount_code: 'SAMPLE10' }))).code).toBe('E_BAD_RESPONSE');
  });
});
