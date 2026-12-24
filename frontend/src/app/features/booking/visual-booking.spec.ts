import { TestBed } from '@angular/core/testing';
import { readExample } from '../../../testing/contract';
import { allCss, mediaBlocks, readSrc, ruleBody } from '../../../testing/files';
import { openApp, resetBrowserState, seedDraft } from '../../../testing/harness';
import { Booking, Quote } from '../../core/api/generated';
import { HAS_BAR } from '../../ui/bottom-bar';
import { BookingStore } from './booking-store';

// Part 9b, batch 9b.8 (F-VIS-06, F-VIS-07): the stepper, the summary, the fields, the placeholders of step 1 and the confirmation. jsdom has no
// layout, so the rules are read from the style sheet and the markup from the DOM. Nothing here was seen in a browser.
const css = allCss();
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const created = readExample('bookings.create').response.body as Booking;

beforeEach(resetBrowserState);

describe('F-VIS-06 booking steps', () => {
  it('T-VIS-026: the stepper shows done, current and next by a shape, a word and aria-current, on every step', async () => {
    seedDraft();
    const { el } = await openApp('/book/review');
    const items = Array.from(el.querySelectorAll('ol.stepper li'));
    expect(items.map((li) => li.getAttribute('data-state'))).toEqual(['done', 'done', 'current', 'next']);
    expect(items.map((li) => li.getAttribute('aria-current'))).toEqual([null, null, 'step', null]);
    expect(items[0].querySelector('.step-mark svg')).not.toBeNull(); // done is a check
    expect(text(items[2].querySelector('.step-mark'))).toBe('3'); // current and next are numbers
    expect(text(items[3].querySelector('.step-mark'))).toBe('4');
    expect(items[0].querySelector('.step-mark')!.getAttribute('aria-hidden')).toBe('true');
    for (const li of items) expect(text(li)).toMatch(/, (done|current|not reached)$/); // Part 9c, D-107: the state is a word after a comma, not in brackets
    expect(ruleBody(css, /^\s*\.stepper li\[data-state="done"\] \.step-mark\s*$/)).toMatch(/background:\s*var\(--c-teal\)/);
    expect(ruleBody(css, /^\s*\.stepper li\[data-state="current"\] \.step-mark\s*$/)).toMatch(/box-shadow:/);
  });

  it('T-VIS-027: the summary shows the class, the people and the total the page holds, with no request of its own', async () => {
    seedDraft();
    const { el, fixture } = await openApp('/book/details');
    expect(el.querySelector('main app-booking-summary')).toBeNull(); // no quote yet: the summary shows nothing it does not hold
    TestBed.inject(BookingStore).setQuote(readExample('quotes.ok').response.body as Quote);
    fixture.detectChanges();
    const card = el.querySelector('main app-booking-summary')!;
    expect(card).not.toBeNull();
    expect(text(card.querySelector('h2'))).toBe('Your booking');
    const terms = Array.from(card.querySelectorAll('dt')).map((t) => text(t));
    const values = Array.from(card.querySelectorAll('dd')).map((d) => text(d));
    expect(terms).toEqual(['Class', 'People', 'Total']);
    expect(values[0]).not.toBe('');
    expect(values[1]).toMatch(/^\d+ (person|people)$/);
    expect(values[2]).toMatch(/^SGD \d+\.\d\d$/);
    const button = card.querySelector<HTMLButtonElement>('button.summary-toggle')!;
    expect(button.getAttribute('aria-controls')).toBe('summary-panel');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(card.querySelector('#summary-panel')!.classList.contains('is-closed')).toBe(true);
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(card.querySelector('#summary-panel')!.classList.contains('is-closed')).toBe(false);
    expect(readSrc('app/ui/booking-summary.ts')).not.toMatch(/BookingApi|HttpClient/);
    expect(mediaBlocks(css, /min-width:\s*64rem/)).toMatch(/\.summary-card\s*\{[^}]*position:\s*sticky/);
    expect(mediaBlocks(css, /max-width:\s*63\.9375rem/)).toMatch(/\.summary-list\.is-closed\s*\{[^}]*display:\s*none/);
  });

  it('T-VIS-028: a field error has an icon, a word and the text under the field; the border stays 2px', async () => {
    seedDraft();
    const { el, fixture } = await openApp('/book/details');
    const name = el.querySelector<HTMLInputElement>('#details-name')!;
    name.value = '';
    name.dispatchEvent(new Event('input'));
    name.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    const error = el.querySelector('#details-name-error')!;
    expect(error.querySelector('svg')).not.toBeNull();
    expect(text(error)).toMatch(/^Error:/);
    expect(name.getAttribute('aria-describedby')).toContain('details-name-error');
    expect(readSrc('styles.css')).toMatch(/input:not\(\[type="radio"\]\):not\(\[type="checkbox"\]\),[^{]*\{[^}]*border:\s*2px solid var\(--c-border\)/);
    expect(ruleBody(css, /^\s*input\[aria-invalid="true"\],/)).not.toMatch(/border-width|border:\s*\d/);
  });

  it('T-VIS-029: step 1 placeholders have rules with a size, the class has an About link, and the Continue row becomes a bar on a phone', async () => {
    expect(css).not.toMatch(/\.skeleton-line/);
    expect(ruleBody(css, /^\s*\.session-skeleton\s*$/)).toMatch(/min-block-size:\s*var\(--session-row-h\)/); // Part 9c, D-109: the size of a real row
    expect(ruleBody(css, /^\s*\.quote-skeleton\s*$/)).toMatch(/min-block-size:\s*var\(--quote-h\)/); // Part 9c, D-109: the minimum height of the loaded quote
    for (const file of ['time-page.ts', 'price-area.ts', 'review-page.ts']) expect(readSrc(`app/features/booking/${file}`)).not.toMatch(/skeleton-line/);
    expect(mediaBlocks(css, /max-width:\s*47\.9375rem/)).toMatch(/html\.has-bar \.continue-row\s*\{[^}]*position:\s*fixed/);
    const { el } = await openApp('/book/time?class=wheel-throwing-basics');
    expect(el.querySelector('.skeleton-card')).toBeNull(); // loaded: the same placeholders are gone
    const link = Array.from(el.querySelectorAll('main a')).find((a) => text(a) === 'About this class')!;
    expect(link.getAttribute('href')).toBe('/classes/wheel-throwing-basics');
    expect(document.documentElement.classList.contains(HAS_BAR)).toBe(true);
  });

  it('T-VIS-030: the data pages keep a screen of height while they load, so the footer is not seen above the content', () => {
    const group = css.match(/(main > app-home-page,\s*main > app-classes-page,\s*main > app-class-details-page,\s*main > app-time-page)\s*\{([^}]*)\}/);
    expect(group, 'a rule for the four data pages').not.toBeNull();
    expect(group![2]).toMatch(/min-block-size:\s*100svh/);
  });
});

describe('F-VIS-07 confirmation', () => {
  async function openConfirmation() {
    const app = await openApp('/classes');
    TestBed.inject(BookingStore).complete(created);
    await app.router.navigateByUrl('/book/confirmation');
    await app.fixture.whenStable();
    return app;
  }

  it('T-VIS-031: the check is drawn by transitions and a starting style, never by keyframes, and only when motion is allowed', () => {
    const motion = mediaBlocks(css, /prefers-reduced-motion:\s*no-preference/);
    expect(motion).toMatch(/\.check-ring\s*\{[^}]*transition:\s*transform[^;]*,\s*opacity/);
    expect(motion).toMatch(/@starting-style/);
    expect(motion).toMatch(/\.check-a,\s*\.check-b\s*\{[^}]*transform:\s*scaleX\(0\)/);
    expect(css).not.toMatch(/@keyframes\s+check/);
    expect(ruleBody(css, /^\s*\.check-art\s*$/)).not.toMatch(/transition|animation/);
  });

  it('T-VIS-031: the page shows the drawing as decoration, the reference in a frame with a copy button, then the three actions', async () => {
    const { el } = await openConfirmation();
    expect(el.querySelector('.confirmation > svg.check-art')!.getAttribute('aria-hidden')).toBe('true');
    const frame = el.querySelector('.reference-box')!;
    expect(text(frame.querySelector('.reference'))).toBe('KC-7QX4M2PD');
    expect(text(frame.querySelector('button.copy-reference'))).toBe('Copy reference');
    const actions = Array.from(el.querySelectorAll('.confirmation-actions > *')).map((a) => text(a));
    expect(actions).toEqual(['Add to calendar', 'Print this page', 'Manage this booking']);
    expect(el.querySelector('.confirmation-actions > .btn-primary')!.textContent).toContain('Add to calendar');
  });

  it('T-VIS-031: Copy reference writes the reference to the clipboard and says so in the button', async () => {
    const { el, fixture } = await openConfirmation();
    const written: string[] = [];
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t: string) => (written.push(t), Promise.resolve()) } });
    el.querySelector<HTMLButtonElement>('button.copy-reference')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(written).toEqual(['KC-7QX4M2PD']);
    expect(text(el.querySelector('button.copy-reference'))).toBe('Copied');
  });
});
