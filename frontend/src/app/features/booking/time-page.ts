import { ChangeDetectionStrategy, Component, PendingTasks, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { BehaviorSubject, catchError, combineLatest, distinctUntilChanged, finalize, map, of, switchMap, tap } from 'rxjs';
import { ApiError } from '../../core/api/api-error';
import { BookingApi, SessionListParams } from '../../core/api/booking-api';
import { WHOLE, isSlug } from '../../core/api/class-query';
import { ClassListItem, Quote, SessionListItem } from '../../core/api/generated';
import { BROWSER_ZONE, STUDIO_ZONE, formatSession, formatStudioDay, formatStudioTime, formatVisitorTime, studioDayKey } from '../../core/format';
import { LiveRegionService } from '../../core/live-region.service';
import { count } from '../../core/plural';
import { DAYS, LEVELS } from '../../core/validation/validators';
import { BookingSummary } from '../../ui/booking-summary';
import { useBottomBar } from '../../ui/bottom-bar';
import { Status } from '../../ui/status';
import { Stepper } from '../../ui/stepper';
import { BookingStore } from './booking-store';
import { PriceArea } from './price-area';

/** One page holds every session of a class: 12 open days of at most 3 slots (SPEC.md 5.7), well under the cap of 100. */
const PAGE_SIZE = '100';
const LEVEL_LABELS: [string, string][] = [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']];
const DAY_LABELS: [string, string][] = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
const PARTICIPANTS = [1, 2, 3, 4];

/** The URL as step 1 reads it (SPEC.md 5.11). Every value is checked here and replaced by a safe default. */
interface UrlState {
  classSlug: string;
  level: string;
  day: string;
  session: number | null;
  participants: number;
  participantsChanged: boolean;
}

type View = { kind: 'idle' } | { kind: 'loading' } | { kind: 'ready'; sessions: SessionListItem[]; more: boolean } | { kind: 'error'; message: string };

interface Group {
  key: string;
  heading: string;
  sessions: SessionListItem[];
}

function readUrl(map: { get(name: string): string | null }): UrlState {
  const slug = map.get('class') ?? '';
  const level = map.get('level') ?? '';
  const day = map.get('day') ?? '';
  const session = map.get('session') ?? '';
  const raw = map.get('participants');
  const good = raw !== null && /^[1-4]$/.test(raw);
  return {
    classSlug: isSlug(slug) ? slug : '',
    level: (LEVELS as readonly string[]).includes(level) ? level : '',
    day: (DAYS as readonly string[]).includes(day) ? day : '',
    session: WHOLE.test(session) ? Number(session) : null,
    participants: good ? Number(raw) : 1,
    participantsChanged: raw !== null && !good,
  };
}

/** Step 1 of the booking flow (F-SESS-02 to F-SESS-05, F-TIME-01). The URL holds the class, filters, session and participants. */
@Component({
  selector: 'app-time-page',
  imports: [RouterLink, Status, Stepper, PriceArea, BookingSummary],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Choose a time</h1>
    <app-stepper [current]="1" />
    <div class="flow">
    @if (classTitle(); as title) {
      <app-booking-summary [title]="title" [when]="selected() ? studioText(selected()!) : ''" [participants]="url().participants" [total]="quoted()?.total ?? ''" />
    } @else if (view().kind === 'loading' && url().classSlug !== '') {
      <div class="summary-skeleton skeleton-fill" aria-hidden="true"></div>
    }
    <div class="flow-main">
    <div class="time-controls">
      <div class="field">
        <label for="time-class">Class</label>
        <select id="time-class" (change)="pickClass($any($event.target).value)">
          <option value="" [selected]="classSlug() === ''">Choose a class</option>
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
      @if (classSlug() === '') {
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
      <div class="field">
        <label for="time-day">Day of the week</label>
        <select id="time-day" (change)="go({ day: $any($event.target).value })">
          <option value="" [selected]="url().day === ''">Any day</option>
          @for (day of days; track day[0]) {
            <option [value]="day[0]" [selected]="url().day === day[0]">{{ day[1] }}</option>
          }
        </select>
      </div>
    </div>
    @if (classSlug() !== '') {
      <p class="about-link"><a [routerLink]="['/classes', classSlug()]">About this class</a></p>
    }
    @if (url().participantsChanged) {
      <p class="note">The number of participants was changed to 1. Choose from 1 to 4.</p>
    }

    <section aria-label="Sessions" [attr.aria-busy]="view().kind === 'loading' ? 'true' : 'false'">
      @switch (view().kind) {
        @case ('idle') {
          <p>Choose a class to see its times.</p>
        }
        @case ('loading') {
          <div class="session-day-skeleton skeleton-fill" aria-hidden="true"></div>
          <ul class="session-list" aria-hidden="true">
            @for (n of skeletons; track n) {
              <li class="session skeleton-card"><span class="session-skeleton skeleton-fill"></span></li>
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
          @if (groups().length === 0) {
            <div class="state-box">
              <p>No sessions match these filters.</p>
              @if (filtered()) {
                <button type="button" (click)="clearFilters()">Clear filters</button>
              }
            </div>
          } @else {
            @if (more()) {
              <p>More sessions match. Choose a day to narrow the list.</p>
            }
            <fieldset class="session-days">
              <legend>Choose a time</legend>
              @for (group of groups(); track group.key) {
                <h2><time [attr.datetime]="group.key">{{ group.heading }}</time></h2>
                <ul class="session-list">
                  @for (s of group.sessions; track s.id) {
                    <li class="session">
                      <input type="radio" name="session" [id]="'session-' + s.id" [value]="s.id" [checked]="selectedId() === s.id" [disabled]="!canSelect(s)" [attr.aria-describedby]="canSelect(s) ? null : 'reason-' + s.id" (change)="pick(s.id)" />
                      <label [for]="'session-' + s.id">
                        @if (classSlug() === '') {
                          <strong>{{ s.class.title }}</strong>
                        }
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
                          <span>No later session with seats{{ laterScope() }}</span>
                        }
                      }
                    </li>
                  }
                </ul>
              }
            </fieldset>
          }
        }
      }
    </section>

    @if (classSlug() !== '') {
      <app-price-area [classSlug]="classSlug()" [participants]="url().participants" (quoted)="quoted.set($event)" />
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

  protected readonly levels = LEVEL_LABELS;
  protected readonly days = DAY_LABELS;
  protected readonly participantOptions = PARTICIPANTS;
  protected readonly skeletons = [1, 2, 3];

  protected readonly url = signal<UrlState>(readUrl({ get: () => null }));
  protected readonly classes = signal<ClassListItem[]>([]);
  protected readonly view = signal<View>({ kind: 'loading' });
  /** The latest quote of the price area. */
  protected readonly quoted = signal<Quote | null>(null);

  /** The chosen class: the URL value, when the studio has that class. */
  protected readonly classSlug = computed(() => (this.classes().some((c) => c.slug === this.url().classSlug) ? this.url().classSlug : ''));
  protected readonly filtered = computed(() => this.url().day !== '' || (this.classSlug() === '' && this.url().level !== ''));
  protected readonly sessions = computed(() => {
    const view = this.view();
    return view.kind === 'ready' ? view.sessions : [];
  });
  protected readonly more = computed(() => {
    const view = this.view();
    return view.kind === 'ready' && view.more;
  });
  /** Under a day filter the search for a later session saw only that weekday, so the line says so. */
  protected readonly laterScope = computed(() => {
    const day = DAY_LABELS.find(([key]) => key === this.url().day);
    return day ? ` on a ${day[1]}` : '';
  });
  protected readonly groups = computed<Group[]>(() => {
    const groups: Group[] = [];
    for (const s of this.sessions()) {
      const key = studioDayKey(s.starts_at);
      const last = groups[groups.length - 1];
      if (last?.key === key) last.sessions.push(s);
      else groups.push({ key, heading: formatStudioDay(s.starts_at), sessions: [s] });
    }
    return groups;
  });
  protected readonly classTitle = computed(() => this.classes().find((c) => c.slug === this.classSlug())?.title ?? '');
  protected readonly selected = computed(() => this.sessions().find((s) => s.id === this.url().session && this.canSelect(s)) ?? null);
  protected readonly selectedId = () => this.selected()?.id ?? null;
  protected readonly errorMessage = () => {
    const view = this.view();
    return view.kind === 'error' ? view.message : '';
  };

  constructor() {
    useBottomBar(() => true);
    combineLatest([
      this.route.queryParamMap.pipe(
        map(readUrl),
        tap((state) => this.url.set(state)),
        map((state) => [state.classSlug, state.level, state.day].join('|')),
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
        if (view.kind === 'ready') this.live.announce(`${count(view.sessions.length, 'session', 'sessions')} found`);
        else if (view.kind === 'error') this.live.announce(view.message);
      });
  }

  /** The classes first (they say which class slugs exist), then the sessions when a class or a level is chosen. */
  private load() {
    const classes$ = this.known ? of(this.known) : this.api.listClasses({ page_size: '50' }).pipe(map((list) => list.results), tap((list) => (this.known = list)));
    return classes$.pipe(
      tap((list) => this.classes.set(list)),
      switchMap(() => {
        const url = this.url();
        const slug = this.classSlug();
        if (slug === '' && url.level === '') return of<View>({ kind: 'idle' });
        const params: Record<string, string> = {};
        if (slug !== '') params['class'] = slug;
        else params['level'] = url.level;
        if (url.day !== '') params['day'] = url.day;
        params['page_size'] = PAGE_SIZE;
        return this.api.listSessions(params as SessionListParams).pipe(map((list): View => ({ kind: 'ready', sessions: list.results, more: list.next !== null })));
      }),
    );
  }

  protected people = (n: number): string => count(n, 'person', 'people');
  protected studioText = (s: SessionListItem): string => `${formatStudioTime(s.starts_at)} SGT, ${STUDIO_ZONE}`;
  protected visitorText = (s: SessionListItem): string => (this.zone === STUDIO_ZONE ? '' : `Your time: ${formatVisitorTime(s.starts_at, this.zone)} (${this.zone})`);
  protected when = (s: SessionListItem): string => formatSession(s.starts_at);
  protected seatsText = (s: SessionListItem): string => count(s.seats_left, 'seat', 'seats') + ' left';
  protected shortText = (s: SessionListItem): string => `Only ${this.seatsText(s)}`;
  protected canSelect = (s: SessionListItem): boolean => !s.sold_out && s.seats_left >= this.url().participants;

  /** The next session of the same class, later than this one, with room for the group (F-SESS-04). */
  protected nextAvailable(s: SessionListItem): SessionListItem | null {
    return this.sessions().find((o) => o.class.slug === s.class.slug && o.starts_at > s.starts_at && this.canSelect(o)) ?? null;
  }

  /** The step 1 URL parameters for choosing one session: the class and filters kept, the session and number written. */
  protected choice(id: number): Record<string, string> {
    const url = this.url();
    const query: Record<string, string> = {};
    if (this.classSlug() !== '') query['class'] = this.classSlug();
    else if (url.level !== '') query['level'] = url.level;
    if (url.day !== '') query['day'] = url.day;
    query['session'] = String(id);
    query['participants'] = String(url.participants);
    return query;
  }

  protected pick(id: number): void {
    this.go({ session: String(id) });
  }

  protected pickClass(slug: string): void {
    this.go({ class: slug, session: '', level: '' });
  }

  protected clearFilters(): void {
    this.go({ level: '', day: '' });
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
