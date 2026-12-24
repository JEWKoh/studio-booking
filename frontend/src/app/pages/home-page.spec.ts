import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER, throwError } from 'rxjs';
import { openApp, resetBrowserState } from '../../testing/harness';
import { allCss, mediaBlock, readSrc, ruleBody } from '../../testing/files';
import { BookingApi } from '../core/api/booking-api';
import { HomePage } from './home-page';

beforeEach(resetBrowserState);

/** Home alone, with a list call that never answers: the app test helper waits for pending work, so it cannot show a loading state. */
function mountLoading(api: Partial<BookingApi>): HTMLElement {
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: BookingApi, useValue: api }] });
  const fixture = TestBed.createComponent(HomePage);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

const main = (el: HTMLElement) => el.querySelector('main')!;
const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
const section = (el: HTMLElement, name: string) => el.querySelector<HTMLElement>(`main section[aria-labelledby="${name}"]`)!;

describe('F-UX-02 Home as a landing page', () => {
  it('T-UX-020: the hero has one h1 with the studio name, one sentence and one primary link Book a class', async () => {
    const { el } = await openApp('/');
    expect(el.querySelectorAll('h1').length).toBe(1);
    const hero = el.querySelector<HTMLElement>('main .hero')!;
    expect(hero.querySelector('h1')?.textContent).toBe('Kiln and Clay Studio');
    expect(hero.querySelectorAll('p').length).toBe(1);
    expect(hero.querySelector('p')!.textContent!.match(/[.!?](\s|$)/g)?.length).toBe(1);
    const primary = Array.from(hero.querySelectorAll('a.btn-primary'));
    expect(primary.map((a) => a.textContent?.trim())).toEqual(['Book a class']);
    expect(primary[0].getAttribute('href')).toBe('/book');
    expect(hero.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  });

  it('T-UX-020: the link Browse classes to the Classes page stays in the classes section', async () => {
    const { el } = await openApp('/');
    const link = Array.from(section(el, 'home-classes').querySelectorAll('a')).find((a) => a.textContent?.trim() === 'Browse classes')!;
    expect(link.getAttribute('href')).toBe('/classes');
  });

  it('T-UX-020: heading order is h1, then h2 sections, then h3 card titles', async () => {
    const { el } = await openApp('/');
    await vi.waitFor(() => expect(el.querySelectorAll('main .class-card').length).toBe(6));
    const levels = Array.from(main(el).querySelectorAll('h1, h2, h3, h4')).map((h) => h.tagName);
    expect(levels[0]).toBe('H1');
    expect(levels.filter((l) => l === 'H1').length).toBe(1);
    expect(levels.filter((l) => l === 'H2').length).toBe(4); // steps, classes, next available, about (Part 9b)
    expect(levels.filter((l) => l === 'H3').length).toBe(6);
    expect(levels).not.toContain('H4');
  });

  it('T-UX-021: How booking works shows three ordered steps in the order of the flow', async () => {
    const { el } = await openApp('/');
    const steps = section(el, 'home-steps');
    expect(steps.querySelector('h2')?.textContent).toBe('How booking works');
    const items = Array.from(steps.querySelectorAll('ol > li')).map((li) => li.textContent!.trim());
    expect(items.length).toBe(3);
    expect(items[0]).toMatch(/choose a class and a time/i);
    expect(items[1]).toMatch(/name and e-mail/i);
    expect(items[2]).toMatch(/review/i);
    expect(items[2]).toMatch(/confirm/i);
  });

  it('T-UX-022: the six classes are compact cards, each with one View and book action to its page and no second link (D-100)', async () => {
    const { el } = await openApp('/');
    await vi.waitFor(() => expect(el.querySelectorAll('main .class-card').length).toBe(6));
    for (const card of Array.from(el.querySelectorAll('main .class-card'))) {
      expect(card.querySelector('h3 a')).toBeNull();
      expect(card.querySelector('app-class-picture svg')).not.toBeNull();
      const links = Array.from(card.querySelectorAll('a'));
      expect(links.length).toBe(1);
      expect(links[0].classList.contains('btn-primary')).toBe(true);
      expect(links[0].textContent?.trim()).toBe('View and book');
      expect(links[0].getAttribute('href')).toMatch(/^\/classes\/[a-z0-9-]+$/);
      expect(links[0].getAttribute('aria-label')).toBe(`View and book ${card.querySelector('h3')!.textContent!.trim()}`);
    }
  });

  it('T-UX-022: while loading, the section shows as many placeholder cards as loaded cards, with the same parts and aria-busy', async () => {
    const el = mountLoading({ listClasses: () => NEVER });
    const classes = el.querySelector<HTMLElement>('section[aria-labelledby="home-classes"]')!;
    expect(classes.getAttribute('aria-busy')).toBe('true');
    const placeholders = classes.querySelectorAll('.class-card.skeleton-card');
    expect(placeholders.length).toBe(6);
    for (const card of Array.from(placeholders)) {
      expect(card.querySelector('.class-picture-slot')).not.toBeNull();
      expect(card.querySelector('.card-title-slot')).not.toBeNull();
      expect(card.querySelector('.card-facts-slot')).not.toBeNull();
      expect(card.querySelector('.card-action-slot')).not.toBeNull();
    }
    expect(classes.querySelector('ul')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('T-UX-022: loaded and placeholder cards take their heights from the same rules, in rem and not in px', () => {
    const css = allCss();
    const cardParts = ['.card-title-slot', '.card-facts-slot', '.card-action-slot'];
    for (const part of cardParts) {
      const body = ruleBody(css, new RegExp(`${part.replace('.', '\\.')}(?![-\\w])`));
      expect(body, part).toMatch(/min-block-size:\s*[\d.]+(rem|em)|min-block-size:\s*calc\(|min-block-size:\s*var\(--target-min\)/);
      expect(body, part).not.toMatch(/\d\s*px/);
    }
    const slot = ruleBody(css, /^\s*\.class-picture-slot\s*$/);
    expect(slot).toMatch(/aspect-ratio:\s*3\s*\/\s*2/);
    expect(readSrc('app/features/classes/class-card.ts')).toContain('card-title-slot');
    expect(readSrc('app/features/classes/class-card.ts')).toContain('card-facts-slot');
  });

  it('T-UX-022: a failed list shows the message and a Retry button that loads the classes again', async () => {
    let calls = 0;
    const real = { listClasses: () => (++calls === 1 ? throwError(() => new Error('down')) : NEVER) };
    const { el, fixture } = await openApp('/', [{ provide: BookingApi, useValue: real }]);
    const classes = section(el, 'home-classes');
    await vi.waitFor(() => expect(classes.querySelector('button')?.textContent?.trim()).toBe('Retry'));
    expect(classes.getAttribute('aria-busy')).toBe('false');
    expect(classes.querySelectorAll('.class-card').length).toBe(0);
    classes.querySelector<HTMLButtonElement>('button')!.click();
    fixture.detectChanges();
    expect(calls).toBe(2);
    expect(classes.getAttribute('aria-busy')).toBe('true');
  });

  it('T-UX-022: the short about is at most two sentences and 60 words and links to About', async () => {
    const { el } = await openApp('/');
    const about = section(el, 'home-about');
    expect(about.querySelector('h2')?.textContent).toBe('About the studio');
    const text = Array.from(about.querySelectorAll('p')).map((p) => p.textContent!).join(' ');
    expect(words(text)).toBeLessThanOrEqual(60);
    expect(text.match(/[.!?](\s|$)/g)!.length).toBeLessThanOrEqual(2);
    expect(text).toContain('Singapore time');
    expect(about.querySelector('a')?.getAttribute('href')).toBe('/about');
  });

  it('T-UX-023: Home shows no testimonial, rating, award, staff, address, phone or social account', async () => {
    const { el } = await openApp('/');
    await vi.waitFor(() => expect(el.querySelectorAll('main .class-card').length).toBe(6));
    const text = main(el).textContent!;
    expect(text).not.toMatch(/testimonial|review(s|ed) by|rated|stars?\b|award|featured in|our (team|instructors?|teachers?)|founder|since \d{4}/i);
    expect(text).not.toMatch(/\+?\d[\d\s().-]{7,}\d/);
    expect(text).not.toMatch(/\b\d{1,5}\s+[A-Z][a-z]+(\s+[A-Z][a-z]+)?\s+(Street|St\.|Road|Rd\.|Avenue|Ave\.|Lane|Drive)\b/);
    expect(text).not.toMatch(/instagram|facebook|twitter|tiktok|youtube|@[a-z0-9_]+\b(?!\.)/i);
    expect(main(el).querySelectorAll('a[href^="http"], a[href^="tel:"], img, blockquote').length).toBe(0);
  });

  it('T-UX-024: Home uses only inline drawings: no image element, no url(), no external address and no colour value in the template', () => {
    const source = readSrc('app/pages/home-page.ts');
    expect(source).not.toMatch(/<img|<picture|<video|@font-face|url\(|https?:\/\//i);
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/);
    expect(source).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(source).toContain('currentColor');
  });

  it('T-UX-024: the Home rules take colours from tokens, never animate and are covered by the forced-colours block', () => {
    const css = allCss();
    for (const sel of ['.hero', '.home-step', '.home-about']) {
      const body = ruleBody(css, new RegExp(`^\\s*${sel.replace('.', '\\.')}\\s*$`));
      expect(body, sel).toMatch(/\w/);
      expect(body, sel).not.toMatch(/animation|transition/);
      expect(body, sel).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/);
    }
    const forced = mediaBlock(css, /forced-colors:\s*active/);
    for (const sel of ['.hero', '.home-step', '.home-about', '.class-card']) expect(forced, sel).toContain(sel);
    const art = ruleBody(css, /\.hero-art(?![-\w])/);
    expect(art).toMatch(/color:\s*var\(--c-/);
    expect(art).toMatch(/max-inline-size/);
  });

  it('T-UX-024: the Home grid and text can shrink at 320 px (min-width 0, wrapping)', () => {
    const css = allCss();
    expect(ruleBody(css, /\.home-grid > \*|\.class-grid > \*/)).toMatch(/min-inline-size:\s*0|min-width:\s*0/);
    expect(ruleBody(css, /^\s*\.hero\s*$/)).toMatch(/overflow-wrap|min-inline-size:\s*0|min-width:\s*0/);
  });

  it('T-UX-023: the Home page does not call anything but the class list', () => {
    const calls: string[] = [];
    const api = { listClasses: (p?: unknown) => (calls.push(JSON.stringify(p ?? {})), NEVER) };
    mountLoading(api);
    expect(calls).toEqual([JSON.stringify({ page_size: '6' })]);
  });
});
