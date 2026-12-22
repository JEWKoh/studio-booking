import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type StatusKind = 'error' | 'success' | 'warning' | 'info' | 'sold-out';
const WORDS: Record<StatusKind, string> = { error: 'Error:', success: 'Success:', warning: 'Warning:', info: 'Note:', 'sold-out': 'Sold out:' };

/** Status text with a word and an icon shape, never colour alone (NF-DM-06). Colours come from the tokens. */
@Component({
  selector: 'app-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class]="'status status-' + kind()"
    ><svg class="status-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      @switch (kind()) {
        @case ('error') { <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2" /><path d="M8 8l8 8M16 8l-8 8" fill="none" stroke="currentColor" stroke-width="2" /> }
        @case ('sold-out') { <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2" /><path d="M5 19L19 5" fill="none" stroke="currentColor" stroke-width="2" /> }
        @case ('success') { <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2" /><path d="M7 12.5l3.5 3.5L17 9" fill="none" stroke="currentColor" stroke-width="2" /> }
        @case ('warning') { <path d="M12 3L22 21H2z" fill="none" stroke="currentColor" stroke-width="2" /><path d="M12 10v5M12 18v1" fill="none" stroke="currentColor" stroke-width="2" /> }
        @default { <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2" /><path d="M12 11v6M12 7v1" fill="none" stroke="currentColor" stroke-width="2" /> }
      }
    </svg>
    <strong class="status-word">{{ word() }}</strong> <ng-content
  /></span>`,
})
export class Status {
  readonly kind = input.required<StatusKind>();
  word(): string {
    return WORDS[this.kind()];
  }
}
