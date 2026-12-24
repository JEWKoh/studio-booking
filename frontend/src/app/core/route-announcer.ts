import { DOCUMENT } from '@angular/common';
import { Injectable, Injector, afterNextRender, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, Router, RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { filter } from 'rxjs';
import { focusIsFree } from './focus';
import { LiveRegionService } from './live-region.service';
import { PageMeta, SeoService } from './seo';

export const SITE_NAME = 'Kiln and Clay Studio';

/** Document title "<page> | Kiln and Clay Studio" and remembers the page part for the announcement. */
@Injectable({ providedIn: 'root' })
export class PageTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly seo = inject(SeoService);
  page = '';

  /** The route data `meta` of the deepest route, where a page can name its own title, description and noindex. */
  private metaOf(snapshot: RouterStateSnapshot): PageMeta | undefined {
    let route = snapshot.root;
    while (route.firstChild) route = route.firstChild;
    return route.data['meta'] as PageMeta | undefined;
  }

  override buildTitle(snapshot: RouterStateSnapshot): string | undefined {
    return this.metaOf(snapshot)?.title ?? super.buildTitle(snapshot);
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const page = this.buildTitle(snapshot);
    this.page = page ?? '';
    const full = page ? `${page} | ${SITE_NAME}` : SITE_NAME;
    this.title.setTitle(full);
    this.seo.apply(full, this.metaOf(snapshot), snapshot.url);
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
        const note = live.takeNote();
        if (path === this.path) return void (note && live.announce(note));
        this.path = path;
        // The title strategy runs just after NavigationEnd, so the page title is built here as well.
        const page = strategy.buildTitle(router.routerState.snapshot);
        if (page) live.announce(note ? `${page}. ${note}` : page);
        else if (note) live.announce(note);
        // The first page load keeps the browser's own focus so the skip link stays the first Tab stop.
        if (this.first) return void (this.first = false);
        // The render can come after the first keys of a visitor on a slow device: the focus then stays on the control the visitor reached (F-SHELL-06).
        const before = doc.activeElement;
        afterNextRender(() => { if (focusIsFree(doc, before)) focusHeading(doc); }, { injector });
      });
  }
}

export function focusHeading(doc: Document): void {
  const h1 = doc.querySelector<HTMLElement>('main h1');
  if (!h1) return;
  if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
  h1.focus({ preventScroll: true });
}
