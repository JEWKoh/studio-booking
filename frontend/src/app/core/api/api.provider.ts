import { provideHttpClient, withFetch } from '@angular/common/http';
import { EnvironmentProviders, Provider } from '@angular/core';
import { BookingApi } from './booking-api';
import { HttpBookingApi } from './http-booking-api';

/** The real build: BookingApi over HTTP to Django. The demo build replaces this file with api.provider.demo.ts (angular.json). */
export function provideBookingApi(): (Provider | EnvironmentProviders)[] {
  return [provideHttpClient(withFetch()), { provide: BookingApi, useClass: HttpBookingApi }];
}
