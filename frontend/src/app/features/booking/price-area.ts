import { ChangeDetectionStrategy, Component, DestroyRef, OnChanges, PendingTasks, computed, inject, input, output, signal } from '@angular/core';
import { Subject, catchError, distinctUntilChanged, finalize, of, switchMap, takeUntil, tap } from 'rxjs';
import { ApiError } from '../../core/api/api-error';
import { BookingApi } from '../../core/api/booking-api';
import { Quote, QuoteRequest } from '../../core/api/generated';
import { CURRENCIES, CurrencyService } from '../../core/currency.service';
import { formatAmount, formatDateOnly, priceText } from '../../core/format';
import { LiveRegionService } from '../../core/live-region.service';
import { Status } from '../../ui/status';

type View = { kind: 'loading' } | { kind: 'ready'; quote: Quote } | { kind: 'error'; message: string };

const NOT_USABLE = 'This code can not be used.';
const CODE_MAX = 32; // the pattern of SPEC.md 5.5 allows at most 32 characters; the server decides

/**
 * The price area (F-PRICE-08, F-PRICE-09, UIUX.md 4.7): the server's breakdown as a table, the "Have a code?" disclosure
 * and the display currency. Every figure comes from the server; the converted estimate is shown and never sent back (NF-PRICE-02).
 */
@Component({
  selector: 'app-price-area',
  imports: [Status],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="price-area" aria-labelledby="price-heading" [attr.aria-busy]="view().kind === 'loading' ? 'true' : 'false'">
    <h2 id="price-heading">Price</h2>
    <p>No payment is taken. This is the amount the studio would charge.</p>
    <div class="field price-currency">
      <label for="price-currency">Show prices in</label>
      <select id="price-currency" (change)="pickCurrency($any($event.target).value)">
        @for (c of currencies; track c) {
          <option [value]="c" [selected]="c === currency.choice()">{{ c }}</option>
        }
      </select>
    </div>

    @switch (view().kind) {
      @case ('loading') {
        <p class="skeleton-line" aria-hidden="true"></p>
      }
      @case ('error') {
        <div class="state-box">
          <p><app-status kind="error">{{ errorMessage() }}</app-status></p>
          <button type="button" (click)="retry()">Retry</button>
        </div>
      }
      @default {
        @if (quote(); as q) {
          <table class="price-table">
            <caption>Price breakdown</caption>
            <thead>
              <tr>
                <th scope="col">Price per person (SGD)</th>
                <th scope="col">People</th>
                <th scope="col">Subtotal (SGD)</th>
                <th scope="col">Discount (SGD)</th>
                <th scope="col">Total (SGD)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{{ amount(q.unit_price) }}</td>
                <td>{{ q.participants }}</td>
                <td>{{ amount(q.subtotal) }}</td>
                <td>{{ discount(q) }}</td>
                <td>{{ amount(q.total) }}</td>
              </tr>
            </tbody>
          </table>
          @if (q.display; as d) {
            <p class="price-estimate">
              Estimate: {{ money(d.converted_total, d.currency) }} at {{ d.rate }} {{ d.currency }} for 1 SGD on {{ day(d.rate_as_of) }}.
              Estimate{{ d.is_sample ? ', SAMPLE RATES' : '' }}. The studio charges SGD.
            </p>
          }
        }
      }
    }

    <div class="price-code">
      <button type="button" [attr.aria-expanded]="open() ? 'true' : 'false'" aria-controls="price-code-panel" (click)="toggle()">Have a code?</button>
      @if (open()) {
        <div id="price-code-panel" class="price-code-panel">
          <div class="field">
            <label for="price-code">Discount code</label>
            <input
              id="price-code"
              type="text"
              autocomplete="off"
              autocapitalize="characters"
              spellcheck="false"
              [maxLength]="codeMax"
              [value]="text()"
              [disabled]="applied() !== null"
              [attr.aria-invalid]="message() ? 'true' : null"
              [attr.aria-describedby]="message() ? 'price-code-error' : null"
              (input)="text.set($any($event.target).value)"
              (keydown.enter)="apply()"
            />
          </div>
          @if (applied(); as code) {
            <p>Code applied: {{ code }}</p>
            <button type="button" (click)="remove()">Remove code</button>
          } @else {
            <button type="button" (click)="apply()">Apply</button>
          }
          @if (message()) {
            <p id="price-code-error"><app-status kind="error">{{ message() }}</app-status></p>
          }
        </div>
      }
    </div>
  </section>`,
})
export class PriceArea implements OnChanges {
  private readonly api = inject(BookingApi);
  private readonly live = inject(LiveRegionService);
  private readonly pending = inject(PendingTasks);
  protected readonly currency = inject(CurrencyService);

  readonly classSlug = input.required<string>();
  readonly participants = input.required<number>();
  /** The latest quote, in SGD as the server gave it; the booking steps of Part 5 read the amount from here. */
  readonly quoted = output<Quote | null>();

  protected readonly currencies = CURRENCIES;
  protected readonly codeMax = CODE_MAX;
  protected readonly open = signal(false);
  protected readonly text = signal('');
  protected readonly applied = signal<string | null>(null);
  protected readonly message = signal('');
  protected readonly view = signal<View>({ kind: 'loading' });
  protected readonly quote = computed(() => {
    const view = this.view();
    return view.kind === 'ready' ? view.quote : null;
  });
  protected readonly errorMessage = () => {
    const view = this.view();
    return view.kind === 'error' ? view.message : '';
  };

  /** Every change of what is asked (inputs, code, currency, Retry) goes through `refresh`; the newest request wins. */
  private readonly requests = new Subject<{ body: QuoteRequest; again: number }>();
  private again = 0;
  /** What to say in the live region when the next quote arrives. */
  private announceNext = '';

  constructor() {
    const destroyed = new Subject<void>();
    inject(DestroyRef).onDestroy(() => destroyed.next());
    this.requests
      .pipe(
        distinctUntilChanged((a, b) => a.again === b.again && JSON.stringify(a.body) === JSON.stringify(b.body)),
        tap(() => this.view.set({ kind: 'loading' })),
        switchMap(({ body }) => {
          const done = this.pending.add();
          return this.api.quote(body).pipe(
            catchError((error: unknown) => of(error instanceof ApiError ? error : new ApiError('E_BAD_RESPONSE'))),
            finalize(done),
          );
        }),
        takeUntil(destroyed),
      )
      .subscribe((result) => this.show(result));
  }

  ngOnChanges(): void {
    this.refresh();
  }

  private refresh(): void {
    const body: QuoteRequest = { class: this.classSlug(), participants: this.participants() };
    if (this.applied()) body.discount_code = this.applied() as string;
    if (this.currency.choice() !== 'SGD') body.display_currency = this.currency.choice();
    this.requests.next({ body, again: this.again });
  }

  private show(result: Quote | ApiError): void {
    if (result instanceof ApiError) {
      if (result.code === 'E_DISCOUNT_INVALID' && this.applied() !== null) {
        // The code no longer fits (for example fewer people): drop it, say so, and ask again without it.
        this.applied.set(null);
        this.fail(NOT_USABLE);
        this.refresh();
        return;
      }
      this.view.set({ kind: 'error', message: result.message });
      this.quoted.emit(null);
      this.live.announce(result.message);
      return;
    }
    this.view.set({ kind: 'ready', quote: result });
    this.quoted.emit(result);
    if (this.announceNext) {
      this.live.announce(`${this.announceNext} The total is ${priceText('SGD', result.total)}.`);
      this.announceNext = '';
    }
  }

  private fail(message: string): void {
    this.message.set(message);
    this.live.announce(message);
  }

  protected amount = (value: string): string => formatAmount(value, 'SGD');
  protected money = (value: string, currency: string): string => priceText(currency, value);
  protected day = formatDateOnly;
  protected discount = (q: Quote): string => (q.discount_amount === '0.00' ? this.amount(q.discount_amount) : `-${this.amount(q.discount_amount)}`);

  protected pickCurrency(value: string): void {
    this.currency.set(value);
    this.refresh();
  }

  protected toggle(): void {
    this.open.update((v) => !v);
  }

  protected retry(): void {
    this.again++;
    this.refresh();
  }

  protected apply(): void {
    const code = this.text().trim();
    if (code === '') {
      this.message.set('Enter a code.');
      return;
    }
    this.message.set('');
    this.api.applyCode({ class: this.classSlug(), participants: this.participants(), code }).subscribe({
      next: (quote) => {
        this.announceNext = `Code applied: ${quote.discount_code}.`;
        this.applied.set(quote.discount_code);
        this.refresh();
      },
      // One message for every reason, so codes can not be guessed one by one (F-PRICE-05). A network error says so instead.
      error: (error: unknown) => this.fail(error instanceof ApiError && error.code !== 'E_DISCOUNT_INVALID' ? error.message : NOT_USABLE),
    });
  }

  protected remove(): void {
    this.announceNext = 'Code removed.';
    this.applied.set(null);
    this.text.set('');
    this.message.set('');
    this.refresh();
  }
}
