import { ChangeDetectionStrategy, Component, ElementRef, inject, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { DEMO_MODE } from './core/demo-mode';
import { ErrorPage } from './error-page';
import { ErrorState } from './core/error-state';
import { LiveRegionService } from './core/live-region.service';
import { RouteAnnouncer } from './core/route-announcer';
import { OfflineBanner } from './ui/offline-banner';
import { ThemeControl } from './ui/theme-control';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, ThemeControl, ErrorPage, OfflineBanner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<a class="skip-link" href="#main" (click)="skipToMain($event)">Skip to main content</a>
    <header class="site-header">
      <p class="demo-strip">Demo studio: no real bookings, no real payments</p>
      @if (demo) {
        <p class="demo-strip demo-mode-strip">Demo mode: your booking is kept in this browser only; the real version stores it in a Django database</p>
      }
      <div class="header-row">
        <a class="brand" routerLink="/">Studio booking</a>
        <nav class="site-nav" aria-label="Main">
          <ul>
            <li><a routerLink="/" routerLinkActive="is-current" ariaCurrentWhenActive="page" [routerLinkActiveOptions]="{ exact: true }">Home</a></li>
            <li><a routerLink="/classes" routerLinkActive="is-current" ariaCurrentWhenActive="page">Classes</a></li>
            <li><a routerLink="/book" routerLinkActive="is-current" ariaCurrentWhenActive="page">Book a class</a></li>
            <li><a routerLink="/manage" routerLinkActive="is-current" ariaCurrentWhenActive="page">Manage a booking</a></li>
            <li><a routerLink="/about" routerLinkActive="is-current" ariaCurrentWhenActive="page">About</a></li>
          </ul>
        </nav>
        <app-theme-control />
      </div>
      <app-offline-banner />
    </header>
    <main id="main" #main tabindex="-1">
      @if (errors.failed()) {
        <app-error-page />
      } @else {
        <router-outlet />
      }
    </main>
    <footer class="site-footer">
      <p>Need help? <a href="mailto:hello@example.com">Email hello@example.com</a></p>
      <nav aria-label="Footer">
        <ul>
          <li><a routerLink="/accessibility">Accessibility</a></li>
          <li><a routerLink="/privacy">Privacy</a></li>
        </ul>
      </nav>
    </footer>
    <div class="visually-hidden" aria-live="polite" aria-atomic="true">{{ live.message() }}</div>`,
})
export class App {
  protected readonly demo = inject(DEMO_MODE);
  protected readonly errors = inject(ErrorState);
  protected readonly live = inject(LiveRegionService);
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  constructor() {
    inject(RouteAnnouncer);
  }

  protected skipToMain(event: Event): void {
    event.preventDefault();
    this.main().nativeElement.focus();
  }
}
