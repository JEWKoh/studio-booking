import { runInNewContext } from 'node:vm';
import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { openApp, resetBrowserState } from '../testing/harness';
import { allCss, mediaBlock, readSrc, ruleBody } from '../testing/files';
import { Status } from './ui/status';

beforeEach(resetBrowserState);

const buttons = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLButtonElement>('header app-theme-control button.theme-button'));
const name = (el: HTMLElement) => buttons(el)[0].getAttribute('aria-label');

describe('NF-DM-01 three-way theme control', () => {
  it('T-DM-001: one theme button cycles System, Light, Dark and starts on System (D-98)', async () => {
    const { el, fixture } = await openApp('/');
    expect(buttons(el).length).toBe(2); // the bar and the menu panel, only one is displayed (CSS)
    expect(name(el)).toBe('Theme: System. Switch to Light');
    buttons(el)[0].click();
    await fixture.whenStable();
    expect(name(el)).toBe('Theme: Light. Switch to Dark');
    buttons(el)[0].click();
    await fixture.whenStable();
    expect(name(el)).toBe('Theme: Dark. Switch to System');
    buttons(el)[0].click();
    await fixture.whenStable();
    expect(name(el)).toBe('Theme: System. Switch to Light');
  });

  it('T-DM-002: the first press chooses Light at once, the second Dark, the third System again', async () => {
    const { el, fixture } = await openApp('/');
    buttons(el)[0].click();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('light');
    await fixture.whenStable();
    buttons(el)[0].click();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    await fixture.whenStable();
    buttons(el)[0].click();
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe('');
  });

  it('T-DM-003: the button names the theme and the next choice, and the icon is hidden from assistive technology', async () => {
    const { el } = await openApp('/');
    const button = buttons(el)[0];
    expect(button.tagName).toBe('BUTTON');
    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('aria-label')).toMatch(/^Theme: \w+\. Switch to \w+$/);
    expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('NF-DM-02 saved choice, applied before paint', () => {
  it('T-DM-004: the choice is saved in kc.theme', async () => {
    const { el, fixture } = await openApp('/');
    buttons(el)[0].click();
    expect(localStorage.getItem('kc.theme')).toBe('light');
    await fixture.whenStable();
    buttons(el)[0].click();
    expect(localStorage.getItem('kc.theme')).toBe('dark');
    await fixture.whenStable();
    buttons(el)[0].click();
    expect(localStorage.getItem('kc.theme')).toBe('system');
  });

  it('T-DM-004: a saved choice is shown on the next visit', async () => {
    localStorage.setItem('kc.theme', 'light');
    const { el } = await openApp('/');
    expect(name(el)).toBe('Theme: Light. Switch to Dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  const runInit = (stored: string | null) => {
    const root = { dataset: {} as Record<string, string>, style: { colorScheme: '' } };
    const removed: string[] = [];
    const storage = { getItem: () => stored, removeItem: (k: string) => removed.push(k) };
    runInNewContext(readSrc('../public/theme-init.js'), { document: { documentElement: root }, localStorage: storage });
    return { root, removed };
  };

  it('T-DM-005: theme-init.js sets data-theme and color-scheme from kc.theme', () => {
    expect(runInit('dark').root).toEqual({ dataset: { theme: 'dark' }, style: { colorScheme: 'dark' } });
    expect(runInit('light').root).toEqual({ dataset: { theme: 'light' }, style: { colorScheme: 'light' } });
  });

  it('T-DM-005: theme-init.js leaves System alone, and survives a storage that throws', () => {
    expect(runInit('system').root).toEqual({ dataset: {}, style: { colorScheme: '' } });
    expect(runInit(null).root).toEqual({ dataset: {}, style: { colorScheme: '' } });
    const root = { dataset: {}, style: { colorScheme: '' } };
    const boom = () => runInNewContext(readSrc('../public/theme-init.js'), { document: { documentElement: root }, localStorage: { getItem: () => { throw new Error('denied'); } } });
    expect(boom).not.toThrow();
  });

  it('T-DM-006: a tampered value is ignored by the page script and discarded by the app', async () => {
    expect(runInit('<script>').root).toEqual({ dataset: {}, style: { colorScheme: '' } });
    localStorage.setItem('kc.theme', '<script>');
    const { el } = await openApp('/');
    expect(name(el)).toBe('Theme: System. Switch to Light');
    expect(localStorage.getItem('kc.theme')).toBeNull();
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });

  it('T-DM-007: every script in index.html has a src and none is inline', () => {
    const html = readSrc('index.html');
    const scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? [];
    expect(scripts.length).toBeGreaterThan(0);
    for (const s of scripts) {
      expect(s).toMatch(/<script\b[^>]*\bsrc="[^"]+"/);
      expect(s.replace(/<script\b[^>]*>/i, '').replace(/<\/script>/i, '').trim()).toBe('');
    }
    expect(html).toMatch(/<head>[\s\S]*<script src="theme-init\.js"><\/script>[\s\S]*<\/head>/);
    expect(html).not.toMatch(/<script[^>]*\b(?:defer|async)\b[^>]*theme-init|theme-init[^>]*\b(?:defer|async)\b/);
  });
});

describe('NF-DM-03 tokens and color-scheme', () => {
  it('T-DM-009: color-scheme is set for light, dark and the system dark case', () => {
    const css = allCss();
    expect(ruleBody(css, /:root,\s*\[data-theme="light"\]/)).toMatch(/color-scheme:\s*light/);
    expect(ruleBody(css, /^\s*\[data-theme="dark"\]\s*$/)).toMatch(/color-scheme:\s*dark/);
    expect(mediaBlock(css, /prefers-color-scheme:\s*dark/)).toMatch(/:root:not\(\[data-theme\]\)\s*\{[^}]*color-scheme:\s*dark/);
  });

  it('T-DM-009: the page reads its colours from the tokens', () => {
    const body = ruleBody(allCss(), /^\s*body\s*$/);
    expect(body).toMatch(/background:\s*var\(--c-bg\)/);
    expect(body).toMatch(/color:\s*var\(--c-text\)/);
  });
});

describe('NF-DM-05 focus ring in both themes', () => {
  it('T-DM-012: the ring is the focus token, defined in both themes, and theme-independent otherwise', () => {
    const css = allCss();
    expect(ruleBody(css, /:focus-visible/)).toMatch(/var\(--c-focus\)/);
    expect(ruleBody(css, /:root,\s*\[data-theme="light"\]/)).toMatch(/--c-focus:/);
    expect(ruleBody(css, /^\s*\[data-theme="dark"\]\s*$/)).toMatch(/--c-focus:/);
  });
});

@Component({ imports: [Status], template: '<app-status kind="sold-out">All 6 seats are booked</app-status><app-status kind="error">Enter your name</app-status>' })
class Host {}

describe('NF-DM-06 status is never colour alone', () => {
  it.each(['light', 'dark'])('T-DM-013: a sold-out status has the words and an icon with a shape in the %s theme', async (theme: string) => {
    document.documentElement.setAttribute('data-theme', theme);
    const f = TestBed.createComponent(Host);
    await f.whenStable();
    const sold = f.nativeElement.querySelectorAll('app-status')[0] as HTMLElement;
    expect(sold.textContent).toContain('Sold out');
    expect(sold.querySelector('svg path, svg circle, svg rect, svg polygon')).not.toBeNull();
    expect(sold.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it.each(['light', 'dark'])('T-DM-014: an error message starts with the word Error and has an icon in the %s theme', async (theme: string) => {
    document.documentElement.setAttribute('data-theme', theme);
    const f = TestBed.createComponent(Host);
    await f.whenStable();
    const error = f.nativeElement.querySelectorAll('app-status')[1] as HTMLElement;
    expect(error.textContent?.trim().startsWith('Error')).toBe(true);
    expect(error.textContent).toContain('Enter your name');
    expect(error.querySelector('svg path, svg circle, svg rect, svg polygon')).not.toBeNull();
  });

  it('T-DM-014: the icon takes its colour from the text colour token, not a value', () => {
    expect(ruleBody(allCss(), /\.status-error/)).toMatch(/color:\s*var\(--c-error\)/);
  });
});

describe('NF-DM-09 forced colours', () => {
  it('T-DM-018: a forced-colors block keeps borders and a focus outline', () => {
    const block = mediaBlock(allCss(), /forced-colors:\s*active/);
    expect(block).toMatch(/border:\s*\d+px solid\s+ButtonText/);
    expect(block).toMatch(/outline:\s*var\(--focus-ring\)\s+solid\s+Highlight/);
    expect(block).not.toMatch(/box-shadow:\s*(?!none)\S/);
  });
});
