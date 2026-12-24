import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { LiveRegionService } from '../core/live-region.service';
import { ThemeChoice, ThemeService } from '../core/theme.service';
import { Icon, IconName } from './icon';

const ORDER: readonly ThemeChoice[] = ['system', 'light', 'dark'];
const WORD: Record<ThemeChoice, string> = { system: 'System', light: 'Light', dark: 'Dark' };
const ICON: Record<ThemeChoice, IconName> = { system: 'auto', light: 'sun', dark: 'moon' };

/**
 * The theme choice as one button (F-VIS-01 R4, D-98): it cycles System, Light, Dark, keeps the storage key and the `data-theme` rules of
 * ThemeService, and says the new choice in the live region. The name states the current choice and the next one; with `showLabel` the
 * visible text is the start of that name (WCAG 2.5.3).
 */
@Component({
  selector: 'app-theme-control',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button type="button" class="theme-button" [class.theme-button-labelled]="showLabel()" [attr.aria-label]="label()" (click)="cycle()">
    <app-icon [name]="icon()" />
    @if (showLabel()) {
      <span class="theme-label">{{ visible() }}</span>
    }
  </button>`,
})
export class ThemeControl {
  protected readonly theme = inject(ThemeService);
  private readonly live = inject(LiveRegionService);
  readonly showLabel = input(false);

  protected readonly icon = () => ICON[this.theme.choice()];
  protected readonly visible = () => `Theme: ${WORD[this.theme.choice()]}`;
  protected readonly label = () => `${this.visible()}. Switch to ${WORD[next(this.theme.choice())]}`;

  protected cycle(): void {
    const choice = next(this.theme.choice());
    this.theme.set(choice);
    this.live.announce(`Theme: ${WORD[choice]}`);
  }
}

function next(choice: ThemeChoice): ThemeChoice {
  return ORDER[(ORDER.indexOf(choice) + 1) % ORDER.length];
}
