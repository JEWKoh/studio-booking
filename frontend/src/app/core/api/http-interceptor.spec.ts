import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { readExample } from '../../../testing/contract';
import { ApiError, SERVER_CODES } from './api-error';
import { HttpBookingApi } from './http-booking-api';
import { HTTP_POLICY, SAFE_RETRIES, resilienceInterceptor } from './http-interceptor';

// NF-FE-02 (timeout, mapped codes, safe-method retries only) and NF-FE-03 (cancel on navigation), features/quality.feature.
@Component({ template: '' })
class Blank {}

const list = readExample('classes.list').response.body as object;
const quoteRequest = { class: 'wheel-throwing-basics', participants: 1 };
const offline = new ProgressEvent('error');

function setUp(policy = { timeoutMs: 200, retryDelayMs: 1 }) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([resilienceInterceptor])),
      provideHttpClientTesting(),
      provideRouter([{ path: 'classes', component: Blank }, { path: 'about', component: Blank }]),
      { provide: HTTP_POLICY, useValue: policy },
      HttpBookingApi,
    ],
  });
  return { api: TestBed.inject(HttpBookingApi), http: TestBed.inject(HttpTestingController), router: TestBed.inject(Router) };
}

const flushTimers = () => new Promise((resolve) => setTimeout(resolve, 10));

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    return error as ApiError;
  }
  throw new Error('no error');
}

describe('NF-FE-02 the HTTP interceptor', () => {
  it('T-FE-002: a GET that fails once with a network error is retried and succeeds', async () => {
    const { api, http } = setUp();
    const result = firstValueFrom(api.listClasses());
    http.expectOne((r) => r.url === '/api/v1/classes/').error(offline);
    await flushTimers();
    http.expectOne((r) => r.url === '/api/v1/classes/').flush(list);
    expect((await result).count).toBe((list as { count: number }).count);
    http.verify();
  });

  it('T-FE-002: a GET is retried a limited number of times, then the error is mapped', async () => {
    const { api, http } = setUp();
    const result = failure(firstValueFrom(api.listClasses()));
    for (let attempt = 0; attempt <= SAFE_RETRIES; attempt++) {
      http.expectOne('/api/v1/classes/').error(offline);
      await flushTimers();
    }
    http.expectNone('/api/v1/classes/');
    expect((await result).code).toBe('E_NETWORK');
    expect(SAFE_RETRIES).toBeGreaterThan(0);
    expect(SAFE_RETRIES).toBeLessThanOrEqual(3);
  });

  it('T-FE-003: a POST that fails with a network error is not retried', async () => {
    const { api, http } = setUp();
    const result = failure(firstValueFrom(api.createBooking({ session: 1, participants: 1, name: 'Mei', email: 'mei@example.com', shown_total: '85.00' }, '3f2b8c1e-5a47-4d9e-8b21-6c0d9a7e4f10')));
    http.expectOne('/api/v1/bookings/').error(offline);
    await flushTimers();
    http.expectNone('/api/v1/bookings/');
    expect((await result).code).toBe('E_NETWORK');
  });

  it('T-FE-003: a quote POST and a manage PATCH are not retried either', async () => {
    const { api, http } = setUp();
    const quote = failure(firstValueFrom(api.quote(quoteRequest)));
    http.expectOne('/api/v1/quotes/').error(offline);
    const patch = failure(firstValueFrom(api.cancelBooking('KC-7Q4M9XA2', 'mei@example.com', 1)));
    http.expectOne('/api/v1/bookings/KC-7Q4M9XA2/').error(offline);
    await flushTimers();
    http.expectNone('/api/v1/quotes/');
    http.expectNone('/api/v1/bookings/KC-7Q4M9XA2/');
    expect((await quote).code).toBe('E_NETWORK');
    expect((await patch).code).toBe('E_NETWORK');
  });

  it('T-FE-003: a 429 on a GET is not retried by itself (F-RATE-04)', async () => {
    const { api, http } = setUp();
    const body = readExample('errors.rate-limit').response.body as object;
    const result = failure(firstValueFrom(api.listClasses()));
    http.expectOne('/api/v1/classes/').flush(body, { status: 429, statusText: 'Too Many Requests', headers: { 'Retry-After': '20' } });
    await flushTimers();
    http.expectNone('/api/v1/classes/');
    expect((await result).code).toBe('E_RATE_LIMIT');
  });

  it('T-FE-004: a request that exceeds the timeout fails with E_TIMEOUT', async () => {
    const { api, http } = setUp({ timeoutMs: 20, retryDelayMs: 1 });
    const result = failure(firstValueFrom(api.quote(quoteRequest)));
    const pending = http.expectOne('/api/v1/quotes/');
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(pending.cancelled).toBe(true);
    expect((await result).code).toBe('E_TIMEOUT');
  });

  it('T-FE-004: the default timeout is set and finite', () => {
    TestBed.configureTestingModule({});
    const policy = TestBed.inject(HTTP_POLICY);
    expect(policy.timeoutMs).toBeGreaterThan(0);
    expect(policy.timeoutMs).toBeLessThanOrEqual(30000);
  });

  it.each(SERVER_CODES.map((c) => [c]))('T-FE-005: a problem body with code %s gives an error that carries that code', async (code) => {
    const { api, http } = setUp();
    const body: Record<string, unknown> = { type: 'about:blank', title: 'x', status: 400, code, detail: 'A safe message.' };
    if (code === 'E_SESSION_FULL') body['alternatives'] = [];
    if (code === 'E_RATE_LIMIT') body['retry_after'] = 5;
    if (code === 'E_PRICE_CHANGED') body['quote'] = readExample('quotes.ok').response.body;
    const result = failure(firstValueFrom(api.quote(quoteRequest)));
    http.expectOne('/api/v1/quotes/').flush(body, { status: 400, statusText: 'Bad' });
    const error = await result;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe(code);
    expect(error.message).toBe('A safe message.');
  });

  it('T-FE-005: an answer without a problem body is E_BAD_RESPONSE and its text never reaches the message', async () => {
    const { api, http } = setUp();
    const result = failure(firstValueFrom(api.quote(quoteRequest)));
    http.expectOne('/api/v1/quotes/').flush('<h1>Bad Gateway</h1>', { status: 502, statusText: 'Bad Gateway' });
    const error = await result;
    expect(error.code).toBe('E_BAD_RESPONSE');
    expect(error.message).not.toContain('Bad Gateway');
  });
});

describe('NF-FE-03 in-flight requests cancelled on navigation', () => {
  it('T-FE-006: a pending class list request is aborted when the visitor goes to another page', async () => {
    const { api, http, router } = setUp();
    await router.navigateByUrl('/classes');
    const seen = { next: 0, error: 0 };
    api.listClasses().subscribe({ next: () => seen.next++, error: () => seen.error++ });
    const pending = http.expectOne('/api/v1/classes/');
    await router.navigateByUrl('/about');
    expect(pending.cancelled).toBe(true);
    expect(seen).toEqual({ next: 0, error: 0 });
  });

  it('T-FE-006: a change of the query string on the same page does not abort the request', async () => {
    const { api, http, router } = setUp();
    await router.navigateByUrl('/classes');
    const result = firstValueFrom(api.listClasses());
    const pending = http.expectOne('/api/v1/classes/');
    await router.navigateByUrl('/classes?q=wheel');
    expect(pending.cancelled).toBe(false);
    pending.flush(list);
    expect((await result).count).toBe((list as { count: number }).count);
  });

  it('T-FE-006: the real build provides the interceptor with HttpClient', async () => {
    const { provideBookingApi } = await import('./api.provider');
    TestBed.configureTestingModule({ providers: [provideBookingApi(), provideHttpClientTesting(), provideRouter([]), { provide: HTTP_POLICY, useValue: { timeoutMs: 20, retryDelayMs: 1 } }] });
    const http = TestBed.inject(HttpClient);
    const result = failure(firstValueFrom(http.get('/api/v1/classes/')));
    TestBed.inject(HttpTestingController).expectOne('/api/v1/classes/');
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect((await result).code).toBe('E_TIMEOUT');
  });
});
