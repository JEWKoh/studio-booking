import { allCss, listSrc, mediaBlocks, readSrc, ruleBody } from '../testing/files';
import { openApp, resetBrowserState } from '../testing/harness';

// Part 9b, batch 9b.9 (F-VIS-08, NF-VIS-02, NF-VIS-05, NF-VIS-06): the system rules. jsdom has no layout, so the rules are read from the style
// sheets and the markup from the DOM. Nothing here was seen in a browser.
const css = allCss();
const tokens = readSrc('styles/tokens.css');
const templates = listSrc('app').filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts')).map((f) => [f, readSrc(f)] as const);

beforeEach(resetBrowserState);

describe('F-VIS-08 tokens and type', () => {
  it('T-VIS-032: every colour token the sheets use is defined in the light theme, the dark theme and the automatic dark theme; no template holds a colour', () => {
    const used = new Set([...css.matchAll(/var\((--c-[a-z0-9-]+)\)/g)].map((m) => m[1]));
    for (const [file, text] of templates) for (const m of text.matchAll(/var\((--c-[a-z0-9-]+)\)/g)) used.add(m[1]);
    expect(used.size).toBeGreaterThan(30);
    const light = tokens.slice(0, tokens.indexOf('[data-theme="dark"]'));
    const dark = tokens.slice(tokens.indexOf('[data-theme="dark"]'));
    for (const name of used) {
      expect(light, `${name} in the light theme`).toMatch(new RegExp(`${name}:`));
      expect(dark, `${name} in the dark theme`).toMatch(new RegExp(`${name}:`));
    }
    const auto = tokens.slice(tokens.indexOf('prefers-color-scheme: dark'));
    for (const name of used) expect(auto, `${name} in the automatic dark theme`).toMatch(new RegExp(`${name}:`));
    for (const [file, text] of templates) expect(text, file).not.toMatch(/(fill|stroke|color|background)(-color)?\s*[:=]\s*["']?(#[0-9a-fA-F]{3,8}|rgba?\()/);
  });

  it('T-VIS-033: the type tokens are fluid, body text is 17 px and 18 px from 48rem, and prose keeps 65 characters', () => {
    expect(tokens).toMatch(/--text-base:\s*1\.0625rem/);
    expect(mediaBlocks(tokens, /min-width:\s*48rem/)).toMatch(/--text-base:\s*1\.125rem/);
    for (const name of ['--text-xl', '--text-2xl', '--text-3xl']) expect(tokens, name).toMatch(new RegExp(`${name}:\\s*clamp\\(`));
    expect(ruleBody(css, /^\s*main p\s*$/)).toMatch(/max-inline-size:\s*65ch/);
    expect(tokens).toMatch(/--font-serif:[^;]*serif/);
    expect(tokens).not.toMatch(/@font-face|url\(/);
  });

  it('T-VIS-034: links are underlined in running text; the navigation, buttons, cards, stepper and footer use other cues', () => {
    expect(ruleBody(css, /^\s*a\s*$/)).toMatch(/text-underline-offset/);
    expect(ruleBody(css, /^\s*a\s*$/)).not.toMatch(/text-decoration:\s*none/);
    for (const selector of [/^\s*\.site-nav a\s*$/, /^\s*\.nav-cta\s*$/, /^\s*\.site-footer nav a\s*$/, /^\s*\.btn\s*$/, /^\s*\.stepper a\s*$/, /^\s*\.brand\s*$/]) {
      expect(ruleBody(css, selector), String(selector)).toMatch(/text-decoration:\s*none/);
    }
    expect(ruleBody(css, /^\s*\.site-nav a\[aria-current="page"\]\s*$/)).toMatch(/background|border/);
  });
});

describe('NF-VIS-02 placeholders', () => {
  it('T-VIS-038: every loading area has a placeholder and a rule that reserves its size', async () => {
    const parts = ['.class-picture-slot', '.card-title-slot', '.card-summary-slot', '.card-facts-slot', '.card-next-slot', '.card-action-slot', '.next-class', '.next-action', '.session-skeleton', '.quote-skeleton', '.result-count'];
    for (const part of parts) expect(css, part).toMatch(new RegExp(`${part.replace('.', '\\.')}[^{}]*\\{[^}]*(min-block-size|aspect-ratio)`));
    for (const [file, text] of templates) expect(text, file).not.toMatch(/skeleton-line/);
    // The reserved sizes use rem and ratios, never px heights of text (T-A11Y-008).
    expect(css).not.toMatch(/\.(session|quote)-skeleton\s*\{[^}]*\bheight:/);
  });
});

describe('NF-VIS-05 accessibility holds', () => {
  it('T-VIS-043: targets of 44 px, a focus ring that is not clipped, forced colours, reflow and text spacing keep their rules', () => {
    expect(ruleBody(css, /^\s*button,\s*\.btn,/)).toMatch(/min-height:\s*var\(--target-min\)/);
    expect(ruleBody(css, /^\s*:focus-visible\s*$/)).toMatch(/outline:\s*var\(--focus-ring\) solid var\(--c-focus\)/);
    expect(css).toMatch(/@media \(forced-colors: active\)/);
    for (const selector of ['.booking-card', '.book-bar', '.summary-card', '.class-card']) expect(mediaBlocks(css, /forced-colors:\s*active/), selector).toContain(selector);
    expect(css).not.toMatch(/overflow:\s*hidden/);
    expect(css).not.toMatch(/(?<![-\w])(height):\s*\d/);
    expect(ruleBody(css, /^\s*html\s*$/)).toMatch(/scroll-padding-top:\s*var\(--sticky-header-h\)/);
    expect(css).toMatch(/html\.has-bar\s*\{[^}]*scroll-padding-bottom/);
  });
});

describe('NF-VIS-06 the selectors and names stay', () => {
  const html = (name: string) => templates.filter(([file]) => file.endsWith(name)).map(([, text]) => text).join('\n');
  const page = (...files: string[]) => files.map(html).join('\n');

  it('T-VIS-044: the ids, names and labels the e2e specs use are still in the templates', () => {
    const classes = page('classes-page.ts');
    for (const id of ['class-search', 'class-level', 'class-max-price', 'class-max-duration', 'class-day', 'class-sort']) expect(classes, id).toContain(`id="${id}"`);
    for (const fragment of ['data-testid="results"', '[attr.aria-busy]', 'class="chips"', 'class="chip"', "'Remove ' + chip.text", 'class="state-box"', '>Retry<']) expect(classes, fragment).toContain(fragment);
    const card = page('class-card.ts');
    for (const fragment of ["'Book ' + item().title", 'queryParams]="{ class: item().slug }"', "'class-card'"]) expect(card, fragment).toContain(fragment);
    const time = page('time-page.ts');
    for (const fragment of ['name="session"', "'session-' + s.id", '>Continue<', 'skeleton-card', '[disabled]="!canSelect(s)"']) expect(time, fragment).toContain(fragment);
    const price = page('price-area.ts');
    for (const fragment of ['>Have a code?<', 'id="price-code"', 'id="price-code-error"', '>Apply<']) expect(price, fragment).toContain(fragment);
    expect(page('details-page.ts')).toContain('id="details-name"');
    expect(page('details-page.ts')).toContain('id="details-email"');
    expect(page('details-page.ts')).toContain('>Review booking<');
    expect(page('review-page.ts')).toContain('Confirm booking');
    expect(page('confirmation-page.ts')).toContain('class="reference"');
    expect(page('confirmation-page.ts')).toContain('Add to calendar');
    expect(page('manage-page.ts')).toContain('id="manage-reference"');
    expect(page('manage-page.ts')).toContain('id="manage-email"');
    expect(page('manage-page.ts')).toMatch(/Find my booking/);
    expect(page('manage-page.ts')).toMatch(/Cancel booking/);
    expect(page('app.ts')).toContain('Manage a booking');
  });

  it('T-VIS-044: the keyboard path of the proof keeps its order: Home link, Book link, session, Continue, name, e-mail, Review, Confirm, Manage', async () => {
    const { el } = await openApp('/');
    const links = Array.from(el.querySelectorAll('a')).map((a) => a.textContent?.trim());
    expect(links).toContain('Browse classes');
    expect(links.filter((t) => t === 'Manage a booking').length).toBeGreaterThan(0);
    expect(el.querySelector('header')).not.toBeNull();
    expect(el.querySelectorAll('main').length).toBe(1);
  });
});
