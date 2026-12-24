import { allCss, mediaBlock, mediaBlocks, ruleBody } from '../../../testing/files';
import { openApp, resetBrowserState } from '../../../testing/harness';

// Part 9b, batch 9b.6 (F-VIS-04): the Classes page head, the search with an icon and the Filters disclosure. jsdom has no layout, so the rules
// are read from the style sheet and the markup from the DOM. Nothing here was seen in a browser.
const css = allCss();
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

beforeEach(resetBrowserState);

describe('F-VIS-04 Classes page head, search and filters', () => {
  it('T-VIS-018: a sage band holds the h1 and one line; the search has a hidden icon and keeps its id, name and label', async () => {
    const { el } = await openApp('/classes');
    const hero = el.querySelector('main .page-hero')!;
    expect(hero.classList.contains('band-sage')).toBe(true);
    expect(hero.querySelectorAll('h1').length).toBe(1);
    expect(text(hero.querySelector('h1'))).toBe('Classes');
    expect(text(hero.querySelector('.lead'))).not.toBe('');
    const input = el.querySelector<HTMLInputElement>('input#class-search')!;
    expect(input.getAttribute('name')).toBe('q');
    expect(input.type).toBe('search');
    expect(text(el.querySelector('label[for="class-search"]'))).toBe('Search classes');
    const icon = input.closest('.search-box')!.querySelector('.icon')!;
    expect(icon.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
    expect(ruleBody(css, /^\s*\.search-box\s+\.icon\s*$/)).toMatch(/pointer-events:\s*none/);
  });

  it('T-VIS-019: the Filters button names its panel, shows the open state and a count, and the field ids are unchanged', async () => {
    const { el, fixture } = await openApp('/classes?level=beginner&day=sat');
    const button = el.querySelector<HTMLButtonElement>('button.filters-toggle')!;
    expect(button.getAttribute('aria-controls')).toBe('filters-panel');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(text(button)).toMatch(/^Filters 2 active$/);
    const panel = el.querySelector<HTMLElement>('#filters-panel')!;
    expect(panel.classList.contains('is-closed')).toBe(true);
    expect(Array.from(panel.querySelectorAll('input, select')).map((f) => f.id)).toEqual(['class-level', 'class-max-price', 'class-max-duration', 'class-day']);
    for (const [id, label] of [['class-level', 'Level'], ['class-max-price', 'Maximum price (SGD)'], ['class-max-duration', 'Maximum duration (minutes)'], ['class-day', 'Day of the week']]) {
      expect(text(el.querySelector(`label[for="${id}"]`)), id).toBe(label);
    }
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(panel.classList.contains('is-closed')).toBe(false);
    // The panel is hidden only below 48rem; from 48rem the fields are always shown and the button is not.
    expect(mediaBlock(css, /max-width:\s*47\.9375rem/)).toMatch(/\.filters\.is-closed\s*\{[^}]*display:\s*none/);
    expect(mediaBlocks(css, /min-width:\s*48rem/)).toMatch(/\.filters-toggle\s*\{[^}]*display:\s*none/);
  });

  it('T-VIS-020: an active filter shows a removable chip with the same names; removing it empties the count', async () => {
    const { el, fixture } = await openApp('/classes?level=beginner');
    const chip = el.querySelector('.chips .chip')!;
    expect(text(chip.querySelector('span'))).toBe('Level: Beginner');
    const remove = chip.querySelector<HTMLButtonElement>('button')!;
    expect(remove.getAttribute('aria-label')).toBe('Remove Level: Beginner');
    expect(ruleBody(css, /^\s*\.chip\s*$/)).toMatch(/border-radius:\s*var\(--r-pill\)/);
    expect(el.querySelector('.count-badge')).not.toBeNull();
    remove.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('.count-badge')).toBeNull();
  });

  it('T-VIS-021: the result count is a live count and the sort field stays outside the panel', async () => {
    const { el } = await openApp('/classes');
    expect(text(el.querySelector('[data-testid="result-count"]'))).toBe('6 classes found');
    const sort = el.querySelector('#class-sort')!;
    expect(sort.closest('#filters-panel')).toBeNull();
    expect(sort.closest('.filter-bar')).not.toBeNull();
    expect(text(el.querySelector('label[for="class-sort"]'))).toBe('Sort by');
  });
});
