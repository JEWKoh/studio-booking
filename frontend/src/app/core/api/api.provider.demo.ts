import { EnvironmentProviders, Provider } from '@angular/core';
import { CUTOFF_DAY } from '../cutoff';
import { BookingApi } from './booking-api';
import { DEMO_OPTIONS, DemoBookingApi, DemoOptions } from './demo-booking-api';
import { PAGES_CLOCK, PAGES_CUTOFF_DAY, PAGES_FIRST_DAY } from './pages-cutoff';

/**
 * The demo build (GitHub Pages): BookingApi in the browser alone, no HTTP. Replaces api.provider.ts (angular.json). Its data stands still: the clock is
 * the start of the cutoff day, the sessions start three days later and the calendar allows no day before the cutoff, whatever the date of the visit is
 * (D-118). The rules of the data are the same as with a real clock: a session at or before the clock is closed.
 */
export function provideBookingApi(): (Provider | EnvironmentProviders)[] {
  const options: DemoOptions = { now: () => new Date(PAGES_CLOCK), firstDay: PAGES_FIRST_DAY };
  return [
    { provide: BookingApi, useClass: DemoBookingApi },
    { provide: DEMO_OPTIONS, useValue: options },
    { provide: CUTOFF_DAY, useValue: PAGES_CUTOFF_DAY },
  ];
}
