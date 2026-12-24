import { openApp, resetBrowserState } from '../testing/harness';
import { DEMO_MODE } from './core/demo-mode';

// F-DEMO-01 R2 as changed by D-85 (F-UX-07): the site shows no demo status, in either build. The storage line is on the
// confirmation and Privacy pages only (confirmation-page.spec.ts, static-pages.spec.ts).
beforeEach(resetBrowserState);

describe('F-DEMO-01 the site shows no demo status', () => {
  it.each(['/', '/classes', '/about'])('T-DEMO-002: the build without the server shows no strip, banner or demo word in the header on %s', async (url: string) => {
    const { el } = await openApp(url, [{ provide: DEMO_MODE, useValue: true }]);
    expect(el.querySelector('header')?.textContent ?? '').not.toMatch(/demo|fictional|no real/i);
    expect(el.querySelectorAll('.demo-strip, .demo-mode-strip').length).toBe(0);
  });

  it('T-DEMO-002: the header holds the header row and the offline banner only, no strip', async () => {
    const { el } = await openApp('/', [{ provide: DEMO_MODE, useValue: true }]);
    const parts = Array.from(el.querySelector('header')!.children).map((c) => c.tagName.toLowerCase() + (c.className ? `.${c.className}` : ''));
    expect(parts[0]).toBe('div.header-row');
    expect(parts.filter((p) => p.startsWith('p')).length).toBe(0);
  });

  it('T-DEMO-002: the build with the server shows no strip either', async () => {
    const { el } = await openApp('/', [{ provide: DEMO_MODE, useValue: false }]);
    expect(el.querySelector('header')?.textContent).not.toMatch(/demo|fictional/i);
    expect(el.querySelectorAll('.demo-strip, .demo-mode-strip').length).toBe(0);
  });

  it('T-DEMO-002: the test build is not the build without the server unless a test says so', async () => {
    const { el } = await openApp('/');
    expect(el.textContent).not.toMatch(/Demo mode|kept in this browser/);
  });
});
