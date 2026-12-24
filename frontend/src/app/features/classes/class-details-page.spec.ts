import { TestBed } from '@angular/core/testing';
import { Observable } from 'rxjs';
import { openApp, resetBrowserState } from '../../../testing/harness';
import { BookingApi } from '../../core/api/booking-api';
import { DEMO_SEED } from '../../core/api/demo-seed';
import { DemoBookingApi } from '../../core/api/demo-booking-api';
import { ClassDetail } from '../../core/api/generated';
import { SITE_URL } from '../../core/seo';
import { PICTURE_ALT } from './class-picture';

class SpyApi extends DemoBookingApi {
  asked: string[] = [];
  override getClass(slug: string): Observable<ClassDetail> {
    this.asked.push(slug);
    return super.getClass(slug);
  }
}
const provide = [{ provide: BookingApi, useClass: SpyApi }];
const wheel = DEMO_SEED.classes[0];
const settle = async (fixture: { detectChanges(): void; whenStable(): Promise<unknown> }) => {
  for (let i = 0; i < 4; i++) {
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
  }
};

beforeEach(resetBrowserState);

describe('F-CLS-01 class details', () => {
  it('T-CLS-001: the details are shown with the sessions and seats left', async () => {
    const { el } = await openApp('/classes/wheel-throwing-basics', provide);
    expect(el.querySelector('main h1')?.textContent?.trim()).toBe(wheel.title);
    const text = el.querySelector('main')!.textContent!;
    for (const fact of [wheel.summary, wheel.description, wheel.included, wheel.what_to_bring, wheel.accessibility_notes, wheel.cancellation_policy]) expect(text).toContain(fact);
    expect(text).toContain('SGD 85.00 per person');
    expect(text).toContain('Beginner');
    expect(text).toContain('120 minutes');
    expect(text).toContain('Minimum age: 16');
    expect(text).toContain('Up to 4 people in a group');
    const sessions = Array.from(el.querySelectorAll('[data-testid="sessions"] li'));
    expect(sessions.length).toBeGreaterThan(2);
    expect(sessions.every((s) => /\d{1,2}:\d{2}/.test(s.textContent!) && /(seats? left|Sold out)/.test(s.textContent!))).toBe(true);
    const crumbs = el.querySelector('nav[aria-label="Breadcrumb"]')!;
    expect(crumbs.querySelector('a')?.getAttribute('href')).toBe('/classes');
    expect(crumbs.textContent).toContain(wheel.title);
  });

  it('T-CLS-001: a sold out session says so in text', async () => {
    const { el } = await openApp('/classes/wheel-throwing-basics', provide);
    expect(el.querySelector('[data-testid="sessions"]')!.textContent).toContain('Sold out');
  });

  it('T-CLS-002: Book this class opens step 1 with the class chosen', async () => {
    const { el, fixture, router } = await openApp('/classes/wheel-throwing-basics', provide);
    const link = Array.from(el.querySelectorAll('a')).find((a) => a.textContent?.trim() === 'Book this class')!;
    expect(link.getAttribute('href')).toBe('/book/time?class=wheel-throwing-basics');
    link.click();
    await settle(fixture);
    expect(router.url).toBe('/book/time?class=wheel-throwing-basics');
  });

  it('T-CLS-003: the page sets its own title, description and canonical URL', async () => {
    await openApp('/classes/wheel-throwing-basics', provide);
    expect(document.title).toBe(`${wheel.title} | Kiln and Clay Studio`);
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(wheel.summary);
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${SITE_URL}classes/wheel-throwing-basics/`);
  });

  it('T-CLS-004: the picture has alternative text that describes the drawing', async () => {
    const { el } = await openApp('/classes/wheel-throwing-basics', provide);
    const picture = el.querySelector('main svg[role="img"]')!;
    expect(picture.getAttribute('aria-label')).toBe(PICTURE_ALT.wheel);
  });
});

describe('F-CLS-02 unknown slug', () => {
  it('T-CLS-005: an unknown slug shows the 404 page with a link to the Classes page', async () => {
    const { el } = await openApp('/classes/no-such-class', provide);
    expect(el.querySelector('main h1')?.textContent).toBe('We could not find that page');
    expect(Array.from(el.querySelectorAll('main a')).some((a) => a.getAttribute('href') === '/classes')).toBe(true);
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
    expect(document.title).toBe('404 Page not found | Kiln and Clay Studio');
  });

  it('T-CLS-005: a failure that is not a missing class shows a message with Retry, not the 404 page', async () => {
    class FailingApi extends DemoBookingApi {
      override getClass(): Observable<ClassDetail> {
        return new Observable((s) => s.error(new (class extends Error { code = 'E_NETWORK'; })()));
      }
    }
    const { el } = await openApp('/classes/wheel-throwing-basics', [{ provide: BookingApi, useClass: FailingApi }]);
    expect(el.querySelector('main h1')?.textContent).not.toBe('We could not find that page');
    expect(Array.from(el.querySelectorAll('main button')).some((b) => b.textContent?.trim() === 'Retry')).toBe(true);
  });
});

describe('NF-SEC-12 route parameters', () => {
  it.each(['A%20B', '%3Cscript%3E', 'UPPER', '-lead', 'a--b', 'x'.repeat(61), '..%2Fetc'])('T-SEC-039: the slug %s is not used and is not sent to the API', async (slug: string) => {
    const { el } = await openApp(`/classes/${slug}`, provide);
    expect((TestBed.inject(BookingApi) as SpyApi).asked).toEqual([]);
    expect(el.querySelector('main h1')?.textContent).toBe('We could not find that page');
    expect(el.textContent).not.toContain('script');
  });

  it('T-SEC-039: a good slug is sent to the API', async () => {
    await openApp('/classes/glaze-and-finish', provide);
    expect((TestBed.inject(BookingApi) as SpyApi).asked).toEqual(['glaze-and-finish']);
  });
});
