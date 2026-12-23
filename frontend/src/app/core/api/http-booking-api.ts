import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, InjectionToken, inject } from '@angular/core';
import { Observable, catchError, defer, map, throwError } from 'rxjs';
import { validateClassDetail, validateClassList, validateExchangeRateList, validateHealth, validateProblem, validateQuote, validateSessionList } from '../validation/validators';
import { ApiError, badResponse } from './api-error';
import { BookingApi, ClassListParams, SessionListParams } from './booking-api';
import { isSlug } from './class-query';
import { REFERENCE, validateAlternatives, validateBooking } from '../validation/booking-validators';
import { AlternativeSession, ApplyCodeRequest, Booking, BookingCreateRequest, ClassDetail, ClassList, ExchangeRateList, Health, PatchedBookingChangeRequestRequest, Quote, QuoteRequest, SessionList } from './generated';

export const API_BASE = new InjectionToken<string>('API_BASE');

/** BookingApi over HTTP to the Django API (the real build). Every body is validated before it is used (NF-SEC-04). */
@Injectable()
export class HttpBookingApi extends BookingApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE, { optional: true }) ?? '/api/v1';

  listClasses(params: ClassListParams = {}): Observable<ClassList> {
    return this.get('/classes/', validateClassList, params);
  }

  getClass(slug: string): Observable<ClassDetail> {
    // A route parameter is checked against its pattern before it is used in a URL (NF-SEC-12).
    if (!isSlug(slug)) return defer(() => throwError(() => new ApiError('E_NOT_FOUND', 404, 'We could not find that.')));
    return this.get(`/classes/${slug}/`, validateClassDetail);
  }

  listSessions(params: SessionListParams = {}): Observable<SessionList> {
    return this.get('/sessions/', validateSessionList, params);
  }

  listExchangeRates(): Observable<ExchangeRateList> {
    return this.get('/exchange-rates/', validateExchangeRateList);
  }

  quote(request: QuoteRequest): Observable<Quote> {
    return this.post('/quotes/', request, validateQuote);
  }

  applyCode(request: ApplyCodeRequest): Observable<Quote> {
    return this.post('/discounts/apply/', request, validateQuote);
  }

  createBooking(request: BookingCreateRequest, idempotencyKey: string): Observable<Booking> {
    return this.http.post<unknown>(`${this.base}/bookings/`, request, { headers: { 'Idempotency-Key': idempotencyKey } }).pipe(
      map(validateBooking),
      catchError((error: unknown) => throwError(() => toApiError(error))),
    );
  }

  lookupBooking(reference: string, email: string): Observable<Booking> {
    return this.manage(reference, email, (url, headers) => this.http.get<unknown>(url, { headers }));
  }

  cancelBooking(reference: string, email: string, version: number): Observable<Booking> {
    return this.change(reference, email, version, { status: 'cancelled' });
  }

  restoreBooking(reference: string, email: string, version: number): Observable<Booking> {
    return this.change(reference, email, version, { status: 'confirmed' });
  }

  changeSession(reference: string, email: string, version: number, session: number): Observable<Booking> {
    return this.change(reference, email, version, { session });
  }

  health(): Observable<Health> {
    return this.get('/health/', validateHealth);
  }

  private change(reference: string, email: string, version: number, body: PatchedBookingChangeRequestRequest): Observable<Booking> {
    return this.manage(reference, email, (url, headers) => this.http.patch<unknown>(url, body, { headers: { ...headers, 'If-Match': `"${version}"` } }));
  }

  /**
   * A reference is checked against its pattern before it goes into a URL (NF-SEC-12). The e-mail travels in a header, not in the URL (D-13).
   * An e-mail that a header can not carry (outside Latin-1) can not match a booking, so it is the same E_NOT_FOUND and nothing is sent.
   */
  private manage(reference: string, email: string, send: (url: string, headers: Record<string, string>) => Observable<unknown>): Observable<Booking> {
    if (!REFERENCE.test(reference) || /[\u0100-\uffff]/.test(email)) return defer(() => throwError(() => new ApiError('E_NOT_FOUND', 404, 'We could not find that.')));
    return send(`${this.base}/bookings/${reference}/`, { 'X-Booking-Email': email }).pipe(
      map(validateBooking),
      catchError((error: unknown) => throwError(() => toApiError(error))),
    );
  }

  private get<T>(path: string, validate: (body: unknown) => T, params: ClassListParams = {}): Observable<T> {
    return this.http.get<unknown>(`${this.base}${path}`, { params: new HttpParams({ fromObject: { ...params } }) }).pipe(
      map(validate),
      catchError((error: unknown) => throwError(() => toApiError(error))),
    );
  }

  private post<T>(path: string, body: object, validate: (body: unknown) => T): Observable<T> {
    return this.http.post<unknown>(`${this.base}${path}`, body).pipe(
      map(validate),
      catchError((error: unknown) => throwError(() => toApiError(error))),
    );
  }
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (!(error instanceof HttpErrorResponse)) return badResponse();
  if (error.status === 0) return new ApiError(typeof navigator !== 'undefined' && navigator.onLine === false ? 'E_OFFLINE' : 'E_NETWORK');
  try {
    const problem = validateProblem(error.error);
    const header = Number(error.headers.get('Retry-After'));
    const retry = problem.retry_after ?? (Number.isInteger(header) && header > 0 ? header : null);
    // E_PRICE_CHANGED carries the new breakdown; without a valid one the answer is unusable (F-PRICE-07 R1).
    const quote = problem.code === 'E_PRICE_CHANGED' ? validateQuote((error.error as { quote?: unknown }).quote) : null;
    // E_SESSION_FULL carries up to 3 alternatives; a malformed list makes the answer unusable (NF-SEC-04).
    const alternatives: AlternativeSession[] = problem.code === 'E_SESSION_FULL' ? validateAlternatives((error.error as { alternatives?: unknown }).alternatives) : [];
    return new ApiError(problem.code as ApiError['code'], error.status, problem.detail, problem.errors ?? [], retry, quote, alternatives);
  } catch {
    return badResponse(error.status);
  }
}
