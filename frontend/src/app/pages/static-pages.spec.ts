import { TestBed } from '@angular/core/testing';
import { openApp, resetBrowserState } from '../../testing/harness';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LiveRegionService } from '../core/live-region.service';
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
  it('T-PAGE-002: About says the studio is fictional and shows no street address or phone number', async () => {
    const { el } = await openApp('/about');
    const text = mainText(el);
    expect(text).toMatch(/fictional/i);
    expect(text).not.toMatch(/\+?\d[\d\s().-]{7,}\d/);
    expect(text).not.toMatch(/\b\d{1,5}\s+[A-Z][a-z]+(\s+[A-Z][a-z]+)?\s+(Street|St\.|Road|Rd\.|Avenue|Ave\.|Lane|Drive)\b/);
    expect(text).not.toMatch(/\btel:|\bphone:/i);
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
