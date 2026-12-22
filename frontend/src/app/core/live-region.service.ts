import { Injectable, signal } from '@angular/core';

/** The one polite live region of the page (F-SHELL-05). The shell renders `message`; components call `announce`. */
@Injectable({ providedIn: 'root' })
export class LiveRegionService {
  readonly message = signal('');
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** Clears the region, then sets the text after a short gap so that a repeated message is read again. */
  announce(text: string): void {
    clearTimeout(this.timer);
    this.message.set('');
    this.timer = setTimeout(() => this.message.set(text), 100);
  }
}
