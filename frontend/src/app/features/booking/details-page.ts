import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { DOCUMENT } from '@angular/common';
import { emailError, nameError, tidy } from '../../core/validation/details';
import { BookingSummary } from '../../ui/booking-summary';
import { useBottomBar } from '../../ui/bottom-bar';
import { Status } from '../../ui/status';
import { Stepper } from '../../ui/stepper';
import { BookingStore } from './booking-store';
import { DraftNotice } from './draft-notice';
import { selectionQuery } from './selection-query';

type Field = 'name' | 'email';
const IDS: Record<Field, string> = { name: 'details-name', email: 'details-email' };

/**
 * Step 2 (F-BOOK-08, NF-A11Y-08, NF-FE-05): the name and the e-mail. The instructions come before the form, each field has a visible
 * label and a hint, an error shows after the field was left the first time and then live, and a submit with errors puts focus on the
 * error summary. No maxlength cuts the text; a text that is too long shows an error instead. The server decides (SPEC.md 5.5).
 */
@Component({
  selector: 'app-details-page',
  imports: [BookingSummary, DraftNotice, Status, Stepper],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Your details</h1>
    <app-stepper [current]="2" />
    <app-draft-notice />
    <div class="flow">
    @if (store.quote(); as q) {
      <app-booking-summary [title]="q.class_title" [participants]="q.participants" [total]="q.total" />
    }
    <div class="flow-main">
    <p id="details-instructions">Tell us who is booking. Both fields are required. No payment is taken.</p>
    @if (submitted() && summary().length > 0) {
      <div #summaryBox id="details-summary" class="error-summary" tabindex="-1" role="group" aria-labelledby="details-summary-title">
        <h2 id="details-summary-title">There is a problem</h2>
        <ul>
          @for (item of summary(); track item.id) {
            <li><a [href]="'#' + item.id" (click)="focusField($event, item.id)">{{ item.message }}</a></li>
          }
        </ul>
      </div>
    }
    <form novalidate (submit)="submit($event)">
      <div class="field">
        <label for="details-name">Full name</label>
        <span id="details-name-hint" class="hint">Up to 80 characters.</span>
        <input
          id="details-name"
          name="name"
          type="text"
          autocomplete="name"
          inputmode="text"
          [value]="name()"
          [attr.aria-invalid]="nameMessage() ? 'true' : null"
          [attr.aria-describedby]="nameMessage() ? 'details-name-hint details-name-error' : 'details-name-hint'"
          (input)="change('name', $any($event.target).value)"
          (blur)="leave('name')"
        />
        @if (nameMessage()) {
          <p id="details-name-error" class="field-error"><app-status kind="error">{{ nameMessage() }}</app-status></p>
        }
      </div>
      <div class="field">
        <label for="details-email">E-mail address</label>
        <span id="details-email-hint" class="hint">For example name&#64;example.com. The confirmation shows it back to you.</span>
        <input
          id="details-email"
          name="email"
          type="email"
          autocomplete="email"
          inputmode="email"
          spellcheck="false"
          autocapitalize="none"
          [value]="email()"
          [attr.aria-invalid]="emailMessage() ? 'true' : null"
          [attr.aria-describedby]="emailMessage() ? 'details-email-hint details-email-error' : 'details-email-hint'"
          (input)="change('email', $any($event.target).value)"
          (blur)="leave('email')"
        />
        @if (emailMessage()) {
          <p id="details-email-error" class="field-error"><app-status kind="error">{{ emailMessage() }}</app-status></p>
        }
      </div>
      <div class="continue-row">
        <button type="submit" class="btn btn-primary">Review booking</button>
      </div>
    </form>
    </div>
    </div>`,
})
export class DetailsPage {
  protected readonly store = inject(BookingStore);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly doc = inject(DOCUMENT);
  private readonly summaryBox = viewChild<ElementRef<HTMLElement>>('summaryBox');

  constructor() {
    useBottomBar(() => true);
  }

  protected readonly name = signal(this.store.name());
  protected readonly email = signal(this.store.email());
  private readonly left = signal<Record<Field, boolean>>({ name: false, email: false });
  protected readonly submitted = signal(false);

  /** An error shows once the field was left or the form was submitted, then it follows the text live. */
  protected readonly nameMessage = computed(() => (this.left().name || this.submitted() ? nameError(this.name()) : ''));
  protected readonly emailMessage = computed(() => (this.left().email || this.submitted() ? emailError(this.email()) : ''));
  protected readonly summary = computed(() => {
    const items: { id: string; message: string }[] = [];
    if (this.nameMessage()) items.push({ id: IDS.name, message: this.nameMessage() });
    if (this.emailMessage()) items.push({ id: IDS.email, message: this.emailMessage() });
    return items;
  });

  /** Every change is kept in the draft, so Back and a reload bring the text back (F-BOOK-07). */
  protected change(field: Field, value: string): void {
    (field === 'name' ? this.name : this.email).set(value);
    this.store.setDetails({ name: this.name(), email: this.email() });
  }

  protected leave(field: Field): void {
    this.left.update((state) => ({ ...state, [field]: true }));
  }

  protected focusField(event: Event, id: string): void {
    event.preventDefault();
    this.doc.getElementById(id)?.focus();
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.submitted.set(true);
    if (nameError(this.name()) || emailError(this.email())) {
      afterNextRender(() => this.summaryBox()?.nativeElement.focus(), { injector: this.injector });
      return;
    }
    this.store.setDetails({ name: tidy(this.name()), email: tidy(this.email()) });
    void this.router.navigate(['/book/review'], { queryParams: selectionQuery(this.store) });
  }
}
