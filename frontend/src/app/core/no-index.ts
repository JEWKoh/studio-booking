import { DestroyRef, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';

/** Adds <meta name="robots" content="noindex"> while the calling component lives (D-25). */
export function useNoIndex(): void {
  const meta = inject(Meta);
  const tag = meta.addTag({ name: 'robots', content: 'noindex' });
  inject(DestroyRef).onDestroy(() => tag?.remove());
}
