import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The loading placeholder of a class card. It is a .class-card, so padding, gap and border are the card's; each part is the empty
 * slot of a real part (same classes, so the same heights in rem and the same picture ratio). `full` adds the summary and next-session
 * slots of the Classes page card; the compact Home card has neither.
 */
@Component({
  selector: 'li[appClassCardSkeleton]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'class-card skeleton-card' },
  template: `<span class="class-picture-slot skeleton-fill"></span>
    <span class="card-title-slot skeleton-fill"></span>
    @if (full()) {
      <span class="card-summary-slot skeleton-fill"></span>
    }
    <span class="facts card-facts-slot skeleton-fill"></span>
    @if (full()) {
      <span class="card-next-slot skeleton-fill"></span>
    }
    <span class="card-action-slot skeleton-fill"></span>`,
})
export class ClassCardSkeleton {
  readonly full = input(false);
}
