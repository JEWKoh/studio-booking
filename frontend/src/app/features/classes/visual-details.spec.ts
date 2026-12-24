import { allCss, mediaBlocks, ruleBody } from '../../../testing/files';
import { openApp, resetBrowserState } from '../../../testing/harness';
import { HAS_BAR } from '../../ui/bottom-bar';

// Part 9b, batch 9b.7 (F-VIS-05): the class details page. jsdom has no layout, so the rules are read from the style sheet and the markup
// from the DOM. Nothing here was seen in a browser.
const css = allCss();
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

beforeEach(resetBrowserState);

describe('F-VIS-05 class details', () => {
  it('T-VIS-022: the head band has the tint of the class, the drawing, the level, the duration and the price', async () => {
    const { el } = await openApp('/classes/wheel-throwing-basics');
    const head = el.querySelector('main .class-head')!;
    expect(head.classList.contains('band')).toBe(true);
    expect(head.getAttribute('data-tint')).toBe('wheel');
    expect(ruleBody(css, /^\s*\.class-head\s*$/)).toMatch(/background:\s*var\(--tint\)/);
    expect(head.querySelector('svg[role="img"]')).not.toBeNull();
    const facts = Array.from(head.querySelectorAll('ul.facts > li')).map((li) => text(li));
    expect(facts[0]).toBe('Beginner');
    expect(facts[1]).toBe('120 minutes');
    expect(facts[2]).toBe('SGD 85.00 per person');
  });

  it('T-VIS-023: the booking card shows the price, the sessions and a link that starts the flow with the class', async () => {
    const { el } = await openApp('/classes/wheel-throwing-basics');
    const card = el.querySelector('main aside.booking-card')!;
    expect(text(card.querySelector('.price-big'))).toBe('SGD 85.00');
    expect(card.querySelectorAll('[data-testid="sessions"] li').length).toBeGreaterThan(2);
    const link = card.querySelector('a.btn-primary')!;
    expect(text(link)).toBe('Book this class'); // Part 9c, D-108: one label, and the link of the head band is gone
    expect(link.getAttribute('href')).toBe('/book/time?class=wheel-throwing-basics');
    // The card is not inside the head, and the head has no link to the flow.
    expect(card.closest('.class-head')).toBeNull();
    expect(el.querySelector('main .class-head a.btn-primary')).toBeNull();
  });

  it('T-VIS-024: the card is sticky from 48rem below the header; below 48rem the action is a fixed bar and the page reserves its height', async () => {
    const wide = mediaBlocks(css, /min-width:\s*48rem/);
    expect(wide).toMatch(/\.booking-card\s*\{[^}]*position:\s*sticky/);
    expect(wide).toMatch(/\.booking-card\s*\{[^}]*inset-block-start:\s*calc\(var\(--sticky-header-h\)/);
    const narrow = mediaBlocks(css, /max-width:\s*47\.9375rem/);
    expect(narrow).toMatch(/\.book-bar\s*\{[^}]*position:\s*fixed/);
    expect(narrow).toMatch(/env\(safe-area-inset-bottom/);
    expect(narrow).toMatch(/html\.has-bar\s*\{[^}]*scroll-padding-bottom:\s*calc\(var\(--bar-h\)/);
    expect(narrow).toMatch(/html\.has-bar main > \*\s*\{[^}]*padding-block-end:\s*calc\(var\(--bar-h\)/);
    expect(ruleBody(css, /^\s*\.bar-price\s*$/)).toMatch(/display:\s*none/);
    // The page marks the root element while the bar is shown and removes the mark when it goes away.
    const { fixture } = await openApp('/classes/wheel-throwing-basics');
    expect(document.documentElement.classList.contains(HAS_BAR)).toBe(true);
    fixture.destroy();
    expect(document.documentElement.classList.contains(HAS_BAR)).toBe(false);
  });

  it('T-VIS-025: the cancellation policy and the sessions are their own sections with headings in order', async () => {
    const { el } = await openApp('/classes/wheel-throwing-basics');
    const policy = el.querySelector('main section.policy')!;
    expect(text(policy.querySelector('h2'))).toBe('Cancellation');
    expect(policy.querySelector('p')!.textContent!.length).toBeGreaterThan(10);
    expect(policy.getAttribute('aria-labelledby')).toBe(policy.querySelector('h2')!.id);
    expect(text(el.querySelector('main aside.booking-card h2'))).toBe('Upcoming sessions');
    const levels = Array.from(el.querySelectorAll('main h1, main h2, main h3')).map((h) => Number(h.tagName[1]));
    levels.forEach((n, i) => i > 0 && expect(n - levels[i - 1]).toBeLessThanOrEqual(1));
  });

  it('T-VIS-025: an unknown class shows the 404 page inside a container', async () => {
    const { el } = await openApp('/classes/no-such-class');
    expect(el.querySelector('main .wrap h1')?.textContent).toBe('We could not find that page');
    expect(document.documentElement.classList.contains(HAS_BAR)).toBe(false);
  });
});
