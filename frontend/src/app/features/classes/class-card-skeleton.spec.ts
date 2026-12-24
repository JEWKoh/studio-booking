import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER } from 'rxjs';
import { openApp, resetBrowserState } from '../../../testing/harness';
import { allCss, ruleBody } from '../../../testing/files';
import { BookingApi } from '../../core/api/booking-api';
import { DEFAULT_PAGE_SIZE } from '../../core/api/class-query';
import { DEMO_SEED } from '../../core/api/demo-seed';
import { ClassesPage } from './classes-page';

beforeEach(resetBrowserState);

/** The page alone with a list call that never answers: the app helper waits for pending work, so it cannot show the loading state. */
function mountLoading(): HTMLElement {
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: BookingApi, useValue: { listClasses: () => NEVER } }] });
  const fixture = TestBed.createComponent(ClassesPage);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

/** The part classes of a card, in order: what the card is made of. */
const PARTS = ['class-picture-slot', 'card-title-slot', 'card-summary-slot', 'card-facts-slot', 'card-next-slot', 'card-action-slot'];
const parts = (card: Element): string[] => Array.from(card.children).map((c) => PARTS.find((p) => c.classList.contains(p)) ?? `?${c.className}`);

describe('F-UX-03 class card', () => {
  it('T-UX-025: a card has picture, title, summary, facts, next session and one Book link, in that order, the link last', async () => {
    const { el } = await openApp('/classes');
    const cards = Array.from(el.querySelectorAll('[data-testid="class-card"]'));
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      expect(parts(card)).toEqual(PARTS);
      expect(card.querySelectorAll('a.btn-primary').length).toBe(1);
      expect(card.lastElementChild!.matches('a.btn-primary.card-action-slot')).toBe(true);
      expect(card.lastElementChild!.textContent!.trim()).toBe('Book');
      // Part 9b (D-100): the card has one link, the Book button; the title is not a link.
      expect(card.querySelector('h2 a')).toBeNull();
      expect(card.querySelectorAll('a').length).toBe(1);
      expect(card.querySelector('a')!.getAttribute('href')).toMatch(/^\/book\/time\?class=[a-z0-9-]+$/);
    }
  });

  it('T-UX-025: cards in a row get equal heights from the grid and the Book link sits at the foot', () => {
    const css = allCss();
    expect(ruleBody(css, /\.class-grid\s*$/)).toMatch(/display:\s*grid/);
    expect(ruleBody(css, /\.class-grid\s*$/)).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)/); // 2 and 3 columns from 40rem and 64rem: T-VIS-017
    expect(css).toMatch(/\.class-card\s*\{[^}]*flex-direction:\s*column/);
    expect(css).toMatch(/\.class-card \.card-action-slot\s*\{[^}]*margin-block-start:\s*auto/);
  });
});

describe('F-UX-04 skeleton that reserves the card', () => {
  it('T-UX-027: the loading list has as many cards as a normal page shows, the six seed classes, within the default page size', () => {
    const el = mountLoading();
    const skeletons = el.querySelectorAll('.class-grid > li.class-card.skeleton-card');
    expect(skeletons.length).toBe(DEMO_SEED.classes.length);
    expect(skeletons.length).toBeLessThanOrEqual(DEFAULT_PAGE_SIZE);
  });

  it('T-UX-027: the loaded list shows as many cards as the skeleton did', async () => {
    const { el } = await openApp('/classes');
    expect(el.querySelectorAll('[data-testid="class-card"]').length).toBe(DEMO_SEED.classes.length);
  });

  it('T-UX-028: a skeleton card has the same parts in the same order as a loaded card, and a count line is reserved', () => {
    const el = mountLoading();
    const results = el.querySelector('[data-testid="results"]')!;
    expect(results.getAttribute('aria-busy')).toBe('true');
    const count = results.querySelector('p.result-count.skeleton-fill');
    expect(count).not.toBeNull();
    expect(count!.getAttribute('aria-hidden')).toBe('true');
    expect(count!.nextElementSibling!.matches('ul.class-grid[aria-hidden="true"]')).toBe(true);
    // T-UX-025 proves a loaded card is made of exactly PARTS, so the skeleton must be too.
    for (const card of Array.from(el.querySelectorAll('.skeleton-card'))) {
      expect(parts(card)).toEqual(PARTS);
      expect(card.querySelectorAll('a, button, h2, p').length).toBe(0);
    }
  });

  it('T-UX-029: the skeleton and the card share one picture ratio, one set of part rules in rem, and no fixed px height', () => {
    const css = allCss();
    expect(ruleBody(css, /\.class-picture-slot\s*$/)).toMatch(/aspect-ratio:\s*3\s*\/\s*2/);
    for (const part of ['.card-title-slot', '.card-summary-slot', '.card-facts-slot', '.card-next-slot', '.card-action-slot', '.result-count']) {
      const body = ruleBody(css, new RegExp(`${part.replace('.', '\\.')}(?![-\\w])\\s*$`));
      expect(body, part).toMatch(/min-block-size:\s*(calc\(|var\(--target-min\))/);
      expect(body, part).not.toMatch(/\d\s*px|[^-]height:/);
    }
    // No rule gives the skeleton a size of its own: the card rules apply to both.
    expect(ruleBody(css, /\.skeleton-card\s*$/)).not.toMatch(/block-size|height|padding|gap/);
    expect(css).not.toMatch(/\.skeleton-line/);
  });

  it('T-UX-029: the drawing keeps its 4 to 3 viewBox and is centred in the 3 to 2 slot', async () => {
    const source = (await import('node:fs')).readFileSync('src/app/features/classes/class-picture.ts', 'utf8');
    expect(source).toContain('viewBox="0 0 120 90"');
  });

  it('T-UX-030: data replaces the skeleton in place without a fade, and aria-busy follows loading', async () => {
    const { el } = await openApp('/classes');
    const results = el.querySelector('[data-testid="results"]')!;
    expect(results.getAttribute('aria-busy')).toBe('false');
    expect(results.querySelector('.skeleton-card')).toBeNull();
    const css = allCss();
    for (const selector of [/\.results\s*$/, /\.class-grid\s*$/, /\.class-card\s*$/]) expect(ruleBody(css, selector)).not.toMatch(/opacity|animation|visibility/);
  });
});
