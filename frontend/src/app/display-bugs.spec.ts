import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { readExample } from '../testing/contract';
import { allCss, listSrc, readSrc } from '../testing/files';
import { openApp, resetBrowserState } from '../testing/harness';
import { decl, mediaList, px, rules } from '../testing/phone';
import { Quote } from './core/api/generated';
import { QuoteTable } from './features/booking/quote-table';

// Part 9e (F-VIS-16 to F-VIS-18): three display bugs seen at 390 px. jsdom has no layout, so the rules are read from the style sheet and the
// markup from the components. Nothing here measures a browser: the real check is the owner's screenshots (and scrollHeight against the footer).
const css = allCss();
const block = (re: RegExp): string => mediaList(css).filter((b) => re.test(b.condition)).map((b) => b.body).join('\n');
const tableBlock = block(/^\(max-width:\s*40rem\)$/);
const narrow = block(/^\(max-width:\s*39\.99rem\)$/);
const wide = block(/^\(min-width:\s*40rem\)$/);

@Component({ selector: 'app-host', imports: [QuoteTable], template: '<app-quote-table [quote]="quote" />' })
class Host {
  quote = readExample('quotes.ok').response.body as Quote;
}

beforeEach(resetBrowserState);

describe('F-VIS-16 price table caption', () => {
  it('T-VIS-070: in the 40rem block that makes the table a block, the caption is a block as wide as the table', () => {
    expect(tableBlock).toMatch(/\.price-table,\s*\.price-table tbody,\s*\.price-table tr\s*\{[^}]*display:\s*block/);
    const caption = rules(tableBlock, '.price-table caption');
    expect(decl(caption, 'display')).toBe('block');
    expect(decl(caption, 'inline-size')).toBe('100%');
  });

  it('T-VIS-071: the quote table keeps its caption and cells and has ARIA roles; it is the only table in the templates', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const table = el.querySelector('table.price-table')!;
    expect(table.getAttribute('role')).toBe('table');
    expect(table.querySelector('caption')!.textContent!.trim()).toBe('Price breakdown');
    expect(Array.from(table.querySelectorAll('thead, tbody')).map((g) => g.getAttribute('role'))).toEqual(['rowgroup', 'rowgroup']);
    expect(Array.from(table.querySelectorAll('tr')).every((r) => r.getAttribute('role') === 'row')).toBe(true);
    expect(Array.from(table.querySelectorAll('th')).length).toBe(5);
    expect(Array.from(table.querySelectorAll('th')).every((h) => h.getAttribute('role') === 'columnheader' && h.getAttribute('scope') === 'col')).toBe(true);
    expect(Array.from(table.querySelectorAll('td')).every((c) => c.getAttribute('role') === 'cell' && c.hasAttribute('data-label'))).toBe(true);
    const templates = listSrc().filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts') && !f.startsWith('testing'));
    const withTable = templates.filter((f) => /<table[\s>]/.test(readSrc(f)));
    expect(withTable).toEqual([expect.stringMatching(/quote-table\.ts$/)]);
    // The only rule that makes a table part a block is the one for .price-table (no other table, no session list).
    expect(css.match(/(?:^|\n)\s*(?:table|tbody|tr|td|th)[^{]*\{[^}]*display:\s*block/g)).toBeNull();
  });
});

describe('F-VIS-17 hidden text does not make the page taller', () => {
  it('T-VIS-072: .visually-hidden is absolute, 1px, nowrap, clip-path and overflow clip, never overflow hidden', () => {
    const body = rules(css, '.visually-hidden');
    expect(decl(body, 'position')).toBe('absolute');
    expect(px(decl(body, 'inline-size') ?? '')).toBe(1);
    expect(px(decl(body, 'block-size') ?? '')).toBe(1);
    expect(decl(body, 'margin')).toBe('-1px');
    expect(decl(body, 'clip-path')).toBe('inset(50%)');
    expect(decl(body, 'white-space')).toBe('nowrap');
    expect(decl(body, 'overflow')).toBe('clip');
    expect(css).not.toMatch(/overflow(?:-[xy])?:\s*hidden/);
  });

  it('T-VIS-073: the live region carries visually-hidden and live-region, and .live-region is fixed at the start corner after .visually-hidden', async () => {
    const { el } = await openApp('/');
    const live = el.querySelector('[aria-live="polite"][aria-atomic="true"]')!;
    expect(live.classList.contains('visually-hidden')).toBe(true);
    expect(live.classList.contains('live-region')).toBe(true);
    const body = rules(css, '.live-region');
    expect(decl(body, 'position')).toBe('fixed');
    expect(decl(body, 'inset-block-start')).toBe('0');
    expect(decl(body, 'inset-inline-start')).toBe('0');
    expect(css.indexOf('.live-region')).toBeGreaterThan(css.indexOf('.visually-hidden'));
  });

  it('T-VIS-074: no hidden-text rule is larger than 1px, and a hidden box is clipped inside its own 1px box', () => {
    for (const selector of ['.visually-hidden', '.step-state', '.price-table thead']) {
      const body = rules(css, selector) + rules(tableBlock, selector);
      expect(body, selector).toMatch(/clip-path:\s*inset\(50%\)/);
      expect(px(decl(body, 'inline-size') ?? ''), selector).toBe(1);
      expect(px(decl(body, 'block-size') ?? ''), selector).toBe(1);
    }
    expect(decl(rules(css, '.visually-hidden'), 'overflow')).toBe('clip');
  });
});

describe('F-VIS-18 compact Home steps', () => {
  it('T-VIS-075: under 39.99rem each step is one grid row (circle, icon, text) of at most 88 px; from 40rem the card layout stays', () => {
    const step = rules(narrow, '.home-step');
    expect(decl(step, 'display')).toBe('grid');
    expect(decl(step, 'grid-template-columns')).toBe('auto auto minmax(0, 1fr)');
    expect(decl(step, 'align-items')).toBe('center');
    // Two text lines at the base size plus the block padding must fit in 88 px (a calculation, not a measurement).
    const lines = 2 * px('var(--text-base)') * 1.6;
    expect(lines + 2 * px(decl(step, 'padding-block') ?? '')).toBeLessThanOrEqual(88);
    expect(px(decl(rules(narrow, '.home-step::before'), 'inline-size') ?? '')).toBeLessThanOrEqual(40);
    expect(px(decl(rules(narrow, '.home-step .icon svg'), 'inline-size') ?? '')).toBeLessThanOrEqual(32);
    // The stacked card of Part 9b is the base rule and stays for the wide layout.
    expect(decl(rules(css.replace(narrow, ''), '.home-step'), 'flex-direction')).toBe('column');
    expect(wide + css).toMatch(/\.home-steps ol\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fit/);
  });

  it('T-VIS-076: the steps stay an ordered list of three items with icon and text, under the h2, in the sage band', async () => {
    const { el } = await openApp('/');
    const section = el.querySelector('section.home-steps.band-sage')!;
    expect(section.querySelector('h2#home-steps')!.textContent).toBe('How booking works');
    const items = Array.from(section.querySelectorAll('ol[role="list"] > li.home-step'));
    expect(items.map((li) => li.textContent!.trim())).toEqual(['Choose a class and a time.', 'Enter your name and e-mail.', 'Review everything, then confirm.']);
    for (const li of items) expect(li.querySelector(':scope > app-icon svg[aria-hidden="true"]')).not.toBeNull();
    expect(el.querySelectorAll('h1').length).toBe(1);
  });
});
