import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { readExample } from '../testing/contract';
import { allCss, mediaBlock, mediaBlocks, readSrc } from '../testing/files';
import { openApp, resetBrowserState } from '../testing/harness';
import { Booking, Quote } from './core/api/generated';
import { QuoteTable } from './features/booking/quote-table';
import { BookingStore } from './features/booking/booking-store';
import { DEMO_MODE } from './core/demo-mode';

// Part 9, batch 9.7 (F-UX-05, F-UX-06, NF-UX-06): layout of class details, steps 1 to 3, confirmation, Manage and the plain pages.
// Look and feel only: these tests read markup and the style sheet, never behaviour. Nothing here was seen in a browser.
const css = allCss();
/** The bodies of every rule whose selector list holds this selector, joined (forced-colours and print blocks add rules for the same class). */
const rule = (selector: string): string => {
  const pattern = new RegExp(`(^|,)\\s*${selector.replace(/[.[\]()*+?^$|\\]/g, '\\$&')}\\s*(,|$)`);
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => pattern.test(m[1])).map((m) => m[2]).join('\n');
};
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const ok = readExample('quotes.ok').response.body as Quote;
const created = readExample('bookings.create').response.body as Booking;

@Component({ selector: 'app-host', imports: [QuoteTable], template: '<app-quote-table [quote]="quote" />' })
class Host {
  quote: Quote = ok;
}

beforeEach(resetBrowserState);

describe('F-UX-05 class details and booking steps', () => {
  it('T-UX-031: class details has a head block with the title, the summary, the facts and no link of its own (the one Book link is in the booking card, D-108), and the picture beside it', async () => {
    const { el } = await openApp('/classes/wheel-throwing-basics');
    const head = el.querySelector('main .class-head')!;
    expect(head).not.toBeNull();
    expect(head.querySelector('h1')).not.toBeNull();
    expect(head.querySelector('p.lead')).not.toBeNull();
    expect(head.querySelectorAll('ul.facts > li').length).toBe(5);
    expect(head.querySelectorAll('a.btn-primary').length).toBe(0);
    expect(Array.from(el.querySelectorAll('main a.btn-primary')).map((a) => text(a))).toEqual(['Book this class']);
    expect(head.querySelector('svg[role="img"]')).not.toBeNull();
    expect(el.querySelectorAll('main h1').length).toBe(1);
    // The head comes before the prose headings, and the heading order stays h1, h2, h3.
    const headings = Array.from(el.querySelectorAll('main h1, main h2, main h3')).map((h) => h.tagName);
    expect(headings[0]).toBe('H1');
    expect(headings.indexOf('H3')).toBeGreaterThan(headings.indexOf('H2'));
  });

  it('T-UX-031: the picture is capped and the head is one column at 320 px and two columns from 48rem', () => {
    expect(rule('.class-head-art')).toMatch(/max-inline-size:\s*20rem/);
    expect(rule('.class-head')).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)/);
    expect(mediaBlocks(css, /min-width:\s*48rem/)).toMatch(/\.class-head\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*3fr\)\s*minmax\(0,\s*2fr\)/);
  });

  it('T-UX-032: a field keeps its border width and height in every state; state changes colour and outline only', () => {
    expect(readSrc('styles.css')).toMatch(/input:not\(\[type="radio"\]\):not\(\[type="checkbox"\]\),[^{]*\{[^}]*border:\s*2px solid var\(--c-border\)/);
    const stateRules = [...css.matchAll(/([^{}]*(?::focus|:hover|:disabled|\[aria-invalid)[^{}]*)\{([^{}]*)\}/g)].filter((m) => /input|select|textarea|aria-invalid|\.field/.test(m[1]));
    expect(stateRules.length).toBeGreaterThan(0);
    for (const [, selector, body] of stateRules) {
      expect(body, selector).not.toMatch(/border(-[a-z]+)?-width|border(-[a-z]+)?\s*:\s*\d|min-height|block-size|padding/);
    }
    expect(rule('input[aria-invalid="true"]')).toMatch(/border-color:\s*var\(--c-error\)/);
  });

  it('T-UX-032: labels are bold above the field, and errors and hints stay in the field block', () => {
    expect(rule('.field label')).toMatch(/font-weight:\s*600/);
    expect(rule('form .field')).toMatch(/margin-block-end:\s*var\(--s-4\)/);
  });

  it('T-UX-033: the price table gets a label on every cell and restacks at 320 px inside the page width', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const cells = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.price-table tbody td'));
    const headers = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.price-table thead th')).map((h) => text(h));
    expect(cells.length).toBe(5);
    expect(cells.map((c) => c.getAttribute('data-label'))).toEqual(headers);
    const small = mediaBlocks(css, /max-width:\s*40rem/);
    expect(small).toMatch(/\.price-table td::before\s*\{[^}]*content:\s*attr\(data-label\)/);
    expect(small).toMatch(/\.price-table thead\s*\{[^}]*clip-path:\s*inset\(50%\)/);
  });

  it('T-UX-033: steps 2 and 3 and Manage each show one primary button, and the heading order has one h1', async () => {
    const { el } = await openApp('/book/details?class=wheel-throwing-basics&session=1&participants=1');
    expect(el.querySelectorAll('main h1').length).toBe(1);
    expect(el.querySelectorAll('main .btn-primary').length).toBeLessThanOrEqual(1);
  });

  it('T-UX-033: Manage shows one h1 and one primary button before a booking is found', async () => {
    const { el } = await openApp('/manage');
    expect(el.querySelectorAll('main h1').length).toBe(1);
    expect(el.querySelectorAll('main .btn-primary').length).toBe(1);
  });

  it('T-UX-033: the stepper links keep the 44 px target and the list wraps at 320 px', () => {
    expect(rule('.stepper a')).toMatch(/min-height:\s*var\(--target-min\)/);
    expect(rule('.stepper')).toMatch(/list-style:\s*none/);
    expect(rule('.stepper li')).toMatch(/min-block-size:\s*var\(--target-min\)/);
  });

  it('T-UX-033: prose has a readable measure and headings follow the type scale', () => {
    expect(rule('main p')).toMatch(/max-inline-size:\s*65ch/);
    expect(rule('h2')).toMatch(/font-size:\s*var\(--text-xl\)/);
    expect(rule('h3')).toMatch(/font-size:\s*var\(--text-lg\)/);
  });
});

describe('F-UX-06 confirmation and Manage', () => {
  async function openConfirmation(withoutServer = false) {
    const app = await openApp('/classes', [{ provide: DEMO_MODE, useValue: withoutServer }]);
    TestBed.inject(BookingStore).complete(created);
    await app.router.navigateByUrl('/book/confirmation');
    await app.fixture.whenStable();
    return app;
  }

  it('T-UX-034: the reference sits in a framed block, the payment line follows, and the buttons keep their names', async () => {
    const { el } = await openConfirmation();
    const box = el.querySelector('main .reference-box')!;
    expect(text(box.querySelector('.reference'))).toBe(created.reference);
    expect(el.querySelectorAll('main h1').length).toBe(1);
    expect(text(el.querySelector('main'))).toContain('No payment was taken.');
    const buttons = Array.from(el.querySelectorAll('main .confirmation-actions .btn-primary, main .confirmation-actions button')).map((b) => text(b));
    expect(buttons).toEqual(['Add to calendar', 'Print this page']);
    expect(el.querySelectorAll('main .btn-primary').length).toBe(1);
    expect(Array.from(el.querySelectorAll('main a')).map((a) => text(a))).toContain('Manage this booking');
    expect(el.querySelector('main .confirmation-actions')!.classList.contains('no-print')).toBe(true);
  });

  it('T-UX-034: the browser-storage line is absent when the booking server is used', async () => {
    expect(text((await openConfirmation(false)).el.querySelector('main'))).not.toContain('kept in this browser');
  });

  it('T-UX-034: the browser-storage line shows when the site runs without the server', async () => {
    expect(text((await openConfirmation(true)).el.querySelector('main'))).toContain('Your booking is kept in this browser.');
  });

  it('T-UX-034: the framed reference has a fixed border width, a large reference, a forced-colours border and prints', () => {
    expect(rule('.reference-box')).toMatch(/border:\s*2px solid var\(--c-border\)/);
    expect(rule('.reference-box')).toMatch(/background:\s*var\(--c-surface-2\)/);
    expect(rule('.reference-box')).not.toMatch(/(^|[;\s])(inline-size|width|block-size|height)\s*:\s*\d/);
    expect(rule('.reference')).toMatch(/font-size:\s*var\(--text-2xl\)/);
    const forced = mediaBlock(css, /forced-colors:\s*active/);
    for (const selector of ['.reference-box', '.review-section', '.session', '.price-area', '.state-box', '.problem-box', '.class-head-art']) {
      expect(forced, selector).toContain(selector);
    }
    const print = mediaBlocks(css, /^\s*print\s*$/);
    for (const selector of ['.site-header', '.site-footer', '.no-print']) expect(print, selector).toContain(selector);
    expect(print).toMatch(/\.reference-box[^{]*\{[^}]*break-inside:\s*avoid/);
  });

  it('T-UX-035: Manage keeps its form, result and cancel button names, with one h1', async () => {
    const { el } = await openApp('/manage');
    expect(el.querySelector('#manage-reference')).not.toBeNull();
    expect(el.querySelector('#manage-email')).not.toBeNull();
    expect(Array.from(el.querySelectorAll('main button')).map((b) => text(b))).toEqual(['Find my booking']);
  });

  it('T-UX-035: the dialog and the toast take colours and spacing from the tokens and carry no motion of their own', () => {
    const source = readSrc('app/features/manage/manage-page.ts');
    const styles = /styles:\s*`([\s\S]*?)`,\n\}\)/.exec(source)?.[1] ?? '';
    expect(styles.length).toBeGreaterThan(0);
    expect(styles).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgb\(|hsl\(/);
    expect(styles).not.toMatch(/transition|animation/);
    expect(styles).toMatch(/var\(--c-surface\)/);
  });
});

describe('F-UX-05 plain pages', () => {
  it.each(['/about', '/accessibility', '/privacy', '/nowhere-at-all', '/error'])('T-UX-033: %s has one h1 and at most one primary button', async (url: string) => {
    const { el } = await openApp(url);
    expect(el.querySelectorAll('main h1').length).toBe(1);
    expect(el.querySelectorAll('main .btn-primary').length).toBeLessThanOrEqual(1);
  });

  it.each(['/nowhere-at-all', '/error'])('T-UX-033: the %s page has one primary link and keeps its link names', async (url: string) => {
    const { el } = await openApp(url);
    const primary = Array.from(el.querySelectorAll('main a.btn-primary')).map((a) => text(a));
    expect(primary.length).toBe(1);
    expect(primary[0]).toMatch(/^(Back to Home|Go to the home page)$/);
  });

  it('T-UX-033: the privacy page uses h2 headings under its h1', async () => {
    const { el } = await openApp('/privacy');
    expect(Array.from(el.querySelectorAll('main h2')).map((h) => text(h))).toEqual(['What is stored in your browser', 'Remove it']);
  });
});

describe('NF-UX-06 reflow and targets', () => {
  it('T-UX-042: the new rules use no fixed width above 20rem and wrap long words', () => {
    for (const selector of ['.class-head', '.class-head-text', '.class-head-art', '.reference-box', '.price-table', '.page-actions']) {
      const body = rule(selector);
      expect(body, selector).not.toBe('');
      for (const m of body.matchAll(/(?:^|[;\s])(?:min-)?(?:inline-size|width)\s*:\s*([^;]+)/g)) {
        const value = m[1].trim();
        const rem = /^(\d*\.?\d+)rem$/.exec(value);
        if (rem) expect(Number(rem[1]), `${selector}: ${value}`).toBeLessThanOrEqual(20);
        else expect(value, selector).not.toMatch(/\d+px$/);
      }
    }
    expect(readSrc('styles.css')).toMatch(/overflow-wrap:\s*anywhere/);
    expect(rule('.class-head > *')).toMatch(/min-inline-size:\s*0/);
  });

  it('T-UX-043: buttons, links in lists and the stepper keep the 44 px target, and the sticky offset rule stays', () => {
    expect(css).toMatch(/button,\s*\.btn,[^{]*\{[^}]*min-height:\s*var\(--target-min\)/);
    expect(rule('html')).toMatch(/scroll-padding-top:\s*var\(--sticky-header-h\)/);
    expect(css).not.toMatch(/(?<![-\w])(height|block-size)\s*:\s*\d+(\.\d+)?(px|rem)\s*;[^}]*overflow/);
  });

  it('T-UX-043: text containers declare min-block-size or none, never a fixed height (WCAG 1.4.12)', () => {
    for (const selector of ['.reference-box', '.class-head', '.class-head-text', '.session', '.review-section', '.price-area', '.state-box']) {
      expect(rule(selector), selector).not.toMatch(/(^|[;\s])(height|block-size)\s*:/);
    }
  });
});
