import { Observable } from 'rxjs';
import { ApplyCodeRequest, Booking, BookingCreateRequest, ClassDetail, ClassList, ExchangeRateList, Health, Quote, QuoteRequest, SessionList } from './generated';

/** Query parameters as the URL holds them: text values (SPEC.md 5.5). The server and the demo validate them. */
export type ClassListParams = Readonly<Record<string, string>>;

/** Query parameters of the sessions list, as the URL holds them (SPEC.md 5.5). */
export type SessionListParams = Readonly<Record<string, string>>;

/**
 * The only way the app asks for data (F-API-02, D-23). HttpBookingApi talks to Django, DemoBookingApi keeps everything
 * in the browser. The build configuration picks one (api.provider.ts and api.provider.demo.ts). A failed call is an
 * ApiError; a body that fails its validator is E_BAD_RESPONSE.
 */
export abstract class BookingApi {
  abstract listClasses(params?: ClassListParams): Observable<ClassList>;
  abstract getClass(slug: string): Observable<ClassDetail>;
  abstract listSessions(params?: SessionListParams): Observable<SessionList>;
  abstract listExchangeRates(): Observable<ExchangeRateList>;
  /** The server's price breakdown (F-PRICE-02). A stale `shown_total` fails with E_PRICE_CHANGED and `error.quote` (F-PRICE-07). */
  abstract quote(request: QuoteRequest): Observable<Quote>;
  /** The quote with a discount code; every unusable code fails with the same E_DISCOUNT_INVALID (F-PRICE-05). */
  abstract applyCode(request: ApplyCodeRequest): Observable<Quote>;
  /**
   * Creates a booking (F-BOOK-01). The same idempotency key with the same request returns the same booking, so a retry after a
   * lost answer books once (F-BOOK-02). A stale `shown_total` is E_PRICE_CHANGED with `error.quote` (F-BOOK-03); a full session is
   * E_SESSION_FULL with `error.alternatives` (F-BOOK-04).
   */
  abstract createBooking(request: BookingCreateRequest, idempotencyKey: string): Observable<Booking>;
  abstract health(): Observable<Health>;
}
