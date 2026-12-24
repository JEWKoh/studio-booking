# SEO

Status: built in Part 2 batch 2.4 (prerendered demo build, metadata, sitemap, robots.txt, 404 fallback, `check-seo`); the Pages deployment ran from `pages.yml` (run 51605853650, succeeded) and no score has been measured. Sources: Google Search Central (S-09), the Angular guides on server-side rendering and prerendering (S-04), the GitHub Pages documentation (S-10), all read 2026-12-22 (see [DECISIONS.md](../DECISIONS.md) D-25). Routes and the public or private split are [SPEC.md](../SPEC.md) section 5.11. Requirements: NF-SEO-01 to NF-SEO-07 (Parts 2 and 8).

## 1. Scope, honestly

The site presents a pottery studio and its classes. The public pages are indexable so search engines can list them. This repository is a portfolio project, and the site itself carries no wording about that. The booking steps, the confirmation and the manage pages belong to one visitor: they carry `noindex` and stay out of the sitemap. No score or ranking claim is made anywhere; numbers are written only after a measurement exists.

## 2. Public and private pages

| Page | Route | Index | In sitemap |
|---|---|---|---|
| Home | `/` | yes | yes |
| Classes | `/classes` (canonical without the query string) | yes | yes |
| Class details, one per seeded class (six) | `/classes/:slug` | yes | yes |
| About, Accessibility, Privacy | `/about`, `/accessibility`, `/privacy` | yes | yes |
| Booking steps and confirmation | `/book/*` | no, `noindex` | no |
| Manage a booking | `/manage` | no, `noindex` | no |
| Error and 404 | `/error`, `**` | no, `noindex` | no |

That is eleven public URLs in the demo build (the real build has the same routes, client-rendered).

## 3. robots.txt versus noindex (NF-SEO-03, NF-SEO-04)

Google states that robots.txt is not a mechanism for keeping a page out of Google, and that for a `noindex` rule to work the page must not be blocked by robots.txt, because the crawler never sees the rule on a page it cannot fetch (S-09). So:

- Private pages carry `<meta name="robots" content="noindex">`.
- robots.txt does NOT disallow the private pages. It allows everything and holds a `Sitemap:` line with the absolute sitemap URL.
- The sitemap lists public routes only.

## 4. Client-rendered app, prerendering (NF-SEO-05)

A single page app is poorly visible to crawlers that do not run JavaScript. `@angular/ssr` can prerender routes at build time; `outputMode: "static"` makes a fully static app, `RenderMode.Prerender` with `getPrerenderParams` covers `/classes/:slug` for the six seeded slugs. Prerendering can add significant build time, needs code that does not depend on browser APIs (localStorage, `Intl` zone, `window` are guarded with `isPlatformBrowser`), and adds deployment size per page (S-04).

Decision (D-25): prerender the public routes for the Pages (demo) build only; the real build stays client-rendered, because it runs on the visitor's machine and is not crawled. Cost: two packages (`@angular/ssr`, `@angular/platform-server`, both MIT), build time and the browser-only guards. `security.autoCsp` is not used with prerendering.

## 5. GitHub Pages 404 (NF-SEO-05)

GitHub Pages answers an unknown path with its own 404, and a custom `404.html` at the site root is documented for a nonexistent page (S-10). The documentation read does not say how this works for a project site under `/studio-booking/`: not verified, checked at the first deployment in batch 2.5. Plan: every public route exists as a prerendered file; `404.html` loads an external script that turns a deep link to a private route (`/studio-booking/book/time`) into `/studio-booking/?redirect=<path>`, and the app restores the route with the router. Only paths that match a known route pattern are accepted, so there is no open redirect; anything else goes to Home (tested with `//evil.example`).

## 6. Canonical URL and base

For a project site the Pages pattern is `https://<owner>.github.io/<repository>/` (S-10), so the base is `https://jewkoh.github.io/studio-booking/` (host names are case-insensitive, the owner name is lower-cased). The canonical URLs use this base from batch 2.4 on (D-49); batch 2.5 confirms it against the `deploy-pages` output. The address is given to the app by the `define` option of `angular.json` and to `scripts/seo-files.mjs`, and a test fails if the two differ.

## 7. Per public page (NF-SEO-01, NF-SEO-02)

| Item | Rule |
|---|---|
| Title | unique, set from route data with Angular's `Title` service, form `<Page> | Kiln and Clay Studio` (the class name on a details page) |
| Description | one meta description per page, plain text, written for the page |
| Canonical | absolute URL; `/classes` without query parameters |
| Headings | exactly one `h1`; ordered outline |
| Language | `lang="en"` on the html element |
| Open Graph, Twitter | `og:title`, `og:description`, `og:image`, `og:url`, `twitter:card` with one original drawn static image (no stock photo) |
| Links and images | descriptive link text (no "click here"); alt text on every meaningful image; decorative images get empty alt |
| Landmarks | header, nav, main, footer, with unique labels |

## 8. Sitemap and robots (NF-SEO-03)

`sitemap.xml` is generated at build time from the public routes of SPEC.md 5.11 (not written by hand), with absolute URLs. `robots.txt` has `User-agent: *`, an empty `Disallow:` and the `Sitemap:` line.

## 9. Structured data: omitted

The site holds no street address or phone number, and inventing one would be false. JSON-LD `LocalBusiness` without an address adds nothing. Decision (D-25): no structured data. If it is added later it is built with `JSON.stringify` from static data and never from visitor text.

## 10. The check script (NF-SEO-06)

`scripts/check-seo.mjs` (with `node --test` tests) runs on the built output in CI and fails when:

- a public page has no title or a duplicate title, no description, no canonical, not exactly one `h1`, or no `lang`;
- a private page has no `noindex`;
- the sitemap lists a private page or a URL with no file in the build;
- robots.txt has no `Sitemap:` line.

## 11. Lighthouse (NF-SEO-07)

Lighthouse runs in GitHub Actions only if it can run for free there without a new third-party Action (an `npx lighthouse` call would need a pinned package and a licence check, Apache-2.0 expected, not verified). The numbers it measures are recorded with the run that produced them. If it is not run the report says "not run". No score is ever written without a run.

Batch 8.2 (D-72): not run. The only route is `npx lighthouse`, which needs a pinned package that DECISIONS.md does not record. `scripts/proof-report.mjs` rejects a score without a run id and "not run" without a reason.

## 12. What this file does not claim

No ranking, no traffic, no score. The prerendered pages are built and checked by `check-seo` in the sandbox. The 404 behaviour for a project site is not verified.
