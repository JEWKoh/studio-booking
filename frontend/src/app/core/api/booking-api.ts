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
  /**
   * Reads a booking by its reference and e-mail (F-MAN-01). A wrong e-mail, an unknown reference and a malformed reference fail with the same
   * E_NOT_FOUND; the e-mail is never in the URL. `version` of the calls below is the `version` of the booking the visitor was shown.
   */
  abstract lookupBooking(reference: string, email: string): Observable<Booking>;
  /** Cancels as a status change; the row stays and the discount use is given back (F-MAN-02). */
  abstract cancelBooking(reference: string, email: string, version: number): Observable<Booking>;
  /** Restores a cancelled booking while its session has room (F-MAN-03): E_SESSION_FULL with `error.alternatives`, E_DISCOUNT_INVALID when the code is used up. */
  abstract restoreBooking(reference: string, email: string, version: number): Observable<Booking>;
  /** Moves a booking to another session of the same class, keeping its frozen price (F-MAN-04). A stale version is E_VERSION_CONFLICT. */
  abstract changeSession(reference: string, email: string, version: number, session: number): Observable<Booking>;
  abstract health(): Observable<Health>;
}
