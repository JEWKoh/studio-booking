import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ClassListItem } from '../../core/api/generated';
import { capitalise, formatSession, priceText } from '../../core/format';
import { count } from '../../core/plural';
import { Icon } from '../../ui/icon';
import { ClassPicture } from './class-picture';
import { Highlight } from './highlight';

/**
 * The class card of Home and Classes (F-VIS-03): the tint of the class, a large drawing, the level as a pill, the duration and the price
 * as chips, and ONE link styled as the primary button; the card itself is not a link, so it has one tab stop (D-100). The parts and the
 * slot classes are those of the skeleton, so a loaded card and its placeholder take their heights from the same rules (NF-VIS-02).
 * `full` is the Classes card with summary and next session; the Home card is compact.
 */
@Component({
  selector: 'li[appClassCard]',
  imports: [RouterLink, ClassPicture, Highlight, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'class-card', '[attr.data-tint]': 'item().picture', '[attr.data-testid]': "full() ? 'class-card' : 'home-class-card'" },
  template: `<div class="class-picture-slot"><app-class-picture [picture]="item().picture" /></div>
    @if (level() === 2) {
      <h2 class="card-title-slot"><app-highlight [text]="item().title" [query]="query()" /></h2>
    } @else {
      <h3 class="card-title-slot">{{ item().title }}</h3>
    }
    @if (full()) {
      <p class="card-summary-slot"><app-highlight [text]="item().summary" [query]="query()" /></p>
    }
    <ul class="facts card-facts-slot">
      <li class="pill">{{ levelText() }}</li>
      <li><app-icon name="clock" /> {{ item().duration_minutes }} minutes</li>
      <li>{{ price() }} per person</li>
    </ul>
    @if (full()) {
      <p class="next-session card-next-slot"><app-icon name="calendar" /> {{ next() }}</p>
      <a class="btn btn-primary card-action-slot" routerLink="/book/time" [queryParams]="{ class: item().slug }" [attr.aria-label]="'Book ' + item().title">Book</a>
    } @else {
      <a class="btn btn-primary card-action-slot" [routerLink]="['/classes', item().slug]" [attr.aria-label]="'View and book ' + item().title">View and book</a>
    }`,
})
export class ClassCard {
  readonly item = input.required<ClassListItem>();
  readonly full = input(false);
  /** The heading level of the title: 2 on the Classes page, 3 under a section heading on Home. */
  readonly level = input<2 | 3>(3);
  readonly query = input('');

  protected readonly levelText = computed(() => capitalise(this.item().level));
  protected readonly price = computed(() => priceText(this.item().currency, this.item().price_per_person));
  protected readonly next = computed(() => {
    const next = this.item().next_session;
    if (!next || next.seats_left < 1) return 'No upcoming seats';
    return `Next session: ${formatSession(next.starts_at)}, ${count(next.seats_left, 'seat', 'seats')} left`;
  });
}
