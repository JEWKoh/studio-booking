import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CLIENT_MESSAGES } from '../../core/api/api-error';
import { LiveRegionService } from '../../core/live-region.service';
import { BookingStore } from './booking-store';

/** "Draft restored" with Start over, or the fixed message for a draft that failed its schema (F-BOOK-07). Text only: nothing of the draft is shown. */
@Component({
  selector: 'app-draft-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@switch (store.notice()) {
    @case ('restored') {
      <p class="note">Draft restored. <button type="button" (click)="startOver()">Start over</button></p>
    }
    @case ('discarded') {
      <p class="note">{{ discarded }} <button type="button" (click)="store.dismissNotice()">Dismiss</button></p>
    }
  }`,
})
export class DraftNotice {
  protected readonly store = inject(BookingStore);
  private readonly router = inject(Router);
  private readonly live = inject(LiveRegionService);
  protected readonly discarded = CLIENT_MESSAGES.E_DRAFT_INVALID;

  constructor() {
    effect(() => {
      const notice = this.store.notice();
      if (notice === 'restored') this.live.announce('Draft restored');
      else if (notice === 'discarded') this.live.announce(this.discarded);
    });
  }

  protected startOver(): void {
    this.store.startOver();
    this.live.announce('Your draft was removed');
    void this.router.navigateByUrl('/book/time');
  }
}
