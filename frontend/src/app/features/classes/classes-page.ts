import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, PendingTasks, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { BehaviorSubject, catchError, combineLatest, distinctUntilChanged, finalize, map, of, switchMap, tap } from 'rxjs';
import { ApiError } from '../../core/api/api-error';
import { BookingApi, ClassListParams } from '../../core/api/booking-api';
import { SEARCH_MAX, normaliseSearch } from '../../core/api/class-query';
import { ClassList, ClassListItem } from '../../core/api/generated';
import { capitalise, formatSession, priceText } from '../../core/format';
import { LiveRegionService } from '../../core/live-region.service';
import { count } from '../../core/plural';
import { ClassCardSkeleton } from '../../ui/class-card-skeleton';
import { Status } from '../../ui/status';
import { ClassPicture } from './class-picture';
import { Highlight } from './highlight';

/** How long typing must pause before the search runs (D-48). Enter runs it at once. */
export const SEARCH_PAUSE_MS = 300;
export const POPULAR_COUNT = 3;
export const SKELETON_COUNT = 6;

/** The URL parameters the page owns, in the order they are written (SPEC.md 5.5, 5.11). */
const NAMES = ['q', 'level', 'max_price', 'max_duration', 'day', 'ordering'] as const;
type Name = (typeof NAMES)[number];
type UrlState = Record<Name, string>;

const LEVEL_LABELS: Record<string, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
const DAY_LABELS: [string, string][] = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
const SORTS: [string, string][] = [['title', 'Name'], ['price', 'Lowest price'], ['-price', 'Highest price'], ['next_session', 'Next available session']];
const DEFAULT_SORT = 'title';

type View = { kind: 'loading' } | { kind: 'ready'; list: ClassList } | { kind: 'error'; message: string };

interface Chip {
  name: Name;
  text: string;
}

/** The Classes page (F-SRCH-01 to F-SRCH-05). The URL holds the search and the filters; the page is a view of it. */
@Component({
  selector: 'app-classes-page',
  imports: [NgTemplateOutlet, RouterLink, Status, ClassPicture, ClassCardSkeleton, Highlight],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Classes</h1>
    <form class="class-search" role="search" aria-label="Find a class" (submit)="$event.preventDefault()">
      <div class="field search-field">
        <label for="class-search">Search classes</label>
        <div class="search-row">
          <input #box id="class-search" type="search" name="q" autocomplete="off" [value]="boxText()" (input)="typed(box.value)" (keydown.enter)="enter($event, box.value)" />
          @if (boxText() !== '') {
            <button type="button" class="clear-search" (click)="clearSearch(box)">Clear search</button>
          }
        </div>
      </div>
      @if (shortened()) {
        <p class="note">Your search was shortened to {{ max }} characters.</p>
      }
      <div class="filters">
        <div class="field">
          <label for="class-level">Level</label>
          <select id="class-level" (change)="set('level', $any($event.target).value)">
            <option value="" [selected]="url().level === ''">Any level</option>
            @for (level of levels; track level[0]) {
              <option [value]="level[0]" [selected]="url().level === level[0]">{{ level[1] }}</option>
            }
          </select>
        </div>
        <div class="field">
          <label for="class-max-price">Maximum price (SGD)</label>
          <input id="class-max-price" type="text" inputmode="decimal" autocomplete="off" [value]="url().max_price" (change)="set('max_price', $any($event.target).value)" />
        </div>
        <div class="field">
          <label for="class-max-duration">Maximum duration (minutes)</label>
          <input id="class-max-duration" type="text" inputmode="numeric" autocomplete="off" [value]="url().max_duration" (change)="set('max_duration', $any($event.target).value)" />
        </div>
        <div class="field">
          <label for="class-day">Day of the week</label>
          <select id="class-day" (change)="set('day', $any($event.target).value)">
            <option value="" [selected]="url().day === ''">Any day</option>
            @for (day of days; track day[0]) {
              <option [value]="day[0]" [selected]="url().day === day[0]">{{ day[1] }}</option>
            }
          </select>
        </div>
        <div class="field">
          <label for="class-sort">Sort by</label>
          <select id="class-sort" (change)="set('ordering', $any($event.target).value)">
            @for (sort of sorts; track sort[0]) {
              <option [value]="sort[0]" [selected]="url().ordering === sort[0]">{{ sort[1] }}</option>
            }
          </select>
        </div>
      </div>
      @if (chips().length > 0) {
        <ul class="chips" aria-label="Active filters">
          @for (chip of chips(); track chip.name) {
            <li class="chip">
              <span>{{ chip.text }}</span>
              <button type="button" [attr.aria-label]="'Remove ' + chip.text" (click)="set(chip.name, '')"><span aria-hidden="true">×</span></button>
            </li>
          }
        </ul>
      }
      @if (active()) {
        <button type="button" class="clear-all" (click)="clearAll()">Clear all filters</button>
      }
    </form>

    <section class="results" data-testid="results" aria-label="Results" [attr.aria-busy]="view().kind === 'loading' ? 'true' : 'false'">
      @switch (view().kind) {
        @case ('loading') {
          <p class="result-count skeleton-fill" aria-hidden="true"></p>
          <ul class="class-grid" aria-hidden="true">
            @for (n of skeletons; track n) {
              <li appClassCardSkeleton [full]="true"></li>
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
          <p class="result-count" data-testid="result-count">{{ countText() }}</p>
          @if (items().length === 0) {
            <div class="state-box">
              <p>{{ emptyText() }}</p>
              <button type="button" (click)="clearAll()">Clear all filters</button>
            </div>
            @if (popular().length > 0) {
              <section data-testid="popular" aria-labelledby="popular-heading">
                <h2 id="popular-heading">Popular classes</h2>
                <ul class="class-grid">
                  @for (item of popular(); track item.slug) {
                    <ng-container *ngTemplateOutlet="card; context: { item: item, q: '' }" />
                  }
                </ul>
              </section>
            }
          } @else {
            <ul class="class-grid">
              @for (item of items(); track item.slug) {
                <ng-container *ngTemplateOutlet="card; context: { item: item, q: url().q }" />
              }
            </ul>
          }
        }
      }
    </section>

    <ng-template #card let-item="item" let-q="q">
      <li class="class-card" data-testid="class-card">
        <div class="class-picture-slot"><app-class-picture [picture]="item.picture" /></div>
        <h2 class="card-title-slot"><a [routerLink]="['/classes', item.slug]"><app-highlight [text]="item.title" [query]="q" /></a></h2>
        <p class="card-summary-slot"><app-highlight [text]="item.summary" [query]="q" /></p>
        <ul class="facts card-facts-slot">
          <li>{{ level(item) }}</li>
          <li>{{ item.duration_minutes }} minutes</li>
          <li>{{ price(item) }} per person</li>
        </ul>
        <p class="next-session card-next-slot">{{ nextSession(item) }}</p>
        <a class="btn btn-primary card-action-slot" routerLink="/book/time" [queryParams]="{ class: item.slug }" [attr.aria-label]="'Book ' + item.title">Book</a>
      </li>
    </ng-template>`,
})
export class ClassesPage {
  private readonly api = inject(BookingApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly live = inject(LiveRegionService);
  private readonly pending = inject(PendingTasks);
  private readonly destroyRef = inject(DestroyRef);
  private readonly again = new BehaviorSubject(0);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private latest: UrlState = emptyState();

  protected readonly max = SEARCH_MAX;
  protected readonly levels = Object.entries(LEVEL_LABELS);
  protected readonly days = DAY_LABELS;
  protected readonly sorts = SORTS;
  /** The studio has six classes, so a normal page shows six cards (the API default page size is 12). */
  protected readonly skeletons = Array.from({ length: SKELETON_COUNT }, (_, i) => i);

  /** The URL as the page reads it: only its own parameters, q already normalised. */
  protected readonly url = signal<UrlState>(emptyState());
  protected readonly shortened = signal(false);
  protected readonly boxText = signal('');
  protected readonly view = signal<View>({ kind: 'loading' });
  protected readonly popular = signal<ClassListItem[]>([]);

  constructor() {
    combineLatest([this.route.queryParamMap.pipe(map(readUrl), distinctUntilChanged((a, b) => same(a.state, b.state) && a.shortened === b.shortened)), this.again])
      .pipe(
        tap(([read]) => {
          this.url.set(read.state);
          this.latest = read.state;
          this.shortened.set(read.shortened);
          if (normaliseSearch(this.boxText()).text !== read.state.q) this.boxText.set(read.state.q);
          this.view.set({ kind: 'loading' });
        }),
        switchMap(([read]) => {
          const done = this.pending.add();
          return this.api.listClasses(toParams(read.state)).pipe(
            map((list): View => ({ kind: 'ready', list })),
            catchError((error: unknown) => of<View>({ kind: 'error', message: error instanceof ApiError ? error.message : 'Something went wrong. Please try again.' })),
            finalize(done),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((view) => {
        this.view.set(view);
        if (view.kind === 'ready') {
          this.live.announce(`${count(view.list.count, 'class', 'classes')} found`);
          if (view.list.results.length === 0) this.loadPopular();
        } else if (view.kind === 'error') {
          this.live.announce(view.message);
        }
      });
    this.destroyRef.onDestroy(() => clearTimeout(this.timer));
  }

  protected readonly items = () => {
    const view = this.view();
    return view.kind === 'ready' ? view.list.results : [];
  };
  protected readonly countText = () => {
    const view = this.view();
    return view.kind === 'ready' ? `${count(view.list.count, 'class', 'classes')} found` : '';
  };
  protected readonly errorMessage = () => {
    const view = this.view();
    return view.kind === 'error' ? view.message : '';
  };
  protected readonly emptyText = () => (this.url().q !== '' ? `No classes match \u201c${this.url().q}\u201d.` : 'No classes match these filters.');
  protected readonly active = () => NAMES.some((n) => n !== 'ordering' && this.url()[n] !== '');

  protected readonly chips = (): Chip[] => {
    const u = this.url();
    const chips: Chip[] = [];
    if (u.level !== '') chips.push({ name: 'level', text: `Level: ${LEVEL_LABELS[u.level] ?? capitalise(u.level)}` });
    if (u.max_price !== '') chips.push({ name: 'max_price', text: `Maximum price: SGD ${u.max_price}` });
    if (u.max_duration !== '') chips.push({ name: 'max_duration', text: `Maximum duration: ${u.max_duration} minutes` });
    if (u.day !== '') chips.push({ name: 'day', text: `Day: ${DAY_LABELS.find((d) => d[0] === u.day)?.[1] ?? u.day}` });
    return chips;
  };

  protected level = (item: ClassListItem): string => LEVEL_LABELS[item.level] ?? capitalise(item.level);
  protected price = (item: ClassListItem): string => priceText(item.currency, item.price_per_person);
  protected nextSession(item: ClassListItem): string {
    const next = item.next_session;
    if (!next || next.seats_left < 1) return 'No upcoming seats';
    return `Next session: ${formatSession(next.starts_at)}, ${count(next.seats_left, 'seat', 'seats')} left`;
  }

  protected typed(value: string): void {
    this.boxText.set(value);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.go({ q: value }), SEARCH_PAUSE_MS);
  }

  protected enter(event: Event, value: string): void {
    event.preventDefault();
    clearTimeout(this.timer);
    this.go({ q: value });
  }

  protected clearSearch(box: HTMLInputElement): void {
    clearTimeout(this.timer);
    this.boxText.set('');
    box.value = '';
    box.focus();
    this.go({ q: '' });
  }

  protected set(name: Name, value: string): void {
    this.go({ [name]: value.trim() });
  }

  protected clearAll(): void {
    clearTimeout(this.timer);
    this.boxText.set('');
    this.go({ q: '', level: '', max_price: '', max_duration: '', day: '', ordering: '' });
  }

  protected retry(): void {
    this.again.next(this.again.value + 1);
  }

  private go(patch: Partial<UrlState>): void {
    // `latest` already holds a change whose navigation has not finished, so quick changes do not lose each other.
    const next = { ...this.latest, ...patch };
    this.latest = next;
    const queryParams: Record<string, string> = {};
    for (const name of NAMES) {
      const value = next[name];
      if (value === '' || (name === 'ordering' && value === DEFAULT_SORT)) continue;
      queryParams[name] = value;
    }
    void this.router.navigate([], { relativeTo: this.route, queryParams });
  }

  /** Popular classes: the three with the earliest session. There is no popularity data (D-48). */
  private loadPopular(): void {
    const done = this.pending.add();
    this.api
      .listClasses({ ordering: 'next_session', page_size: String(POPULAR_COUNT) })
      .pipe(finalize(done), takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (list) => this.popular.set(list.results), error: () => this.popular.set([]) });
  }
}

function emptyState(): UrlState {
  return { q: '', level: '', max_price: '', max_duration: '', day: '', ordering: DEFAULT_SORT };
}

const same = (a: UrlState, b: UrlState): boolean => NAMES.every((n) => a[n] === b[n]);

function readUrl(map: { get(name: string): string | null }): { state: UrlState; shortened: boolean } {
  const state = emptyState();
  for (const name of NAMES) state[name] = map.get(name) ?? (name === 'ordering' ? DEFAULT_SORT : '');
  const searched = normaliseSearch(state.q);
  state.q = searched.text;
  if (state.ordering === '') state.ordering = DEFAULT_SORT;
  return { state, shortened: searched.truncated };
}

/** The API parameters: only what is set. The default sort is left out. */
function toParams(state: UrlState): ClassListParams {
  const params: Record<string, string> = {};
  for (const name of NAMES) {
    const value = state[name];
    if (value === '' || (name === 'ordering' && value === DEFAULT_SORT)) continue;
    params[name] = value;
  }
  return params;
}
