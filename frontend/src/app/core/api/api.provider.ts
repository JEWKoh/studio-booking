import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { EnvironmentProviders, Provider } from '@angular/core';
import { BookingApi } from './booking-api';
import { HttpBookingApi } from './http-booking-api';
import { resilienceInterceptor } from './http-interceptor';

/** The real build: BookingApi over HTTP to Django, through the timeout, retry and cancel interceptor (NF-FE-02, NF-FE-03). The demo build replaces this file with api.provider.demo.ts (angular.json). */
export function provideBookingApi(): (Provider | EnvironmentProviders)[] {
  return [provideHttpClient(withFetch(), withInterceptors([resilienceInterceptor])), { provide: BookingApi, useClass: HttpBookingApi }];
}
