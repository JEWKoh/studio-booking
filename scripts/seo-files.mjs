// NF-SEO-03: sitemap.xml and robots.txt text, made from the public routes of SPEC.md 5.11 (docs/SEO.md section 8).
// Only the public routes are listed; the slugs come from contracts/seed.json (D-23), never from visitor text.
export const SITE_URL = 'https://jewkoh.github.io/studio-booking/';
export const STATIC_PUBLIC_ROUTES = ['/', '/classes', '/about', '/accessibility', '/privacy'];
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function publicRoutes(slugs) {
  for (const slug of slugs) if (typeof slug !== 'string' || slug.length > 60 || !SLUG.test(slug)) throw new Error('a class slug is not a plain slug');
  return [...STATIC_PUBLIC_ROUTES, ...slugs.map((slug) => `/classes/${slug}`)];
}

/** The absolute URL of a route: the prerendered files are folders, so every page but the home page ends with a slash. */
export const routeUrl = (base, route) => (route === '/' ? base : `${base}${route.slice(1)}/`);

export function sitemapXml(base, routes) {
  const urls = routes.map((route) => `  <url><loc>${routeUrl(base, route)}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function robotsTxt(base) {
  return `User-agent: *\nDisallow:\n\nSitemap: ${base}sitemap.xml\n`;
}
