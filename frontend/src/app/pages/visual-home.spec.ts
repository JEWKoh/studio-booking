import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER } from 'rxjs';
import { allCss, mediaBlock, mediaBlocks, readSrc, ruleBody } from '../../testing/files';
import { openApp, resetBrowserState } from '../../testing/harness';
import { BookingApi } from '../core/api/booking-api';
import { HomePage } from './home-page';

// Part 9b, batch 9b.5 (F-VIS-02, F-VIS-03): Home as a designed landing page and the shared class card. jsdom has no layout, so the rules are
// read from the style sheet and the markup from the DOM. Nothing here was seen in a browser.
const css = allCss();
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const section = (el: HTMLElement, name: string) => el.querySelector<HTMLElement>(`main section[aria-labelledby="${name}"]`)!;

beforeEach(resetBrowserState);

/** Home alone with a list call that never answers: the helper of the app waits for pending work and cannot show the loading state. */
function mountLoading(): HTMLElement {
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: BookingApi, useValue: { listClasses: () => NEVER } }] });
  const fixture = TestBed.createComponent(HomePage);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('F-VIS-02 Home as a designed landing page', () => {
  it('T-VIS-008: the hero is a clay band with the h1, one line, two links, a hidden still life and a hidden wave', async () => {
    const { el } = await openApp('/');
    const hero = el.querySelector<HTMLElement>('main section.hero')!;
    expect(hero.classList.contains('band-clay')).toBe(true);
    expect(hero.classList.contains('on-clay')).toBe(true);
    expect(text(hero.querySelector('h1'))).toBe('Kiln and Clay Studio');
    expect(hero.querySelectorAll('p.lead').length).toBe(1);
    const links = Array.from(hero.querySelectorAll('.hero-actions a')).map((a) => [text(a), a.getAttribute('href'), a.classList.contains('btn-primary')]);
    expect(links).toEqual([['Book a class', '/book', true], ['See the classes', '/classes', false]]);
    expect(hero.querySelector('svg.hero-art')?.getAttribute('aria-hidden')).toBe('true');
    expect(hero.querySelector('svg.wave')?.getAttribute('aria-hidden')).toBe('true');
    // The still life holds the wheel, a vase, bowls and a mug and takes its colours from the art tokens.
    const art = readSrc('app/pages/home-page.ts');
    for (const token of ['--c-art-1', '--c-art-2', '--c-art-3', '--c-art-4']) expect(art).toContain(`var(${token})`);
    expect(ruleBody(css, /^\s*\.hero-art\s*$/)).toMatch(/aspect-ratio:\s*4\s*\/\s*3/);
    expect(ruleBody(css, /^\s*\.hero h1\s*$/)).toMatch(/font-size:\s*var\(--text-3xl\)/);
    expect(css).toMatch(/--text-3xl:\s*clamp\(/);
    expect(ruleBody(css, /^\s*\.wave\s*$/)).toMatch(/fill:\s*var\(--c-band-sage\)/);
  });

  it('T-VIS-009: How booking works is an ordered list of three numbered steps with an icon each, in the sage band', async () => {
    const { el } = await openApp('/');
    const steps = section(el, 'home-steps');
    expect(steps.classList.contains('band-sage')).toBe(true);
    const items = Array.from(steps.querySelectorAll('ol[role="list"] > li.home-step'));
    expect(items.length).toBe(3);
    for (const li of items) expect(li.querySelector('app-icon svg[aria-hidden="true"]')).not.toBeNull();
    expect(ruleBody(css, /^\s*\.home-step::before\s*$/)).toMatch(/content:\s*counter\(home-step\)/);
  });

  it('T-VIS-010: the classes are six shared cards and the link Browse classes stays', async () => {
    const { el } = await openApp('/');
    await vi.waitFor(() => expect(el.querySelectorAll('main li.class-card[data-tint]').length).toBe(6));
    const link = Array.from(section(el, 'home-classes').querySelectorAll('a')).find((a) => text(a) === 'Browse classes')!;
    expect(link.getAttribute('href')).toBe('/classes');
    expect(new Set(Array.from(el.querySelectorAll('main li.class-card')).map((c) => c.getAttribute('data-tint'))).size).toBe(6);
  });

  it('T-VIS-011: Next available lists the next three sessions with a free seat and a book link each', async () => {
    const { el } = await openApp('/');
    await vi.waitFor(() => expect(el.querySelectorAll('main .next-list .next-item').length).toBe(3));
    const strip = section(el, 'home-next');
    expect(text(strip.querySelector('h2'))).toBe('Next available');
    const titles: string[] = [];
    for (const item of Array.from(strip.querySelectorAll('.next-item'))) {
      const link = item.querySelector('a.btn-primary')!;
      expect(link.getAttribute('href')).toMatch(/^\/book\/time\?class=[a-z0-9-]+&session=\d+&participants=1$/);
      expect(link.getAttribute('aria-label')!.startsWith(text(link))).toBe(true);
      expect(text(item.querySelector('.next-seats'))).toMatch(/^\d+ seats? left$/);
      expect(text(item.querySelector('.next-when'))).not.toBe('');
      titles.push(text(item.querySelector('.next-class')));
    }
    // One entry per class: two classes may start at the same time, so the titles are the distinct part.
    expect(new Set(titles).size).toBe(3);
  });

  it('T-VIS-011: while loading the strip shows three placeholders made of the same part classes', () => {
    const el = mountLoading();
    const strip = el.querySelector('section[aria-labelledby="home-next"]')!;
    expect(strip.getAttribute('aria-busy')).toBe('true');
    const items = Array.from(strip.querySelectorAll('.next-list > li.next-item.skeleton-card'));
    expect(items.length).toBe(3);
    for (const item of items) expect(Array.from(item.children).map((c) => c.className.split(' ')[0])).toEqual(['next-class', 'next-when', 'next-seats', 'next-action']);
    expect(strip.querySelector('.next-list')!.getAttribute('aria-hidden')).toBe('true');
    // The loaded item has the same four parts, so the heights come from the same rules.
    for (const part of ['next-class', 'next-action']) expect(ruleBody(css, new RegExp(`^\\s*\\.${part}\\s*$`)), part).toMatch(/min-block-size:/);
    expect(ruleBody(css, /^\s*\.next-when,\s*\.next-seats\s*$/)).toMatch(/min-block-size:/); // .next-when and .next-seats share one rule
  });

  it('T-VIS-012: the About band has two columns from 48rem and the footer has three', async () => {
    const { el } = await openApp('/');
    const about = section(el, 'home-about');
    expect(about.querySelector('.about-text h2')).not.toBeNull();
    expect(about.querySelectorAll('.about-facts li').length).toBe(3);
    expect(mediaBlocks(css, /min-width:\s*48rem/)).toMatch(/\.home-about\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*3fr\)\s*minmax\(0,\s*2fr\)/);
    expect(el.querySelectorAll('footer .footer-row > .footer-col').length).toBe(3);
    expect(mediaBlocks(css, /min-width:\s*48rem/)).toMatch(/\.footer-row\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1\.5fr\)\s*minmax\(0,\s*1fr\)\s*minmax\(0,\s*1fr\)/);
    expect(ruleBody(css, /^\s*\.site-footer\s*$/)).toMatch(/background:\s*var\(--c-band-clay\)/);
  });

  it('T-VIS-013: Home invents no proof: no testimonial, review, rating, award, logo, staff, photo, address, phone or social text', async () => {
    const { el } = await openApp('/');
    await vi.waitFor(() => expect(el.querySelectorAll('main .next-list .next-item').length).toBe(3));
    const body = text(el.querySelector('main'));
    expect(body).not.toMatch(/testimonial|review(s|ed) by|rated|stars?\b|award|featured in|as seen|trusted by|our (team|instructors?|teachers?)|founder|since \d{4}|\d+\+? (happy|students|customers)/i);
    expect(body).not.toMatch(/\+?\d[\d\s().-]{7,}\d/);
    expect(body).not.toMatch(/instagram|facebook|twitter|tiktok|youtube/i);
    expect(el.querySelectorAll('main img, main blockquote, main a[href^="http"], main a[href^="tel:"]').length).toBe(0);
    expect(readSrc('app/pages/home-page.ts')).not.toMatch(/<img|url\(|https?:\/\/|@font-face/i);
  });
});

describe('F-VIS-03 the shared class card', () => {
  it('T-VIS-014: a Home card has the tint, the drawing, the level pill, two chips and one link; a Classes card adds the summary and the next session', async () => {
    const { el } = await openApp('/');
    await vi.waitFor(() => expect(el.querySelectorAll('main li.class-card').length).toBe(6));
    for (const card of Array.from(el.querySelectorAll('main li.class-card'))) {
      expect(card.getAttribute('data-tint')).toMatch(/^(wheel|bowl|glaze|kids|mug|vase)$/);
      expect(card.querySelector('.class-picture-slot app-class-picture svg')).not.toBeNull();
      const facts = Array.from(card.querySelectorAll('.facts > li'));
      expect(facts.length).toBe(3);
      expect(facts[0].classList.contains('pill')).toBe(true);
      expect(text(facts[1])).toMatch(/^\d+ minutes$/);
      expect(text(facts[2])).toMatch(/^SGD \d+\.\d\d per person$/);
    }
    for (const tint of ['wheel', 'bowl', 'glaze', 'kids', 'mug', 'vase']) {
      expect(ruleBody(css, new RegExp(`^\\s*\\[data-tint="${tint}"\\]\\s*$`))).toContain(`--tint-deep: var(--c-deep-${tint})`);
    }
  });

  it('T-VIS-015: a card holds exactly one focusable element and is not a link', async () => {
    const { el } = await openApp('/');
    await vi.waitFor(() => expect(el.querySelectorAll('main li.class-card').length).toBe(6));
    for (const card of Array.from(el.querySelectorAll('main li.class-card'))) {
      expect(card.closest('a')).toBeNull();
      expect(card.querySelectorAll('a[href], button, input, select, textarea, [tabindex]').length).toBe(1);
    }
  });

  it('T-VIS-016: the lift is a translateY inside the hover and focus rules, never under reduced motion, and moves no neighbour', () => {
    const lift = mediaBlocks(css, /prefers-reduced-motion:\s*no-preference/);
    expect(lift).toMatch(/\.class-card:hover\s*\{[^}]*transform:\s*translateY\(-4px\)/);
    expect(lift).toMatch(/\.class-card:focus-within\s*\{[^}]*transform:\s*translateY\(-4px\)/);
    expect(mediaBlocks(css, /hover:\s*hover/)).toContain('.class-card:hover');
    const card = ruleBody(css, /^\s*\.class-card\s*$/);
    expect(card).toMatch(/transition:\s*transform var\(--dur-fast\) var\(--ease\), border-color var\(--dur-fast\) var\(--ease\)/);
    // The border is 2 px in every state, so the colour change cannot move anything.
    expect(card).toMatch(/border:\s*2px solid transparent/);
    expect(ruleBody(css, /\.class-card:focus-within/)).not.toMatch(/margin|padding|width|height|inset|top|left/);
    expect(mediaBlock(css, /prefers-reduced-motion:\s*reduce/)).toMatch(/transition-duration:\s*0\.01ms/);
  });

  it('T-VIS-017: the grid is one column, two from 40rem and three from 64rem', () => {
    expect(ruleBody(css, /^\s*\.class-grid\s*$/)).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)/);
    expect(mediaBlocks(css, /min-width:\s*40rem/)).toMatch(/\.class-grid\s*\{[^}]*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
    expect(mediaBlocks(css, /min-width:\s*64rem/)).toMatch(/\.class-grid\s*\{[^}]*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  });
});
