import { allCss, readSrc } from '../../testing/files';
import { mediaList, px, rules } from '../../testing/phone';

// Part 10 (NF-CAL-01, NF-CAL-02, F-CAL-01, F-CAL-03): the style rules of the calendar and of the time page. jsdom has no layout, so rules are read.
// No browser ran: the look, the focus ring against the header and the layout shift are unverified until the owner's check (D-117).

const css = allCss();
const calendarRules = (): string => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /\.cal-|\.calendar/.test(m[1])).map((m) => m[2]).join('\n');
const block = (condition: RegExp): string => mediaList(css).filter((m) => condition.test(m.condition)).map((m) => m.body).join('\n');

describe('NF-CAL-02 targets and reflow', () => {
  it('T-CAL-020: a day is at least 44 px high, shrinks with its column, and nothing is clipped or fixed in size', () => {
    const day = rules(css, '.cal-day');
    expect(day).toMatch(/min-block-size:\s*var\(--target-min\)/);
    expect(px('var(--target-min)')).toBe(44);
    expect(day, 'the global button rule gives 44 px of width, which seven columns can not hold at 320 px').toMatch(/min-inline-size:\s*0/);
    expect(day).toMatch(/inline-size:\s*100%/);
    expect(rules(css, '.cal-row')).toMatch(/grid-template-columns:\s*repeat\(7,\s*minmax\(0,\s*1fr\)\)/);
    expect(rules(css, '.cal-cell')).toMatch(/min-inline-size:\s*0/);
    expect(rules(css, '.cal-weekday')).toMatch(/min-inline-size:\s*0/);
    const all = calendarRules();
    const boxes = ['.calendar', '.cal-head', '.cal-title', '.cal-grid', '.cal-row', '.cal-cell', '.cal-weekday', '.cal-day'].map((s) => rules(css, s)).join('\n');
    expect(all).not.toMatch(/overflow\s*:\s*(hidden|clip)/);
    expect(boxes).not.toMatch(/(^|[^-])(height|block-size)\s*:\s*\d/m); // no fixed height: a larger text size makes a taller row
    expect(all).not.toMatch(/white-space:\s*nowrap/);
    expect(all).not.toMatch(/(^|[^-])width\s*:\s*\d/m);
    // 7 columns and 6 gaps of 2 px in about 272 px (320 px less the page padding and the card) are about 37 px: over the 24 px of WCAG 2.5.8.
    expect(rules(css, '.cal-row')).toMatch(/gap:\s*2px/);
  });

  it('T-CAL-020: the month buttons are 44 px and do not shrink; the title may wrap', () => {
    expect(rules(css, '.cal-nav')).toMatch(/flex:\s*none/);
    expect(rules(css, '.cal-title')).toMatch(/min-inline-size:\s*0/);
    expect(rules(css, '.cal-title')).toMatch(/overflow-wrap:\s*anywhere|flex:\s*1 1/);
  });

  it('T-CAL-020: the calendar card is bounded and the focused day is not hidden by the sticky header or the bottom bar', () => {
    expect(rules(css, '.calendar')).toMatch(/max-inline-size:\s*\d+(\.\d+)?rem/);
    // The scroll padding of the page (header at the top, bar at the bottom on a phone) is what keeps the focus in view; the day adds no override.
    expect(rules(css, 'html')).toMatch(/scroll-padding-top:\s*var\(--sticky-header-h\)/);
    expect(block(/max-width:\s*47\.9375rem/)).toMatch(/html\.has-bar\s*\{[^}]*scroll-padding-bottom/);
    expect(rules(css, '.cal-day')).not.toMatch(/scroll-margin/);
    expect(css).toMatch(/:focus-visible\s*\{[^}]*outline:\s*var\(--focus-ring\)/);
  });
});

describe('F-CAL-03 days are told apart without colour alone', () => {
  it('T-CAL-021: a day before the cutoff is struck through, lighter and hatched', () => {
    const past = rules(css, '.cal-day.is-past');
    expect(past).toMatch(/text-decoration:\s*line-through/);
    expect(past).toMatch(/color:\s*var\(--c-text-muted\)/);
    expect(past).toMatch(/repeating-linear-gradient\([^)]*var\(--c-surface-2\)[^)]*var\(--c-surface\)/);
    expect(past).toMatch(/cursor:\s*not-allowed/);
  });

  it('T-CAL-021: the chosen day is filled and bold; the cutoff day has a ring; a day with sessions has a round dot', () => {
    const chosen = rules(css, '.cal-day[aria-pressed="true"]');
    expect(chosen).toMatch(/background:\s*var\(--c-accent\)/);
    expect(chosen).toMatch(/color:\s*var\(--c-on-accent\)/);
    expect(chosen).toMatch(/font-weight:\s*700/);
    expect(rules(css, '.cal-day.is-cutoff')).toMatch(/border-color:\s*var\(--c-teal\)/);
    const dot = rules(css, '.cal-dot');
    expect(dot).toMatch(/border-radius:\s*50%/);
    expect(dot).toMatch(/background:\s*var\(--c-accent\)/);
    expect(dot).toMatch(/inline-size:\s*0?\.\d+rem/);
    expect(rules(css, '.cal-day[aria-pressed="true"] .cal-dot')).toMatch(/background:\s*var\(--c-on-accent\)/);
  });

  it('T-CAL-021: every day has a transparent 2 px border, so a state never changes its size', () => {
    expect(rules(css, '.cal-day')).toMatch(/border:\s*2px solid transparent/);
  });
});

describe('NF-CAL-02 themes, forced colours, motion and print', () => {
  it('T-CAL-022: the calendar rules hold tokens and system colours only, no hex, rgb or hsl', () => {
    const all = calendarRules() + block(/forced-colors/);
    expect(calendarRules()).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
    expect(all).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(calendarRules()).toMatch(/var\(--c-/);
  });

  it('T-CAL-022: forced colours: the day, the dot, the chosen day and the cutoff ring use system colours', () => {
    const forced = block(/forced-colors:\s*active/);
    expect(forced).toMatch(/\.calendar/);
    expect(forced).toMatch(/\.cal-dot\s*\{[^}]*background:\s*(ButtonText|CanvasText)/);
    expect(forced).toMatch(/\.cal-day\[aria-pressed="true"\]\s*\{[^}]*background:\s*Highlight[^}]*color:\s*HighlightText/);
    expect(forced).toMatch(/\.cal-day\.is-past\s*\{[^}]*color:\s*GrayText/);
    expect(forced).toMatch(/\.cal-day\.is-cutoff\s*\{[^}]*border-color:\s*Highlight/);
  });

  it('T-CAL-022: no animation, and a transition only with the short motion tokens and only on the colours', () => {
    const all = calendarRules();
    expect(all).not.toMatch(/animation\s*:/);
    expect(all).not.toMatch(/@keyframes/);
    for (const m of all.matchAll(/transition\s*:([^;]+);/g)) {
      expect(m[1]).toMatch(/var\(--dur-(fast|base)\)/);
      expect(m[1]).not.toMatch(/\b(width|height|margin|padding|top|left|inset|transform)\b/);
    }
    const base = /--dur-base:\s*(\d+)ms/.exec(readSrc('styles/tokens.css'));
    expect(Number(base?.[1])).toBeLessThanOrEqual(200);
  });
});

describe('F-CAL-01 the order on a desktop and the reserved sizes', () => {
  it('T-CAL-043: from 64rem the summary spans both rows beside the content and stays sticky, the price area and Continue sit under the content', () => {
    const wide = block(/min-width:\s*64rem/);
    expect(wide).toMatch(/\.flow-time\s*>\s*\.summary-card\s*\{[^}]*grid-row:\s*1\s*\/\s*span 2/);
    expect(wide).toMatch(/\.flow-time\s*>\s*\.flow-after\s*\{[^}]*grid-column:\s*1/);
    expect(wide).toMatch(/\.summary-card\s*\{[^}]*position:\s*sticky/);
    expect(rules(css, '.flow-after')).toMatch(/min-inline-size:\s*0/);
    // The summary is closed by default below 64rem and shown as a card from 64rem, as before.
    expect(block(/max-width:\s*63\.9375rem/)).toMatch(/\.summary-list\.is-closed\s*\{[^}]*display:\s*none/);
  });

  it('T-CAL-044: the day list keeps a reserved height and the placeholders have the final sizes', () => {
    // Placeholders: one row for a class, six groups for "All classes", each the size of a real group (name, facts and one row).
    expect(rules(css, '.class-group-skeleton')).toMatch(/min-block-size:\s*calc\([^;]*var\(--session-row-h\)/);
    expect(rules(css, '.cal-day-skeleton')).toMatch(/min-block-size:\s*var\(--target-min\)/);
    expect(rules(css, '.day-status')).toMatch(/min-block-size:\s*[^;]*\d/);
    // The row, heading and quote placeholders of Part 9c stay.
    expect(rules(css, '.session-skeleton')).toMatch(/min-block-size:\s*var\(--session-row-h\)/);
    expect(rules(css, '.quote-skeleton')).toMatch(/min-block-size:\s*var\(--quote-h\)/);
    expect(readSrc('../e2e/layout-shift-budget.json')).toContain('0.17473197559780546');
  });
});
