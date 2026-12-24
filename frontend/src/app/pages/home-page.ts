import { ChangeDetectionStrategy, Component, PendingTasks, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { BehaviorSubject, catchError, finalize, map, of, switchMap, tap } from 'rxjs';
import { ApiError } from '../core/api/api-error';
import { BookingApi } from '../core/api/booking-api';
import { ClassListItem } from '../core/api/generated';
import { formatSession } from '../core/format';
import { count } from '../core/plural';
import { ClassCard } from '../features/classes/class-card';
import { ClassCardSkeleton } from '../ui/class-card-skeleton';
import { Icon } from '../ui/icon';
import { Status } from '../ui/status';

/** The studio has six classes; Home shows all of them, and the loading state shows the same number of placeholders. */
export const HOME_CLASS_COUNT = 6;
/** The strip "Next available" lists this many sessions, and its placeholder has as many items. */
export const NEXT_COUNT = 3;

type View = { kind: 'loading' } | { kind: 'ready'; items: ClassListItem[] } | { kind: 'error'; message: string };

interface NextItem {
  slug: string;
  title: string;
  picture: string;
  session: number;
  startsAt: string;
  seats: number;
}

/**
 * Home as a designed landing page (F-VIS-02): a clay hero with a still life and a wave, how booking works in a sage band, the class cards,
 * the next three sessions in a butter band, a short about and the footer. Every drawing is inline SVG with colours from tokens. Nothing
 * here claims a number, a review, a person or a place that the studio did not give; the strip is computed from the class list.
 */
@Component({
  selector: 'app-home-page',
  imports: [RouterLink, ClassCard, ClassCardSkeleton, Icon, Status],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="hero band band-clay on-clay">
      <div class="hero-text">
        <h1>Kiln and Clay Studio</h1>
        <p class="lead">Pottery classes in Singapore for beginners and for people who already throw.</p>
        <div class="hero-actions">
          <a class="btn btn-primary" routerLink="/book">Book a class</a>
          <a class="btn btn-secondary" routerLink="/classes">See the classes</a>
        </div>
      </div>
      <svg class="hero-art" viewBox="0 0 400 300" focusable="false" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 272H388" stroke-width="4" />
        <ellipse cx="100" cy="274" rx="92" ry="6" fill="currentColor" fill-opacity="0.18" stroke="none" />
        <ellipse cx="216" cy="274" rx="26" ry="4" fill="currentColor" fill-opacity="0.18" stroke="none" />
        <ellipse cx="290" cy="275" rx="46" ry="5" fill="currentColor" fill-opacity="0.18" stroke="none" />
        <ellipse cx="359" cy="276" rx="34" ry="4" fill="currentColor" fill-opacity="0.18" stroke="none" />
        <path d="M72 272L82 246H118L128 272" fill="var(--c-art-4)" />
        <ellipse cx="100" cy="242" rx="84" ry="13" fill="var(--c-art-4)" />
        <path d="M64 236C54 208 60 172 78 146H122C140 172 146 208 136 236C122 245 78 245 64 236Z" fill="var(--c-art-1)" />
        <ellipse cx="100" cy="146" rx="22" ry="6" fill="var(--c-on-clay)" fill-opacity="0.35" />
        <path d="M74 214C70 194 74 174 82 158" stroke="var(--c-on-clay)" stroke-opacity="0.55" stroke-width="4" />
        <circle cx="118" cy="196" r="2" fill="currentColor" stroke="none" /><circle cx="88" cy="226" r="2" fill="currentColor" stroke="none" /><circle cx="124" cy="172" r="2" fill="currentColor" stroke="none" />
        <path d="M196 224H236V264C236 274 196 274 196 264Z" fill="var(--c-art-3)" />
        <path d="M236 236C248 236 248 254 236 254" />
        <path d="M204 216C198 208 210 204 204 196M216 216C210 208 222 204 216 196M228 216C222 208 234 204 228 196" stroke-width="2.5" />
        <path d="M282 84H298V114C330 130 334 200 320 262C312 276 268 276 260 262C246 200 250 130 282 114Z" fill="var(--c-art-2)" />
        <ellipse cx="290" cy="84" rx="8" ry="2.5" fill="var(--c-on-clay)" fill-opacity="0.35" />
        <path d="M254 190C274 202 308 202 328 190" />
        <path d="M282 114C282 128 276 130 276 140C276 148 288 148 288 140C288 132 290 126 290 114Z" fill="var(--c-art-3)" />
        <path d="M270 176C268 198 270 230 274 250" stroke="var(--c-on-clay)" stroke-opacity="0.55" stroke-width="4" />
        <path d="M326 252C328 278 390 278 392 252Z" fill="var(--c-art-3)" />
        <path d="M332 264C348 270 372 270 388 264" />
        <ellipse cx="359" cy="252" rx="33" ry="5" fill="var(--c-on-clay)" fill-opacity="0.35" />
        <path d="M338 232C340 250 380 250 382 232Z" fill="var(--c-art-4)" />
        <ellipse cx="360" cy="232" rx="22" ry="4" fill="var(--c-on-clay)" fill-opacity="0.35" />
        <circle cx="40" cy="60" r="2.5" fill="currentColor" fill-opacity="0.5" stroke="none" /><circle cx="70" cy="108" r="2" fill="currentColor" fill-opacity="0.5" stroke="none" /><circle cx="190" cy="70" r="2.5" fill="currentColor" fill-opacity="0.5" stroke="none" />
        <circle cx="352" cy="110" r="2.5" fill="currentColor" fill-opacity="0.5" stroke="none" /><circle cx="380" cy="168" r="2" fill="currentColor" fill-opacity="0.5" stroke="none" /><circle cx="160" cy="30" r="2" fill="currentColor" fill-opacity="0.5" stroke="none" />
      </svg>
      <svg class="wave" viewBox="0 0 1440 60" preserveAspectRatio="none" focusable="false" aria-hidden="true"><path d="M0 60V26C180 6 330 50 560 40S960 6 1180 22C1300 31 1380 38 1440 28V60Z" /></svg>
    </section>

    <section class="home-section home-steps band band-sage" aria-labelledby="home-steps">
      <h2 id="home-steps">How booking works</h2>
      <p>Book a place in a class in three steps. No payment is taken when you book.</p>
      <ol role="list">
        <li class="home-step"><app-icon name="calendar" /> <span>Choose a class and a time.</span></li>
        <li class="home-step"><app-icon name="user" /> <span>Enter your name and e-mail.</span></li>
        <li class="home-step"><app-icon name="check" /> <span>Review everything, then confirm.</span></li>
      </ol>
    </section>

    <section class="home-section home-classes band" aria-labelledby="home-classes" [attr.aria-busy]="view().kind === 'loading' ? 'true' : 'false'">
      <h2 id="home-classes">Our classes</h2>
      @switch (view().kind) {
        @case ('loading') {
          <ul class="class-grid home-grid" aria-hidden="true">
            @for (n of slots; track n) {
              <li appClassCardSkeleton></li>
            }
          </ul>
        }
        @case ('error') {
          <div class="state-box">
            <p><app-status kind="error">{{ errorMessage() }}</app-status></p>
            <button type="button" (click)="retry()">Retry</button>
          </div>
        }
        @default {
          <ul class="class-grid home-grid">
            @for (item of items(); track item.slug) {
              <li appClassCard [item]="item"></li>
            }
          </ul>
          <p class="home-more"><a class="btn btn-secondary" routerLink="/classes">Browse classes</a></p>
        }
      }
    </section>

    <section class="home-section home-next band band-butter" aria-labelledby="home-next" [attr.aria-busy]="view().kind === 'loading' ? 'true' : 'false'">
      <h2 id="home-next">Next available</h2>
      @if (view().kind === 'loading') {
        <ul class="next-list" aria-hidden="true">
          @for (n of nextSlots; track n) {
            <li class="next-item skeleton-card"><span class="next-class skeleton-fill"></span><span class="next-when skeleton-fill"></span><span class="next-seats skeleton-fill"></span><span class="next-action skeleton-fill"></span></li>
          }
        </ul>
      } @else if (next().length > 0) {
        <ul class="next-list">
          @for (s of next(); track s.session) {
            <li class="next-item" [attr.data-tint]="s.picture">
              <p class="next-class">{{ s.title }}</p>
              <p class="next-when"><app-icon name="calendar" /> {{ when(s) }}</p>
              <p class="next-seats"><app-icon name="seat" /> {{ seatsText(s) }}</p>
              <a class="btn btn-primary next-action" routerLink="/book/time" [queryParams]="query(s)" [attr.aria-label]="'Book ' + s.title + ', ' + when(s)">Book</a>
            </li>
          }
        </ul>
      } @else {
        <p>No session has a free seat in the next days. See the classes for later times.</p>
      }
    </section>

    <section class="home-section home-about band" aria-labelledby="home-about">
      <div class="about-text">
        <h2 id="home-about">About the studio</h2>
        <p>Kiln and Clay Studio teaches pottery in six classes, from the wheel to a class for small hands. Times are shown in Singapore time.</p>
        <p><a routerLink="/about">More about the studio</a></p>
      </div>
      <ul class="about-facts">
        <li><app-icon name="check" /> No payment is taken when you book.</li>
        <li><app-icon name="calendar" /> Cancel or change a booking under Manage a booking.</li>
        <li><app-icon name="user" /> Groups of one to four people.</li>
      </ul>
    </section>`,
})
export class HomePage {
  private readonly api = inject(BookingApi);
  private readonly pending = inject(PendingTasks);
  private readonly again = new BehaviorSubject(0);

  protected readonly slots = Array.from({ length: HOME_CLASS_COUNT }, (_, i) => i);
  protected readonly nextSlots = Array.from({ length: NEXT_COUNT }, (_, i) => i);
  protected readonly view = signal<View>({ kind: 'loading' });

  constructor() {
    this.again
      .pipe(
        tap(() => this.view.set({ kind: 'loading' })),
        switchMap(() => {
          const done = this.pending.add();
          return this.api.listClasses({ page_size: String(HOME_CLASS_COUNT) }).pipe(
            map((list): View => ({ kind: 'ready', items: list.results })),
            catchError((error: unknown) => of<View>({ kind: 'error', message: error instanceof ApiError ? error.message : 'Something went wrong. Please try again.' })),
            finalize(done),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((view) => this.view.set(view));
  }

  protected readonly items = (): ClassListItem[] => {
    const view = this.view();
    return view.kind === 'ready' ? view.items : [];
  };
  protected readonly errorMessage = (): string => {
    const view = this.view();
    return view.kind === 'error' ? view.message : '';
  };

  /** The next sessions with a free seat: the earliest `next_session` of each class, no new request. */
  protected readonly next = computed<NextItem[]>(() =>
    this.items()
      .flatMap((c) => (c.next_session && c.next_session.seats_left >= 1 ? [{ slug: c.slug, title: c.title, picture: c.picture, session: c.next_session.id, startsAt: c.next_session.starts_at, seats: c.next_session.seats_left }] : []))
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
      .slice(0, NEXT_COUNT),
  );

  protected when = (s: NextItem): string => formatSession(s.startsAt);
  protected seatsText = (s: NextItem): string => `${count(s.seats, 'seat', 'seats')} left`;
  protected query = (s: NextItem): Record<string, string> => ({ class: s.slug, session: String(s.session), participants: '1' });

  protected retry(): void {
    this.again.next(this.again.value + 1);
  }
}
