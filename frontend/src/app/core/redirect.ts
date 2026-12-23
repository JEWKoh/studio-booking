import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SLUG_PATTERN } from './api/class-query';

// The paths the Pages 404 fallback may send back to the app (NF-SEO-05, D-25): the routes of SPEC.md 5.11, each by its pattern.
const PATH = /^\/(?:|classes|about|accessibility|privacy|manage|book\/(?:time|details|review|confirmation)|classes\/[a-z0-9-]{1,60})$/;
const QUERY = /^[A-Za-z0-9=&_.%-]*$/;

/** The path (with its query) when it is a known route of this app, else null. Never a URL of another site. */
export function safeRedirect(value: string | null): string | null {
  if (typeof value !== 'string') return null;
  const at = value.indexOf('?');
  const path = at === -1 ? value : value.slice(0, at);
  const query = at === -1 ? '' : value.slice(at + 1);
  if (!PATH.test(path) || !QUERY.test(query)) return null;
  const slug = path.startsWith('/classes/') ? path.slice('/classes/'.length) : null;
  if (slug !== null && !SLUG_PATTERN.test(slug)) return null;
  return value;
}

/** On the home route: `?redirect=<path>` written by 404.html is validated and followed; anything else shows Home. */
export const restoreRedirect: CanActivateFn = (route) => {
  const router = inject(Router);
  const asked = route.queryParamMap.get('redirect');
  if (asked === null) return true;
  const target = safeRedirect(asked);
  return router.parseUrl(target ?? '/');
};
