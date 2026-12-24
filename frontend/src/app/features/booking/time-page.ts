import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, PendingTasks, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { BehaviorSubject, catchError, combineLatest, distinctUntilChanged, finalize, map, of, switchMap, tap } from 'rxjs';
import { ApiError } from '../../core/api/api-error';
import { BookingApi, SessionListParams } from '../../core/api/booking-api';
import { WHOLE, isSlug } from '../../core/api/class-query';
import { ClassListItem, Quote, SessionListItem } from '../../core/api/generated';
import { dayLong } from '../../core/calendar';
import { CUTOFF_DAY } from '../../core/cutoff';
import { BROWSER_ZONE, STUDIO_ZONE, capitalise, formatSession, formatStudioDay, formatStudioTime, formatVisitorTime, priceText, studioDayKey } from '../../core/format';
import { LiveRegionService } from '../../core/live-region.service';
import { count } from '../../core/plural';
import { LEVELS } from '../../core/validation/validators';
import { BookingSummary } from '../../ui/booking-summary';
import { useBottomBar } from '../../ui/bottom-bar';
import { DayCalendar } from '../../ui/day-calendar';
import { Icon } from '../../ui/icon';
import { Status } from '../../ui/status';
import { Stepper } from '../../ui/stepper';
import { BookingStore } from './booking-store';
import { PriceArea } from './price-area';

/** One page holds every session of a class: 12 open days of at most 3 slots, or one a day for each of the 6 classes (SPEC.md 5.7), well under the cap of 100. */
const PAGE_SIZE = '100';
const LEVEL_LABELS: [string, string][] = [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']];
const PARTICIPANTS = [1, 2, 3, 4];

/** The URL as step 1 reads it (SPEC.md 5.11). Every value is checked here and replaced by a safe default. The day is not in the URL (D-117). */
interface UrlState {
  classSlug: string;
  level: string;
  session: number | null;
  participants: number;
  participantsChanged: boolean;
}

type View = { kind: 'loading' } | { kind: 'ready'; sessions: SessionListItem[]; more: boolean } | { kind: 'error'; message: string };

/** A session with its studio day, worked out once. */
interface Dated {
  s: SessionListItem;
  day: string;
}

/** The sessions of one class on the chosen day, with the facts of the class (for "All classes"). */
interface ClassGroup {
  slug: string;
  title: string;
  level: string;
  minutes: number | null;
  price: string;
  sessions: SessionListItem[];
}

function readUrl(map: { get(name: string): string | null }): UrlState {
  const slug = map.get('class') ?? '';
  const level = map.get('level') ?? '';
  const session = map.get('session') ?? '';
  const raw = map.get('participants');
  const good = raw !== null && /^[1-4]$/.test(raw);
  return {
    classSlug: isSlug(slug) ? slug : '',
    level: (LEVELS as readonly string[]).includes(level) ? level : '',
    session: WHOLE.test(session) ? Number(session) : null,
    participants: good ? Number(raw) : 1,
    participantsChanged: raw !== null && !good,
  };
}

/**
 * Step 1 of the booking flow (F-SESS-02 to F-SESS-05, F-TIME-01, F-CAL-01 to F-CAL-07). The URL holds the class, the level, the session and the
 * participants; the day is chosen in the calendar and is not in the URL (D-117). The page asks for the sessions once for each class choice (one request for
 * "All classes") and builds the calendar and the list of the day from that answer in the browser, so a month, a day, the participants or the level never
 * send a request (SPEC.md 5.4).
 */
@Component({
  selector: 'app-time-page',
  imports: [RouterLink, NgTemplateOutlet, Status, Stepper, PriceArea, BookingSummary, DayCalendar, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Choose a time</h1>
    <app-stepper [current]="1" />
    <div class="flow flow-time">
    <div class="flow-main">
    <div class="time-controls">
      <div class="field">
        <label for="time-class">Class</label>
        <select id="time-class" (change)="pickClass($any($event.target).value)">
          <option value="" [selected]="classSlug() === ''">All classes</option>
          @for (c of classes(); track c.slug) {
            <option [value]="c.slug" [selected]="c.slug === classSlug()">{{ c.title }}</option>
          }
        </select>
      </div>
      <div class="field">
        <label for="time-participants">Participants</label>
        <select id="time-participants" (change)="go({ participants: $any($event.target).value })">
          @for (n of participantOptions; track n) {
            <option [value]="n" [selected]="n === url().participants">{{ people(n) }}</option>
          }
        </select>
      </div>
      @if (slugForUi() === '') {
        <div class="field">
          <label for="time-level">Level</label>
          <select id="time-level" (change)="go({ level: $any($event.target).value })">
            <option value="" [selected]="url().level === ''">Any level</option>
            @for (level of levels; track level[0]) {
              <option [value]="level[0]" [selected]="url().level === level[0]">{{ level[1] }}</option>
            }
          </select>
        </div>
      }
    </div>
    @if (slugForUi() !== '') {
      <p class="about-link"><a [routerLink]="['/classes', slugForUi()]">About this class</a></p>
    }
    @if (url().participantsChanged) {
      <p class="note">The number of participants was changed to 1. Choose from 1 to 4.</p>
    }

    <app-day-calendar [cutoff]="cutoff" [counts]="dayCounts()" [selected]="selectedDay()" [lastDay]="lastDay()" [loading]="view().kind !== 'ready'" (picked)="pickDay($event)" />

    <section class="day-panel" aria-label="Sessions" [attr.aria-busy]="view().kind === 'loading' ? 'true' : 'false'">
      @if (view().kind === 'ready') {
        <h2><time [attr.datetime]="selectedDay()">{{ dayHeading() }}</time></h2>
      }
      <p class="day-status">{{ statusText() }}</p>
      @switch (view().kind) {
        @case ('loading') {
          <div class="session-day-skeleton skeleton-fill" aria-hidden="true"></div>
          @if (url().classSlug === '') {
            @for (n of groupSkeletons; track n) {
              <div class="class-group-skeleton skeleton-fill" aria-hidden="true"></div>
            }
          } @else {
            <ul class="session-list" aria-hidden="true">
              @for (n of skeletons; track n) {
                <li class="session skeleton-card"><span class="session-skeleton skeleton-fill"></span></li>
              }
            </ul>
          }
        }
        @case ('error') {
          <div class="state-box">
            <p><app-status kind="error">{{ errorMessage() }}</app-status></p>
            <button type="button" (click)="retry()">Retry</button>
          </div>
        }
        @default {
          @if (more()) {
            <p>More sessions exist than the calendar shows. Choose one class to see its days.</p>
          }
          @if (filtered() && visible().length === 0) {
            <div class="state-box">
              <button type="button" (click)="clearFilters()">Clear filters</button>
            </div>
          } @else if (daySessions().length > 0) {
            <fieldset class="session-days">
              <legend>Choose a time</legend>
              @if (classSlug() !== '') {
                <ul class="session-list">
                  @for (s of daySessions(); track s.id) {
                    <ng-container *ngTemplateOutlet="row; context: { $implicit: s }" />
                  }
                </ul>
              } @else {
                @for (group of groups(); track group.slug) {
                  <div class="class-group" role="group" [attr.aria-labelledby]="'group-' + group.slug">
                    <h3 [id]="'group-' + group.slug">{{ group.title }}</h3>
                    <ul class="facts">
                      <li class="pill">{{ group.level }}</li>
                      @if (group.minutes !== null) {
                        <li><app-icon name="clock" /> {{ group.minutes }} minutes</li>
                      }
                      @if (group.price !== '') {
                        <li>{{ group.price }} per person</li>
                      }
                    </ul>
                    <ul class="session-list">
                      @for (s of group.sessions; track s.id) {
                        <ng-container *ngTemplateOutlet="row; context: { $implicit: s }" />
                      }
                    </ul>
                  </div>
                }
              }
            </fieldset>
          }
        }
      }
    </section>

    <ng-template #row let-s>
      <li class="session">
        <input type="radio" name="session" [id]="'session-' + s.id" [value]="s.id" [checked]="selectedId() === s.id" [disabled]="!canSelect(s)" [attr.aria-describedby]="canSelect(s) ? null : 'reason-' + s.id" (change)="pick(s.id)" />
        <label [for]="'session-' + s.id">
          <span>{{ studioText(s) }}</span>
          @if (visitorText(s); as local) {
            <span class="session-local">{{ local }}</span>
          }
          @if (canSelect(s)) {
            <span>{{ seatsText(s) }}</span>
          }
        </label>
        @if (!canSelect(s)) {
          <span [id]="'reason-' + s.id">
            @if (s.sold_out) {
              <app-status kind="sold-out">no seats left</app-status>
            } @else {
              <app-status kind="warning">{{ shortText(s) }}</app-status>
            }
          </span>
          @if (nextAvailable(s); as next) {
            <a [routerLink]="'/book/time'" [queryParams]="choice(next.id)">Next available: {{ when(next) }}</a>
          } @else {
            <span>No later session with seats</span>
          }
        }
      </li>
    </ng-template>
    </div>

    @if (summaryTitle(); as title) {
      <app-booking-summary [title]="title" [when]="selected() ? whenText(selected()!) : ''" [participants]="url().participants" [total]="quoted()?.total ?? ''" />
    } @else if (view().kind === 'loading' && url().classSlug !== '') {
      <div class="summary-skeleton skeleton-fill" aria-hidden="true"></div>
    }

    <div class="flow-after">
    @if (summaryClass() !== '') {
      <app-price-area [classSlug]="summaryClass()" [participants]="url().participants" (quoted)="quoted.set($event)" />
    }

    <div class="continue-row">
      <button type="button" class="btn btn-primary" [disabled]="selected() === null" [attr.aria-describedby]="selected() === null ? 'continue-hint' : null" (click)="next()">Continue</button>
      @if (selected() === null) {
        <span id="continue-hint">Choose a time to continue</span>
      }
    </div>
    </div>
    </div>`,
})
export class TimePage {
  private readonly api = inject(BookingApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly live = inject(LiveRegionService);
  private readonly store = inject(BookingStore);
  private readonly pending = inject(PendingTasks);
  private readonly zone = inject(BROWSER_ZONE);
  private readonly again = new BehaviorSubject(0);
  private known: ClassListItem[] | null = null;
  /** False until the first status text of the page has come; that one is not announced. */
  private opened = false;

  /** The first day the calendar allows (F-CAL-06). */
  protected readonly cutoff = inject(CUTOFF_DAY);
  protected readonly levels = LEVEL_LABELS;
  protected readonly participantOptions = PARTICIPANTS;
  protected readonly skeletons = [1];
  protected readonly groupSkeletons = [1, 2, 3, 4, 5, 6];

  protected readonly url = signal<UrlState>(readUrl({ get: () => null }));
  protected readonly classes = signal<ClassListItem[]>([]);
  protected readonly view = signal<View>({ kind: 'loading' });
  /** The latest quote of the price area. */
  protected readonly quoted = signal<Quote | null>(null);
  /** The day the visitor pressed in the calendar. Reset when the class changes or another session is chosen by a link. */
  private readonly pickedDay = signal<string | null>(null);

  /** The chosen class: the URL value, when the studio has that class. */
  protected readonly classSlug = computed(() => (this.classes().some((c) => c.slug === this.url().classSlug) ? this.url().classSlug : ''));
  /** The class that the filters and the link show: the chosen class, and while the classes are not here yet the one of the URL, so that the Level select and the link do not appear and go. */
  protected readonly slugForUi = computed(() => (this.classes().length === 0 ? this.url().classSlug : this.classSlug()));
  /** The level filter is on: with "All classes" and a level. It works in the browser on the answer that is there (no request). */
  protected readonly filtered = computed(() => this.classSlug() === '' && this.url().level !== '');
  protected readonly sessions = computed(() => {
    const view = this.view();
    return view.kind === 'ready' ? view.sessions : [];
  });
  protected readonly more = computed(() => {
    const view = this.view();
    return view.kind === 'ready' && view.more;
  });
  /** The sessions from the cutoff day on, with their studio day, after the level filter. A session before the cutoff is never offered. */
  protected readonly dated = computed<Dated[]>(() => {
    const level = this.filtered() ? this.url().level : '';
    return this.sessions()
      .map((s) => ({ s, day: studioDayKey(s.starts_at) }))
      .filter((x) => x.day >= this.cutoff && (level === '' || x.s.class.level === level));
  });
  protected readonly visible = computed(() => this.dated().map((x) => x.s));
  /** The number of sessions of each day, for the dots and the names of the calendar. */
  protected readonly dayCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const x of this.dated()) counts.set(x.day, (counts.get(x.day) ?? 0) + 1);
    return counts;
  });
  protected readonly firstDay = computed(() => [...this.dayCounts().keys()].sort()[0] ?? '');
  protected readonly lastDay = computed(() => [...this.dayCounts().keys()].sort().at(-1) ?? '');
  /** The day of the session the page came with, when that session is on offer. */
  private readonly arrivalDay = computed(() => this.dated().find((x) => x.s.id === this.url().session)?.day ?? '');
  /** The chosen day: the visitor's own, else the day of the arrival session, else the first day with a session, else the cutoff day. */
  protected readonly selectedDay = computed(() => this.pickedDay() ?? (this.arrivalDay() || this.firstDay() || this.cutoff));
  protected readonly daySessions = computed(() => this.dated().filter((x) => x.day === this.selectedDay()).map((x) => x.s));
  /** The sessions of the day by class, in the order of the catalog, for "All classes". */
  protected readonly groups = computed<ClassGroup[]>(() => {
    const day = this.daySessions();
    const order = this.classes().map((c) => c.slug);
    const rank = (slug: string): number => (order.includes(slug) ? order.indexOf(slug) : order.length);
    const slugs = [...new Set(day.map((s) => s.class.slug))].sort((a, b) => rank(a) - rank(b));
    return slugs.map((slug) => {
      const rows = day.filter((s) => s.class.slug === slug);
      const item = this.classes().find((c) => c.slug === slug);
      return {
        slug,
        title: item?.title ?? rows[0].class.title,
        level: capitalise(item?.level ?? rows[0].class.level),
        minutes: item?.duration_minutes ?? null,
        price: item ? priceText(item.currency, item.price_per_person) : '',
        sessions: rows,
      };
    });
  });
  protected readonly dayHeading = computed(() => formatStudioDay(`${this.selectedDay()}T04:00:00Z`)); // 12:00 in the studio: the day, in every zone
  protected readonly statusText = computed(() => {
    if (this.view().kind !== 'ready') return '';
    if (this.filtered() && this.visible().length === 0) return 'No sessions match these filters.';
    const n = this.daySessions().length;
    if (n > 0) return `${count(n, 'session', 'sessions')} on ${dayLong(this.selectedDay())}`;
    // Each hint is said only when it is true: another day with a session, and another class to try.
    const otherDay = this.dayCounts().size > 0;
    const otherClass = this.classSlug() !== '' && this.classes().length > 1;
    const hint = otherDay ? (otherClass ? ' Choose another day, or try another class.' : ' Choose another day.') : otherClass ? ' Try another class.' : '';
    return `No classes on this day.${hint}`;
  });
  protected readonly selected = computed(() => this.visible().find((s) => s.id === this.url().session && this.canSelect(s)) ?? null);
  protected readonly selectedId = () => this.selected()?.id ?? null;
  /** The class of the summary and the price: the chosen class, or with "All classes" the class of the chosen session. */
  protected readonly summaryClass = computed(() => this.classSlug() || this.selected()?.class.slug || '');
  protected readonly summaryTitle = computed(() => this.classes().find((c) => c.slug === this.summaryClass())?.title ?? '');
  protected readonly errorMessage = () => {
    const view = this.view();
    return view.kind === 'error' ? view.message : '';
  };

  constructor() {
    useBottomBar(() => true);
    // The count of the day, or "No classes on this day.", is said in the one polite live region of the page when the day changes or a new answer arrives
    // (F-CAL-05 R2 and R3). The first text after the page opens is not said: the route announcer and a step guard say their own sentence then.
    effect(() => {
      const text = this.statusText();
      if (text === '') return;
      untracked(() => {
        if (this.opened) this.live.announce(text);
        this.opened = true;
      });
    });
    combineLatest([
      this.route.queryParamMap.pipe(
        map(readUrl),
        tap((state) => {
          const before = this.url();
          // Another class, or another session chosen by a link, shows its own day; the visitor's pick of a day stays while the same class is on.
          if (state.classSlug !== before.classSlug || (state.session !== null && state.session !== before.session)) this.pickedDay.set(null);
          this.url.set(state);
        }),
        map((state) => state.classSlug),
        distinctUntilChanged(),
      ),
      this.again,
    ])
      .pipe(
        tap(() => this.view.set({ kind: 'loading' })),
        switchMap(() => {
          const done = this.pending.add();
          return this.load().pipe(
            catchError((error: unknown) => of<View>({ kind: 'error', message: error instanceof ApiError ? error.message : 'Something went wrong. Please try again.' })),
            finalize(done),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((view) => {
        this.view.set(view);
        if (view.kind === 'error') this.live.announce(view.message);
      });
  }

  /** The classes first (they say which class slugs exist), then the sessions: one request for the chosen class, or one for all classes. */
  private load() {
    const classes$ = this.known ? of(this.known) : this.api.listClasses({ page_size: '50' }).pipe(map((list) => list.results), tap((list) => (this.known = list)));
    return classes$.pipe(
      tap((list) => this.classes.set(list)),
      switchMap(() => {
        const slug = this.classSlug();
        const params: Record<string, string> = {};
        if (slug !== '') params['class'] = slug;
        params['page_size'] = PAGE_SIZE;
        return this.api.listSessions(params as SessionListParams).pipe(map((list): View => ({ kind: 'ready', sessions: list.results, more: list.next !== null })));
      }),
    );
  }

  protected people = (n: number): string => count(n, 'person', 'people');
  protected studioText = (s: SessionListItem): string => `${formatStudioTime(s.starts_at)} SGT, ${STUDIO_ZONE}`;
  protected visitorText = (s: SessionListItem): string => (this.zone === STUDIO_ZONE ? '' : `Your time: ${formatVisitorTime(s.starts_at, this.zone)} (${this.zone})`);
  protected when = (s: SessionListItem): string => formatSession(s.starts_at);
  /** The time row of the summary: the day and the studio time, as the visitor chose them. */
  protected whenText = (s: SessionListItem): string => `${formatSession(s.starts_at)} SGT`;
  protected seatsText = (s: SessionListItem): string => count(s.seats_left, 'seat', 'seats') + ' left';
  protected shortText = (s: SessionListItem): string => `Only ${this.seatsText(s)}`;
  protected canSelect = (s: SessionListItem): boolean => !s.sold_out && s.seats_left >= this.url().participants;

  /** The next session of the same class, later than this one, with room for the group (F-SESS-04). */
  protected nextAvailable(s: SessionListItem): SessionListItem | null {
    return this.visible().find((o) => o.class.slug === s.class.slug && o.starts_at > s.starts_at && this.canSelect(o)) ?? null;
  }

  /** The step 1 URL parameters for choosing one session: the class and the level kept, the session and number written. */
  protected choice(id: number): Record<string, string> {
    const url = this.url();
    const query: Record<string, string> = {};
    if (this.classSlug() !== '') query['class'] = this.classSlug();
    else if (url.level !== '') query['level'] = url.level;
    query['session'] = String(id);
    query['participants'] = String(url.participants);
    return query;
  }

  protected pick(id: number): void {
    this.go({ session: String(id) });
  }

  /** The visitor pressed a day. A session chosen on another day is dropped, so that Continue never holds a time that the list does not show. No request. */
  protected pickDay(day: string): void {
    this.pickedDay.set(day);
    const chosen = this.selected();
    if (chosen && studioDayKey(chosen.starts_at) !== day) this.go({ session: '' });
  }

  protected pickClass(slug: string): void {
    this.go({ class: slug, session: '', level: '' });
  }

  protected clearFilters(): void {
    this.go({ level: '' });
  }

  protected retry(): void {
    this.again.next(this.again.value + 1);
  }

  protected next(): void {
    const chosen = this.selected();
    if (!chosen) return;
    // The choice and the quote the visitor saw (with a code, if one was applied) go to the store; step 3 asks the server again (F-BOOK-09).
    this.store.syncFromUrl(new URLSearchParams({ class: chosen.class.slug, session: String(chosen.id), participants: String(this.url().participants) }));
    this.store.setQuote(this.quoted());
    void this.router.navigate(['/book/details'], { queryParams: { class: chosen.class.slug, session: String(chosen.id), participants: String(this.url().participants) } });
  }

  /** Change some URL parameters and keep the others; an empty value removes the parameter. */
  protected go(patch: Record<string, string>): void {
    const queryParams: Record<string, string | null> = {};
    for (const [name, value] of Object.entries(patch)) queryParams[name] = value === '' ? null : value;
    void this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge' });
  }
}
