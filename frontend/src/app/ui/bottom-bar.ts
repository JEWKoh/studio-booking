import { DOCUMENT } from '@angular/common';
import { DestroyRef, effect, inject } from '@angular/core';

/** The class the page sets on the root element while it shows a fixed bottom bar: scroll-padding-bottom and the page end make room for it. */
export const HAS_BAR = 'has-bar';

/** Call in a page constructor. The root element carries HAS_BAR while `shown()` is true and until the page is destroyed (F-VIS-05, F-VIS-06). */
export function useBottomBar(shown: () => boolean): void {
  const root = inject(DOCUMENT).documentElement;
  effect(() => root.classList.toggle(HAS_BAR, shown()));
  inject(DestroyRef).onDestroy(() => root.classList.remove(HAS_BAR));
}
