import { ChangeDetectionStrategy, Component, PendingTasks, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { catchError, finalize, forkJoin, throwError } from 'rxjs';
import { ApiError } from '../../core/api/api-error';
import { BookingApi } from '../../core/api/booking-api';
import { AlternativeSession, BookingCreateRequest, Quote, QuoteRequest, SessionListItem } from '../../core/api/generated';
import { CurrencyService } from '../../core/currency.service';
import { formatSession, priceText } from '../../core/format';
import { LiveRegionService } from '../../core/live-region.service';
import { count } from '../../core/plural';
import { RateWait } from '../../core/rate-wait';
import { Status } from '../../ui/status';
import { Stepper } from '../../ui/stepper';
import { BookingStore } from './booking-store';
import { DraftNotice } from './draft-notice';
import { QuoteTable } from './quote-table';
import { selectionQuery } from './selection-query';

type View = { kind: 'loading' } | { kind: 'ready' } | { kind: 'error'; message: string };
interface Problem {
  message: string;
  alternatives: readonly AlternativeSession[];
  /** A link to the step that can fix it. */
  fix: 'time' | 'details' | null;
  /** The request may not have reached the server: Retry sends it again with the same idempotency key (F-REC-02). */
  retry?: boolean;
}

const CODE_GONE = 'This code can not be used.';

/** F-REC-02 and the safe messages of the Part 7 design: answers after which the same booking request can be sent again. */
const SAME_KEY = 'Retry sends the same booking request, so nothing is booked twice.';
const RETRY_TEXT: Partial<Record<ApiError['code'], string>> = {
  E_NETWORK: 'The request did not reach the server. Nothing was booked yet.',
  E_OFFLINE: 'You are offline. Nothing was booked yet.',
  E_TIMEOUT: 'The server took too long. Nothing was booked yet.',
  E_INTERNAL: '',
  E_BUSY: '',
};

/**
 * Step 3 (F-BOOK-09): what the visitor chose and typed, as text, with an edit link per section, and a fresh server quote. Confirm sends the
 * quote's total as shown_total and the draft's idempotency key. A changed price (E_PRICE_CHANGED) is explained with the new breakdown and
 * needs a new confirmation. Nothing here asks for information a second time (NF-A11Y-08).
 */
@Component({
  selector: 'app-review-page',
  imports: [DraftNotice, QuoteTable, RouterLink, Status, Stepper],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Review</h1>
    <app-stepper [current]="3" />
    <app-draft-notice />
    <p>Check your booking, then confirm it. No payment is taken. This is the amount the studio would charge.</p>
    @switch (view().kind) {
      @case ('loading') {
        <div class="quote-skeleton skeleton-fill" aria-hidden="true"></div>
        <p class="visually-hidden">Loading your booking</p>
      }
      @case ('error') {
        <div class="state-box">
          <p><app-status kind="error">{{ errorMessage() }}</app-status></p>
          <button type="button" (click)="load()">Retry</button>
        </div>
      }
      @default {
        <section class="review-section" aria-labelledby="review-time-title">
          <h2 id="review-time-title">Class and time</h2>
          <dl class="review-list">
            <dt>Class</dt>
            <dd class="review-value">{{ classTitle() }}</dd>
            <dt>Time</dt>
            <dd class="review-value">{{ when() }}</dd>
            <dt>People</dt>
            <dd class="review-value">{{ people() }}</dd>
          </dl>
          <a [routerLink]="'/book/time'" [queryParams]="query()">Edit class and time</a>
        </section>
        <section class="review-section" aria-labelledby="review-details-title">
          <h2 id="review-details-title">Your details</h2>
          <dl class="review-list">
            <dt>Name</dt>
            <dd class="review-value">{{ store.name() }}</dd>
            <dt>E-mail</dt>
            <dd class="review-value">{{ store.email() }}</dd>
          </dl>
          <a [routerLink]="'/book/details'" [queryParams]="query()">Edit your details</a>
        </section>
        <section class="review-section" aria-labelledby="review-price-title">
          <h2 id="review-price-title">Price</h2>
          @if (quote()?.discount_code; as code) {
            <p>Discount code: {{ code }}</p>
          }
          <app-quote-table [quote]="quote()" />
        </section>
        @if (problem(); as p) {
          <div class="problem-box">
            <p><app-status kind="error">{{ p.message }}</app-status></p>
            @if (p.alternatives.length > 0) {
              <p>These times have room for your group:</p>
              <ul>
                @for (a of p.alternatives; track a.id) {
                  <li>
                    <a [routerLink]="'/book/details'" [queryParams]="alternativeQuery(a)">{{ alternativeText(a) }}</a>
                  </li>
                }
              </ul>
            }
            @if (p.retry) {
              <p><button type="button" [disabled]="busy() || wait.active()" (click)="confirm()">Retry</button></p>
            }
            @if (p.fix === 'time') {
              <p><a [routerLink]="'/book/time'" [queryParams]="query()">Choose another time</a></p>
            } @else if (p.fix === 'details') {
              <p><a [routerLink]="'/book/details'" [queryParams]="query()">Fix your details</a></p>
            }
          </div>
        }
        <div class="continue-row">
          <button type="button" class="btn btn-primary" [attr.aria-busy]="busy() ? 'true' : null" [disabled]="busy() || quote() === null || wait.active()" (click)="confirm()">{{ changed() ? 'Confirm booking at the new price' : 'Confirm booking' }}</button>
          @if (busy()) {
            <span>Booking your place</span>
          }
        </div>
      }
    }`,
})
export class ReviewPage {
  protected readonly store = inject(BookingStore);
  private readonly api = inject(BookingApi);
  private readonly router = inject(Router);
  private readonly pending = inject(PendingTasks);
  private readonly currency = inject(CurrencyService);
  private readonly live = inject(LiveRegionService);

  protected readonly view = signal<View>({ kind: 'loading' });
  private readonly found = signal<SessionListItem | null>(null);
  protected readonly quote = signal<Quote | null>(null);
  protected readonly problem = signal<Problem | null>(null);
  /** A problem is shown and said once in the live region of the page (the shell owns it). */
  private tell(problem: Problem | null): void {
    this.problem.set(problem);
    if (problem) this.live.announce(problem.message);
  }
  /** True once the server has said the price changed: the button then names the new price. */
  protected readonly changed = signal(false);
  protected readonly busy = signal(false);
  /** The wait after E_RATE_LIMIT (F-RATE-04): Confirm stays disabled until the time of Retry-After has passed. */
  protected readonly wait = new RateWait(() => this.problem.set(null));

  protected readonly query = computed(() => selectionQuery(this.store));
  protected readonly classTitle = computed(() => this.found()?.class.title ?? '');
  protected readonly when = computed(() => (this.found() ? `${formatSession(this.found()!.starts_at)} SGT (Singapore time)` : ''));
  protected readonly people = computed(() => count(this.store.participants(), 'person', 'people'));
  protected readonly errorMessage = () => {
    const view = this.view();
    return view.kind === 'error' ? view.message : '';
  };

  constructor() {
    this.load();
  }

  /** The session of the choice and a fresh quote, read together. A session that is not listed any more sends the visitor back to step 1. */
  protected load(): void {
    this.view.set({ kind: 'loading' });
    const done = this.pending.add();
    forkJoin({
      sessions: this.api.listSessions({ class: this.store.classSlug(), page_size: '100' }),
      quote: this.fetchQuote(),
    })
      .pipe(finalize(done))
      .subscribe({
        next: ({ sessions, quote }) => {
          const session = sessions.results.find((s) => s.id === this.store.session()) ?? null;
          this.found.set(session);
          this.setQuote(quote);
          if (session === null) this.tell({ message: 'That session is not on offer any more.', alternatives: [], fix: 'time' });
          this.view.set({ kind: 'ready' });
        },
        error: (error: unknown) => this.view.set({ kind: 'error', message: error instanceof ApiError ? error.message : new ApiError('E_BAD_RESPONSE').message }),
      });
  }

  private quoteRequest(): QuoteRequest {
    const request: QuoteRequest = { class: this.store.classSlug(), participants: this.store.participants() };
    const code = this.store.quote()?.discount_code;
    if (code) request.discount_code = code;
    if (this.currency.choice() !== 'SGD') request.display_currency = this.currency.choice();
    return request;
  }

  /** A code that can no longer be used is dropped and the price is asked again without it, with a message. */
  private fetchQuote() {
    return this.api.quote(this.quoteRequest()).pipe(
      catchError((error: unknown) => {
        if (error instanceof ApiError && error.code === 'E_DISCOUNT_INVALID' && this.store.quote() !== null) return this.withoutCode();
        return throwError(() => error);
      }),
    );
  }

  private withoutCode() {
    this.store.setQuote(null);
    this.tell({ message: `${CODE_GONE} The price is shown without it.`, alternatives: [], fix: null });
    this.changed.set(true);
    return this.api.quote(this.quoteRequest());
  }

  private setQuote(quote: Quote): void {
    this.quote.set(quote);
    this.store.setQuote(quote);
  }

  protected alternativeText = (a: AlternativeSession): string => `${formatSession(a.starts_at)}, ${count(a.seats_left, 'seat', 'seats')} left`;
  protected alternativeQuery(a: AlternativeSession): Record<string, string> {
    return { class: a.class_slug, session: String(a.id), participants: String(this.store.participants()) };
  }

  protected confirm(): void {
    const quote = this.quote();
    const session = this.store.session();
    if (this.busy() || this.wait.active() || quote === null || session === null) return;
    const request: BookingCreateRequest = { session, participants: this.store.participants(), name: this.store.name(), email: this.store.email(), shown_total: quote.total };
    if (quote.discount_code) request.discount_code = quote.discount_code;
    if (quote.display) request.display_currency = quote.display.currency;
    this.busy.set(true);
    this.tell(null);
    const done = this.pending.add();
    this.api
      .createBooking(request, this.store.idempotencyKey())
      .pipe(finalize(() => (this.busy.set(false), done())))
      .subscribe({
        next: (booking) => {
          this.store.complete(booking);
          void this.router.navigateByUrl('/book/confirmation');
        },
        error: (error: unknown) => this.fail(error instanceof ApiError ? error : new ApiError('E_BAD_RESPONSE'), quote),
      });
  }

  /** Each server answer of SPEC.md 5.3 that a visitor can act on has its own text; the rest show the safe message of the error. */
  private fail(error: ApiError, shown: Quote): void {
    const none: Problem = { message: error.message, alternatives: [], fix: null };
    switch (error.code) {
      case 'E_PRICE_CHANGED':
        if (error.quote) {
          this.setQuote(error.quote);
          this.changed.set(true);
          this.tell({ ...none, message: `${error.message} The total was ${priceText('SGD', shown.total)} and is now ${priceText('SGD', error.quote.total)}. Check the new breakdown, then confirm again.` });
        } else this.tell(none);
        break;
      case 'E_SESSION_FULL':
        this.tell({ ...none, alternatives: error.alternatives, message: error.alternatives.length > 0 ? error.message : 'That time is full and no other time has room.', fix: 'time' });
        break;
      case 'E_RATE_LIMIT':
        this.tell({ ...none, message: this.wait.start(error.retryAfter) });
        break;
      case 'E_SESSION_CLOSED':
        this.tell({ ...none, fix: 'time' });
        break;
      case 'E_DISCOUNT_INVALID':
        this.store.setQuote(null);
        this.tell({ ...none, message: `${error.message} Confirm again to book without it.` });
        this.changed.set(false);
        this.quote.set(null);
        this.load();
        break;
      case 'E_VALIDATION':
        this.tell({ ...none, fix: 'details' });
        break;
      case 'E_NETWORK':
      case 'E_OFFLINE':
      case 'E_TIMEOUT':
      case 'E_INTERNAL':
      case 'E_BUSY':
        this.tell({ ...none, message: `${RETRY_TEXT[error.code] || error.message} ${SAME_KEY}`, retry: true });
        break;
      default:
        this.tell(none);
    }
  }
}
