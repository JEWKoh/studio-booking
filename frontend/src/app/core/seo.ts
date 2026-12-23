import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';

/**
 * The address of the Pages site (docs/SEO.md section 6), given to the build by the `define` option of angular.json so that
 * no source file names a host (T-SEC-052). scripts/seo-files.mjs holds the same address; a test checks that both agree.
 * Canonical URLs and the social image use it; no other absolute URL is written into a page.
 */
declare const __SITE_URL__: string;
export const SITE_URL: string = __SITE_URL__;
export const OG_IMAGE_URL = `${SITE_URL}og-image.png`;
export const OG_IMAGE_ALT = 'Drawing of a clay pot on a potter\u2019s wheel.';

/** What a route says about its page (route data `meta`). A page without it is treated as private. */
export interface PageMeta {
  /** Replaces the route title (a class page uses the class name). */
  title?: string;
  description?: string;
  noindex?: boolean;
}

/** Canonical URL of a path without query string or fragment: the prerendered files are folders, so a trailing slash. */
export function canonicalUrl(path: string): string {
  const clean = path.split(/[?#]/)[0].replace(/^\/+|\/+$/g, '');
  return clean === '' ? SITE_URL : `${SITE_URL}${clean}/`;
}

/** Description, canonical, Open Graph and Twitter tags of a public page; noindex and nothing else on a private page (NF-SEO-01 to 04). */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly meta = inject(Meta);
  private readonly doc = inject(DOCUMENT);

  apply(title: string, page: PageMeta | undefined, path: string): void {
    if (!page || page.noindex || !page.description) return this.markPrivate();
    this.meta.removeTag('name="robots"');
    const url = canonicalUrl(path);
    this.setCanonical(url);
    this.meta.updateTag({ name: 'description', content: page.description });
    const tags: [string, string][] = [
      ['og:type', 'website'],
      ['og:title', title],
      ['og:description', page.description],
      ['og:url', url],
      ['og:image', OG_IMAGE_URL],
      ['og:image:alt', OG_IMAGE_ALT],
    ];
    for (const [property, content] of tags) this.meta.updateTag({ property, content }, `property='${property}'`);
    const twitter: [string, string][] = [
      ['twitter:card', 'summary_large_image'],
      ['twitter:title', title],
      ['twitter:description', page.description],
      ['twitter:image', OG_IMAGE_URL],
      ['twitter:image:alt', OG_IMAGE_ALT],
    ];
    for (const [name, content] of twitter) this.meta.updateTag({ name, content });
  }

  private markPrivate(): void {
    this.meta.updateTag({ name: 'robots', content: 'noindex' });
    for (const selector of ['name="description"', ...['og:type', 'og:title', 'og:description', 'og:url', 'og:image', 'og:image:alt'].map((p) => `property='${p}'`), ...['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image', 'twitter:image:alt'].map((n) => `name="${n}"`)]) {
      this.meta.removeTag(selector);
    }
    this.doc.head.querySelector('link[rel="canonical"]')?.remove();
  }

  private setCanonical(url: string): void {
    let link = this.doc.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.doc.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.doc.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }
}
