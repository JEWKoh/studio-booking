import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from './icon';

export const STEPS = [
  { slug: 'time', label: 'Choose a time' },
  { slug: 'details', label: 'Your details' },
  { slug: 'review', label: 'Review' },
  { slug: 'confirmation', label: 'Confirmation' },
] as const;

/** Progress through the four booking steps (F-SHELL-02). State is text read by assistive technology (", done") and a shape on screen; future steps are not links. Under 40rem it is one compact row (F-VIS-11, D-107). */
@Component({
  selector: 'app-stepper',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nav aria-label="Booking progress" class="stepper-nav">
    <p class="stepper-summary">Step {{ current() }} of {{ steps.length }}: {{ steps[current() - 1].label }}</p>
    <progress class="stepper-bar" [max]="steps.length" [value]="current()" aria-label="Booking progress"></progress>
    <ol class="stepper">
      @for (s of steps; track s.slug; let i = $index) {
        <li [attr.aria-current]="i + 1 === current() ? 'step' : null" [attr.data-state]="i + 1 < current() ? 'done' : i + 1 === current() ? 'current' : 'next'">
          @if (i + 1 < current()) {
            <a [routerLink]="'/book/' + s.slug">
              <span class="step-mark" aria-hidden="true"><app-icon name="check" /></span>
              <span class="step-label">{{ s.label }}</span><span class="step-state">, done</span>
            </a>
          } @else {
            <span class="step-mark" aria-hidden="true">{{ i + 1 }}</span>
            <span class="step-label">{{ s.label }}</span><span class="step-state">{{ i + 1 === current() ? ', current' : ', not reached' }}</span>
          }
        </li>
      }
    </ol>
  </nav>`,
})
export class Stepper {
  readonly current = input.required<number>();
  protected readonly steps = STEPS;
}
