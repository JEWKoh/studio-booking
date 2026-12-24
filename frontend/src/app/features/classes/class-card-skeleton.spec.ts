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
      expect(card.querySelector('h2 a')!.getAttribute('href')).toMatch(/^\/classes\//);
    }
  });

  it('T-UX-025: cards in a row get equal heights from the grid and the Book link sits at the foot', () => {
    const css = allCss();
    expect(ruleBody(css, /\.class-grid\s*$/)).toMatch(/display:\s*grid/);
    expect(ruleBody(css, /\.class-grid\s*$/)).toMatch(/minmax\(min\(16rem, 100%\), 1fr\)/);
    expect(ruleBody(css, /\.class-card\s*$/)).toMatch(/flex-direction:\s*column/);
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

  it('T-UX-028: a skeleton card has the same parts in the same order as a loaded card, and a count line is reserved', async () => {
    const el = mountLoading();
    const results = el.querySelector('[data-testid="results"]')!;
    expect(results.getAttribute('aria-busy')).toBe('true');
    const count = results.querySelector('p.result-count.skeleton-fill');
    expect(count).not.toBeNull();
    expect(count!.getAttribute('aria-hidden')).toBe('true');
    expect(count!.nextElementSibling!.matches('ul.class-grid[aria-hidden="true"]')).toBe(true);
    const { el: page } = await openApp('/classes');
    const loaded = parts(page.querySelector('[data-testid="class-card"]')!);
    for (const card of Array.from(el.querySelectorAll('.skeleton-card'))) {
      expect(parts(card)).toEqual(loaded);
      expect(card.querySelectorAll('a, button, h2, p').length).toBe(0);
    }
  });

  it('T-UX-029: the skeleton and the card share one picture ratio, one set of part rules in rem, and no fixed px height', () => {
    const css = allCss();
    expect(ruleBody(css, /\.class-picture-slot\s*$/)).toMatch(/aspect-ratio:\s*120\s*\/\s*90/);
    for (const part of ['.card-title-slot', '.card-summary-slot', '.card-facts-slot', '.card-next-slot', '.card-action-slot', '.result-count']) {
      const body = ruleBody(css, new RegExp(`${part.replace('.', '\\.')}(?![-\\w])\\s*$`));
      expect(body, part).toMatch(/min-block-size:\s*(calc\(|var\(--target-min\))/);
      expect(body, part).not.toMatch(/\d\s*px|[^-]height:/);
    }
    // No rule gives the skeleton a size of its own: the card rules apply to both.
    expect(ruleBody(css, /\.skeleton-card\s*$/)).not.toMatch(/block-size|height|padding|gap/);
    expect(css).not.toMatch(/\.skeleton-line/);
  });

  it('T-UX-029: the picture ratio of the slot is the viewBox of the drawing', async () => {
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
