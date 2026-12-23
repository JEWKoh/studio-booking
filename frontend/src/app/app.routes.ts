import { Injector, inject, runInInjectionContext } from '@angular/core';
import { CanActivateFn, Route, Routes } from '@angular/router';
import { classPageResolver } from './features/classes/class-page-resolver';
import { restoreRedirect } from './core/redirect';
import { PageMeta } from './core/seo';

/** The step guard (F-BOOK-06) loads with the step pages, not with the first page (bundle budget). */
const bookingStep = (n: 2 | 3 | 4): CanActivateFn => (route) => {
  const injector = inject(Injector);
  return import('./features/booking/step-guard').then((m) => runInInjectionContext(injector, () => m.checkStep(n, route)));
};
const later = 'This page is filled in by a later part of the build.';
const noindex: { meta: PageMeta } = { meta: { noindex: true } };
const page = (path: string, heading: string, title = heading) => ({ path, loadComponent: () => import('./pages/pages').then((m) => m.StaticPage), title, data: { heading, body: later, ...noindex } });
const step = (slug: string, n: 2 | 3 | 4, title: string, loadComponent: Route['loadComponent']): Route => ({ path: `book/${slug}`, canActivate: [bookingStep(n)], runGuardsAndResolvers: 'always', loadComponent, title, data: noindex });
const pub = (description: string): { meta: PageMeta } => ({ meta: { description } });

export const routes: Routes = [
  {
    path: '', pathMatch: 'full', title: 'Home', canActivate: [restoreRedirect], loadComponent: () => import('./pages/home-page').then((m) => m.HomePage),
    data: pub('Kiln and Clay Studio is a fictional pottery studio. Browse six classes and try the demo booking flow.'),
  },
  {
    path: 'classes', title: 'Classes', loadComponent: () => import('./features/classes/classes-page').then((m) => m.ClassesPage),
    data: pub('Search the six pottery classes of the fictional Kiln and Clay Studio by name, level, price, length and day.'),
  },
  {
    path: 'classes/:slug', runGuardsAndResolvers: 'always', loadComponent: () => import('./features/classes/class-details-page').then((m) => m.ClassDetailsPage),
    resolve: { meta: classPageResolver },
  },
  { path: 'about', title: 'About', loadComponent: () => import('./pages/about-page').then((m) => m.AboutPage), data: pub('About Kiln and Clay Studio: a fictional pottery studio made up for a booking demo.') },
  page('manage', 'Manage a booking'),
  { path: 'accessibility', title: 'Accessibility', loadComponent: () => import('./pages/accessibility-page').then((m) => m.AccessibilityPage), data: pub('The accessibility statement: what is checked automatically, what is not tested, and no conformance claim.') },
  { path: 'privacy', title: 'Privacy', loadComponent: () => import('./pages/privacy-page').then((m) => m.PrivacyPage), data: pub('What this demo site keeps in your browser, that it sets no cookies of its own, and how to clear it.') },
  { path: 'book', pathMatch: 'full', redirectTo: 'book/time' },
  { path: 'book/time', loadComponent: () => import('./features/booking/time-page').then((m) => m.TimePage), title: 'Choose a time', data: noindex },
  step('details', 2, 'Your details', () => import('./features/booking/details-page').then((m) => m.DetailsPage)),
  step('review', 3, 'Review', () => import('./features/booking/review-page').then((m) => m.ReviewPage)),
  step('confirmation', 4, 'Confirmation', () => import('./features/booking/confirmation-page').then((m) => m.ConfirmationPage)),
  { path: 'error', loadComponent: () => import('./error-page').then((m) => m.ErrorPage), title: 'Something went wrong', data: noindex },
  { path: '**', loadComponent: () => import('./pages/pages').then((m) => m.NotFoundPage), title: '404 Page not found', data: noindex },
];
