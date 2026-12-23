import { EnvironmentProviders, Provider } from '@angular/core';
import { BookingApi } from './booking-api';
import { DemoBookingApi } from './demo-booking-api';

/** The demo build (GitHub Pages): BookingApi in the browser alone, no HTTP. Replaces api.provider.ts (angular.json). */
export function provideBookingApi(): (Provider | EnvironmentProviders)[] {
  return [{ provide: BookingApi, useClass: DemoBookingApi }];
}
