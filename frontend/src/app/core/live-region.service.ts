import { Injectable, signal } from '@angular/core';

/** The one polite live region of the page (F-SHELL-05). The shell renders `message`; components call `announce`. */
@Injectable({ providedIn: 'root' })
export class LiveRegionService {
  readonly message = signal('');
  private note = '';
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** Clears the region, then sets the text after a short gap so that a repeated message is read again. */
  announce(text: string): void {
    clearTimeout(this.timer);
    this.message.set('');
    this.timer = setTimeout(() => this.message.set(text), 100);
  }

  /**
   * Keeps a sentence for the next page announcement, which says it after the page title. A guard that sends the visitor elsewhere
   * uses it: the route announcer would otherwise replace the reason with the title of the page the visitor lands on.
   */
  announceWithNextPage(text: string): void {
    this.note = text;
  }

  /** The sentence kept by announceWithNextPage, once. */
  takeNote(): string {
    const note = this.note;
    this.note = '';
    return note;
  }
}
