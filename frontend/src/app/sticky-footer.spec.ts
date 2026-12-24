import { allCss } from '../testing/files';
import { decl, mediaList, rules } from '../testing/phone';

// Part 9f (F-VIS-19): a short page fills the screen and the footer sits at the bottom. jsdom has no layout, so the rules are read from the
// style sheet. Nothing here measures a browser: the real check is the owner's (768 x 1024: About and 404 touch the bottom edge).
const css = allCss();
const printBlock = mediaList(css).filter((b) => b.condition === 'print').map((b) => b.body).join('\n');
const screenCss = css.replace(/@media print\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');

describe('F-VIS-19 sticky footer', () => {
  it('T-VIS-078: app-root is a flex column at least one screen high, 100vh first and 100svh after it', () => {
    const root = rules(screenCss, 'app-root');
    expect(decl(root, 'display')).toBe('flex');
    expect(decl(root, 'flex-direction')).toBe('column');
    const heights = [...root.matchAll(/min-block-size:\s*([^;]+)/g)].map((m) => m[1].trim());
    expect(heights).toEqual(['100vh', '100svh']);
  });

  it('T-VIS-079: main takes the free height (flex 1 0 auto) and the footer keeps its own height (flex none)', () => {
    expect(decl(rules(screenCss, 'main'), 'flex')).toBe('1 0 auto');
    expect(decl(rules(screenCss, '.site-footer'), 'flex')).toBe('none');
  });

  it('T-VIS-080: the D-99 rule, the fixed live region, the sticky header and the absolute skip link and sentinel stay', () => {
    const data = rules(screenCss, 'main > app-home-page');
    expect(rules(screenCss, 'main > app-classes-page')).toBe(data);
    expect(rules(screenCss, 'main > app-class-details-page')).toContain('min-block-size: 100svh');
    expect(rules(screenCss, 'main > app-time-page')).toContain('min-block-size: 100svh');
    expect(css).toMatch(/main > app-home-page,\s*main > app-classes-page,\s*main > app-class-details-page,\s*main > app-time-page\s*\{\s*min-block-size:\s*100svh;\s*\}/);
    expect(decl(rules(screenCss, '.live-region'), 'position')).toBe('fixed');
    expect(decl(rules(screenCss, 'header.site-header'), 'position')).toBe('sticky');
    expect(decl(rules(screenCss, '.skip-link'), 'position')).toBe('absolute');
    expect(decl(rules(screenCss, '.top-sentinel'), 'position')).toBe('absolute');
    expect(decl(rules(screenCss, '.site-footer.is-pending'), 'display')).toBe('none');
  });

  it('T-VIS-081: printing resets app-root to a block with no minimum height, so print gains no blank page', () => {
    const root = rules(printBlock, 'app-root');
    expect(decl(root, 'display')).toBe('block');
    expect(decl(root, 'min-block-size')).toBe('0');
  });
});
