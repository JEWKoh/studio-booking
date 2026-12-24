import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type IconName =
  | 'sun' | 'moon' | 'auto' | 'menu' | 'close' | 'search' | 'filter' | 'chevron' | 'calendar' | 'user' | 'check' | 'clock' | 'seat' | 'copy' | 'error' | 'arrow';

/**
 * One icon set, one stroke width (2 at 24), `currentColor`, hidden from assistive technology (D-96: one set, one weight, never a coloured tile).
 * The words next to an icon name it; an icon-only control gets its name from the control.
 */
@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'icon' },
  template: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true">
    @switch (name()) {
      @case ('sun') { <circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /> }
      @case ('moon') { <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" /> }
      @case ('auto') { <circle cx="12" cy="12" r="9" /><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor" /> }
      @case ('menu') { <path d="M4 7h16M4 12h16M4 17h16" /> }
      @case ('close') { <path d="M6 6l12 12M18 6L6 18" /> }
      @case ('search') { <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /> }
      @case ('filter') { <path d="M4 6h16M7 12h10M10 18h4" /> }
      @case ('chevron') { <path d="M6 9l6 6 6-6" /> }
      @case ('calendar') { <rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M8 3v4M16 3v4" /> }
      @case ('user') { <circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /> }
      @case ('check') { <path d="M5 12.5l4.5 4.5L19 7" /> }
      @case ('clock') { <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /> }
      @case ('seat') { <path d="M6 20v-7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v7M8 11V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v5" /> }
      @case ('copy') { <rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h8" /> }
      @case ('error') { <circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 16.5v.5" /> }
      @default { <path d="M5 12h14M13 6l6 6-6 6" /> }
    }
  </svg>`,
})
export class Icon {
  readonly name = input.required<IconName>();
}
