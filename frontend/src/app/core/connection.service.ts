import { DestroyRef, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { LiveRegionService } from './live-region.service';

export const OFFLINE_TEXT = 'You are offline. What you typed is kept. Try again when you are back online.';
export const ONLINE_TEXT = 'You are back online.';

/** Whether the browser is online (F-REC-03). Each change is said in the live region of the page. A prerender is always online. */
@Injectable({ providedIn: 'root' })
export class ConnectionService {
  readonly online = signal(true);

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const live = inject(LiveRegionService);
    this.online.set(navigator.onLine !== false);
    const on = () => {
      this.online.set(true);
      live.announce(ONLINE_TEXT);
    };
    const off = () => {
      this.online.set(false);
      live.announce(OFFLINE_TEXT);
    };
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    });
  }
}
