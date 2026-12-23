import { Routes } from '@angular/router';
import { ErrorPage, NotFoundPage, StaticPage, StepPage } from './pages/pages';

const later = 'This page is filled in by a later part of the build.';
const page = (path: string, heading: string, title = heading) => ({ path, component: StaticPage, title, data: { heading, body: later } });
const step = (slug: string, n: number, heading: string) => ({ path: `book/${slug}`, component: StepPage, title: heading, data: { heading, step: n, body: later } });

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: StaticPage, title: 'Home', data: { heading: 'Studio booking', body: 'A fictional pottery studio. No real bookings and no real payments.' } },
  { path: 'classes', title: 'Classes', loadComponent: () => import('./features/classes/classes-page').then((m) => m.ClassesPage) },
  page('about', 'About'),
  page('manage', 'Manage a booking'),
  page('accessibility', 'Accessibility'),
  page('privacy', 'Privacy'),
  { path: 'book', pathMatch: 'full', redirectTo: 'book/time' },
  step('time', 1, 'Choose a time'),
  step('details', 2, 'Your details'),
  step('review', 3, 'Review'),
  step('confirmation', 4, 'Confirmation'),
  { path: 'error', component: ErrorPage, title: 'Something went wrong' },
  { path: '**', component: NotFoundPage, title: '404 Page not found' },
];
