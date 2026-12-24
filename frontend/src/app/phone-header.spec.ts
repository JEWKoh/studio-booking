import { allCss, listSrc, readSrc } from '../testing/files';
import { decl, mediaList, px, rules } from '../testing/phone';
import { openApp, resetBrowserState } from '../testing/harness';

// Part 9c, batch 9c.2 (F-VIS-09, F-VIS-10): names and the one-row header on a phone. jsdom has no layout, so rules are read from the style
// sheet, widths are calculated (design.md 5.2) and behaviour is read from the DOM. Nothing here was seen in a browser.
const css = allCss();
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

beforeEach(resetBrowserState);

describe('F-VIS-09 accessible names', () => {
  it('T-VIS-046: the menu button is named "Menu" by aria-label at every width and keeps aria-controls and aria-expanded', async () => {
    const { el } = await openApp('/');
    const button = el.querySelector<HTMLButtonElement>('header button.menu-button')!;
    expect(button.getAttribute('aria-label')).toBe('Menu');
    expect(button.getAttribute('aria-controls')).toBe('site-nav');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    // The visible word is the same word, so the name contains the visible text (WCAG 2.5.3).
    expect(text(button.querySelector('.menu-label'))).toBe('Menu');
    // The label is shown by a min-width rule from 27rem and no rule removes it at 22rem any more: the name never depends on it.
    const labelOn = mediaListFrom(/min-width:\s*27rem/);
    expect(labelOn).toMatch(/\.menu-label\s*\{[^}]*display:\s*(inline|inline-block|inline-flex)/);
    for (const block of mediaList(css).filter((b) => /max-width/.test(b.condition))) expect(block.body, block.condition).not.toMatch(/\.menu-label\s*\{[^}]*display:\s*none/);
  });

  it('T-VIS-047: every button in the templates has visible text or an aria-label, and the icon-only ones are named', () => {
    const files = listSrc('app').filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'));
    let seen = 0;
    for (const file of files) {
      for (const m of readSrc(file).matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) {
        seen++;
        const visible = m[2]
          .replace(/<app-icon\b[^>]*\/>/g, '')
          .replace(/<svg[\s\S]*?<\/svg>/g, '')
          .replace(/<span\b[^>]*aria-hidden[^>]*>[\s\S]*?<\/span>/g, '')
          .replace(/<[^>]+>/g, '')
          .replace(/@\w+\s*(\([^)]*\))?\s*\{|\}/g, '')
          .trim();
        expect(/aria-label\]?=/.test(m[1]) || visible !== '', `${file}: <button${m[1]}>`).toBe(true);
      }
    }
    expect(seen).toBeGreaterThan(15);
    // The three icon-only buttons the brief names: menu, theme and the remove-filter chip.
    expect(readSrc('app/app.ts')).toMatch(/<button[^>]*class="menu-button"[^>]*aria-label="Menu"/);
    expect(readSrc('app/ui/theme-control.ts')).toMatch(/<button[^>]*class="theme-button"[^>]*\[attr\.aria-label\]="label\(\)"/);
    expect(readSrc('app/features/classes/classes-page.ts')).toMatch(/<button[^>]*\[attr\.aria-label\]="'Remove ' \+ chip\.text"/);
  });
});

function mediaListFrom(condition: RegExp): string {
  return mediaList(css).filter((b) => condition.test(b.condition)).map((b) => b.body).join('\n');
}

describe('F-VIS-10 phone header', () => {
  it('T-VIS-048: the row does not wrap, is at most 64 px, and the menu, theme and primary buttons are flex none, nowrap and 44 px', () => {
    const row = rules(css, '.header-row');
    expect(decl(row, 'flex-wrap')).toBe('nowrap');
    expect(px('var(--sticky-header-h)')).toBeLessThanOrEqual(64);
    expect(row).toMatch(/min-block-size:\s*var\(--sticky-header-h\)/);
    for (const selector of ['.menu-button', '.theme-button', '.nav-cta']) {
      const body = rules(css, selector);
      expect(body, `${selector} flex`).toMatch(/flex:\s*(none|0 0 auto)/);
      expect(body, `${selector} nowrap`).toMatch(/white-space:\s*nowrap/);
      const sized = `${body}\n${rules(css, '.btn')}`; // .nav-cta is a .btn, which holds the 44 px minimum
      expect(px(decl(sized, 'min-width') ?? ''), `${selector} min-width`).toBeGreaterThanOrEqual(44);
      expect(px(decl(sized, 'min-height') ?? ''), `${selector} min-height`).toBeGreaterThanOrEqual(44);
    }
  });

  it('T-VIS-049: the brand shows "Kiln and Clay" on one line, "Studio" from 40rem, and the link keeps the full name; the CTA keeps its name', async () => {
    const { el } = await openApp('/');
    const brand = el.querySelector('header a.brand')!;
    expect(brand.getAttribute('aria-label')).toBe('Kiln and Clay Studio');
    expect(text(brand.querySelector('.brand-short'))).toBe('Kiln and Clay');
    expect(text(brand.querySelector('.brand-rest'))).toBe('Studio');
    expect(text(brand)).toBe('Kiln and Clay Studio');
    const name = rules(css, '.brand-name') + rules(css, '.brand');
    expect(name).toMatch(/white-space:\s*nowrap/);
    expect(name).not.toMatch(/text-overflow/);
    expect(rules(css, '.brand-rest')).toMatch(/display:\s*none/);
    expect(mediaListFrom(/min-width:\s*40rem/)).toMatch(/\.brand-rest\s*\{[^}]*display:\s*inline/);
    const cta = el.querySelector('header a.nav-cta')!;
    expect(cta.getAttribute('aria-label')).toBe('Book a class');
    expect(text(cta.querySelector('.cta-rest'))).toBe('a class');
    expect(text(cta)).toBe('Book a class');
    expect(rules(css, '.cta-rest')).toMatch(/display:\s*none/);
    expect(mediaListFrom(/min-width:\s*40rem/)).toMatch(/\.cta-rest\s*\{[^}]*display:\s*inline/);
  });

  it('T-VIS-050: the calculated width of the row fits at 320, 360, 390, 430, 640 and 768 px with at least 8 px to spare (design.md 5.2)', () => {
    // Constants of design.md 5.2. Estimates, not measurements: 0.6 em per character for the brand, 0.55 em for button text.
    const PAD = 32;
    const GAP = 12;
    const TARGET = 44;
    const MARK = 32 + 8;
    const brandText = (chars: number, size: number) => chars * 0.6 * size;
    // The brand font sizes are read from the style sheet: the base rule for 40rem and wider, the phone override below it. A change of
    // either size changes the sum (review 2026-12-25, issue 2).
    const brandBase = px(decl(rules(css, '.brand'), 'font-size') ?? '');
    const phoneRule = mediaList(css).find((b) => /max-width:\s*39\.99rem/.test(b.condition) && /\.brand\s*\{[^}]*font-size/.test(b.body));
    expect(phoneRule, 'a max-width 39.99rem rule that sets the brand font size').toBeDefined();
    const brandPhone = px(decl(rules(phoneRule!.body, '.brand'), 'font-size') ?? '');
    expect(Number.isNaN(brandBase) || Number.isNaN(brandPhone), 'both brand sizes are readable').toBe(false);
    expect(brandPhone).toBeLessThanOrEqual(brandBase);
    const buttonText = (chars: number) => chars * 0.55 * px('var(--text-base)');
    const BUTTON_PAD = 36;

    // The breakpoints are read from the style sheet, so a change of the rules changes the result.
    const hideMark = mediaList(css).find((b) => /max-width:\s*[\d.]+rem/.test(b.condition) && /\.brand-mark\s*\{[^}]*display:\s*none/.test(b.body));
    const menuLabel = mediaList(css).find((b) => /min-width:\s*[\d.]+rem/.test(b.condition) && /\.menu-label\s*\{[^}]*display:\s*inline/.test(b.body));
    const fullText = mediaList(css).find((b) => /min-width:\s*[\d.]+rem/.test(b.condition) && /\.brand-rest\s*\{[^}]*display:\s*inline/.test(b.body));
    expect(hideMark, 'a max-width rule that hides the mark').toBeDefined();
    expect(menuLabel, 'a min-width rule that shows the menu label').toBeDefined();
    expect(fullText, 'a min-width rule that shows "Studio"').toBeDefined();
    const markBelow = px(`${/max-width:\s*([\d.]+)rem/.exec(hideMark!.condition)![1]}rem`);
    const labelFrom = px(`${/min-width:\s*([\d.]+)rem/.exec(menuLabel!.condition)![1]}rem`);
    const fullFrom = px(`${/min-width:\s*([\d.]+)rem/.exec(fullText!.condition)![1]}rem`);

    const rowSum = (width: number): number => {
      const mark = width <= markBelow ? 0 : MARK;
      const full = width >= fullFrom;
      const brand = mark + (full ? brandText(20, brandBase) : brandText(13, brandPhone));
      const cta = buttonText(full ? 12 : 4) + BUTTON_PAD;
      const menu = width >= labelFrom ? 12 * 2 + 24 + 8 + buttonText(4) : TARGET;
      return brand + cta + menu + 2 * GAP;
    };
    const widths = [320, 360, 390, 430, 640, 768];
    for (const width of widths) {
      const inner = width - PAD;
      expect(inner - rowSum(width), `slack at ${width} px`).toBeGreaterThanOrEqual(8);
    }
    // The edges of the breakpoints, where the row is fullest.
    for (const width of [markBelow + 1, labelFrom, fullFrom - 1, fullFrom]) expect(width - PAD - rowSum(width), `slack at ${width} px`).toBeGreaterThanOrEqual(8);
  });
});
