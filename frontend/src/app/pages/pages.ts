import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { useNoIndex } from '../core/no-index';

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
  selector: 'app-not-found',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>We could not find that page</h1>
    <p>The address may be wrong, or the page may have moved.</p>
    <p class="page-actions"><a class="btn btn-primary" routerLink="/">Back to Home</a> <a routerLink="/classes">Browse classes</a></p>`,
})
export class NotFoundPage {
  constructor() {
    useNoIndex();
  }
}
