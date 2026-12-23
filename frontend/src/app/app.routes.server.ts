import { RenderMode, ServerRoute } from '@angular/ssr';
import { DEMO_SEED } from './core/api/demo-seed';

/**
 * The demo build prerenders the public routes of SPEC.md 5.11 (NF-SEO-05, D-25): one file each, and one details page per
 * seeded class. Everything else (booking steps, manage, error) is client rendered; the Pages 404.html sends a deep link
 * to those back to the app root.
 */
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'classes', renderMode: RenderMode.Prerender },
  { path: 'about', renderMode: RenderMode.Prerender },
  { path: 'accessibility', renderMode: RenderMode.Prerender },
  { path: 'privacy', renderMode: RenderMode.Prerender },
  {
    path: 'classes/:slug',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => DEMO_SEED.classes.map((c) => ({ slug: c.slug })),
  },
  { path: '**', renderMode: RenderMode.Client },
];
