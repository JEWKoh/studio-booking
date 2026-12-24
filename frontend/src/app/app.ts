import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, PLATFORM_ID, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { NavigationCancel, NavigationCancellationCode, NavigationEnd, NavigationError, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ErrorPage } from './error-page';
import { ErrorState } from './core/error-state';
import { LiveRegionService } from './core/live-region.service';
import { RouteAnnouncer } from './core/route-announcer';
import { Icon } from './ui/icon';
import { OfflineBanner } from './ui/offline-banner';
import { ThemeControl } from './ui/theme-control';

/**
 * The shell (F-VIS-01): a sticky header with the brand, the navigation, the one primary link, the theme button and, below 64rem, a menu
 * button for the navigation panel; the main region; and the footer. The footer stays out of the page until the first route has been
 * rendered, so it is not seen high on the screen and then pushed below the fold (NF-VIS-02, D-99).
 */
@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, ThemeControl, ErrorPage, OfflineBanner, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<a class="skip-link" href="#main" (click)="skipToMain($event)">Skip to main content</a>
    <span class="top-sentinel" #sentinel aria-hidden="true"></span>
    <header class="site-header" [class.is-scrolled]="scrolled()" #header (keydown.escape)="escape($event)" (focusout)="leave($event)">
      <div class="header-row">
        <a class="brand" routerLink="/" aria-label="Kiln and Clay Studio">
          <svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
            <path d="M12.5 4.5h7v4.2c3.6 1.6 5.8 4.7 5.8 8.1 0 4.2-3.3 6.9-9.3 6.9s-9.3-2.7-9.3-6.9c0-3.4 2.2-6.5 5.8-8.1z" fill="currentColor" />
            <path d="M4 26.5h24a2 2 0 0 1 0 4H4a2 2 0 0 1 0-4z" fill="currentColor" />
          </svg>
          <span class="brand-name"><span class="brand-short">Kiln and Clay</span><span class="brand-rest"> Studio</span></span>
        </a>
        <nav class="site-nav" id="site-nav" aria-label="Main" [class.is-open]="menuOpen()" #panel>
          <ul>
            <li><a routerLink="/classes" routerLinkActive ariaCurrentWhenActive="page">Classes</a></li>
            <li><a routerLink="/about" routerLinkActive ariaCurrentWhenActive="page">About</a></li>
            <li><a routerLink="/manage" routerLinkActive ariaCurrentWhenActive="page">Manage a booking</a></li>
            <li class="nav-theme"><app-theme-control [showLabel]="true" /></li>
          </ul>
        </nav>
        <a class="btn btn-primary nav-cta" routerLink="/book" routerLinkActive ariaCurrentWhenActive="page" aria-label="Book a class">Book<span class="cta-rest"> a class</span></a>
        <app-theme-control class="theme-desktop" />
        <button type="button" class="menu-button" #menuButton aria-label="Menu" aria-controls="site-nav" [attr.aria-expanded]="menuOpen() ? 'true' : 'false'" (click)="toggleMenu()">
          <app-icon [name]="menuOpen() ? 'close' : 'menu'" />
          <span class="menu-label">Menu</span>
        </button>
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
    <footer class="site-footer" [class.is-pending]="!routed()">
      <div class="footer-row">
        <div class="footer-col">
          <p class="footer-name">Kiln and Clay Studio</p>
          <p class="footer-line">Pottery classes in Singapore for beginners and for people who already throw.</p>
        </div>
        <nav class="footer-col" aria-label="Footer">
          <p class="footer-title">Pages</p>
          <ul>
            <li><a routerLink="/about">About</a></li>
            <li><a routerLink="/accessibility">Accessibility</a></li>
            <li><a routerLink="/privacy">Privacy</a></li>
            <li><a routerLink="/manage">Manage a booking</a></li>
          </ul>
        </nav>
        <div class="footer-col">
          <p class="footer-title">Help</p>
          <p class="footer-help">Need help? <a href="mailto:hello@example.com">Email hello@example.com</a></p>
        </div>
      </div>
    </footer>
    <div class="visually-hidden live-region" aria-live="polite" aria-atomic="true">{{ live.message() }}</div>`,
})
export class App {
  protected readonly errors = inject(ErrorState);
  protected readonly live = inject(LiveRegionService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');
  private readonly header = viewChild.required<ElementRef<HTMLElement>>('header');
  private readonly menuButton = viewChild.required<ElementRef<HTMLButtonElement>>('menuButton');
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly sentinel = viewChild.required<ElementRef<HTMLElement>>('sentinel');

  protected readonly menuOpen = signal(false);
  /** The page is scrolled: the header shows its shadow (opacity of a pseudo element, no size changes). */
  protected readonly scrolled = signal(false);
  /** The first navigation has ended: from then on the footer is part of the page. */
  protected readonly routed = signal(false);

  constructor() {
    inject(RouteAnnouncer);
    const events = this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        this.routed.set(true);
        this.menuOpen.set(false);
      } else if (event instanceof NavigationError || (event instanceof NavigationCancel && event.code !== NavigationCancellationCode.Redirect)) {
        this.routed.set(true);
      }
    });
    const destroyed = inject(DestroyRef);
    destroyed.onDestroy(() => events.unsubscribe());

    const browser = isPlatformBrowser(inject(PLATFORM_ID));
    afterNextRender(() => {
      if (!browser || typeof IntersectionObserver === 'undefined') return;
      const observer = new IntersectionObserver((entries) => this.scrolled.set(!entries[entries.length - 1].isIntersecting));
      observer.observe(this.sentinel().nativeElement);
      destroyed.onDestroy(() => observer.disconnect());
    });
  }

  protected skipToMain(event: Event): void {
    event.preventDefault();
    this.main().nativeElement.focus();
  }

  /** Opens or closes the navigation panel (below 64rem). Opening moves the focus to the first link, which comes before the button in the page order. */
  protected toggleMenu(): void {
    const open = !this.menuOpen();
    this.menuOpen.set(open);
    if (open) afterNextRender(() => this.panel().nativeElement.querySelector<HTMLElement>('a')?.focus(), { injector: this.injector });
  }

  /** Escape closes the panel and puts the focus back on the menu button. */
  protected escape(event: Event): void {
    if (!this.menuOpen()) return;
    event.preventDefault();
    this.menuOpen.set(false);
    this.menuButton().nativeElement.focus();
  }

  /** A focus that moves out of the header closes the panel, so it never covers the element that has the focus. */
  protected leave(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (this.menuOpen() && next && !this.header().nativeElement.contains(next)) this.menuOpen.set(false);
  }
}
