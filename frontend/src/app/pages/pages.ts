import { ChangeDetectionStrategy, Component, afterNextRender, inject, ElementRef } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { useNoIndex } from '../core/no-index';
import { Stepper } from '../ui/stepper';

/** A page with a heading and a short text. The real content of each page arrives in later parts. */
@Component({
  selector: 'app-static-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>{{ data.heading }}</h1>
    <p>{{ data.body }}</p>`,
})
export class StaticPage {
  protected readonly data = inject(ActivatedRoute).snapshot.data as { heading: string; body: string };
}

@Component({
  selector: 'app-step-page',
  imports: [Stepper],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>{{ data.heading }}</h1>
    <app-stepper [current]="data.step" />
    <p>{{ data.body }}</p>`,
})
export class StepPage {
  protected readonly data = inject(ActivatedRoute).snapshot.data as { heading: string; step: number; body: string };
}

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>We could not find that page</h1>
    <p>The address may be wrong, or the page may have moved.</p>
    <p><a routerLink="/">Back to Home</a> <a routerLink="/classes">Browse classes</a></p>`,
})
export class NotFoundPage {
  constructor() {
    useNoIndex();
  }
}

@Component({
  selector: 'app-error-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1 tabindex="-1">Something went wrong</h1>
    <p>We could not show this page. Nothing you typed has been sent. Try again, or go back to the start.</p>
    <p><a routerLink="/">Go to the home page</a></p>`,
})
export class ErrorPage {
  constructor() {
    useNoIndex();
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    afterNextRender(() => host.nativeElement.querySelector('h1')?.focus({ preventScroll: true }));
  }
}
