import { TestBed } from '@angular/core/testing';
import { openApp, resetBrowserState } from '../../testing/harness';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LiveRegionService } from '../core/live-region.service';
import { DEMO_MODE } from '../core/demo-mode';
import { STORAGE_KEYS } from '../core/storage';
import { ThemeService } from '../core/theme.service';
import { listSrc, readSrc } from '../../testing/files';

beforeEach(resetBrowserState);
const doc = readFileSync(resolve(process.cwd(), '..', 'docs', 'ACCESSIBILITY.md'), 'utf8').toLowerCase();
const mainText = (el: HTMLElement) => el.querySelector('main')!.textContent!;

describe('F-PAGE-01 Home', () => {
  it('T-PAGE-001: Home has one h1 and a link Browse classes to the Classes page', async () => {
    const { el } = await openApp('/');
    expect(el.querySelectorAll('h1').length).toBe(1);
    const link = Array.from(el.querySelectorAll('main a')).find((a) => a.textContent?.trim() === 'Browse classes')!;
    expect(link.getAttribute('href')).toBe('/classes');
  });
});

describe('F-PAGE-02 About', () => {
  it('T-PAGE-002: About describes the studio and shows no street address or phone number', async () => {
    const { el } = await openApp('/about');
    const text = mainText(el);
    expect(text).toMatch(/pottery/i);
    expect(text).not.toMatch(/fictional|demo|made up|not real/i);
    expect(text).not.toMatch(/\+?\d[\d\s().-]{7,}\d/);
    expect(text).not.toMatch(/\b\d{1,5}\s+[A-Z][a-z]+(\s+[A-Z][a-z]+)?\s+(Street|St\.|Road|Rd\.|Avenue|Ave\.|Lane|Drive)\b/);
    expect(text).not.toMatch(/\btel:|\bphone:/i);
  });
});

describe('F-UX-07 copy without demo wording', () => {
  const BANNED = /demo|sample rates|fictional|\bfake\b|not real|made up/i;
  // The one allowed string is the storage key name (D-87); it is cut out before the words are searched.
  const visible = (el: HTMLElement) => (el.textContent ?? '').replaceAll('kc.demo.v1', '');

  it('T-UX-008: About names what the studio offers, says times are Singapore time and gives the contact line, no address or phone', async () => {
    const { el } = await openApp('/about');
    const text = mainText(el);
    expect(text).toContain('Kiln and Clay Studio teaches pottery');
    expect(text).toContain('Singapore time');
    expect(text).toContain('hello@example.com');
    expect(text).not.toMatch(/\+?\d[\d\s().-]{7,}\d/);
  });

  it('T-UX-009: Home says how to book and that no payment is taken, with no demo wording', async () => {
    const { el } = await openApp('/');
    expect(mainText(el)).toContain('Book a place in a class in three steps. No payment is taken when you book.');
    expect(visible(el)).not.toMatch(BANNED);
  });

  it('T-UX-009: Accessibility says the site is built towards WCAG 2.2 level AA, with no demo wording', async () => {
    const { el } = await openApp('/accessibility');
    expect(mainText(el)).toContain('This site is built towards WCAG 2.2 level AA.');
    expect(visible(el)).not.toMatch(BANNED);
  });

  it.each(['/', '/classes', '/about', '/accessibility', '/privacy', '/manage', '/book/time', '/no-such-page'])('T-UX-007: no element or title text on %s contains the word demo', async (url: string) => {
    const { el } = await openApp(url);
    expect(visible(el)).not.toMatch(/demo/i);
    expect(document.title).not.toMatch(/demo/i);
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content') ?? '').not.toMatch(BANNED);
  });

  it('T-UX-007: no class page text contains the word demo', async () => {
    const { el } = await openApp('/classes/wheel-throwing-basics');
    expect(visible(el)).not.toMatch(/demo/i);
  });
});

describe('F-PAGE-03 Accessibility statement', () => {
  it('T-PAGE-003: the statement lists the four automated checks and the two things not tested, as the document does', async () => {
    const { el } = await openApp('/accessibility');
    const automated = Array.from(el.querySelectorAll('ul[aria-label="Automated checks"] li')).map((li) => li.textContent!.toLowerCase());
    const untested = Array.from(el.querySelectorAll('ul[aria-label="Not tested"] li')).map((li) => li.textContent!.toLowerCase());
    expect(automated.length).toBe(4);
    expect(untested.length).toBe(2);
    for (const word of ['axe', 'keyboard', 'forced colours', 'contrast']) {
      expect(automated.some((t) => t.includes(word))).toBe(true);
      expect(doc).toContain(word);
    }
    for (const word of ['screen reader', 'disabled users']) {
      expect(untested.some((t) => t.includes(word))).toBe(true);
      expect(doc).toContain(word);
    }
  });

  it('T-PAGE-004: the statement makes no conformance claim', async () => {
    const { el } = await openApp('/accessibility');
    const text = mainText(el);
    expect(text).not.toMatch(/\b(conforms?|conformant|compliant|compliance)\b/i);
    expect(text).toMatch(/no conformance claim/i);
    expect(text).toContain('WCAG 2.2');
  });
});

describe('F-PAGE-04 Privacy', () => {
  const keys = (el: HTMLElement) => Array.from(el.querySelectorAll('ul[aria-label="Browser storage keys"] li code')).map((c) => c.textContent);

  it('T-PAGE-005: the page lists kc.theme, kc.currency, kc.draft.v1 and kc.demo.v1 and no other key', async () => {
    const { el } = await openApp('/privacy');
    expect(keys(el)).toEqual(['kc.theme', 'kc.currency', 'kc.draft.v1', 'kc.demo.v1']);
    expect(mainText(el)).toMatch(/no cookies/i);
    expect(mainText(el)).toMatch(/name and e-mail/i);
  });

  it('T-UX-014: kc.demo.v1 is described as the bookings made in this browser without the booking server, in plain words', async () => {
    const { el } = await openApp('/privacy');
    const item = Array.from(el.querySelectorAll('ul[aria-label="Browser storage keys"] li')).find((li) => li.querySelector('code')?.textContent === 'kc.demo.v1')!;
    expect(item.textContent).toContain('the bookings made in this browser when the site runs without the booking server');
    expect(item.textContent?.replace('kc.demo.v1', '')).not.toMatch(/demo/i);
  });

  it('T-UX-013: the storage line is on the Privacy page only when the site runs without the server', async () => {
    const without = await openApp('/privacy', [{ provide: DEMO_MODE, useValue: true }]);
    expect(mainText(without.el)).toContain('Your bookings are kept in this browser.');
    TestBed.resetTestingModule();
    const withServer = await openApp('/privacy', [{ provide: DEMO_MODE, useValue: false }]);
    expect(mainText(withServer.el)).not.toContain('kept in this browser');
  });

  it('T-PAGE-006: Clear my data removes every kc. key, keeps other keys and says so in the live region', async () => {
    vi.useRealTimers();
    localStorage.setItem('other.site.key', 'keep');
    const { el, fixture } = await openApp('/privacy');
    TestBed.inject(ThemeService).set('dark');
    localStorage.setItem(STORAGE_KEYS.draft, '{}');
    Array.from(el.querySelectorAll('main button')).find((b) => b.textContent?.trim() === 'Clear my data')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(Object.keys(localStorage).filter((k) => k.startsWith('kc.'))).toEqual([]);
    expect(localStorage.getItem('other.site.key')).toBe('keep');
    expect(document.documentElement.getAttribute('data-theme')).toBeNull();
    await vi.waitFor(() => expect(TestBed.inject(LiveRegionService).message()).toBe('Your data was cleared.'));
  });

  it('T-PAGE-007: every kc. key the code writes is on the Privacy page', async () => {
    const written = new Set<string>();
    for (const file of listSrc('app').filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'))) {
      for (const m of readSrc(file).matchAll(/['"`](kc\.[a-z][a-z0-9.]*)['"`]/g)) written.add(m[1]);
    }
    const { el } = await openApp('/privacy');
    expect([...written].sort()).toEqual(keys(el).map(String).sort());
  });
});
