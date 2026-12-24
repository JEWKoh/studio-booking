import { ChangeDetectionStrategy, Component, PendingTasks, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { BehaviorSubject, catchError, finalize, map, of, switchMap, tap } from 'rxjs';
import { ApiError } from '../core/api/api-error';
import { BookingApi } from '../core/api/booking-api';
import { ClassListItem } from '../core/api/generated';
import { capitalise, priceText } from '../core/format';
import { ClassPicture } from '../features/classes/class-picture';
import { Status } from '../ui/status';

/** The studio has six classes; Home shows all of them, and the loading state shows the same number of placeholders. */
export const HOME_CLASS_COUNT = 6;

type View = { kind: 'loading' } | { kind: 'ready'; items: ClassListItem[] } | { kind: 'error'; message: string };

/** Home as a landing page (F-UX-02): hero, how booking works, the classes, a short about. Drawings are inline SVG in currentColor. */
@Component({
  selector: 'app-home-page',
  imports: [RouterLink, ClassPicture, Status],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="hero">
      <div class="hero-text">
        <h1>Kiln and Clay Studio</h1>
        <p class="lead">Pottery classes in Singapore for beginners and for people who already throw.</p>
        <a class="btn btn-primary" routerLink="/book">Book a class</a>
      </div>
      <svg class="hero-art" viewBox="0 0 200 150" focusable="false" aria-hidden="true">
        <line x1="12" y1="128" x2="188" y2="128" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
        <path d="M82 128 C60 104 62 80 80 66 C70 54 74 38 86 30 L114 30 C126 38 130 54 120 66 C138 80 140 104 118 128 Z" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="3" stroke-linejoin="round" />
        <path d="M70 92 C90 100 110 100 130 92 M66 108 C88 116 112 116 134 108" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        <path d="M84 48 L116 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        <path d="M22 128 C20 112 30 106 48 106 C66 106 76 112 74 128 Z" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="3" stroke-linejoin="round" />
        <path d="M146 128 L146 96 L178 96 L178 128 Z" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="3" stroke-linejoin="round" />
        <path d="M178 104 C192 104 192 120 178 120" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
        <path d="M156 86 C152 80 160 78 156 72 M168 86 C164 80 172 78 168 72" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        <circle cx="30" cy="40" r="3" fill="currentColor" /><circle cx="46" cy="58" r="2" fill="currentColor" /><circle cx="26" cy="72" r="2" fill="currentColor" />
      </svg>
    </section>

    <section class="home-section home-steps" aria-labelledby="home-steps">
      <h2 id="home-steps">How booking works</h2>
      <p>Book a place in a class in three steps. No payment is taken when you book.</p>
      <ol role="list">
        <li class="home-step">Choose a class and a time.</li>
        <li class="home-step">Enter your name and e-mail.</li>
        <li class="home-step">Review everything, then confirm.</li>
      </ol>
    </section>

    <section class="home-section" aria-labelledby="home-classes" [attr.aria-busy]="view().kind === 'loading' ? 'true' : 'false'">
      <h2 id="home-classes">Our classes</h2>
      @switch (view().kind) {
        @case ('loading') {
          <ul class="class-grid home-grid" aria-hidden="true">
            @for (n of slots; track n) {
              <li class="class-card skeleton-card">
                <span class="class-picture-slot skeleton-fill"></span>
                <span class="card-title-slot skeleton-fill"></span>
                <span class="facts card-facts-slot skeleton-fill"></span>
                <span class="card-action-slot skeleton-fill"></span>
              </li>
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
              <li class="class-card" data-testid="home-class-card">
                <div class="class-picture-slot"><app-class-picture [picture]="item.picture" /></div>
                <h3 class="card-title-slot"><a [routerLink]="['/classes', item.slug]">{{ item.title }}</a></h3>
                <ul class="facts card-facts-slot">
                  <li>{{ level(item) }}</li>
                  <li>{{ item.duration_minutes }} minutes</li>
                  <li>{{ price(item) }} per person</li>
                </ul>
                <a class="btn btn-primary card-action-slot" [routerLink]="['/classes', item.slug]" [attr.aria-label]="'View and book ' + item.title">View and book</a>
              </li>
            }
          </ul>
          <p class="home-more"><a class="btn" routerLink="/classes">Browse classes</a></p>
        }
      }
    </section>

    <section class="home-section home-about" aria-labelledby="home-about">
      <h2 id="home-about">About the studio</h2>
      <p>Kiln and Clay Studio teaches pottery in six classes, from the wheel to a class for small hands. Times are shown in Singapore time.</p>
      <p><a routerLink="/about">More about the studio</a></p>
    </section>`,
})
export class HomePage {
  private readonly api = inject(BookingApi);
  private readonly pending = inject(PendingTasks);
  private readonly again = new BehaviorSubject(0);

  protected readonly slots = Array.from({ length: HOME_CLASS_COUNT }, (_, i) => i);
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
  protected level = (item: ClassListItem): string => capitalise(item.level);
  protected price = (item: ClassListItem): string => priceText(item.currency, item.price_per_person);

  protected retry(): void {
    this.again.next(this.again.value + 1);
  }
}
