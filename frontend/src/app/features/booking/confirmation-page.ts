import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatDateOnly, formatSession, priceText } from '../../core/format';
import { DEMO_MODE } from '../../core/demo-mode';
import { LiveRegionService } from '../../core/live-region.service';
import { count } from '../../core/plural';
import { Stepper } from '../../ui/stepper';
import { BookingStore } from './booking-store';
import { downloadIcs } from './ics';

/**
 * Step 4 (F-BOOK-10): the booking the server made, read from the frozen snapshot and never from a live price (NF-PRICE-03). The
 * calendar file is made in the browser. The print stylesheet (styles.css) shows this page on one page in light colours.
 */
@Component({
  selector: 'app-confirmation-page',
  imports: [RouterLink, Stepper],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Booking confirmed</h1>
    <app-stepper class="no-print" [current]="4" />
    @if (store.booking(); as b) {
      <section class="confirmation" aria-label="Your booking">
        <p class="reference-box"><span class="reference-label">Your reference:</span> <strong class="reference">{{ b.reference }}</strong></p>
        <dl class="review-list">
          <dt>Class</dt>
          <dd class="review-value">{{ b.price_snapshot.class_title }}</dd>
          <dt>Time</dt>
          <dd class="review-value">{{ when(b.session.starts_at) }}</dd>
          <dt>People</dt>
          <dd class="review-value">{{ people(b.participants) }}</dd>
          <dt>Name</dt>
          <dd class="review-value">{{ b.name }}</dd>
          <dt>E-mail</dt>
          <dd class="review-value">{{ b.email }}</dd>
          @if (b.price_snapshot.discount_code) {
            <dt>Discount code</dt>
            <dd class="review-value">{{ b.price_snapshot.discount_code }}</dd>
          }
          <dt>Total</dt>
          <dd class="review-value">{{ money('SGD', b.price_snapshot.total) }}</dd>
        </dl>
        @if (b.price_snapshot.display_currency && b.price_snapshot.converted_total && b.price_snapshot.rate && b.price_snapshot.rate_as_of) {
          <p class="price-estimate">
            Estimate: {{ money(b.price_snapshot.display_currency, b.price_snapshot.converted_total) }} at {{ b.price_snapshot.rate }} {{ b.price_snapshot.display_currency }} for 1 SGD on {{ day(b.price_snapshot.rate_as_of) }}.
            Rates are set by the studio and are for guidance only. The studio charges SGD.
          </p>
        }
        <p>No payment was taken.</p>
        @if (withoutServer) {
          <p>Your booking is kept in this browser.</p>
        }
        <div class="no-print confirmation-actions">
          <button type="button" class="btn btn-primary" (click)="addToCalendar()">Add to calendar</button>
          <button type="button" (click)="print()">Print this page</button>
          <a routerLink="/manage">Manage this booking</a>
        </div>
      </section>
    }`,
})
export class ConfirmationPage {
  protected readonly store = inject(BookingStore);
  protected readonly withoutServer = inject(DEMO_MODE);
  private readonly doc = inject(DOCUMENT);

  constructor() {
    const reference = this.store.booking()?.reference;
    // The route announcer says the page title and then this sentence, once, after it moves focus to the heading (F-BOOK-10 R3).
    if (reference) inject(LiveRegionService).announceWithNextPage(`Booking confirmed. Your reference is ${reference}.`);
  }

  protected when = (instant: string): string => `${formatSession(instant)} SGT (Singapore time)`;
  protected people = (n: number): string => count(n, 'person', 'people');
  protected money = priceText;
  protected day = formatDateOnly;

  protected addToCalendar(): void {
    const booking = this.store.booking();
    if (booking) downloadIcs(booking, this.doc);
  }

  protected print(): void {
    this.doc.defaultView?.print();
  }
}
