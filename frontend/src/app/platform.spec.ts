import { TestBed } from '@angular/core/testing';
import { ErrorHandler } from '@angular/core';
import { openApp, resetBrowserState } from '../testing/harness';
import { allCss, exists, listSrc, readSrc } from '../testing/files';

beforeEach(resetBrowserState);

describe('NF-FE-01 global error handler', () => {
  it('T-FE-001: the error handler shows the error page and keeps the details out of the page', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { el, fixture } = await openApp('/classes');
    TestBed.inject(ErrorHandler).handleError(new Error('db password is hunter2'));
    await fixture.whenStable();
    expect(el.querySelector('h1')?.textContent).toBe('Something went wrong');
    expect(el.textContent).not.toContain('hunter2');
    expect(el.querySelector('header')).not.toBeNull();
    expect(log).toHaveBeenCalled();
  });

  it('T-FE-001: leaving the error page clears it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { el, fixture, router } = await openApp('/classes');
    TestBed.inject(ErrorHandler).handleError(new Error('x'));
    await fixture.whenStable();
    await router.navigateByUrl('/about');
    await fixture.whenStable();
    expect(el.querySelector('h1')?.textContent).toBe('About');
  });
});

describe('NF-FE-08 browserslist', () => {
  it('T-FE-015: .browserslistrc is the query Angular uses for its supported browsers', () => {
    const angular = readAngularBaseline();
    const rc = readSrc('../.browserslistrc').split('\n').filter((l) => l.trim() && !l.startsWith('#'));
    expect(rc).toEqual([`baseline widely available on ${angular}`]);
  });
});

function readAngularBaseline(): string {
  const text = readSrc('../node_modules/@angular/build/src/utils/supported-browsers.js');
  const m = /BASELINE_DATE = '(\d{4}-\d{2}-\d{2})'/.exec(text);
  if (!m) throw new Error('Angular baseline date not found');
  return m[1];
}

describe('NF-PERF-03 and NF-SEC-19 no fonts and no third party', () => {
  const sources = listSrc().filter((f) => /\.(css|html|ts|svg|js)$/.test(f) && !f.endsWith('.spec.ts') && !f.startsWith('testing'));

  it('T-PERF-005: no web font file, no @font-face and no font link', () => {
    expect(listSrc('..' + '/public').concat(listSrc()).filter((f) => /\.(woff2?|ttf|otf|eot)$/i.test(f))).toEqual([]);
    expect(allCss()).not.toMatch(/@font-face|url\(/i);
    expect(readSrc('index.html')).not.toMatch(/<link[^>]+(?:font|stylesheet)/i);
    expect(allCss()).toMatch(/--font-sans:\s*system-ui/);
  });

  it('T-SEC-052: no source file names an outside host or a CDN', () => {
    const hits = sources.flatMap((f) => (readSrc(f).match(/(?:https?:)?\/\/(?!localhost)[a-z0-9.-]+\.[a-z]{2,}/gi) ?? []).map((h) => `${f}: ${h}`));
    expect(hits).toEqual([]);
  });

  it('T-SEC-052: no analytics, tag manager or external script in the page shell', () => {
    const html = readSrc('index.html');
    expect(html).not.toMatch(/googletagmanager|google-analytics|gtag\(|analytics|cdn\./i);
    for (const tag of html.match(/<script[^>]*>/gi) ?? []) expect(tag).toMatch(/src="(?!https?:|\/\/)[^"]+"/);
  });

  it('T-SEC-052: theme-init.js is a same-origin file', () => {
    expect(exists('../public/theme-init.js')).toBe(true);
  });
});
