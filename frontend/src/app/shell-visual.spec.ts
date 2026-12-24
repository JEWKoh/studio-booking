import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { allCss, mediaBlock, mediaBlocks, ruleBody, readSrc } from '../testing/files';
import { openApp, resetBrowserState } from '../testing/harness';
import { App } from './app';
import { appConfig } from './app.config';
import { BookingApi } from './core/api/booking-api';
import { DEMO_OPTIONS, DemoBookingApi } from './core/api/demo-booking-api';
import { TEST_NOW } from '../testing/harness';

// Part 9b, batch 9b.4 (F-VIS-01, NF-VIS-02, NF-VIS-03): the header, the menu, the theme button, the footer and the layout-shift fixes.
// jsdom has no layout, so rules are read from the style sheet and behaviour from the DOM. Nothing here was seen in a browser.
const css = allCss();
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const PAGES = ['/', '/classes', '/about', '/no-such-page'];
const menuButton = (el: HTMLElement) => el.querySelector<HTMLButtonElement>('header button.menu-button')!;
const panel = (el: HTMLElement) => el.querySelector<HTMLElement>('header nav#site-nav')!;

beforeEach(resetBrowserState);

describe('F-VIS-01 header', () => {
  it.each(PAGES)('T-VIS-001: the header has the brand with a hidden mark, the navigation Main and one primary link on %s', async (url: string) => {
    const { el } = await openApp(url);
    const header = el.querySelector('header')!;
    const brand = header.querySelector('a.brand')!;
    expect(brand.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(text(brand)).toBe('Kiln and Clay Studio');
    const nav = header.querySelector('nav[aria-label="Main"]')!;
    expect(Array.from(nav.querySelectorAll('a')).map((a) => text(a))).toEqual(['Classes', 'About', 'Manage a booking']);
    const cta = Array.from(header.querySelectorAll('a.btn-primary'));
    expect(cta.map((a) => text(a))).toEqual(['Book a class']);
    expect(cta[0].closest('nav')).toBeNull();
  });

  it('T-VIS-002: the menu button names the panel, the panel is shown by CSS from 64rem and the button is hidden there', async () => {
    const { el } = await openApp('/');
    const button = menuButton(el);
    expect(button.getAttribute('aria-controls')).toBe('site-nav');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(panel(el).id).toBe('site-nav');
    expect(text(button)).toBe('Menu');
    const narrow = mediaBlocks(css, /max-width:\s*63\.99rem/);
    expect(narrow).toMatch(/\.site-nav\s*\{[^}]*display:\s*none/);
    expect(narrow).toMatch(/\.site-nav\.is-open\s*\{[^}]*display:\s*block/);
    const wide = mediaBlocks(css, /min-width:\s*64rem/);
    expect(wide).toMatch(/\.menu-button\s*\{[^}]*display:\s*none/);
    expect(wide).toMatch(/\.theme-desktop\s*\{[^}]*display:\s*(flex|block|inline-flex)/);
  });

  it('T-VIS-003: the menu button toggles the panel, Escape closes it and returns the focus, a link and a focus that leaves close it', async () => {
    const { el, fixture } = await openApp('/');
    const button = menuButton(el);
    button.click();
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(panel(el).classList.contains('is-open')).toBe(true);
    // Escape inside the panel closes it and puts the focus on the button.
    const link = panel(el).querySelector<HTMLAnchorElement>('a')!;
    link.focus();
    link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button);
    // A second press opens it again and a click on a link closes it.
    button.click();
    await fixture.whenStable();
    expect(panel(el).classList.contains('is-open')).toBe(true);
    panel(el).querySelector<HTMLAnchorElement>('a')!.click();
    await fixture.whenStable();
    expect(panel(el).classList.contains('is-open')).toBe(false);
    // A focus that moves to the page below closes it, so the panel never covers the focus.
    button.click();
    await fixture.whenStable();
    const outside = document.createElement('button');
    el.querySelector('main')!.appendChild(outside);
    button.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }));
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('T-VIS-003: opening the menu moves no animation: the panel declares no transition and no animation', () => {
    expect(ruleBody(css, /^\s*\.site-nav\s*$/)).not.toMatch(/transition|animation/);
    expect(ruleBody(css, /\.site-nav\.is-open/)).not.toMatch(/transition|animation/);
  });

  it('T-VIS-004: the theme button cycles System, Light, Dark, says the choice in the live region and keeps the storage key', async () => {
    const { el, fixture } = await openApp('/');
    const button = () => el.querySelector<HTMLButtonElement>('header .theme-desktop button.theme-button')!;
    expect(button().getAttribute('aria-label')).toBe('Theme: System. Switch to Light');
    button().click();
    await fixture.whenStable();
    expect(localStorage.getItem('kc.theme')).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    const live = el.querySelector('[aria-live="polite"]')!;
    await vi.waitFor(() => expect(text(live)).toBe('Theme: Light'));
    // The panel holds a second button with a visible word, and its name starts with that word (WCAG 2.5.3).
    const inPanel = panel(el).querySelector<HTMLButtonElement>('button.theme-button')!;
    expect(text(inPanel)).toBe('Theme: Light');
    expect(inPanel.getAttribute('aria-label')!.startsWith(text(inPanel))).toBe(true);
  });

  it('T-VIS-005: the current page has aria-current and a pill rule, and the navigation rules have no underline', async () => {
    const { el } = await openApp('/about');
    const current = Array.from(el.querySelectorAll('header nav a[aria-current="page"]')).map((a) => text(a));
    expect(current).toEqual(['About']);
    const pill = ruleBody(css, /\.site-nav a\[aria-current="page"\]/);
    expect(pill).toMatch(/background:\s*var\(--c-/);
    expect(pill).toMatch(/border-radius:\s*var\(--r-pill\)/);
    expect(pill).not.toMatch(/text-decoration:\s*underline/);
    expect(ruleBody(css, /^\s*\.site-nav a/)).toMatch(/text-decoration:\s*none/);
  });

  it('T-VIS-006: the shadow under the header is the opacity of a pseudo element, set by a sentinel, and changes no size', async () => {
    const callbacks: ((entries: { isIntersecting: boolean }[]) => void)[] = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
          callbacks.push(cb);
        }
        observe(): void {}
        disconnect(): void {}
      },
    );
    try {
      const { el, fixture } = await openApp('/');
      const header = el.querySelector('header')!;
      expect(header.classList.contains('is-scrolled')).toBe(false);
      callbacks.forEach((cb) => cb([{ isIntersecting: false }]));
      await fixture.whenStable();
      expect(header.classList.contains('is-scrolled')).toBe(true);
      callbacks.forEach((cb) => cb([{ isIntersecting: true }]));
      await fixture.whenStable();
      expect(header.classList.contains('is-scrolled')).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(ruleBody(css, /^\s*header\.site-header::after\s*$/)).toMatch(/opacity:\s*0/);
    const on = ruleBody(css, /header\.site-header\.is-scrolled::after/);
    expect(on).toMatch(/opacity:\s*1/);
    expect(on).not.toMatch(/padding|margin|height|block-size|inset|top/);
    expect(ruleBody(css, /^\s*header\.site-header\.is-scrolled\s*$/)).toBe('');
  });

  it('T-VIS-007: the scroll offsets use the header token and every control of the header keeps the 44 px target', () => {
    expect(ruleBody(css, /^\s*html\s*$/)).toMatch(/scroll-padding-top:\s*var\(--sticky-header-h\)/);
    for (const selector of [/\.site-nav a/, /\.menu-button/, /\.theme-button/, /\.brand/]) expect(ruleBody(css, selector), String(selector)).toMatch(/min-(height|block-size):\s*var\(--target-min\)/);
    expect(ruleBody(css, /^\s*\.menu-button\s*$/)).toMatch(/min-width:\s*var\(--target-min\)/);
  });
});

describe('NF-VIS-02 layout shift', () => {
  it('T-VIS-037: the footer is not shown until the first navigation has ended', async () => {
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, { provide: DEMO_OPTIONS, useValue: { now: () => TEST_NOW } }, { provide: BookingApi, useClass: DemoBookingApi }],
      rethrowApplicationErrors: false,
    });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const footer = (fixture.nativeElement as HTMLElement).querySelector('footer')!;
    expect(footer.classList.contains('is-pending')).toBe(true);
    await TestBed.inject(Router).navigateByUrl('/about');
    await fixture.whenStable();
    expect(footer.classList.contains('is-pending')).toBe(false);
    expect(ruleBody(css, /\.site-footer\.is-pending/)).toMatch(/display:\s*none/);
  });

  it('T-VIS-039: the root keeps room for a scrollbar, so one that appears does not move the page', () => {
    expect(ruleBody(css, /^\s*html\s*$/)).toMatch(/scrollbar-gutter:\s*stable/);
  });
});

describe('NF-VIS-03 motion', () => {
  it('T-VIS-040: the curve is a strong ease-out token and there are only the two duration tokens', () => {
    expect(css).toMatch(/--ease:\s*cubic-bezier\(0\.23,\s*1,\s*0\.32,\s*1\)/);
    expect([...css.matchAll(/--dur-[a-z]+:/g)].map((m) => m[0])).toEqual(['--dur-fast:', '--dur-base:']);
  });

  it('T-VIS-041: no rule hides content at rest, except the shadow layers and placeholders listed here', () => {
    const hiding = [...css.matchAll(/([^{}]+)\{([^{}]*(?:opacity:\s*0(?![.\d])|visibility:\s*hidden)[^{}]*)\}/g)].map((m) => m[1].trim().replace(/\s+/g, ' '));
    const allowed = /^(header\.site-header::after|header\.site-header::after,|@keyframes|to|from|\.skeleton-fill|\.skeleton-pulse|\.check-ring)/;
    for (const selector of hiding) expect(selector, 'a rule that hides content at rest').toMatch(allowed);
    // .check-ring is hidden only as the starting style of its entrance (T-VIS-031), never at rest.
    expect(css).toMatch(/@starting-style\s*\{\s*\.check-ring\s*\{[^}]*opacity:\s*0/);
    expect(ruleBody(css, /^\s*\.check-ring\s*$/)).not.toMatch(/opacity:\s*0(?![.\d])/);
    // The only entrance is @starting-style, which shows the final state without script.
    expect(mediaBlock(css, /prefers-reduced-motion:\s*reduce/)).toMatch(/transition-duration:\s*0\.01ms\s*!important/);
  });

  it('T-VIS-041: the app template adds no script gate: nothing waits for a class that a script adds', () => {
    expect(readSrc('app/app.ts')).not.toMatch(/is-ready|classList\.add\('js'\)|\.js\b/);
  });
});
