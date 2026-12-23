import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import {
  APPLY_EXAMPLES, FIXED_NOW, PRICE_CHANGED_EXAMPLES, QUOTE_EXAMPLES, RATES_EXAMPLES, readExample, shapeDifferences,
} from '../../../testing/contract';
import { ApiError } from './api-error';
import { ApplyCodeRequest, QuoteRequest } from './generated';
import { BookingApi } from './booking-api';
import { DEMO_OPTIONS, DemoBookingApi } from './demo-booking-api';
import { HttpBookingApi } from './http-booking-api';

// F-PRICE-02, 05, 06, 07: both implementations of BookingApi answer the examples of contracts/ (T-PRICE-009, 024, 028, 033).
type Call = (api: BookingApi) => Promise<unknown>;

function callFor(request: { method: string; path: string; body?: unknown }): Call {
  if (request.path === '/api/v1/quotes/') return (api) => firstValueFrom(api.quote(request.body as QuoteRequest));
  if (request.path === '/api/v1/discounts/apply/') return (api) => firstValueFrom(api.applyCode(request.body as ApplyCodeRequest));
  if (request.path === '/api/v1/exchange-rates/') return (api) => firstValueFrom(api.listExchangeRates());
  throw new Error(`no BookingApi method for ${request.path}`);
}

async function failureOf(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    return error as ApiError;
  }
  throw new Error('the call did not fail');
}

function demoApi(): BookingApi {
  TestBed.configureTestingModule({ providers: [{ provide: DEMO_OPTIONS, useValue: { now: () => FIXED_NOW } }, DemoBookingApi] });
  return TestBed.inject(DemoBookingApi);
}

function httpApi() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), HttpBookingApi] });
  return { api: TestBed.inject(HttpBookingApi) as BookingApi, http: TestBed.inject(HttpTestingController) };
}

async function httpAnswers(name: string): Promise<void> {
  const { request, response } = readExample(name);
  const { api, http } = httpApi();
  const result = callFor(request)(api);
  const sent = http.expectOne(request.path);
  expect(sent.request.method).toBe(request.method);
  expect(sent.request.body).toEqual(request.body ?? null);
  sent.flush(response.body as never, { status: response.status, statusText: 'x', headers: response.headers });
  if (response.status < 300) {
    expect(await result).toEqual(response.body);
  } else {
    const error = await failureOf(result);
    expect(error.code).toBe((response.body as { code: string }).code);
    expect(error.status).toBe(response.status);
    expect(error.quote).toEqual((response.body as { quote?: unknown }).quote ?? null);
  }
  http.verify();
}

async function demoAnswers(name: string): Promise<void> {
  const { request, response } = readExample(name);
  const api = demoApi();
  if (response.status < 300) {
    expect(shapeDifferences(response.body, await callFor(request)(api))).toEqual([]);
    return;
  }
  // The demo has one class price, so the stale total is made by changing the total the client "saw".
  const stale = name === 'quotes.price-changed' ? { ...(request.body as object), shown_total: '160.00' } : request.body;
  const error = await failureOf(callFor({ ...request, body: stale })(api));
  expect(error.code).toBe((response.body as { code: string }).code);
  expect(error.status).toBe(response.status);
  expect(error.errors.map((e) => e.field)).toEqual(((response.body as { errors?: { field: string }[] }).errors ?? []).map((e) => e.field));
  // The demo's class price is 85.00, not the 90.00 of the example, so only the shape of the new quote is compared.
  if (name === 'quotes.price-changed') expect(Object.keys(error.quote ?? {}).sort()).toEqual(Object.keys((response.body as { quote: object }).quote).sort());
  else expect(error.quote).toBeNull();
}

describe('F-PRICE shared contract of HttpBookingApi and DemoBookingApi', () => {
  beforeEach(() => localStorage.clear());

  it.each(QUOTE_EXAMPLES)('T-PRICE-009: HttpBookingApi answers the example %s', httpAnswers);
  it.each(QUOTE_EXAMPLES)('T-PRICE-009: DemoBookingApi answers the example %s', demoAnswers);
  it.each(APPLY_EXAMPLES)('T-PRICE-024: HttpBookingApi answers the example %s', httpAnswers);
  it.each(APPLY_EXAMPLES)('T-PRICE-024: DemoBookingApi answers the example %s', demoAnswers);
  it.each(RATES_EXAMPLES)('T-PRICE-028: HttpBookingApi answers the example %s', httpAnswers);
  it.each(RATES_EXAMPLES)('T-PRICE-028: DemoBookingApi answers the example %s', demoAnswers);
  it.each(PRICE_CHANGED_EXAMPLES)('T-PRICE-033: HttpBookingApi answers the example %s', httpAnswers);
  it.each(PRICE_CHANGED_EXAMPLES)('T-PRICE-033: DemoBookingApi answers the example %s', demoAnswers);

  it('T-PRICE-009: every example of the pricing endpoints is run on both implementations', () => {
    const names = [...QUOTE_EXAMPLES, ...APPLY_EXAMPLES, ...RATES_EXAMPLES, ...PRICE_CHANGED_EXAMPLES];
    expect(names.length).toBe(7);
    for (const name of names) expect(() => callFor(readExample(name).request)).not.toThrow();
  });

  it('T-PRICE-009: a quote answer that breaks the shape is E_BAD_RESPONSE', async () => {
    const bad = structuredClone(readExample('quotes.ok').response.body) as Record<string, unknown>;
    bad['total'] = 170;
    const { api, http } = httpApi();
    const result = failureOf(callFor({ method: 'POST', path: '/api/v1/quotes/', body: readExample('quotes.ok').request.body })(api));
    http.expectOne('/api/v1/quotes/').flush(bad);
    expect((await result).code).toBe('E_BAD_RESPONSE');
  });

  it('T-PRICE-033: a price-changed answer without its new quote is E_BAD_RESPONSE', async () => {
    const { response } = readExample('quotes.price-changed');
    const bad = structuredClone(response.body) as Record<string, unknown>;
    delete bad['quote'];
    const { api, http } = httpApi();
    const result = failureOf(callFor(readExample('quotes.price-changed').request)(api));
    http.expectOne('/api/v1/quotes/').flush(bad, { status: 409, statusText: 'x', headers: response.headers });
    expect((await result).code).toBe('E_BAD_RESPONSE');
  });

  it('T-PRICE-028: a rates answer with a rate that is not a decimal string is E_BAD_RESPONSE', async () => {
    const bad = structuredClone(readExample('exchange-rates.list').response.body) as { results: Record<string, unknown>[] };
    bad.results[1]['rate'] = 0.74;
    const { api, http } = httpApi();
    const result = failureOf(firstValueFrom(api.listExchangeRates()));
    http.expectOne('/api/v1/exchange-rates/').flush(bad);
    expect((await result).code).toBe('E_BAD_RESPONSE');
  });
});
