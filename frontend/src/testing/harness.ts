import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { appConfig } from '../app/app.config';
import { App } from '../app/app';

/** Start the real application configuration in the test bed and open one URL. */
export async function openApp(url: string) {
  TestBed.configureTestingModule({ providers: [...appConfig.providers], rethrowApplicationErrors: false });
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
  document.head.querySelectorAll('meta[name="robots"]').forEach((m) => m.remove());
}
