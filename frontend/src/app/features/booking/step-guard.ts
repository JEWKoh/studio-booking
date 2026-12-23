import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, Router, UrlTree } from '@angular/router';
import { LiveRegionService } from '../../core/live-region.service';
import { BookingStore } from './booking-store';

const WHY = {
  time: 'Choose a class and a time first.',
  details: 'Fill in your details first.',
  review: 'Check your booking first.',
} as const;

/**
 * The step guard of /book/details, /book/review and /book/confirmation (F-BOOK-06), run in the injection context of the route guard
 * in app.routes.ts. The URL is read into the store first (`syncFromUrl`), then the step opens only when the earlier steps are done: a
 * choice for step 2, details for step 3, a finished booking for step 4. Otherwise the visitor is sent to the first open step with the
 * choice kept in the URL, and the live region says why after the page title.
 */
export function checkStep(step: 2 | 3 | 4, route: ActivatedRouteSnapshot): boolean | UrlTree {
  const store = inject(BookingStore);
  store.syncFromUrl(route.queryParamMap);
  const open = step === 2 ? store.hasSelection() : step === 3 ? store.hasSelection() && store.detailsComplete() : store.booking() !== null;
  if (open) return true;
  const target = store.firstOpenStep();
  inject(LiveRegionService).announceWithNextPage(WHY[target]);
  const queryParams: Record<string, string> = {};
  if (store.classSlug() !== '') queryParams['class'] = store.classSlug();
  if (store.session() !== null) queryParams['session'] = String(store.session());
  if (Object.keys(queryParams).length > 0) queryParams['participants'] = String(store.participants());
  return inject(Router).createUrlTree(['/book', target], { queryParams });
}
