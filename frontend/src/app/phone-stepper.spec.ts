import { allCss } from '../testing/files';
import { openApp, resetBrowserState, seedDraft } from '../testing/harness';
import { decl, mediaList, px, rules } from '../testing/phone';

// Part 9c, batch 9c.3 (F-VIS-11): the compact stepper under 40rem and the state words. jsdom has no layout, so rules are read from the style
// sheet and the markup from the DOM. Nothing here was seen in a browser.
const css = allCss();
const blocks = (condition: RegExp): string => mediaList(css).filter((b) => condition.test(b.condition)).map((b) => b.body).join('\n');
/** What assistive technology reads of an item: its text without the parts that are hidden from it. */
const spoken = (li: Element): string => {
  const copy = li.cloneNode(true) as Element;
  copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
  return (copy.textContent ?? '').replace(/\s+/g, ' ').trim();
};

beforeEach(resetBrowserState);

describe('F-VIS-11 compact stepper', () => {
  it('T-VIS-051: under 40rem the stepper is one row of at most 56 px without the bar, and from 40rem the grid of four columns stays', () => {
    const narrow = blocks(/max-width:\s*39\.99rem/);
    const nav = rules(narrow, '.stepper-nav');
    expect(nav, 'a .stepper-nav rule under 40rem').toMatch(/display:\s*flex/);
    expect(nav).toMatch(/flex-wrap:\s*nowrap/);
    const height = decl(nav, 'max-block-size') ?? decl(nav, 'block-size') ?? '';
    expect(px(height), 'height of the row').toBeLessThanOrEqual(56);
    expect(rules(narrow, '.stepper-bar')).toMatch(/display:\s*none/);
    expect(rules(narrow, '.stepper')).toMatch(/display:\s*flex/);
    // The labels leave the row but stay for assistive technology; the circles are targets of at least 24 px.
    const label = rules(narrow, '.step-label');
    expect(label).toMatch(/position:\s*absolute/);
    expect(label).toMatch(/clip|clip-path|inline-size:\s*1px/);
    expect(px(decl(rules(narrow, '.step-mark') + rules(css, '.step-mark'), 'inline-size') ?? '')).toBeGreaterThanOrEqual(24);
    expect(rules(narrow, '.stepper-summary')).toMatch(/min-inline-size:\s*0/);
    // The longest summary ("Step 4 of 4: Confirmation", 25 characters at 0.55 em) wraps to at most two lines inside the 56 px row (review issue 6).
    // Text is not clipped (T-A11Y-008 forbids overflow: hidden on text), so the size and line height are what keep it inside.
    const summary = rules(narrow, '.stepper-summary');
    const size = px(decl(summary, 'font-size') ?? '');
    expect(decl(summary, 'line-height'), 'a tight line height on the summary').toBe('var(--lh-tight)');
    const lineHeight = 1.15; // --lh-tight in tokens.css
    expect(size, 'a font size set on the summary').toBeLessThanOrEqual(16);
    const lines = Math.ceil((25 * 0.55 * size) / 170);
    expect(lines * size * lineHeight).toBeLessThanOrEqual(56);
    const wide = blocks(/min-width:\s*40rem/);
    expect(wide).toMatch(/\.stepper\s*\{[^}]*grid-template-columns:\s*repeat\(4,/);
  });

  it('T-VIS-052: a done step reads "Choose a time, done" with a check hidden from assistive technology and the current step keeps aria-current', async () => {
    seedDraft();
    const { el } = await openApp('/book/review');
    const items = Array.from(el.querySelectorAll('ol.stepper li'));
    expect(items.map((li) => spoken(li))).toEqual(['Choose a time, done', 'Your details, done', 'Review, current', 'Confirmation, not reached']);
    expect(items.map((li) => li.getAttribute('aria-current'))).toEqual([null, null, 'step', null]);
    const mark = items[0].querySelector('.step-mark')!;
    expect(mark.getAttribute('aria-hidden')).toBe('true');
    expect(mark.querySelector('svg')).not.toBeNull();
    expect(items[0].querySelector('a')!.getAttribute('href')).toBe('/book/time');
    expect(el.querySelector('nav.stepper-nav')!.textContent).not.toMatch(/\(/);
    // The state word is read, not shown: the shapes (check, ring, number) show it.
    expect(rules(css, '.step-state')).toMatch(/position:\s*absolute/);
  });
});
