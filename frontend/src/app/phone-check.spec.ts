import { allCss } from '../testing/files';
import { decl, px, rules } from '../testing/phone';

// Part 9c, batch 9c.6 (F-VIS-15): the phone check of every page, as far as it can be tested without a browser: rules that stop a horizontal
// scroll, keep short labels on one line and keep the targets. Real wrapping, clipping and scroll width at 320 px are NOT tested here and wait
// for the owner's screenshots and the next e2e run. Nothing was seen in a browser.
const css = allCss();

describe('F-VIS-15 phone check', () => {
  it('T-VIS-060: text breaks long words, nothing hides an overflow, and the new flex children of Part 9c can shrink', () => {
    expect(rules(css, 'body')).toMatch(/overflow-wrap:\s*anywhere/);
    expect(rules(css, 'html') + rules(css, 'body')).not.toMatch(/overflow-x:\s*(hidden|clip)/);
    for (const selector of ['.brand', '.stepper-summary', '.bar-price', '.class-head-text', '.flow-main', '.summary-card', '.class-card']) {
      const body = rules(css, selector);
      expect(body, `${selector} can shrink`).toMatch(/min-(inline-size|width):\s*0/);
    }
  });

  it('T-VIS-061: short button labels stay on one line, primary buttons are 44 px high and other controls at least 24 px', () => {
    for (const selector of ['.menu-button', '.nav-cta', '.filters-toggle', '.card-action-slot', '.book-bar .btn', '.clear-search', '.copy-reference']) {
      expect(rules(css, selector), `${selector} does not wrap`).toMatch(/white-space:\s*nowrap/);
    }
    const base = rules(css, '.btn');
    expect(px(decl(base, 'min-height') ?? '')).toBeGreaterThanOrEqual(44);
    expect(px(decl(rules(css, 'button'), 'min-height') ?? '')).toBeGreaterThanOrEqual(24);
    expect(px(decl(rules(css, '.card-action-slot'), 'min-block-size') ?? '')).toBeGreaterThanOrEqual(44);
    expect(px(decl(rules(css, '.step-mark'), 'inline-size') ?? '')).toBeGreaterThanOrEqual(24);
  });
});
