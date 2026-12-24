import { TestBed } from '@angular/core/testing';
import { readExample } from '../testing/contract';
import { allCss } from '../testing/files';
import { openApp, resetBrowserState, seedDraft } from '../testing/harness';
import { BookingStore } from './features/booking/booking-store';
import { Quote } from './core/api/generated';
import { decl, mediaList, px, rules } from '../testing/phone';

// Part 9d (F-VIS-OVF-1): the visually hidden stepper text must not widen the page, and the summary toggle is one line. jsdom has no layout,
// so the rules are read from the style sheet; the owner's real-browser check decides the result.
const css = allCss();
const narrow = mediaList(css).filter((b) => /max-width:\s*39\.99rem/.test(b.condition)).map((b) => b.body).join('\n');

beforeEach(resetBrowserState);

describe('F-VIS-OVF-1 hidden stepper text stays inside its box', () => {
  it('T-VIS-066: .step-state and the narrow .step-label are clipped to 1px, nowrap, with overflow clipped and a positioned parent', () => {
    for (const body of [rules(css, '.step-state'), rules(narrow, '.step-label')]) {
      expect(body).toMatch(/position:\s*absolute/);
      expect(body).toMatch(/clip-path:\s*inset\(50%\)/);
      expect(px(decl(body, 'inline-size') ?? '')).toBe(1);
      expect(px(decl(body, 'block-size') ?? '')).toBe(1);
      expect(decl(body, 'white-space')).toBe('nowrap');
      // Clipping paint does not shrink scrollable overflow; text wider than 1px would still widen the page. T-A11Y-008 forbids "hidden".
      expect(decl(body, 'overflow')).toBe('clip');
      expect(decl(body, 'inset-inline-start')).toBe('0');
      expect(decl(body, 'inset-block-start')).toBe('0');
    }
    expect(rules(css, '.stepper li')).toMatch(/position:\s*relative/);
    expect(rules(css, '.stepper-nav')).toMatch(/position:\s*relative/);
    expect(css).not.toMatch(/(?:html|body)\s*\{[^}]*overflow-x/);
  });

  it.each(['/book/details', '/book/review'])('T-VIS-067: the stepper list on %s keeps its words for assistive technology', async (url: string) => {
    seedDraft();
    const { el } = await openApp(url);
    expect(el.querySelector('ol.stepper li[aria-current="step"]')).not.toBeNull();
    expect(el.querySelector('.step-state')!.textContent).toMatch(/^, (done|current|not reached)$/);
  });
});

describe('F-VIS-OVF-1 summary toggle on one line', () => {
  it('T-VIS-068: .summary-toggle is a flex row, nowrap, at most 48 px high, label left, price right, chevron last', () => {
    const body = rules(css, '.summary-toggle');
    expect(body).toMatch(/display:\s*flex/);
    expect(decl(body, 'flex-wrap')).toBe('nowrap');
    expect(px(decl(body, 'max-block-size') ?? '')).toBeLessThanOrEqual(48);
    expect(px(decl(body, 'min-block-size') ?? decl(body, 'min-height') ?? '')).toBeLessThanOrEqual(48);
    expect(rules(css, '.summary-toggle > span')).toMatch(/white-space:\s*nowrap/);
    expect(rules(css, '.summary-total')).toMatch(/margin-inline-start:\s*auto/);
  });

  it('T-VIS-069: the toggle is still a button with aria-expanded, aria-controls and the name "Your booking SGD ..." with the label first', async () => {
    seedDraft();
    const { el, fixture } = await openApp('/book/details');
    TestBed.inject(BookingStore).setQuote(readExample('quotes.ok').response.body as Quote);
    fixture.detectChanges();
    const button = el.querySelector<HTMLButtonElement>('button.summary-toggle')!;
    expect(button.getAttribute('aria-controls')).toBe('summary-panel');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    const kids = Array.from(button.children).map((c) => c.className || c.tagName.toLowerCase());
    expect(kids[0]).toBe('span');
    expect(button.textContent!.replace(/\s+/g, ' ').trim()).toMatch(/^Your booking\s*(SGD \d+\.\d\d)?$/);
  });
});
