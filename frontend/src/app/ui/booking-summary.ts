import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { count } from '../core/plural';
import { priceText } from '../core/format';
import { Icon } from './icon';

/**
 * What the visitor has chosen so far (F-VIS-06): the class, the time when it is known, the people and the total when the server quoted
 * one. From 64rem it is a card beside the form that stays in view; below that it is a button that opens and closes the same list.
 * It shows only values the page already holds, so it makes no request and invents nothing.
 */
@Component({
  selector: 'app-booking-summary',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'summary-card' },
  template: `<h2 class="summary-title">Your booking</h2>
    <button type="button" class="summary-toggle" aria-controls="summary-panel" [attr.aria-expanded]="open()" (click)="open.set(!open())">
      <span>Your booking</span>
      @if (total()) {
        <span class="summary-total">{{ money(total()) }}</span>
      }
      <app-icon name="chevron" />
    </button>
    <dl id="summary-panel" class="summary-list" [class.is-closed]="!open()">
      <dt>Class</dt>
      <dd>{{ title() }}</dd>
      @if (when()) {
        <dt>Time</dt>
        <dd>{{ when() }}</dd>
      }
      <dt>People</dt>
      <dd>{{ people(participants()) }}</dd>
      @if (total()) {
        <dt>Total</dt>
        <dd>{{ money(total()) }}</dd>
      }
    </dl>`,
})
export class BookingSummary {
  readonly title = input.required<string>();
  readonly when = input('');
  readonly participants = input(1);
  /** The server's total in SGD, or an empty string while there is none. */
  readonly total = input('');
  protected readonly open = signal(false);
  protected people = (n: number): string => count(n, 'person', 'people');
  protected money = (amount: string): string => priceText('SGD', amount);
}
