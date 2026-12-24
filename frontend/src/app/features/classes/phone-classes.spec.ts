import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { allCss } from '../../../testing/files';
import { openApp, resetBrowserState } from '../../../testing/harness';
import { decl, mediaList, px, rules } from '../../../testing/phone';

// Part 9c, batch 9c.4 (F-VIS-12, F-VIS-14): one action on class details, the gap above the drawing, and the whole class card as one link.
// jsdom has no layout, so rules are read from the style sheet and the markup from the DOM. Nothing here was seen in a browser.
const css = allCss();
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const blocks = (condition: RegExp): string => mediaList(css).filter((b) => condition.test(b.condition)).map((b) => b.body).join('\n');
const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';

beforeEach(resetBrowserState);

describe('F-VIS-12 class details', () => {
  it('T-VIS-053: the page has exactly one primary link to the flow, labelled "Book this class", and no link labelled "Choose a time"', async () => {
    const { el } = await openApp('/classes/wheel-throwing-basics');
    const primary = Array.from(el.querySelectorAll('main a.btn-primary'));
    expect(primary.map((a) => text(a))).toEqual(['Book this class']);
    expect(primary[0].getAttribute('href')).toBe('/book/time?class=wheel-throwing-basics');
    expect(Array.from(el.querySelectorAll('main a, main button')).map((a) => text(a))).not.toContain('Choose a time');
    expect(el.querySelector('main .class-head a.btn-primary')).toBeNull();
  });

  it('T-VIS-054: below 48rem the bar link stays on one line with the price beside it, and the page keeps room for the bar', async () => {
    const narrow = blocks(/max-width:\s*47\.9375rem/);
    const link = rules(css, '.book-bar .btn') + rules(narrow, '.book-bar .btn');
    expect(link).toMatch(/white-space:\s*nowrap/);
    expect(link).toMatch(/flex:\s*none/);
    expect(rules(css, '.book-bar')).toMatch(/flex-wrap:\s*nowrap|display:\s*flex/);
    expect(rules(css, '.book-bar')).not.toMatch(/flex-wrap:\s*wrap/);
    expect(rules(narrow, '.bar-price')).toMatch(/display:\s*block/);
    expect(rules(narrow, '.bar-price')).toMatch(/min-inline-size:\s*0/);
    // "per person" is read but not shown on a phone, so "SGD 85.00" and "Book this class" fit in 320 px (design.md 5.4).
    expect(rules(narrow, '.bar-unit')).toMatch(/position:\s*absolute/);
    const { el } = await openApp('/classes/wheel-throwing-basics');
    expect(text(el.querySelector('.book-bar .bar-price'))).toBe('SGD 85.00 per person');
    expect(text(el.querySelector('.book-bar .bar-price .bar-unit'))).toBe('per person');
    expect(narrow).toMatch(/html\.has-bar\s*\{[^}]*scroll-padding-bottom:\s*calc\(var\(--bar-h\)/);
  });

  it('T-VIS-055: on a phone the gap between the facts and the drawing is at most 24 px', () => {
    const gap = px(decl(rules(css, '.class-head'), 'gap') ?? '');
    const art = rules(css, '.class-head-art');
    const above = px(decl(art, 'padding-block-start') ?? decl(art, 'padding-top') ?? decl(art, 'padding') ?? '0');
    expect(gap + (Number.isNaN(above) ? 0 : above), 'gap and padding above the drawing').toBeLessThanOrEqual(24);
    expect(rules(css, '.class-head-text')).not.toMatch(/margin-block-end:\s*(?!0)/);
    // The description has no empty block: the text column does not stretch to the height of the drawing on a phone.
    expect(rules(css, '.class-head')).not.toMatch(/min-block-size/);
  });
});

describe('F-VIS-14 class card', () => {
  for (const [name, url, selector] of [
    ['Home', '/', '[data-testid="home-class-card"]'],
    ['Classes', '/classes', '[data-testid="class-card"]'],
  ] as const) {
    it(`T-VIS-058: a card on ${name} has one focusable link, no linked title or picture, and the link covers the card`, async () => {
      const { el } = await openApp(url);
      const cards = Array.from(el.querySelectorAll(selector));
      expect(cards.length).toBeGreaterThan(2);
      for (const card of cards) {
        expect(card.querySelectorAll(FOCUSABLE).length).toBe(1);
        expect(card.querySelector('h2 a, h3 a, .class-picture-slot a')).toBeNull();
        expect(card.querySelector('a.card-action-slot')).not.toBeNull();
      }
      expect(rules(css, '.class-card')).toMatch(/position:\s*relative/);
      const stretch = rules(css, '.card-action-slot::after');
      expect(stretch).toMatch(/content:\s*""/);
      expect(stretch).toMatch(/position:\s*absolute/);
      expect(stretch).toMatch(/inset:\s*0|(top:\s*0[\s\S]*left:\s*0[\s\S]*(right|bottom):\s*0)/);
    });
  }

  it('T-VIS-059: the Home link is "View and book <title>" and its visible text starts the name', async () => {
    const { el } = await openApp('/');
    const cards = Array.from(el.querySelectorAll('[data-testid="home-class-card"]'));
    expect(cards.length).toBeGreaterThan(2);
    for (const card of cards) {
      const link = card.querySelector('a')!;
      expect(link.getAttribute('aria-label')).toBe(`View and book ${text(card.querySelector('h3'))}`);
      expect(text(link)).toBe('View and book'); // the visible text starts the name (WCAG 2.5.3)
    }
  });

  it('T-VIS-059: the Classes link is "Book <title>" with class=<slug> in the href, as proof.e2e.ts needs (D-110)', async () => {
    const { el } = await openApp('/classes');
    const cards = Array.from(el.querySelectorAll('[data-testid="class-card"]'));
    expect(cards.length).toBeGreaterThan(2);
    for (const card of cards) {
      const link = card.querySelector('a')!;
      expect(link.getAttribute('aria-label')).toMatch(/^Book /);
      expect(link.getAttribute('aria-label')).toBe(`Book ${text(card.querySelector('h2'))}`);
      expect(link.getAttribute('href')).toMatch(/class=[a-z0-9-]+$/);
      expect(link.getAttribute('aria-label')!.startsWith(text(link))).toBe(true);
    }
    // The e2e selector that this keeps working: a link named /^Book / whose href holds class=<slug>.
    const proof = readFileSync(resolve(process.cwd(), 'e2e/proof.e2e.ts'), 'utf8');
    expect(proof).toContain("getByRole('link', { name: /^Book / })");
    expect(proof).toContain('[href*="class=${seat.slug}"]');
  });
});
