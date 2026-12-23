// NF-SEO-03: writes sitemap.xml and robots.txt into the folder given as the first argument.
// Usage: gen-seo-files.mjs <output dir>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './lib.mjs';
import { SITE_URL, publicRoutes, robotsTxt, sitemapXml } from './seo-files.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function generate(outDir) {
  const slugs = JSON.parse(readFileSync(join(root, 'contracts', 'seed.json'), 'utf8')).classes.map((c) => c.slug);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'sitemap.xml'), sitemapXml(SITE_URL, publicRoutes(slugs)));
  writeFileSync(join(outDir, 'robots.txt'), robotsTxt(SITE_URL));
}

if (isMain(import.meta.url)) {
  if (!process.argv[2]) {
    console.error('gen-seo-files: give the output folder');
    process.exitCode = 2;
  } else generate(resolve(process.argv[2]));
}
