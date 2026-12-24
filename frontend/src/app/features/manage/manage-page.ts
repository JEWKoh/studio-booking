import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { ApiError } from '../../core/api/api-error';
import { BookingApi } from '../../core/api/booking-api';
import { Booking, SessionListItem } from '../../core/api/generated';
import { focusIsFree } from '../../core/focus';
import { formatSession, priceText } from '../../core/format';
import { LiveRegionService } from '../../core/live-region.service';
import { RateWait } from '../../core/rate-wait';
import { useNoIndex } from '../../core/no-index';
import { count } from '../../core/plural';
import { Status } from '../../ui/status';

/** A time the visitor can move the booking to: a listed session or an alternative the server named. */
interface Option {
  id: number;
  startsAt: string;
  seatsLeft: number;
}

const NOT_FOUND = 'We could not find a booking with those details. Check the reference and the e-mail address, then try again.';

/**
 * The manage page (F-MAN-05 to F-MAN-08, NF-A11Y-09). The visitor proves the booking with its reference and e-mail. Both stay in the
 * memory of this page and nowhere else: nothing is written to the browser (F-MAN-05 R4). The booking is shown from its frozen snapshot.
 * The cancel dialog traps focus. The toast with Undo has no timer and stays until it is dismissed. The version of the booking goes with
 * every change, so a booking changed elsewhere is never overwritten. Every action is a button, a link or a radio button.
 */
@Component({
  selector: 'app-manage-page',
  imports: [RouterLink, Status],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div [attr.inert]="dialogOpen() ? '' : null">
      <h1>Manage a booking</h1>
      <p id="manage-instructions">Enter the reference from your confirmation and the e-mail address you booked with. Both are required. Nothing you type here is saved in your browser.</p>
      <form novalidate aria-describedby="manage-instructions" (submit)="lookup($event)">
        <div class="field">
          <label for="manage-reference">Booking reference</label>
          <span id="manage-reference-hint" class="hint">For example KC-7QX4M2PD.</span>
          <input id="manage-reference" name="reference" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="manage-reference-hint" [value]="reference()" (input)="reference.set($any($event.target).value)" />
        </div>
        <div class="field">
          <label for="manage-email">E-mail address</label>
          <span id="manage-email-hint" class="hint">The address used for the booking.</span>
          <input id="manage-email" name="email" type="email" autocomplete="email" inputmode="email" spellcheck="false" autocapitalize="none" aria-describedby="manage-email-hint" [value]="email()" (input)="email.set($any($event.target).value)" />
        </div>
        <div class="continue-row">
          <button type="submit" class="btn btn-primary" [disabled]="blocked()">Find my booking</button>
        </div>
      </form>
      @if (problem()) {
        <p class="problem-box" id="manage-problem"><app-status kind="error">{{ problem() }}</app-status></p>
      }
      @if (note()) {
        <p class="state-box" id="manage-note"><app-status kind="info">{{ note() }}</app-status></p>
      }
      @if (booking(); as b) {
        <section class="review-section" aria-labelledby="manage-booking-title">
          <h2 id="manage-booking-title">Booking <span class="reference">{{ b.reference }}</span></h2>
          <p>Status: <strong>{{ b.status === 'confirmed' ? 'Confirmed' : 'Cancelled' }}</strong></p>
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
          @if (b.status === 'confirmed') {
            <div class="confirmation-actions">
              <button #changeButton type="button" [disabled]="blocked()" [attr.aria-expanded]="changing()" (click)="openChange()">Change time</button>
              <button #cancelButton type="button" [disabled]="blocked()" (click)="openDialog()">Cancel booking</button>
            </div>
          } @else {
            @if (canRestore()) {
              <div class="confirmation-actions">
                <button type="button" class="btn btn-primary" [disabled]="blocked()" (click)="restore()">Restore booking</button>
              </div>
            } @else {
              <p id="manage-no-room">{{ noRoomReason() }} <a [routerLink]="['/book/time']" [queryParams]="{ class: b.session.class_slug }">Book again</a></p>
            }
          }
          @if (changing() && b.status === 'confirmed') {
            <form class="change-time" (submit)="change($event)">
              <fieldset>
                <legend>Choose a new time</legend>
                @if (options().length === 0) {
                  <p>No other time of this class has room for {{ people(b.participants) }} now.</p>
                }
                @for (o of options(); track o.id) {
                  <div class="choice">
                    <input type="radio" name="manage-time" [id]="'manage-time-' + o.id" [value]="o.id" [checked]="choice() === o.id" (change)="choice.set(o.id)" />
                    <label [for]="'manage-time-' + o.id">{{ when(o.startsAt) }}, {{ seats(o.seatsLeft) }}</label>
                  </div>
                }
              </fieldset>
              <div class="confirmation-actions">
                <button type="submit" class="btn btn-primary" [disabled]="blocked()">Confirm new time</button>
                <button type="button" (click)="closeChange()">Close</button>
              </div>
            </form>
          }
        </section>
      }
      @if (toast(); as t) {
        <section class="toast" aria-label="Booking cancelled">
          <p>Booking {{ t }} was cancelled.</p>
          <div class="confirmation-actions">
            <button #undoButton type="button" class="btn btn-primary" [disabled]="blocked()" (click)="restore()">Undo</button>
            <button type="button" (click)="toast.set(null)">Dismiss</button>
          </div>
        </section>
      }
    </div>
    @if (dialogOpen() && booking(); as b) {
      <div class="dialog-scrim">
        <div #dialog class="dialog" role="dialog" aria-modal="true" aria-labelledby="manage-dialog-title" aria-describedby="manage-dialog-text" (keydown)="dialogKey($event)">
          <h2 id="manage-dialog-title">Cancel booking {{ b.reference }}?</h2>
          <p id="manage-dialog-text">
            {{ b.price_snapshot.class_title }}, {{ when(b.session.starts_at) }}, {{ people(b.participants) }}. The seats go back to the class and a
            discount code use is given back. No payment was taken, so nothing is refunded. You can restore the booking afterwards while the time still has room.
          </p>
          <div class="confirmation-actions">
            <button type="button" (click)="closeDialog()">Keep booking</button>
            <button type="button" class="btn btn-primary" [disabled]="blocked()" (click)="cancel()">Yes, cancel booking</button>
          </div>
        </div>
      </div>
    }`,
  styles: `
      .dialog-scrim {
        position: fixed;
        inset: 0;
        z-index: 50;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: var(--s-4);
        background: var(--c-bg);
      }

      .dialog {
        max-width: 36rem;
        padding: var(--s-5);
        background: var(--c-surface);
        border: 2px solid var(--c-border);
        border-radius: var(--r-md);
      }

      .dialog h2 {
        margin-block-start: 0;
      }

      .toast {
        margin-block: var(--s-4);
        padding: var(--s-4);
        background: var(--c-surface-2);
        border: 2px solid var(--c-border);
        border-radius: var(--r-md);
      }

      .change-time fieldset {
        margin: 0;
        padding: var(--s-3);
        border: 1px solid var(--c-border);
        border-radius: var(--r-md);
      }

      .choice {
        display: flex;
        align-items: center;
        gap: var(--s-2);
        min-height: var(--target-min);
      }
  `,
})
export class ManagePage {
  private readonly api = inject(BookingApi);
  private readonly live = inject(LiveRegionService);
  private readonly injector = inject(Injector);
  private readonly doc = inject(DOCUMENT);
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');
  private readonly cancelButton = viewChild<ElementRef<HTMLElement>>('cancelButton');
  private readonly changeButton = viewChild<ElementRef<HTMLElement>>('changeButton');
  private readonly undoButton = viewChild<ElementRef<HTMLElement>>('undoButton');

  protected readonly reference = signal('');
  protected readonly email = signal('');
  protected readonly booking = signal<Booking | null>(null);
  protected readonly busy = signal(false);
  /** The wait after E_RATE_LIMIT (F-RATE-04): every action that calls the server stays disabled until Retry-After has passed. */
  protected readonly wait = new RateWait(() => this.problem.set(''));
  protected readonly blocked = computed(() => this.busy() || this.wait.active());
  protected readonly problem = signal('');
  protected readonly note = signal('');
  protected readonly dialogOpen = signal(false);
  protected readonly toast = signal<string | null>(null);
  protected readonly changing = signal(false);
  protected readonly choice = signal<number | null>(null);
  private readonly sessions = signal<readonly SessionListItem[]>([]);
  private readonly alternatives = signal<readonly Option[] | null>(null);
  /** What the visitor proved with, kept in memory only so that the next call can send it again. */
  private proof: { reference: string; email: string } | null = null;

  protected readonly own = computed(() => this.sessions().find((s) => s.id === this.booking()?.session.id));
  protected readonly canRestore = computed(() => {
    const own = this.own();
    const b = this.booking();
    return !!own && !!b && own.seats_left >= b.participants;
  });
  protected readonly noRoomReason = computed(() =>
    this.own() ? 'This time has no room for the whole group now, so the booking can not be restored.' : 'This time has already started, so the booking can not be restored.',
  );
  protected readonly options = computed<readonly Option[]>(() => {
    const alternatives = this.alternatives();
    if (alternatives) return alternatives;
    const b = this.booking();
    if (!b) return [];
    return this.sessions()
      .filter((s) => s.id !== b.session.id && !s.sold_out && s.seats_left >= b.participants)
      .map((s) => ({ id: s.id, startsAt: s.starts_at, seatsLeft: s.seats_left }));
  });

  constructor() {
    useNoIndex();
  }

  protected when = (instant: string): string => `${formatSession(instant)} SGT (Singapore time)`;
  protected people = (n: number): string => count(n, 'person', 'people');
  protected seats = (n: number): string => count(n, 'seat left', 'seats left');
  protected money = priceText;

  protected lookup(event: Event): void {
    event.preventDefault();
    const reference = this.reference().trim();
    const email = this.email().trim();
    this.problem.set('');
    this.note.set('');
    if (!reference || !email) {
      this.problem.set('Enter both the booking reference and the e-mail address.');
      return;
    }
    this.proof = null;
    this.booking.set(null);
    this.toast.set(null);
    this.changing.set(false);
    this.run(this.api.lookupBooking(reference, email), (b) => {
      this.proof = { reference, email };
      this.show(b);
    }, (error) => (error.code === 'E_NOT_FOUND' ? NOT_FOUND : error.message));
  }

  protected openDialog(): void {
    this.dialogOpen.set(true);
    afterNextRender(() => this.dialog()?.nativeElement.querySelector<HTMLElement>('button')?.focus(), { injector: this.injector });
  }

  protected closeDialog(): void {
    this.dialogOpen.set(false);
    afterNextRender(() => this.cancelButton()?.nativeElement.focus(), { injector: this.injector });
  }

  /** Escape closes the dialog; Tab and Shift+Tab stay inside it (F-MAN-06 R1). */
  protected dialogKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeDialog();
      return;
    }
    if (event.key !== 'Tab') return;
    const controls = Array.from(this.dialog()?.nativeElement.querySelectorAll<HTMLElement>('button:not([disabled])') ?? []);
    if (controls.length === 0) return;
    const first = controls[0];
    const last = controls[controls.length - 1];
    const active = this.doc.activeElement;
    if (event.shiftKey && (active === first || !controls.includes(active as HTMLElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !controls.includes(active as HTMLElement))) {
      event.preventDefault();
      first.focus();
    }
  }

  protected cancel(): void {
    const b = this.booking();
    if (!b || !this.proof) return;
    this.problem.set('');
    this.note.set('');
    this.run(this.api.cancelBooking(this.proof.reference, this.proof.email, b.version), (done) => {
      this.dialogOpen.set(false);
      this.changing.set(false);
      this.show(done);
      this.toast.set(done.reference);
      this.live.announce(`Booking ${done.reference} was cancelled. Undo is available.`);
      const before = this.doc.activeElement;
      afterNextRender(() => { if (focusIsFree(this.doc, before)) this.undoButton()?.nativeElement.focus(); }, { injector: this.injector });
    }, (error) => error.message, () => this.closeDialog());
  }

  /** Undo of the toast and the Restore action are the same call (F-MAN-06 R3, F-MAN-07). */
  protected restore(): void {
    const b = this.booking();
    if (!b || !this.proof) return;
    this.problem.set('');
    this.note.set('');
    this.run(this.api.restoreBooking(this.proof.reference, this.proof.email, b.version), (done) => {
      this.toast.set(null);
      this.show(done);
      this.live.announce(`Booking ${done.reference} is confirmed again.`);
    }, (error) => (error.code === 'E_SESSION_FULL' ? 'The time filled up, so the booking could not be restored.' : error.message), () => {
      this.toast.set(null);
      this.show(b);
    });
  }

  protected openChange(): void {
    this.changing.set(true);
    this.choice.set(null);
    this.alternatives.set(null);
    this.problem.set('');
    this.note.set('');
  }

  protected closeChange(): void {
    this.changing.set(false);
    afterNextRender(() => this.changeButton()?.nativeElement.focus(), { injector: this.injector });
  }

  protected change(event: Event): void {
    event.preventDefault();
    const b = this.booking();
    const session = this.choice();
    if (!b || !this.proof) return;
    this.problem.set('');
    this.note.set('');
    if (session === null) {
      this.problem.set('Choose a new time first.');
      return;
    }
    const proof = this.proof;
    this.run(this.api.changeSession(proof.reference, proof.email, b.version, session), (done) => {
      this.changing.set(false);
      this.show(done);
      this.live.announce(`Booking ${done.reference} was moved to ${this.when(done.session.starts_at)}.`);
      const before = this.doc.activeElement;
      afterNextRender(() => { if (focusIsFree(this.doc, before)) this.changeButton()?.nativeElement.focus(); }, { injector: this.injector });
    }, (error) => this.changeFailed(error, proof));
  }

  /** E_VERSION_CONFLICT loads the latest booking and keeps the choice (F-MAN-08 R2); E_SESSION_FULL offers the alternatives (R3). */
  private changeFailed(error: ApiError, proof: { reference: string; email: string }): string {
    if (error.code === 'E_VERSION_CONFLICT') {
      this.api.lookupBooking(proof.reference, proof.email).subscribe({ next: (latest) => this.show(latest), error: () => undefined });
      this.live.announce('This booking was changed since you opened it. The latest details are shown.');
      this.note.set('This booking was changed since you opened it. The latest details are shown and your choice is kept. Confirm again to try once more.');
      return '';
    }
    if (error.code === 'E_SESSION_FULL') {
      this.choice.set(null);
      this.alternatives.set(error.alternatives.map((a) => ({ id: a.id, startsAt: a.starts_at, seatsLeft: a.seats_left })));
      this.note.set('That time is full. The booking is unchanged. Choose one of the times below, if there are any.');
      return '';
    }
    return error.message;
  }

  /** Shows a booking and reads the sessions of its class, which tell whether it can be restored and where it can move. */
  private show(b: Booking): void {
    this.booking.set(b);
    this.api.listSessions({ class: b.session.class_slug, page_size: '100' }).subscribe({
      next: (list) => this.sessions.set(list.results),
      error: () => this.sessions.set([]),
    });
  }

  private run(call: Observable<Booking>, done: (b: Booking) => void, message: (e: ApiError) => string, failed?: () => void): void {
    if (this.wait.active()) return; // no blind retry: the visitor acts again after the wait (F-RATE-04 R2)
    this.busy.set(true);
    call.subscribe({
      next: (b) => {
        this.busy.set(false);
        done(b);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        const error = e instanceof ApiError ? e : new ApiError('E_NETWORK');
        const text = error.code === 'E_RATE_LIMIT' ? this.wait.start(error.retryAfter) : message(error);
        this.problem.set(text);
        if (text) this.live.announce(text);
        failed?.();
      },
    });
  }
}
