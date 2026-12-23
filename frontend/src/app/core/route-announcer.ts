import { DOCUMENT } from '@angular/common';
import { Injectable, Injector, afterNextRender, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, Router, RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { filter } from 'rxjs';
import { LiveRegionService } from './live-region.service';

export const SITE_NAME = 'Studio booking';

/** Document title "<page> | Studio booking" and remembers the page part for the announcement. */
@Injectable({ providedIn: 'root' })
export class PageTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  page = '';

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const page = this.buildTitle(snapshot);
    this.page = page ?? '';
    this.title.setTitle(page ? `${page} | ${SITE_NAME}` : SITE_NAME);
  }
}

/** After each navigation: announce the page title once and move focus to the h1 (F-SHELL-04). */
@Injectable({ providedIn: 'root' })
export class RouteAnnouncer {
  private first = true;
  private path: string | null = null;

  constructor() {
    const doc = inject(DOCUMENT);
    const live = inject(LiveRegionService);
    const injector = inject(Injector);
    const strategy = inject(TitleStrategy) as PageTitleStrategy;
    const router = inject(Router);
    router.events
      .pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => {
        // A change of the query string only (search, filters) is the same page: no announcement, focus stays.
        const path = router.url.split(/[?#]/)[0];
        if (path === this.path) return;
        this.path = path;
        // The title strategy runs just after NavigationEnd, so the page title is built here as well.
        const page = strategy.buildTitle(router.routerState.snapshot);
        if (page) live.announce(page);
        // The first page load keeps the browser's own focus so the skip link stays the first Tab stop.
        if (this.first) return void (this.first = false);
        afterNextRender(() => focusHeading(doc), { injector });
      });
  }
}

export function focusHeading(doc: Document): void {
  const h1 = doc.querySelector<HTMLElement>('main h1');
  if (!h1) return;
  if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
  h1.focus({ preventScroll: true });
}
