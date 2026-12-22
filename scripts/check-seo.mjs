// NF-SEO-06: SEO checks on the built output (docs/SEO.md section 10). Regex based, not a full HTML parser.
// Usage: check-seo.mjs <build dir> [--base /studio-booking/]
// Private pages: book/, manage/, error/ and 404.html. Every other .html file (not *.csr.html) is public.
import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { isMain, report, walk } from './lib.mjs';

export const PRIVATE_PREFIXES = ['book', 'manage', 'error'];

export function isPrivateRoute(route) {
  const first = route.replace(/^\/+/, '').split('/')[0];
  return PRIVATE_PREFIXES.includes(first) || route === '/404' || route === '/404.html';
}

function fileToRoute(rel) {
  const r = '/' + rel.replace(/\\/g, '/');
  if (r === '/404.html') return '/404';
  return r.replace(/\/index\.html$/, '') || '/';
}

const attr = (tag, name) => new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"|\\b${name}\\s*=\\s*'([^']*)'`, 'i').exec(tag);
function metaContent(html, name) {
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const n = attr(m[0], 'name');
    if (n && (n[1] ?? n[2]).toLowerCase() === name) {
      const c = attr(m[0], 'content');
      return c ? (c[1] ?? c[2]) : '';
    }
  }
  return null;
}

export function checkPage(html, route) {
  const problems = [];
  if (isPrivateRoute(route)) {
    const robots = metaContent(html, 'robots');
    if (robots === null || !/\bnoindex\b/i.test(robots)) problems.push(`${route} private page without noindex`);
    return problems;
  }
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (!title || title[1].trim() === '') problems.push(`${route} no title`);
  const desc = metaContent(html, 'description');
  if (desc === null || desc.trim() === '') problems.push(`${route} no description`);
  const canonical = [...html.matchAll(/<link\b[^>]*>/gi)].some((m) => /rel\s*=\s*["']canonical["']/i.test(m[0]) && /href\s*=\s*["'][^"']+["']/i.test(m[0]));
  if (!canonical) problems.push(`${route} no canonical`);
  const h1 = (html.match(/<h1[\s>]/gi) ?? []).length;
  if (h1 !== 1) problems.push(`${route} ${h1} h1 elements, exactly 1 required`);
  const htmlTag = /<html\b[^>]*>/i.exec(html);
  const lang = htmlTag ? attr(htmlTag[0], 'lang') : null;
  if (!lang || (lang[1] ?? lang[2]).trim() === '') problems.push(`${route} no lang on html`);
  return problems;
}

export function titleOf(html) {
  const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  return m ? m[1].trim() : null;
}

export function sitemapRoutes(xml, base = '/') {
  return [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)].map((m) => {
    let p;
    try { p = new URL(m[1]).pathname; } catch { p = m[1]; }
    if (base !== '/' && p.startsWith(base)) p = '/' + p.slice(base.length);
    return p.replace(/\/+$/, '') || '/';
  });
}

export function checkBuild(dir, base = '/') {
  const problems = [];
  if (!existsSync(dir)) return [`build directory ${dir} does not exist`];
  const files = walk(dir).filter((f) => f.endsWith('.html') && !f.endsWith('.csr.html'));
  const titles = new Map();
  const routes = new Set();
  for (const f of files) {
    const route = fileToRoute(relative(dir, f));
    routes.add(route);
    const html = readFileSync(f, 'utf8');
    problems.push(...checkPage(html, route));
    if (!isPrivateRoute(route)) {
      const t = titleOf(html);
      if (t) titles.set(t, [...(titles.get(t) ?? []), route]);
    }
  }
  for (const [t, rs] of titles) if (rs.length > 1) problems.push(`duplicate title "${t}" on ${rs.join(', ')}`);
  const sm = join(dir, 'sitemap.xml');
  if (!existsSync(sm)) problems.push('sitemap.xml is missing');
  else {
    for (const r of sitemapRoutes(readFileSync(sm, 'utf8'), base)) {
      if (isPrivateRoute(r)) problems.push(`sitemap lists private page ${r}`);
      else if (!routes.has(r)) problems.push(`sitemap URL ${r} has no file in the build`);
    }
  }
  const rb = join(dir, 'robots.txt');
  if (!existsSync(rb)) problems.push('robots.txt is missing');
  else if (!/^Sitemap:\s*\S+/im.test(readFileSync(rb, 'utf8'))) problems.push('robots.txt has no Sitemap line');
  return problems;
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const base = args.includes('--base') ? args[args.indexOf('--base') + 1] : '/';
  process.exitCode = report('check-seo', checkBuild(args[0] ?? 'frontend/dist', base));
}
