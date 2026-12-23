import { Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { appConfig } from '../app/app.config';
import { App } from '../app/app';
import { BookingApi } from '../app/core/api/booking-api';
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
