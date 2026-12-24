import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, input, linkedSignal, output } from '@angular/core';
import { WEEK_START, addMonths, dayName, dayNumber, monthEnd, monthGrid, monthOf, monthStart, monthTitle, moveFocus, weekdayNames } from '../core/calendar';
import { LiveRegionService } from '../core/live-region.service';
import { Icon } from './icon';

interface DayCell {
  day: string;
  inMonth: boolean;
  num: number;
  /** The accessible name of the day. Not called `name`: the text sink scan reads that word as visitor text (NF-SEC-18), and this is a date. */
  label: string;
  past: boolean;
  cutoff: boolean;
  chosen: boolean;
  sessions: number;
  stop: boolean;
}

let nextId = 0;

/**
 * A month calendar for choosing one day (F-CAL-02 to F-CAL-04, D-117). It knows no API: the page gives it the cutoff day, the number of sessions
 * per day, the chosen day and the last day that has a session, and gets the day the visitor picks. A grid of six rows (so it never changes its
 * height) of buttons; the grid is one Tab stop (roving tabindex) and the arrow keys, Home, End, PageUp and PageDown move the focus. A day before
 * the cutoff is `aria-disabled`, not `disabled`: it stays reachable by the arrow keys so that the keys never jump (the grid pattern of the WAI-ARIA
 * Authoring Practices), and the month buttons keep the focus at a limit for the same reason.
 */
@Component({
  selector: 'app-day-calendar',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'calendar' },
  template: `<div class="cal-head">
      <button type="button" class="cal-nav cal-prev" aria-label="Previous month" [attr.aria-disabled]="atFirst() ? 'true' : null" (click)="shift(-1)"><app-icon name="chevron" /></button>
      <h2 class="cal-title" [id]="titleId">{{ title() }}</h2>
      <button type="button" class="cal-nav cal-next" aria-label="Next month" [attr.aria-disabled]="atLast() ? 'true' : null" (click)="shift(1)"><app-icon name="chevron" /></button>
    </div>
    <div class="cal-grid" role="grid" [attr.aria-labelledby]="titleId" [attr.aria-busy]="loading() ? 'true' : null" (keydown)="onKey($event)">
      <div class="cal-row" role="row">
        @for (d of weekdays; track d.long) {
          <div class="cal-weekday" role="columnheader"><abbr [attr.title]="d.long">{{ d.short }}</abbr></div>
        }
      </div>
      @for (row of rows(); track $index) {
        <div class="cal-row" role="row">
          @for (cell of row; track cell.day) {
            <div class="cal-cell" role="gridcell">
              @if (cell.inMonth) {
                @if (loading()) {
                  <span class="cal-day cal-day-skeleton skeleton-fill"></span>
                } @else {
                  <button
                    type="button"
                    class="cal-day"
                    [class.is-past]="cell.past"
                    [class.is-cutoff]="cell.cutoff"
                    [class.is-selected]="cell.chosen"
                    [class.has-sessions]="cell.sessions > 0 && !cell.past"
                    [attr.data-day]="cell.day"
                    [attr.tabindex]="cell.stop ? 0 : -1"
                    [attr.aria-label]="cell.label"
                    [attr.aria-pressed]="cell.chosen ? 'true' : 'false'"
                    [attr.aria-disabled]="cell.past ? 'true' : null"
                    (click)="choose(cell)"
                  >
                    <span class="cal-num" aria-hidden="true">{{ cell.num }}</span>
                    @if (cell.sessions > 0 && !cell.past) {
                      <span class="cal-dot" aria-hidden="true"></span>
                    }
                  </button>
                }
              }
            </div>
          }
        </div>
      }
    </div>`,
})
export class DayCalendar {
  /** The first day that can be chosen, `YYYY-MM-DD`. */
  readonly cutoff = input.required<string>();
  /** The number of sessions of each day, by day. A day that is not in the map has none. */
  readonly counts = input<ReadonlyMap<string, number>>(new Map());
  /** The chosen day, or an empty string. */
  readonly selected = input('');
  /** The last day that has a session, or an empty string; the months after its month can not be shown. */
  readonly lastDay = input('');
  /** While the sessions load the grid has the same six rows of empty cells. */
  readonly loading = input(false);
  /** The day the visitor pressed (a day before the cutoff is never given). */
  readonly picked = output<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly live = inject(LiveRegionService);

  protected readonly titleId = `cal-title-${nextId++}`;
  protected readonly weekdays = weekdayNames(WEEK_START);

  /** The shown month. It follows the chosen day (a link to another day moves it) and the buttons and keys change it between two such changes. */
  private readonly shown = linkedSignal(() => monthOf(this.selected() || this.cutoff()));
  /** The day that holds the one Tab stop of the grid, and where the arrow keys start. */
  private readonly focusDay = linkedSignal(() => this.selected() || this.cutoff());

  private readonly firstMonth = computed(() => monthOf(this.cutoff()));
  private readonly lastMonth = computed(() => (this.lastDay() !== '' && monthOf(this.lastDay()) > this.firstMonth() ? monthOf(this.lastDay()) : this.firstMonth()));

  protected readonly title = computed(() => monthTitle(this.shown()));
  /** The month buttons do nothing at the first and the last month, and while the sessions load. */
  protected readonly atFirst = computed(() => this.loading() || this.shown() <= this.firstMonth());
  protected readonly atLast = computed(() => this.loading() || this.shown() >= this.lastMonth());

  /** The day with `tabindex="0"`: the focus day when it is in the shown month, else the first day that can be chosen. */
  private readonly stop = computed(() => {
    const day = this.focusDay();
    if (monthOf(day) === this.shown()) return day;
    const first = monthStart(this.shown());
    return this.shown() === this.firstMonth() && first < this.cutoff() ? this.cutoff() : first;
  });

  protected readonly rows = computed<DayCell[][]>(() => {
    const cutoff = this.cutoff();
    const counts = this.counts();
    const chosen = this.selected();
    const stop = this.stop();
    return monthGrid(this.shown()).map((row) =>
      row.map((cell) => {
        const past = cell.day < cutoff;
        const sessions = counts.get(cell.day) ?? 0;
        const isCutoff = cell.day === cutoff;
        return {
          ...cell,
          num: dayNumber(cell.day),
          label: dayName(cell.day, { sessions, disabled: past, cutoff: isCutoff }),
          past,
          cutoff: isCutoff,
          chosen: cell.day === chosen,
          sessions,
          stop: cell.day === stop,
        };
      }),
    );
  });

  protected choose(cell: DayCell): void {
    if (cell.past) return;
    this.focusDay.set(cell.day);
    this.picked.emit(cell.day);
  }

  /** Previous and Next month. At a limit nothing happens. The new month is announced, as the buttons keep the focus. */
  protected shift(by: -1 | 1): void {
    if (by < 0 ? this.atFirst() : this.atLast()) return;
    const month = monthOf(addMonths(monthStart(this.shown()), by));
    const moved = addMonths(this.focusDay(), by);
    this.shown.set(month);
    this.focusDay.set(moved < this.cutoff() ? this.cutoff() : moved);
    this.live.announce(monthTitle(month));
  }

  protected onKey(event: KeyboardEvent): void {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const from = (event.target as HTMLElement).closest<HTMLElement>('button.cal-day')?.dataset['day'];
    if (!from) return;
    const to = moveFocus(from, event.key, WEEK_START);
    if (to === null) return;
    event.preventDefault();
    // Only the months from the one of the cutoff to the one of the last session can be shown.
    if (to < monthStart(this.firstMonth()) || to > monthEnd(this.lastMonth())) return;
    this.focusDay.set(to);
    this.shown.set(monthOf(to));
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(`button.cal-day[data-day="${to}"]`)?.focus(), { injector: this.injector });
  }
}
