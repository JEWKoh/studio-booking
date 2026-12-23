import { DestroyRef, inject, signal } from '@angular/core';
import { LiveRegionService } from './live-region.service';
import { count } from './plural';

/**
 * The wait after E_RATE_LIMIT (F-RATE-04). `start` reads the seconds of Retry-After, sets `message`, announces it and turns `active` on;
 * the repeated action is disabled while `active` is true. When the time has passed `active` turns off, `message` empties and the visitor
 * is told. Nothing is sent by this class: the visitor acts again (R2). Create one per component, in an injection context.
 */
export class RateWait {
  readonly active = signal(false);
  readonly message = signal('');
  private readonly live = inject(LiveRegionService);
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly onEnd?: () => void) {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  /** Server answers always carry Retry-After; one second is the fallback for an answer that lost it. Returns the message. */
  start(retryAfter: number | null): string {
    const seconds = retryAfter !== null && retryAfter > 0 ? retryAfter : 1;
    const text = `Too many requests. Please wait ${count(seconds, 'second', 'seconds')} and try again.`;
    clearTimeout(this.timer);
    this.message.set(text);
    this.active.set(true);
    this.live.announce(text);
    this.timer = setTimeout(() => this.end(), seconds * 1000);
    return text;
  }

  private end(): void {
    this.active.set(false);
    this.message.set('');
    this.onEnd?.();
    this.live.announce('You can try again now.');
  }
}
