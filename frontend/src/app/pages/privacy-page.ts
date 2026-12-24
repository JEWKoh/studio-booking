import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DEMO_MODE } from '../core/demo-mode';
import { LiveRegionService } from '../core/live-region.service';
import { CurrencyService } from '../core/currency.service';
import { STORAGE_KEYS } from '../core/storage';
import { ThemeService } from '../core/theme.service';

const PURPOSE: Record<keyof typeof STORAGE_KEYS, string> = {
  theme: 'your choice of light, dark or system theme',
  currency: 'the currency you chose for showing prices',
  draft: 'the booking you are filling in, including your name and e-mail, so a reload does not lose it',
  demo: 'the bookings made in this browser when the site runs without the booking server',
};

@Component({
  selector: 'app-privacy-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Privacy</h1>
    <p>This site sets no cookies of its own. It keeps a few values in your browser (localStorage) and sends them nowhere.</p>
    <p>The only personal data it keeps about you is your name and e-mail, inside the booking you are filling in.</p>
    @if (withoutServer) {
      <p>Your bookings are kept in this browser.</p>
    }
    <h2>What is stored in your browser</h2>
    <ul aria-label="Browser storage keys">
      @for (item of items; track item.key) {
        <li><code>{{ item.key }}</code>: {{ item.purpose }}</li>
      }
    </ul>
    <h2>Remove it</h2>
    <p><button type="button" (click)="clear()">Clear my data</button></p>`,
})
export class PrivacyPage {
  protected readonly withoutServer = inject(DEMO_MODE);
  private readonly live = inject(LiveRegionService);
  private readonly theme = inject(ThemeService);
  private readonly currency = inject(CurrencyService);
  protected readonly items = (Object.keys(STORAGE_KEYS) as (keyof typeof STORAGE_KEYS)[]).map((name) => ({ key: STORAGE_KEYS[name], purpose: PURPOSE[name] }));

  /** Removes every key of this app and nothing else, then returns the theme to the system choice and the display currency to SGD. */
  protected clear(): void {
    try {
      const own = Object.keys(localStorage).filter((key) => key.startsWith('kc.'));
      for (const key of own) localStorage.removeItem(key);
    } catch {
      /* storage is blocked: there is nothing stored to clear */
    }
    this.theme.reset();
    this.currency.reset();
    this.live.announce('Your data was cleared.');
  }
}
