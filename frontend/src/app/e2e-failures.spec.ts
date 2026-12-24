import { allCss } from '../testing/files';
import { decl, mediaList, px, rules } from '../testing/phone';

// Part 9g (F-VIS-OVF-1 follow-up, F-VIS-OVF-2): the two failures of the owner's end-to-end run. jsdom has no layout, so the rules are read
// from the style sheet. Nothing here measures a browser: the real check is the owner's next run (T-PROOF-007 and T-PROOF-008).
const css = allCss();
const narrow = mediaList(css).filter((b) => /max-width:\s*39\.99rem/.test(b.condition)).map((b) => b.body).join('\n');
const overflowDeclaration = /(?:^|[;\s])overflow(?:-[xy])?\s*:/;

describe('F-VIS-OVF-1 hidden text uses contain paint, not overflow', () => {
  it('T-VIS-083: .visually-hidden, .step-state and the narrow .step-label declare contain paint and no overflow, and keep clip-path, 1px, nowrap and absolute', () => {
    for (const [name, body] of [['.visually-hidden', rules(css, '.visually-hidden')], ['.step-state', rules(css, '.step-state')], ['.step-label', rules(narrow, '.step-label')]]) {
      expect(decl(body, 'contain'), `${name} contain`).toBe('paint');
      expect(body, `${name} has no overflow declaration`).not.toMatch(overflowDeclaration);
      expect(decl(body, 'position'), name).toBe('absolute');
      expect(decl(body, 'clip-path'), name).toBe('inset(50%)');
      expect(px(decl(body, 'inline-size') ?? ''), name).toBe(1);
      expect(px(decl(body, 'block-size') ?? ''), name).toBe(1);
      expect(decl(body, 'white-space'), name).toBe('nowrap');
    }
    expect(decl(rules(css, '.live-region'), 'position')).toBe('fixed');
    expect(css).not.toMatch(/overflow(?:-[xy])?:\s*(?:hidden|clip)/);
  });
});

describe('F-VIS-OVF-2 rows wrap instead of overflowing at 320 px with text spacing', () => {
  it('T-VIS-084: the summary toggle children shrink and wrap, the toggle has no fixed height, is at least 48 px high, and the chevron keeps its size', () => {
    const toggle = rules(css, '.summary-toggle');
    const children = rules(css, '.summary-toggle > *');
    expect(decl(children, 'min-inline-size'), 'children can shrink').toBe('0');
    expect(css, 'no nowrap on a child of the toggle').not.toMatch(/\.summary-toggle\s*>\s*(?:span|\*)[^{]*\{[^}]*white-space:\s*nowrap/);
    expect(decl(children, 'white-space') ?? 'normal').toMatch(/^(?:normal|wrap)$/);
    expect(rules(css, '.summary-total')).not.toMatch(/white-space:\s*nowrap/);
    expect(decl(toggle, 'block-size'), 'no fixed block size').toBeNull();
    expect(decl(toggle, 'height'), 'no fixed height').toBeNull();
    expect(decl(toggle, 'max-block-size'), 'no maximum block size').toBeNull();
    expect(decl(toggle, 'max-height'), 'no maximum height').toBeNull();
    expect(px(decl(toggle, 'min-block-size') ?? '')).toBeGreaterThanOrEqual(48);
    expect(decl(toggle, 'padding-inline'), 'padding-inline is set').not.toBeNull();
    expect(decl(toggle, 'flex-wrap') ?? 'wrap').not.toBe('nowrap');
    expect(decl(rules(css, '.summary-toggle > app-icon'), 'flex')).toBe('none');
  });

  it('T-VIS-087: the toggle keeps its one-row layout: flex with a gap, no width on the label, price or chevron, and one line plus padding and border fit in 48 px', () => {
    const toggle = rules(css, '.summary-toggle');
    expect(decl(toggle, 'display')).toBe('flex');
    expect(decl(toggle, 'gap'), 'a gap, not a margin, separates label, price and chevron').not.toBeNull();
    expect(decl(toggle, 'flex-direction') ?? 'row').toBe('row');
    for (const selector of ['.summary-toggle > *', '.summary-toggle > span', '.summary-toggle > app-icon', '.summary-total']) {
      const body = rules(css, selector);
      for (const property of ['inline-size', 'width', 'min-inline-size', 'min-width', 'flex-basis']) {
        const value = decl(body, property);
        expect(value === null || px(value) === 0 || value === '0', `${selector} ${property} must not force a wrap`).toBe(true);
      }
    }
    // One line at 390 px: the border (2 x 2px), the block padding and one line of the larger base text size must fit in the 48 px minimum.
    const padding = px(decl(toggle, 'padding-block') ?? '');
    const border = 2 * 2;
    const textPx = Math.max(...[...css.matchAll(/--text-base:\s*([\d.]+rem)/g)].map((m) => px(m[1])));
    const lineHeight = Number(/--lh-tight:\s*([\d.]+)/.exec(css)![1]);
    expect(2 * padding + border + lineHeight * textPx, 'one line plus padding and border').toBeLessThanOrEqual(px(decl(toggle, 'min-block-size') ?? ''));
  });

  it('T-VIS-085: no nowrap rule outside the short-label list; the stepper, header, bar price and continue row can shrink or wrap', () => {
    // Short labels of one or two words, fixed-size controls and the hidden-text boxes (T-VIS-061, T-VIS-083).
    const allowed = new Set(['.visually-hidden', '.step-state', '.step-label', '.brand', '.nav-cta', '.theme-button', '.menu-button', '.filters-toggle', '.clear-search', '.copy-reference', '.card-action-slot', '.book-bar .btn', '.bar-price']);
    const found = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter((m) => /white-space:\s*nowrap/.test(m[2]))
      .flatMap((m) => m[1].split(',').map((s) => s.trim()))
      .filter((selector) => !allowed.has(selector));
    expect(found, 'nowrap rules that are not short labels').toEqual([]);
    expect(rules(narrow, '.stepper-summary')).toMatch(/min-inline-size:\s*0/);
    expect(decl(rules(narrow, '.stepper'), 'flex')).toBe('none');
    expect(rules(css, '.brand')).toMatch(/min-inline-size:\s*0/);
    expect(rules(css, '.bar-price')).toMatch(/min-inline-size:\s*0/);
    expect(decl(rules(css, '.continue-row'), 'flex-wrap')).toBe('wrap');
  });
});
