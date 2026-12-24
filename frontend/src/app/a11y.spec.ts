import { TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { openApp, resetBrowserState, seedDraft } from '../testing/harness';
import { allCss, exists, listSrc, mediaBlock, readSrc, ruleBody } from '../testing/files';

beforeEach(resetBrowserState);

const SHELL = ['/', '/classes', '/about', '/book/details', '/no-such-page'];

describe('NF-A11Y-01 skip link, one h1, ordered headings', () => {
  it('T-A11Y-001: the skip link is the first focusable element and moves focus to main', async () => {
    const { el } = await openApp('/about');
    const first = el.querySelector<HTMLElement>('a, button, input, select, textarea, [tabindex="0"]')!;
    expect(first.classList.contains('skip-link')).toBe(true);
    expect(first.getAttribute('href')).toBe('#main');
    first.click();
    expect(document.activeElement).toBe(el.querySelector('main#main'));
  });

  it.each(SHELL)('T-A11Y-002: %s has one h1 and no skipped heading level', async (url: string) => {
    if (url.startsWith('/book/')) seedDraft(); // step 2 opens only with a choice (F-BOOK-06)
    const { el } = await openApp(url);
    const levels = Array.from(el.querySelectorAll('h1, h2, h3, h4, h5, h6')).map((h) => Number(h.tagName[1]));
    expect(levels.filter((l) => l === 1).length).toBe(1);
    expect(levels[0]).toBe(1);
    levels.forEach((l, i) => i > 0 && expect(l).toBeLessThanOrEqual(levels[i - 1] + 1));
  });
});

describe('NF-A11Y-02 focus', () => {
  it('T-A11Y-003: the focus outline uses the focus token at 3 pixels or more', () => {
    const css = allCss();
    const body = ruleBody(css, /:focus-visible/);
    expect(body).toMatch(/outline:\s*var\(--focus-ring\)\s+solid\s+var\(--c-focus\)/);
    expect(body).toMatch(/outline-offset:\s*var\(--focus-offset\)/);
    expect(css).toMatch(/--focus-ring:\s*([3-9]|\d{2,})px/);
  });

  it('T-A11Y-004: where the header is sticky the scroll padding equals its height', () => {
    const css = allCss();
    const wide = mediaBlock(css, /min-width:\s*48rem/);
    expect(wide).toMatch(/position:\s*sticky/);
    expect(wide).toMatch(/--sticky-header-h:\s*\d/);
    expect(ruleBody(css, /^\s*html\s*$/)).toMatch(/scroll-padding-top:\s*var\(--sticky-header-h\)/);
    expect(ruleBody(css, /\[id\]|:target/)).toMatch(/scroll-margin-top:\s*var\(--sticky-header-h\)/);
    expect(ruleBody(css, /^\s*header\.site-header\s*$/)).not.toMatch(/position:\s*sticky/);
  });
});

describe('F-UX-01 sticky header offset', () => {
  it('T-UX-019: the offset is derived from the header rows and is no longer the 7rem sized for the two strips', () => {
    const css = allCss();
    expect(css).not.toMatch(/--sticky-header-h:\s*7rem/);
    expect(css).not.toContain('.demo-strip');
    // From 48rem the header is sticky and always has two rows (brand and theme, then the navigation), so one value holds at every wider width.
    expect(mediaBlock(css, /min-width:\s*48rem/)).toMatch(/--sticky-header-h:\s*8rem/);
    expect(mediaBlock(css, /min-width:\s*48rem/)).toMatch(/min-block-size:\s*var\(--sticky-header-h\)/);
    expect(mediaBlock(css, /min-width:\s*72rem/)).not.toMatch(/--sticky-header-h/);
  });

  it('T-UX-019: the two rows are fixed by the layout (navigation on its own row), so the token cannot fall below the header', () => {
    const wide = mediaBlock(allCss(), /min-width:\s*48rem/);
    expect(wide).toMatch(/\.site-nav\s*\{[^}]*flex-basis:\s*100%/);
  });
});

describe('NF-A11Y-03 targets', () => {
  it('T-A11Y-005: controls are at least 44 px by the target token, and the WCAG minimum is recorded', () => {
    const css = allCss();
    expect(css).toMatch(/--target-min:\s*2\.75rem/);
    const body = ruleBody(css, /button/);
    expect(body).toMatch(/min-height:\s*var\(--target-min\)/);
    expect(body).toMatch(/min-width:\s*var\(--target-min\)/);
    for (const sel of [/nav a|\.nav-link/, /input|select|textarea/, /\.theme-option/]) expect(ruleBody(css, sel)).toMatch(/min-height:\s*var\(--target-min\)/);
    expect(readSrc('../../docs/ACCESSIBILITY.md')).toMatch(/2\.5\.8[^\n]*24/);
  });
});

describe('NF-A11Y-04 reduced motion', () => {
  it('T-A11Y-006: prefers-reduced-motion sets every duration to 0.01ms', () => {
    const block = mediaBlock(allCss(), /prefers-reduced-motion:\s*reduce/);
    expect(block).toMatch(/animation-duration:\s*0\.01ms\s*!important/);
    expect(block).toMatch(/transition-duration:\s*0\.01ms\s*!important/);
    expect(block).toMatch(/scroll-behavior:\s*auto/);
  });
});

describe('NF-A11Y-05 reflow, spacing, orientation', () => {
  it('T-A11Y-007: nothing fixes a width at or above 320 px and the viewport allows zoom', () => {
    const css = allCss();
    for (const m of css.matchAll(/(?<![-\w])(?:width|min-width):\s*(\d+)px/g)) expect(Number(m[1])).toBeLessThan(320);
    expect(css).toMatch(/overflow-wrap:\s*anywhere/);
    expect(ruleBody(css, /nav ul|\.nav-list/)).toMatch(/flex-wrap:\s*wrap/);
    const viewport = readSrc('index.html').match(/<meta name="viewport"[^>]*>/)![0];
    expect(viewport).not.toMatch(/maximum-scale|user-scalable/);
  });

  it('T-A11Y-008: no fixed height or clipped overflow on text, line height without a unit', () => {
    const css = allCss();
    expect(css).not.toMatch(/(?<![-\w])height:\s*\d/);
    expect(css).not.toMatch(/overflow(?:-[xy])?:\s*hidden/);
    expect(ruleBody(css, /^\s*body\s*$/)).toMatch(/line-height:\s*var\(--lh-body\)/);
  });

  it('T-A11Y-009: no orientation lock in the CSS, the sources or a manifest', () => {
    expect(allCss()).not.toMatch(/orientation\s*:/i);
    const files = listSrc().filter((f) => !f.endsWith('.spec.ts') && !f.startsWith('testing'));
    for (const f of files) expect(readSrc(f)).not.toMatch(/orientation\.lock|"orientation"|screen\.orientation/);
    expect(exists('../public/manifest.webmanifest') ? readSrc('../public/manifest.webmanifest') : '').not.toMatch(/orientation/);
  });
});

describe('NF-A11Y-06 axe', () => {
  // jsdom has no layout, so the colour-contrast rule cannot run here; the contrast script covers the tokens (T-DM-010).
  const options = { rules: { 'color-contrast': { enabled: false } } };
  const cases = ['light', 'dark'].flatMap((theme) => ['/', '/book/details', '/no-such-page'].map((url) => [theme, url]));

  it.each(cases)('T-A11Y-010: axe finds no violation in the %s theme on %s', async (theme: string, url: string) => {
    document.documentElement.setAttribute('data-theme', theme);
    // The test page is a blank jsdom document; the real page declares its language in index.html (checked below).
    document.documentElement.lang = 'en';
    if (url.startsWith('/book/')) seedDraft(); // step 2 opens only with a choice (F-BOOK-06)
    const { el } = await openApp(url);
    const result = await axe.run(el.ownerDocument.documentElement, options);
    expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
    TestBed.resetTestingModule();
  });

  it('T-A11Y-010: index.html declares the page language', () => {
    expect(readSrc('index.html')).toMatch(/<html lang="en">/);
  });
});
