import { Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { appConfig } from '../app/app.config';
import { App } from '../app/app';
import { BookingApi } from '../app/core/api/booking-api';
import { CUTOFF_DAY, studioDayOf } from '../app/core/cutoff';
import { DEMO_OPTIONS, DemoBookingApi } from '../app/core/api/demo-booking-api';

/** The day the demo data is built for in component tests (a Monday, so the studio is closed that day). */
export const TEST_NOW = new Date('2027-01-04T01:00:00Z');

/**
 * Start the real application configuration in the test bed and open one URL. Pages read the classes from the demo
 * BookingApi with a fixed clock unless `providers` says otherwise (they come last, so they win).
 */
export async function openApp(url: string, providers: Provider[] = []) {
  TestBed.configureTestingModule({
    providers: [
      ...appConfig.providers,
      { provide: DEMO_OPTIONS, useValue: { now: () => TEST_NOW } },
      { provide: CUTOFF_DAY, useValue: studioDayOf(TEST_NOW) }, // the calendar allows no day before 4 January 2027
      { provide: BookingApi, useClass: DemoBookingApi },
      ...providers,
    ],
    rethrowApplicationErrors: false,
  });
  const fixture = TestBed.createComponent(App);
  const router = TestBed.inject(Router);
  await router.navigateByUrl(url);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, router, el };
}

export function resetBrowserState(): void {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.style.removeProperty('color-scheme');
  document.head
    .querySelectorAll('meta[name="robots"], meta[name="description"], meta[property^="og:"], meta[name^="twitter:"], link[rel="canonical"]')
    .forEach((m) => m.remove());
}

/** A saved booking draft (SPEC.md 5.10) with a choice and details, so that steps 2 and 3 open without the step 1 choice in the URL. */
export function seedDraft(): void {
  localStorage.setItem(
    'kc.draft.v1',
    JSON.stringify({
      version: 1, class: 'wheel-throwing-basics', session: 12, participants: 2, name: 'Mei Tan', email: 'mei.tan@example.com',
      key: '3f2b8c1e-5a47-4d9e-8b21-6c0d9a7e4f10', quote: null,
    }),
  );
}

/** The static drawings of the page: icons, status icons, the class drawings and the named art. A visitor text never makes one of these. */
const STATIC_ART = ['brand-mark', 'hero-art', 'wave', 'check-art', 'status-icon', 'class-picture'];

/**
 * Elements that visitor text must never create (NF-SEC-17): scripts, images, frames and objects anywhere, and any svg that is not one of the
 * static drawings of the templates (Part 9b adds icons and art to the header and the pages, so "no svg at all" no longer says it).
 */
export function strayElements(root: ParentNode): Element[] {
  const found = Array.from(root.querySelectorAll('script, img, iframe, object, embed'));
  for (const svg of Array.from(root.querySelectorAll('svg'))) {
    const known = STATIC_ART.some((c) => svg.classList.contains(c)) || ['APP-ICON', 'APP-STATUS', 'APP-CLASS-PICTURE'].includes(svg.parentElement?.tagName ?? '');
    if (!known) found.push(svg);
  }
  return found;
}
