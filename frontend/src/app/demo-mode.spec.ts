import { openApp, resetBrowserState } from '../testing/harness';
import { DEMO_MODE } from './core/demo-mode';

const DEMO_TEXT = 'Demo mode: your booking is kept in this browser only; the real version stores it in a Django database';
const BANNER = 'Demo studio: no real bookings, no real payments';

beforeEach(resetBrowserState);

describe('F-DEMO-01 the demo banner', () => {
  it.each(['/', '/classes', '/about'])('T-DEMO-002: the demo build shows the demo mode text on %s', async (url: string) => {
    const { el } = await openApp(url, [{ provide: DEMO_MODE, useValue: true }]);
    const header = el.querySelector('header')?.textContent ?? '';
    expect(header).toContain(DEMO_TEXT);
    expect(header).toContain(BANNER);
  });

  it('T-DEMO-002: the demo mode text is exactly one strip in the header', async () => {
    const { el } = await openApp('/', [{ provide: DEMO_MODE, useValue: true }]);
    expect(el.querySelectorAll('.demo-mode-strip').length).toBe(1);
    expect(el.querySelector('header .demo-mode-strip')?.textContent?.trim()).toBe(DEMO_TEXT);
  });

  it('T-DEMO-002: the real build shows only the first banner', async () => {
    const { el } = await openApp('/', [{ provide: DEMO_MODE, useValue: false }]);
    expect(el.querySelector('header')?.textContent).not.toContain('Demo mode');
    expect(el.querySelector('header')?.textContent).toContain(BANNER);
  });

  it('T-DEMO-002: the test build is not the demo build unless a test says so', async () => {
    const { el } = await openApp('/');
    expect(el.textContent).not.toContain('Demo mode');
  });
});
