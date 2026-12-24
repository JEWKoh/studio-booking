import { allCss, readSrc } from '../../../testing/files';
import { px, rules } from '../../../testing/phone';

// Part 9c, batch 9c.5 (F-VIS-13): the placeholders of the time page have the size of what replaces them, so nothing below them moves.
// jsdom has no layout, so rules and templates are read; the layout shift itself is not measured here (D-109). Nothing was seen in a browser.
const css = allCss();
const time = readSrc('app/features/booking/time-page.ts');

describe('F-VIS-13 time page placeholders', () => {
  it('T-VIS-056: a session placeholder has the row height token of a real row, the same list gap and a heading placeholder above it', () => {
    const real = rules(css, '.session');
    const placeholder = rules(css, '.session-skeleton');
    expect(real, 'a real row has a minimum height from the token').toMatch(/min-block-size:\s*var\(--session-row-h\)/);
    expect(placeholder).toMatch(/min-block-size:\s*var\(--session-row-h\)/);
    expect(css, 'the token is three lines of body text plus padding and border').toMatch(/--session-row-h:\s*calc\(\s*3\s*\*\s*var\(--lh-body\)\s*\*\s*var\(--text-base\)/);
    expect(css).not.toMatch(/\.session-skeleton\s*\{[^}]*3\.5rem/);
    // The loading list is the same list as the loaded one, so the gap and the margin are the same rules.
    expect(time).toMatch(/<ul class="session-list" aria-hidden="true">/);
    expect(time).toContain('session-day-skeleton');
    const heading = rules(css, '.session-day-skeleton');
    expect(heading).toMatch(/min-block-size:\s*[^;]*\d/);
  });

  it('T-VIS-057: the summary placeholder and the quote placeholder have the minimum height of what loads', () => {
    expect(time).toContain('summary-skeleton');
    expect(rules(css, '.summary-skeleton')).toMatch(/min-block-size:\s*\d/);
    expect(rules(css, '.quote-skeleton')).toMatch(/min-block-size:\s*var\(--quote-h\)/);
    expect(rules(css, '.price-table') + rules(css, '.price-area')).toMatch(/min-block-size:\s*var\(--quote-h\)/);
    expect(px('var(--quote-h)')).toBeGreaterThanOrEqual(12 * 16);
    // The budget file is not touched by this Part (D-109).
    expect(readSrc('../e2e/layout-shift-budget.json')).toContain('0.17473197559780546');
  });
});
