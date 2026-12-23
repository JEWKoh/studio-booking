import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PRIVATE_PREFIXES, isPrivateRoute, sitemapRoutes } from './check-seo.mjs';
import { SITE_URL, publicRoutes, robotsTxt, sitemapXml } from './seo-files.mjs';

const slugs = JSON.parse(readFileSync('contracts/seed.json', 'utf8')).classes.map((c) => c.slug);

test('T-SEO-005: the public routes are the five pages and one details page per seeded class', () => {
  const routes = publicRoutes(slugs);
  assert.equal(routes.length, 5 + slugs.length);
  assert.deepEqual(routes.slice(0, 5), ['/', '/classes', '/about', '/accessibility', '/privacy']);
  assert.ok(routes.includes('/classes/wheel-throwing-basics'));
});
test('T-SEO-005: the sitemap lists public pages only, with absolute URLs', () => {
  const xml = sitemapXml(SITE_URL, publicRoutes(slugs));
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, 11);
  for (const loc of locs) assert.match(loc, new RegExp(`^${SITE_URL.replace(/[.]/g, '\\.')}`));
  for (const route of sitemapRoutes(xml, new URL(SITE_URL).pathname)) assert.equal(isPrivateRoute(route), false, route);
  for (const prefix of PRIVATE_PREFIXES) assert.ok(!xml.includes(`/${prefix}`), prefix);
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
});
test('T-SEO-005: a slug that is not a plain slug is refused, so no visitor text reaches the sitemap', () => {
  assert.throws(() => publicRoutes(['ok-slug', '<script>']), /slug/);
});
test('T-SEO-006: robots.txt allows everything and has an absolute Sitemap line', () => {
  const text = robotsTxt(SITE_URL);
  assert.match(text, /^User-agent: \*$/m);
  assert.match(text, /^Disallow:\s*$/m);
  assert.match(text, new RegExp(`^Sitemap: ${SITE_URL.replace(/[.]/g, '\\.')}sitemap\\.xml$`, 'm'));
});
test('T-SEO-006: robots.txt does not disallow a private page', () => {
  for (const prefix of PRIVATE_PREFIXES) assert.ok(!new RegExp(`Disallow:\\s*/${prefix}`).test(robotsTxt(SITE_URL)), prefix);
});
test('T-SEO-005: the script writes both files from contracts/seed.json', () => {
  const dir = mkdtempSync(join(tmpdir(), 'seo-gen-'));
  execFileSync('node', ['scripts/gen-seo-files.mjs', dir]);
  assert.equal(readFileSync(join(dir, 'sitemap.xml'), 'utf8'), sitemapXml(SITE_URL, publicRoutes(slugs)));
  assert.equal(readFileSync(join(dir, 'robots.txt'), 'utf8'), robotsTxt(SITE_URL));
});
