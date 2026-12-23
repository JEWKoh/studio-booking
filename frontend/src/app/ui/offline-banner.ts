import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ConnectionService, OFFLINE_TEXT } from '../core/connection.service';

/**
 * The offline banner (F-REC-03). Plain text: the shell's live region announces the change, so the banner is not a second live region.
 * The words carry the meaning, not a colour (NF-DM-06).
 */
@Component({
  selector: 'app-offline-banner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (!connection.online()) {
    <p class="offline-banner"><strong>{{ text }}</strong></p>
  }`,
})
export class OfflineBanner {
  protected readonly connection = inject(ConnectionService);
  protected readonly text = OFFLINE_TEXT;
}
