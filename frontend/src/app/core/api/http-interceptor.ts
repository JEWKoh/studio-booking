import { HttpErrorResponse, HttpEvent, HttpInterceptorFn } from '@angular/common/http';
import { InjectionToken, inject } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import { Observable, Subscription } from 'rxjs';
import { ApiError } from './api-error';

/** How long one attempt may take and the pause before a retry of a safe request (NF-FE-02). */
export interface HttpPolicy {
  timeoutMs: number;
  retryDelayMs: number;
}

export const HTTP_POLICY = new InjectionToken<HttpPolicy>('HTTP_POLICY', {
  providedIn: 'root',
  factory: () => ({ timeoutMs: 15000, retryDelayMs: 500 }),
});

/** Retries after the first attempt of a safe request. Unsafe requests (POST, PATCH) are never retried here: a booking retry is manual. */
export const SAFE_RETRIES = 2;

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** No answer, a client timeout, or a gateway or busy answer. A 429 is not retried: the visitor waits and acts (F-RATE-04). */
const worthRetrying = (error: unknown): boolean =>
  (error instanceof ApiError && error.code === 'E_TIMEOUT') || (error instanceof HttpErrorResponse && [0, 502, 503, 504].includes(error.status));

const pathOf = (url: string): string => url.split(/[?#]/)[0];

/**
 * NF-FE-02 and NF-FE-03. Every attempt gets a timeout (the time to each next event) that fails it with E_TIMEOUT; safe requests are
 * retried a limited number of times with a growing pause; a navigation to another page cancels what is still in flight (a change of the
 * query string on the same page does not). The remaining errors are mapped to the codes of SPEC.md 5.3 by HttpBookingApi. Written
 * without the rxjs timeout and retry operators to keep the initial bundle within its budget.
 */
export const resilienceInterceptor: HttpInterceptorFn = (request, next) => {
  const policy = inject(HTTP_POLICY);
  const router = inject(Router, { optional: true });
  const safe = SAFE_METHODS.has(request.method);
  return new Observable<HttpEvent<unknown>>((subscriber) => {
    let attempt = 0;
    let inner: Subscription | undefined;
    let clock: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      clearTimeout(clock);
      clock = setTimeout(() => fail(new ApiError('E_TIMEOUT')), policy.timeoutMs);
    };
    const fail = (error: unknown) => {
      clearTimeout(clock);
      inner?.unsubscribe();
      if (safe && attempt < SAFE_RETRIES && worthRetrying(error)) {
        attempt++;
        clock = setTimeout(send, policy.retryDelayMs * attempt);
      } else subscriber.error(error);
    };
    const send = () => {
      arm();
      inner = next(request).subscribe({
        next: (event) => {
          arm();
          subscriber.next(event);
        },
        error: fail,
        complete: () => {
          clearTimeout(clock);
          subscriber.complete();
        },
      });
    };
    const leave = router?.events.subscribe((e) => {
      if (e instanceof NavigationStart && pathOf(e.url) !== pathOf(router.url)) subscriber.complete();
    });
    send();
    return () => {
      clearTimeout(clock);
      inner?.unsubscribe();
      leave?.unsubscribe();
    };
  });
};
