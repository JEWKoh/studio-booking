import { ApplicationRef, ErrorHandler, Injectable, Injector, inject, signal } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';

/** True while the friendly error page replaces the routed page (NF-FE-01). A new navigation clears it. */
@Injectable({ providedIn: 'root' })
export class ErrorState {
  readonly failed = signal(false);

  constructor() {
    inject(Router).events.subscribe((e) => {
      if (e instanceof NavigationStart) this.failed.set(false);
    });
  }
}

/** Logs the error for the developer and shows the error page. Nothing about the error reaches the page. */
export class GlobalErrorHandler implements ErrorHandler {
  private readonly injector = inject(Injector);

  handleError(error: unknown): void {
    console.error(error);
    const state = this.injector.get(ErrorState);
    const already = state.failed();
    state.failed.set(true);
    if (already) return; // no render pass is requested for a repeat, so a failing page cannot loop
    // An error thrown while Angular was rendering can stop the render pass that would show the error page,
    // so ask for a fresh pass once the failed one has finished.
    const app = this.injector.get(ApplicationRef);
    setTimeout(() => {
      try {
        app.tick();
      } catch (again) {
        console.error(again);
      }
    });
  }
}
