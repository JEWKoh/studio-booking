import { TestBed } from '@angular/core/testing';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { openApp, resetBrowserState, seedDraft } from '../testing/harness';
import { readContract } from '../testing/contract';
import { readSrc } from '../testing/files';
import { DEMO_SEED } from './core/api/demo-seed';
import { SITE_URL } from './core/seo';
import { safeRedirect } from './core/redirect';
import { STORAGE_KEYS } from './core/storage';
import { ThemeService } from './core/theme.service';
import { serverRoutes } from './app.routes.server';
import { RenderMode } from '@angular/ssr';

beforeEach(resetBrowserState);

const SLUGS = DEMO_SEED.classes.map((c) => c.slug);
const PUBLIC = ['/', '/classes', '/about', '/accessibility', '/privacy', ...SLUGS.map((s) => `/classes/${s}`)];
const PRIVATE = ['/book/time', '/book/details', '/book/review', '/book/confirmation', '/manage', '/error', '/no-such-page'];
const head = (selector: string) => document.head.querySelector(selector);
const content = (selector: string) => head(selector)?.getAttribute('content') ?? null;
const canonical = (url: string) => {
  const path = url.split('?')[0];
  return path === '/' ? SITE_URL : `${SITE_URL}${path.slice(1)}/`;
};

describe('NF-SEO-01 metadata of the public pages', () => {
  it.each(PUBLIC)('T-SEO-001: %s has a title, a description, a canonical URL, one h1 and lang en', async (url: string) => {
    const { el } = await openApp(url);
    expect(document.title.length).toBeGreaterThan(0);
    expect(content('meta[name="description"]')!.length).toBeGreaterThan(10);
    expect(head('link[rel="canonical"]')?.getAttribute('href')).toBe(canonical(url));
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(readSrc('index.html')).toMatch(/<html lang="en">/); // the page shell every route is rendered into
    expect(head('meta[name="robots"]')).toBeNull();
  });

  it('T-SEO-001: the canonical URL of the Classes page has no query string', async () => {
    await openApp('/classes?q=bowl&level=beginner');
    expect(head('link[rel="canonical"]')?.getAttribute('href')).toBe(`${SITE_URL}classes/`);
  });

  it('T-SEO-002: titles are unique across the public pages', async () => {
    const titles: string[] = [];
    for (const url of PUBLIC) {
      TestBed.resetTestingModule();
      resetBrowserState();
      await openApp(url);
      titles.push(document.title);
    }
    expect(new Set(titles).size).toBe(PUBLIC.length);
  });
});

describe('NF-SEO-02 social tags', () => {
  it.each(PUBLIC)('T-SEO-003: %s has Open Graph and Twitter tags', async (url: string) => {
    await openApp(url);
    expect(content('meta[property="og:title"]')).toBe(document.title);
    expect(content('meta[property="og:description"]')).toBe(content('meta[name="description"]'));
    expect(content('meta[property="og:url"]')).toBe(canonical(url));
    expect(content('meta[property="og:image"]')).toBeTruthy();
    expect(content('meta[property="og:image:alt"]')!.length).toBeGreaterThan(10);
    expect(content('meta[name="twitter:card"]')).toBe('summary_large_image');
  });

  it('T-SEO-004: the image is on the same site and the file exists as a PNG', async () => {
    await openApp('/');
    const image = content('meta[property="og:image"]')!;
    expect(image.startsWith(SITE_URL)).toBe(true);
    const file = resolve(process.cwd(), 'public', image.slice(SITE_URL.length));
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(file).subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  });

  it('T-SEO-004: SITE_URL equals the one the sitemap script uses and the one angular.json defines', () => {
    const script = readFileSync(resolve(process.cwd(), '..', 'scripts', 'seo-files.mjs'), 'utf8');
    expect(/SITE_URL = '([^']+)'/.exec(script)![1]).toBe(SITE_URL);
    const angular = JSON.parse(readFileSync(resolve(process.cwd(), 'angular.json'), 'utf8'));
    expect(angular.projects.studio.architect.build.options.define.__SITE_URL__).toBe(`'${SITE_URL}'`);
  });
});

describe('NF-SEO-04 private pages', () => {
  it.each(PRIVATE)('T-SEO-007: %s is noindex and has no canonical URL', async (url: string) => {
    if (url.startsWith('/book/')) seedDraft(); // steps 2 and 3 open only with a draft (F-BOOK-06); step 4 then goes to step 3
    await openApp(url);
    expect(content('meta[name="robots"]')).toBe('noindex');
    expect(head('link[rel="canonical"]')).toBeNull();
  });

  it('T-SEO-007: leaving a private page for a public one removes noindex', async () => {
    const { router, fixture } = await openApp('/manage');
    expect(content('meta[name="robots"]')).toBe('noindex');
    await router.navigateByUrl('/about');
    await fixture.whenStable();
    expect(head('meta[name="robots"]')).toBeNull();
    expect(head('link[rel="canonical"]')?.getAttribute('href')).toBe(`${SITE_URL}about/`);
  });
});

describe('NF-SEO-05 prerendered routes and the Pages 404 fallback', () => {
  it('T-SEO-008: every public route is prerendered, the class pages for every seeded slug, and the rest is client rendered', async () => {
    const byPath = new Map(serverRoutes.map((r) => [r.path, r]));
    for (const path of ['', 'classes', 'about', 'accessibility', 'privacy']) expect(byPath.get(path)?.renderMode, path).toBe(RenderMode.Prerender);
    const details = byPath.get('classes/:slug') as { renderMode: RenderMode; getPrerenderParams?: () => Promise<Record<string, string>[]> };
    expect(details.renderMode).toBe(RenderMode.Prerender);
    expect(await details.getPrerenderParams!()).toEqual(SLUGS.map((slug) => ({ slug })));
    expect(byPath.get('**')?.renderMode).toBe(RenderMode.Client);
  });

  const script = readSrc('../public-demo/404-redirect.js');
  const target = (pathname: string, search = '', base = '/studio-booking/'): string => {
    const sandbox = { module: { exports: {} as { target: (p: string, s: string, b: string) => string } } };
    runInNewContext(script, sandbox);
    return sandbox.module.exports.target(pathname, search, base);
  };

  it('T-SEO-009: a known private path goes to the app root with the validated path', () => {
    expect(target('/studio-booking/manage')).toBe('/studio-booking/?redirect=%2Fmanage');
    expect(target('/studio-booking/book/time', '?class=wheel-throwing-basics')).toBe('/studio-booking/?redirect=%2Fbook%2Ftime%3Fclass%3Dwheel-throwing-basics');
  });

  it.each(['//evil.example', '/studio-booking//evil.example', '/studio-booking/https://evil.example', '/other/manage', '/studio-booking/nope', '/studio-booking/book/time/../../x', '/studio-booking/manage%0d%0a'])('T-SEO-010: the path %s goes to Home', (path: string) => {
    expect(target(path)).toBe('/studio-booking/');
  });

  it('T-SEO-010: a query with characters outside the plain set goes to Home', () => {
    expect(target('/studio-booking/book/time', '?class=//evil.example')).toBe('/studio-booking/');
  });

  it('T-SEO-010: the 404 page is private, loads the script from the same site and holds no inline script', () => {
    const html = readSrc('../public-demo/404.html');
    expect(html).toMatch(/<meta name="robots" content="noindex"\s*\/?>/);
    expect(html).toMatch(/<script src="\/studio-booking\/404-redirect\.js"><\/script>/);
    expect(html.match(/<script\b[^>]*>/g)!.every((tag) => /\bsrc="/.test(tag))).toBe(true);
  });

  it.each(['/book/time', '/book/time?class=glaze-and-finish', '/manage', '/classes/glaze-and-finish', '/'])('T-SEO-009: the app accepts the redirect %s', (path: string) => {
    expect(safeRedirect(path)).toBe(path);
  });

  it.each(['//evil.example', 'https://evil.example', '/\\evil.example', 'javascript:alert(1)', '/book/time?x=<script>', '/nope', '', '/classes/A%20B'])('T-SEO-010: the app refuses the redirect "%s"', (path: string) => {
    expect(safeRedirect(path)).toBeNull();
  });

  it('T-SEO-009: opening the app root with a redirect restores the private route', async () => {
    const { router } = await openApp('/?redirect=%2Fmanage');
    expect(router.url).toBe('/manage');
  });

  it('T-SEO-010: a redirect to another site is ignored and Home is shown', async () => {
    const { router, el } = await openApp('/?redirect=%2F%2Fevil.example');
    expect(router.url.startsWith('/?') || router.url === '/').toBe(true);
    expect(el.querySelector('main h1')?.textContent).toBeTruthy();
  });
});

describe('NF-SEC-12 visitor text in URLs', () => {
  interface Entry { id: string; value?: string }
  const values = (readContract('hostile-inputs.json') as { entries: Entry[] }).entries.filter((e) => e.value !== undefined && e.value.trim().length > 3).map((e) => [e.id, e.value!]);

  it.each(values)('T-SEC-040: corpus %s reaches no href, src or style on the Classes page', async (_id, value) => {
    const { el } = await openApp(`/classes?q=${encodeURIComponent(value)}`);
    for (const node of Array.from(el.querySelectorAll('*'))) {
      for (const name of ['href', 'src', 'srcset', 'action', 'xlink:href', 'style']) {
        const attribute = node.getAttribute(name);
        if (attribute === null) continue;
        expect(attribute.includes(value), `${node.tagName} ${name}`).toBe(false);
        expect(attribute.toLowerCase().startsWith('javascript:'), `${node.tagName} ${name}`).toBe(false);
      }
    }
    expect((window as unknown as Record<string, unknown>)['__pwned']).toBeUndefined();
  });
});

describe('NF-PRIV-01 cookies and storage', () => {
  it.each(PUBLIC.concat(PRIVATE))('T-PRIV-001: %s sets no cookie', async (url: string) => {
    await openApp(url);
    expect(document.cookie).toBe('');
  });

  it('T-PRIV-002: only the listed keys are written when the app is used', async () => {
    const { router, fixture } = await openApp('/classes?q=mug&level=intermediate');
    TestBed.inject(ThemeService).set('light');
    await router.navigateByUrl('/privacy');
    await fixture.whenStable();
    const allowed: string[] = Object.values(STORAGE_KEYS);
    expect(Object.keys(localStorage).length).toBeGreaterThan(0);
    for (const key of Object.keys(localStorage)) expect(allowed).toContain(key);
  });
});
