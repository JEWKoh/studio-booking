import { wait } from '../../testing/booking-flow';
import { openApp, resetBrowserState } from '../../testing/harness';

// F-REC-03 offline banner (features/resilience.feature).
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const live = (el: HTMLElement) => text(el.querySelector('[aria-live="polite"]'));

async function goOffline() {
  const app = await openApp('/classes');
  window.dispatchEvent(new Event('offline'));
  await wait(150);
  app.fixture.detectChanges();
  return app;
}

describe('F-REC-03 offline banner', () => {
  beforeEach(() => resetBrowserState());
  afterEach(() => window.dispatchEvent(new Event('online')));

  it('T-REC-007: the banner "You are offline" is shown and announced when the browser goes offline', async () => {
    const { el } = await goOffline();
    const banner = el.querySelector('.offline-banner');
    expect(banner).not.toBeNull();
    expect(text(banner)).toContain('You are offline');
    expect(live(el)).toContain('You are offline');
  });

  it('T-REC-007: the banner is not shown while the browser is online', async () => {
    const { el } = await openApp('/classes');
    expect(el.querySelector('.offline-banner')).toBeNull();
  });

  it('T-REC-008: the banner goes away and the return is announced when the browser is online again', async () => {
    const { el, fixture } = await goOffline();
    window.dispatchEvent(new Event('online'));
    await wait(150);
    fixture.detectChanges();
    expect(el.querySelector('.offline-banner')).toBeNull();
    expect(live(el)).toContain('You are back online');
  });
});
