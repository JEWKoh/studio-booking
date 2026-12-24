import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { focusIsFree } from './core/focus';
import { useNoIndex } from './core/no-index';

/** The error screen of the shell: App shows it in place of the router outlet, and the /error route shows it too. */
@Component({
  selector: 'app-error-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1 tabindex="-1">Something went wrong</h1>
    <p>We could not show this page. Nothing you typed has been sent. Try again, or go back to the start.</p>
    <p class="page-actions"><a class="btn btn-primary" routerLink="/">Go to the home page</a></p>`,
})
export class ErrorPage {
  constructor() {
    useNoIndex();
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    const doc = inject(DOCUMENT);
    const before = doc.activeElement;
    afterNextRender(() => { if (focusIsFree(doc, before)) host.nativeElement.querySelector('h1')?.focus({ preventScroll: true }); });
  }
}
