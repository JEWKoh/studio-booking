import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkPage, checkBuild, sitemapRoutes, isPrivateRoute } from './check-seo.mjs';

const page = (o = {}) => `<!doctype html><html${o.lang === null ? '' : ` lang="${o.lang ?? 'en'}"`}><head>` +
  (o.title === null ? '' : `<title>${o.title ?? 'Home'}</title>`) +
  (o.desc === null ? '' : '<meta name="description" content="About this page">') +
  (o.canonical === null ? '' : '<link rel="canonical" href="https://example.invalid/x/">') +
  `</head><body>${'<h1>H</h1>'.repeat(o.h1 ?? 1)}</body></html>`;
const priv = '<html lang="en"><head><title>P</title><meta name="robots" content="noindex"></head><body></body></html>';

test('T-SEO-013: a complete public page passes', () => {
  assert.deepEqual(checkPage(page(), '/'), []);
});
test('T-SEO-011: each missing public item is named', () => {
  assert.match(checkPage(page({ title: null }), '/a')[0], /no title/);
  assert.match(checkPage(page({ desc: null }), '/a')[0], /no description/);
  assert.match(checkPage(page({ canonical: null }), '/a')[0], /no canonical/);
  assert.match(checkPage(page({ h1: 0 }), '/a')[0], /0 h1/);
  assert.match(checkPage(page({ h1: 2 }), '/a')[0], /2 h1/);
  assert.match(checkPage(page({ lang: null }), '/a')[0], /no lang/);
});
test('T-SEO-012: private pages need noindex', () => {
  assert.deepEqual(checkPage(priv, '/book/details'), []);
  assert.match(checkPage(priv.replace('noindex', 'index'), '/manage')[0], /noindex/);
  assert.ok(isPrivateRoute('/404') && isPrivateRoute('/error') && !isPrivateRoute('/classes/wheel'));
});
test('T-SEO-014: sitemap routes honour the base path', () => {
  const xml = '<urlset><url><loc>https://x.invalid/studio-booking/</loc></url><url><loc>https://x.invalid/studio-booking/classes/</loc></url></urlset>';
  assert.deepEqual(sitemapRoutes(xml, '/studio-booking/'), ['/', '/classes']);
});
function build(files) {
  const d = mkdtempSync(join(tmpdir(), 'seo-'));
  for (const [p, c] of Object.entries(files)) {
    mkdirSync(join(d, p, '..'), { recursive: true });
    writeFileSync(join(d, p), c);
  }
  return d;
}
const sm = (...paths) => `<urlset>${paths.map((p) => `<url><loc>https://x.invalid${p}</loc></url>`).join('')}</urlset>`;
const robots = 'User-agent: *\nDisallow:\nSitemap: https://x.invalid/sitemap.xml\n';
test('T-SEO-013: a good build passes', () => {
  const d = build({ 'index.html': page(), 'classes/index.html': page({ title: 'Classes' }), 'book/index.html': priv, 'sitemap.xml': sm('/', '/classes'), 'robots.txt': robots });
  assert.deepEqual(checkBuild(d), []);
});
test('T-SEO-011: duplicate titles, private URL in sitemap, missing file and robots without Sitemap fail', () => {
  const d = build({ 'index.html': page(), 'classes/index.html': page(), 'book/index.html': priv, 'sitemap.xml': sm('/', '/book', '/about'), 'robots.txt': 'User-agent: *\n' });
  const out = checkBuild(d).join('\n');
  assert.match(out, /duplicate title/);
  assert.match(out, /sitemap lists private page \/book/);
  assert.match(out, /sitemap URL \/about has no file/);
  assert.match(out, /robots.txt has no Sitemap line/);
});
test('T-SEO-014: missing sitemap.xml and robots.txt fail, missing build dir fails', () => {
  const d = build({ 'index.html': page() });
  assert.deepEqual(checkBuild(d), ['sitemap.xml is missing', 'robots.txt is missing']);
  assert.equal(checkBuild(join(d, 'nope')).length, 1);
});
