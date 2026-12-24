import { ApplicationRef, Component, ErrorHandler } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Location, ViewportScroller } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { openApp, resetBrowserState, seedDraft } from '../testing/harness';
import { App } from './app';
import { appConfig } from './app.config';
import { LiveRegionService } from './core/live-region.service';
import { SITE_NAME } from './core/route-announcer';
import { readSrc } from '../testing/files';

const PAGES = ['/', '/classes', '/about', '/no-such-page'];

@Component({ selector: 'app-thrower', template: '<h1>Boom</h1>{{ explode() }}' })
class Thrower {
  explode(): string {
    throw new Error('secret internal detail');
  }
}

beforeEach(resetBrowserState);

describe('F-SHELL-01 banner, landmarks and footer', () => {
  it.each(PAGES)('T-SHELL-001: the header has no banner and no demo wording on %s', async (url: string) => {
    const { el } = await openApp(url);
    expect(el.querySelector('header')?.textContent).not.toMatch(/demo|fictional|no real (bookings|payments)/i);
  });

  it.each(PAGES)('T-UX-016: the shell has no strip or banner before the header row on %s', async (url: string) => {
    const { el } = await openApp(url);
    expect(el.querySelectorAll('.demo-strip, .demo-mode-strip').length).toBe(0);
    expect(el.querySelector('header')?.firstElementChild?.classList.contains('header-row')).toBe(true);
  });

  it.each(PAGES)('T-SHELL-002: landmarks are present and unique on %s', async (url: string) => {
    const { el } = await openApp(url);
    expect(el.querySelectorAll('header').length).toBe(1);
    expect(el.querySelectorAll('main').length).toBe(1);
    expect(el.querySelectorAll('footer').length).toBe(1);
    const labels = Array.from(el.querySelectorAll('nav')).map((n) => n.getAttribute('aria-label'));
    expect(labels.every((l) => !!l)).toBe(true);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels).toContain('Main');
  });

  it('T-SHELL-003: help and contact are in the same place on two pages', async () => {
    const home = await openApp('/');
    const homeFooter = home.el.querySelector('footer')!;
    const homeOrder = Array.from(home.el.querySelectorAll('header, main, footer')).map((e) => e.tagName);
    expect(homeFooter.textContent).toContain('Need help? Email hello@example.com');
    const homeHelpIndex = Array.from(homeFooter.querySelectorAll('a')).findIndex((a) => a.getAttribute('href') === 'mailto:hello@example.com');
    expect(homeHelpIndex).toBeGreaterThanOrEqual(0);
    TestBed.resetTestingModule();
    const about = await openApp('/about');
    const aboutFooter = about.el.querySelector('footer')!;
    expect(Array.from(about.el.querySelectorAll('header, main, footer')).map((e) => e.tagName)).toEqual(homeOrder);
    expect(Array.from(aboutFooter.querySelectorAll('a')).findIndex((a) => a.getAttribute('href') === 'mailto:hello@example.com')).toBe(homeHelpIndex);
    expect(aboutFooter.textContent).toBe(homeFooter.textContent);
    const hrefs = (f: Element) => Array.from(f.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs(aboutFooter)).toEqual(hrefs(homeFooter));
  });

  it.each(PAGES)('T-UX-017: the header has the brand, the main navigation, the theme control and one primary action on %s', async (url: string) => {
    const { el } = await openApp(url);
    const header = el.querySelector('header')!;
    const brand = header.querySelector('a.brand')!;
    expect(brand.textContent?.trim()).toBe('Kiln and Clay Studio');
    expect(brand.getAttribute('href')).toBe('/');
    expect(header.querySelectorAll('nav[aria-label="Main"]').length).toBe(1);
    // Part 9b (D-98): one theme button, not a radio group; the primary link sits beside the list so that it stays on the bar below 64rem.
    expect(header.querySelector('app-theme-control button.theme-button')).not.toBeNull();
    expect(header.querySelector('app-theme-control fieldset')).toBeNull();
    const primary = Array.from(header.querySelectorAll('.btn-primary'));
    expect(primary.map((a) => a.textContent?.trim())).toEqual(['Book a class']);
    expect(primary[0].getAttribute('href')).toBe('/book');
    const plain = Array.from(header.querySelectorAll('nav[aria-label="Main"] a')).map((a) => a.textContent?.trim());
    expect(plain).toEqual(['Classes', 'About', 'Manage a booking']);
  });

  it('T-UX-017: the site name is the brand in the header, in the page titles and in both index files', () => {
    expect(SITE_NAME).toBe('Kiln and Clay Studio');
    for (const file of ['index.html', 'index.demo.html']) expect(readSrc(file)).toContain('<title>Kiln and Clay Studio</title>');
  });

  it('T-UX-017: the header reads brand, navigation, primary link, theme button, menu button, so the tab order follows the row', async () => {
    const { el } = await openApp('/');
    const order = Array.from(el.querySelector('.header-row')!.children).map((c) => (c.tagName === 'NAV' ? 'nav' : c.tagName === 'APP-THEME-CONTROL' ? 'theme' : c.classList.contains('nav-cta') ? 'cta' : c.classList.contains('menu-button') ? 'menu' : 'brand'));
    expect(order).toEqual(['brand', 'nav', 'cta', 'theme', 'menu']);
  });

  it.each(PAGES)('T-UX-018: the footer has a Footer navigation with About, Accessibility, Privacy and Manage a booking, the studio name and the contact line on %s', async (url: string) => {
    const { el } = await openApp(url);
    const footer = el.querySelector('footer')!;
    const nav = footer.querySelector('nav[aria-label="Footer"]')!;
    const links = Array.from(nav.querySelectorAll('a')).map((a) => [a.textContent?.trim(), a.getAttribute('href')]);
    expect(links).toEqual([['About', '/about'], ['Accessibility', '/accessibility'], ['Privacy', '/privacy'], ['Manage a booking', '/manage']]);
    expect(footer.querySelector('.footer-name')?.textContent?.trim()).toBe('Kiln and Clay Studio');
    expect(footer.textContent).toContain('Need help? Email hello@example.com');
    expect(footer.querySelector('a[href="mailto:hello@example.com"]')).not.toBeNull();
  });

  it('T-SHELL-001: the main navigation lists its destinations, the brand goes Home, and the current page is marked', async () => {
    const { el } = await openApp('/about');
    const links = Array.from(el.querySelectorAll('nav[aria-label="Main"] a'));
    expect(links.map((a) => a.textContent?.trim())).toEqual(['Classes', 'About', 'Manage a booking']);
    expect(el.querySelector('header a.brand')?.getAttribute('href')).toBe('/');
    const current = links.filter((a) => a.getAttribute('aria-current') === 'page');
    expect(current.map((a) => a.textContent?.trim())).toEqual(['About']);
  });
});

describe('F-SHELL-02 stepper', () => {
  it('T-SHELL-004: the stepper marks the current step', async () => {
    seedDraft(); // step 2 opens only with a choice (F-BOOK-06)
    const { el } = await openApp('/book/details');
    expect(el.querySelector('.stepper-summary')?.textContent?.trim()).toBe('Step 2 of 4: Your details');
    const current = el.querySelectorAll('[aria-current="step"]');
    expect(current.length).toBe(1);
    expect(current[0].textContent).toContain('Your details');
    expect(el.querySelector('ol.stepper')).not.toBeNull();
  });

  it('T-SHELL-005: steps use text for state', async () => {
    const { el } = await openApp('/book/time');
    const items = Array.from(el.querySelectorAll('ol.stepper li'));
    expect(items.length).toBe(4);
    for (const i of [1, 2, 3]) expect(items[i].textContent).toContain('not reached');
    expect(items[0].textContent).toContain('current');
    expect(items[1].querySelector('a')).toBeNull();
  });

  it('T-SHELL-005: done steps say done and link back', async () => {
    seedDraft(); // step 3 opens only with a choice and details (F-BOOK-06)
    const { el } = await openApp('/book/review');
    const items = Array.from(el.querySelectorAll('ol.stepper li'));
    expect(items[0].textContent).toContain('done');
    expect(items[0].querySelector('a')?.getAttribute('href')).toBe('/book/time');
    expect(items[3].textContent).toContain('not reached');
  });
});

describe('F-SHELL-03 not found and error pages', () => {
  it('T-SHELL-006: an unknown route shows the 404 page with a way back', async () => {
    const { el } = await openApp('/no-such-page');
    expect(el.querySelector('h1')?.textContent).toBe('We could not find that page');
    expect(document.title).toContain('404');
    const links = Array.from(el.querySelectorAll('main a')).map((a) => [a.textContent?.trim(), a.getAttribute('href')]);
    expect(links).toEqual([['Back to Home', '/'], ['Browse classes', '/classes']]);
  });

  it('T-SHELL-007: a component that throws gives a plain message and no stack trace', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { el, router, fixture } = await openApp('/');
    router.resetConfig([{ path: 'boom', component: Thrower }, ...router.config]);
    await router.navigateByUrl('/boom').catch(() => undefined);
    await vi.waitFor(() => expect(el.querySelector('h1')?.textContent).toBe('Something went wrong'));
    const text = el.textContent ?? '';
    expect(el.querySelector('h1')?.textContent).toBe('Something went wrong');
    expect(text).not.toContain('secret internal detail');
    expect(text).not.toMatch(/\bat \S+ \(|\.ts:\d+|Error:/);
    expect(el.querySelector('main a[href="/"]')?.textContent).toContain('Go to the home page');
  });

  it.each(['/no-such-page', '/error'])('T-SHELL-008: %s is noindex', async (url: string) => {
    const { router, fixture } = await openApp(url);
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
    await router.navigateByUrl('/');
    await fixture.whenStable();
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });
});

describe('F-SHELL-04 route announcements, focus and scroll', () => {
  it('T-SHELL-009: focus moves to the h1 after a route change', async () => {
    const { router, fixture, el } = await openApp('/');
    await router.navigateByUrl('/classes');
    await fixture.whenStable();
    expect(document.activeElement).toBe(el.querySelector('h1'));
    expect(document.activeElement?.textContent).toBe('Classes');
  });

  it('T-SHELL-015: with the focus on the body after a navigation the h1 gets the focus', async () => {
    const { router, fixture, el } = await openApp('/');
    (document.activeElement as HTMLElement | null)?.blur();
    expect(document.activeElement).toBe(document.body);
    await router.navigateByUrl('/about');
    await fixture.whenStable();
    expect(document.activeElement).toBe(el.querySelector('main h1'));
  });

  it('T-SHELL-016: the clicked link had the focus and is removed: the h1 gets the focus', async () => {
    const { router, fixture, el } = await openApp('/');
    const link = el.querySelector<HTMLElement>('main a[href]')!;
    link.focus();
    expect(document.activeElement).toBe(link);
    await router.navigateByUrl('/about');
    await fixture.whenStable();
    expect(el.contains(link)).toBe(false);
    expect(document.activeElement).toBe(el.querySelector('main h1'));
  });

  /** Moves the focus to a new control inside main right after NavigationEnd, before the render callback of the announcer. */
  async function takenBefore(tag: 'input' | 'button') {
    const { router, fixture, el } = await openApp('/');
    const control = document.createElement(tag);
    if (tag === 'button') control.textContent = 'Typing here';
    router.events.subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      el.querySelector('main')!.append(control);
      control.focus();
    });
    await router.navigateByUrl('/about');
    await fixture.whenStable();
    return { control, el };
  }

  it('T-SHELL-017: an input that took the focus before the render keeps it, and the title is announced', async () => {
    const { control, el } = await takenBefore('input');
    expect(document.activeElement).toBe(control);
    const region = el.querySelector('[aria-live="polite"]')!;
    await vi.waitFor(() => expect(region.textContent).toBe('About'));
  });

  it('T-SHELL-018: a button that took the focus before the render keeps it, and the title is announced', async () => {
    const { control, el } = await takenBefore('button');
    expect(document.activeElement).toBe(control);
    const region = el.querySelector('[aria-live="polite"]')!;
    await vi.waitFor(() => expect(region.textContent).toBe('About'));
  });

  it('T-SHELL-019: the element that had the focus at the end of the navigation still has it: the h1 gets the focus', async () => {
    const { router, fixture, el } = await openApp('/');
    const link = el.querySelector<HTMLElement>('header a[href="/about"]')!;
    link.focus();
    await router.navigateByUrl('/about');
    await fixture.whenStable();
    expect(el.contains(link)).toBe(true);
    expect(document.activeElement).toBe(el.querySelector('main h1'));
  });

  it('T-SHELL-020: a change of the query string only moves no focus', async () => {
    const { router, fixture, el } = await openApp('/classes');
    const box = el.querySelector<HTMLElement>('main input')!;
    box.focus();
    await router.navigateByUrl('/classes?q=wheel');
    await fixture.whenStable();
    expect(document.activeElement).toBe(box);
  });

  it('T-SHELL-023: the focus tests of F-SHELL-04 are kept as they were', () => {
    const spec = readSrc('app/shell.spec.ts');
    expect(spec).toContain("expect(document.activeElement?.textContent).toBe('Classes');");
    expect(readSrc('app/a11y.spec.ts')).toContain("expect(document.activeElement).toBe(el.querySelector('main#main'));");
  });

  it('T-SHELL-010: the title is announced once and set on the document', async () => {
    const { el } = await openApp('/about');
    const region = el.querySelector('[aria-live="polite"]')!;
    await vi.waitFor(() => expect(region.textContent).toBe('About'));
    expect(document.title).toBe('About | Kiln and Clay Studio');
    expect((region.textContent!.match(/About/g) ?? []).length).toBe(1);
  });

  it('T-SHELL-011: scroll restoration is on and Back restores the earlier position', async () => {
    // Bootstrapped like the real page, so the router listens to Back and the scroller starts.
    TestBed.configureTestingModule({ providers: [...appConfig.providers], rethrowApplicationErrors: false });
    const host = document.createElement('app-root');
    document.body.appendChild(host);
    TestBed.inject(ApplicationRef).bootstrap(App, host);
    const router = TestBed.inject(Router);
    const scroller = TestBed.inject(ViewportScroller);
    const scrollTo = vi.spyOn(scroller, 'scrollToPosition').mockImplementation(() => undefined);
    await router.navigateByUrl('/classes');
    vi.spyOn(scroller, 'getScrollPosition').mockReturnValue([0, 480]);
    await router.navigateByUrl('/about');
    scrollTo.mockClear();
    TestBed.inject(Location).back();
    await vi.waitFor(() => expect(router.url).toBe('/classes'));
    await vi.waitFor(() => expect(scrollTo).toHaveBeenCalledWith([0, 480], { behavior: 'instant' }));
    host.remove();
  });
});

describe('F-SHELL-05 one polite live region', () => {
  it.each(PAGES)('T-SHELL-012: exactly one aria-live polite element on %s', async (url: string) => {
    const { el } = await openApp(url);
    expect(el.querySelectorAll('[aria-live]').length).toBe(1);
    expect(el.querySelectorAll('[aria-live="polite"]').length).toBe(1);
  });

  it('T-SHELL-013: a message is announced', async () => {
    const { el } = await openApp('/');
    TestBed.inject(LiveRegionService).announce('3 classes found');
    const region = el.querySelector('[aria-live="polite"]')!;
    await vi.waitFor(() => expect(region.textContent).toBe('3 classes found'));
  });

  it('T-SHELL-014: a repeated message is cleared and set again', async () => {
    const { el, fixture } = await openApp('/');
    const live = TestBed.inject(LiveRegionService);
    const region = el.querySelector('[aria-live="polite"]')!;
    live.announce('Saved');
    await vi.waitFor(() => expect(region.textContent).toBe('Saved'));
    live.announce('Saved');
    fixture.detectChanges();
    expect(region.textContent).toBe('');
    await vi.waitFor(() => expect(region.textContent).toBe('Saved'));
  });
});

describe('Global error handler hooks', () => {
  it('T-SHELL-007: the application error handler is the project handler', async () => {
    await openApp('/');
    expect(TestBed.inject(ErrorHandler).constructor.name).toBe('GlobalErrorHandler');
  });
});
