# DECISIONS.md: studio-booking

Every decision is made with the priority order of FRAMEWORK.md section 6: security, correctness, smaller change, lower credit cost, simplicity. "Lost" names a higher priority that lost to a lower one. All sources were read on 2026-12-22 (sandbox date from `date`, same day as the owner's assistant check). Section S lists every source once; a decision cites it as `[S-nn]`.

Honesty notes for this task: nothing was built or run except the registry, documentation and licence lookups listed in section S, one `npm install --package-lock-only --ignore-scripts` probe (section V) and the Node scripts of FEAT-003. Django and its tests were NOT run (the sandbox has Python 3.11.15 only, Django 6.1 needs 3.12 or later [S-12]). Playwright was NOT run. Hosts docs.djangoproject.com, angular.dev, playwright.dev, rfc-editor.org, w3.org and www.django-rest-framework.org returned 403 or no route from the sandbox, so the same documents were read from the project source repositories at the release tag (named in each source line). No page text was invented; where a fact could not be read it is marked "not verified".

## S. Sources (all read 2026-12-22)

| ID | Source | Used for |
|---|---|---|
| S-01 | npm registry, `https://registry.npmjs.org/<package>/latest` for every npm package named below | versions, licences, engines, peer dependencies |
| S-02 | PyPI JSON, `https://pypi.org/pypi/<package>/json` for every PyPI package named below | versions, licences, Python requirement, Django classifiers |
| S-03 | Angular docs source at tag v22.3.4: `https://raw.githubusercontent.com/angular/angular/v22.3.4/adev/src/content/guide/security.md` (page angular.dev/best-practices/security) | CSP nonce, autoCsp, Trusted Types policy names |
| S-04 | same repository and tag, `.../guide/zoneless.md`, `.../guide/forms/signals/overview.md`, `.../guide/aria/overview.md`, `.../guide/testing/overview.md`, `.../reference/versions.md`, `.../guide/ssr.md`, `.../guide/tailwind.md`, `.../tools/cli/build.md` | zoneless, signal forms, Aria, Vitest, Node and TypeScript ranges, browser support, prerendering, Tailwind setup, browserslist |
| S-05 | Angular source at tag v22.3.4, `packages/core/src/render3/reactivity/*.ts`, `packages/core/src/resource/resource.ts`, `packages/common/http/src/resource.ts`, `packages/forms/signals/src/api/structure.ts` (`@publicApi` and `@experimental` markers) | which APIs carry a stable marker |
| S-06 | Django docs source at tag 6.1.4: `https://raw.githubusercontent.com/django/django/6.1.4/docs/ref/csp.txt`, `ref/settings.txt`, `ref/databases.txt`, `topics/email.txt`, `ref/checks.txt`, `releases/6.0.txt`, `releases/6.1.txt` (pages docs.djangoproject.com/en/6.1/...) | CSP, security settings, SQLite transactions, console mailer, system checks |
| S-07 | DRF source at tag 3.18.3: `https://raw.githubusercontent.com/encode/django-rest-framework/3.18.3/rest_framework/throttling.py`, `docs/api-guide/throttling.md`, `docs/api-guide/settings.md`, `README.md` | throttle client address, scopes, Retry-After, supported Django versions |
| S-08 | MDN source `https://raw.githubusercontent.com/mdn/content/main/files/en-us/web/http/reference/headers/content-security-policy/index.md` and its `frame-ancestors`, `sandbox`, `report-uri` subpages | CSP in a meta element |
| S-09 | Google Search Central, `https://developers.google.com/search/docs/crawling-indexing/block-indexing` and `.../robots/intro` | robots.txt versus noindex |
| S-10 | GitHub Pages docs source `https://raw.githubusercontent.com/github/docs/main/content/pages/getting-started-with-github-pages/{what-is-github-pages,creating-a-custom-404-page-for-your-github-pages-site,github-pages-limits,configuring-a-publishing-source-for-your-github-pages-site}.md` | URL pattern, 404.html, limits, Actions publishing |
| S-11 | RFC 9457 text from its IETF working group source `https://raw.githubusercontent.com/ietf-wg-httpapi/rfc7807bis/main/draft-ietf-httpapi-rfc7807bis.md` | problem details, extension members |
| S-12 | `https://pypi.org/pypi/django/6.1.4/json` (`requires_python >=3.12`, upload 2026-12-02) | Python floor |
| S-13 | W3C WCAG source `https://raw.githubusercontent.com/w3c/wcag/main/guidelines/sc/{20,21,22}/*.html` (contrast-minimum, non-text-contrast, target-size-minimum, focus-not-obscured-minimum, consistent-help, redundant-entry, accessible-authentication-minimum, dragging-movements, reflow, text-spacing, timing-adjustable, orientation, identify-input-purpose) | thresholds and wording of success criteria |
| S-14 | Playwright source `https://raw.githubusercontent.com/microsoft/playwright/v1.66.1/docs/src/api/params.md` (`forcedColors` option) | forced colours emulation |
| S-15 | GitHub REST API via `gh api repos/<owner>/<repo>/releases/latest` and `.../git/ref/tags/<tag>` | Action versions and commit SHAs |
| S-16 | angular-eslint source `https://api.github.com/repos/angular-eslint/angular-eslint/contents/packages/eslint-plugin-template/src/rules` and `.../eslint-plugin/src/rules` (file names), `no-outerhtml.ts` (read) | ESLint rules for unsafe HTML |
| S-17 | `https://registry.npmjs.org/eslint-plugin-no-unsanitized/latest` | ESLint plugin licence |
| S-18 | `https://github.com/JEWKoh/marketplace-trust` raw files SPEC.md, UIUX.md, DECISIONS.md, PROGRESS.md, `.kiro/specs/part-3-catalog/*` (`git clone` of this repository was refused by the sandbox gateway, so the files were read over raw.githubusercontent.com) | method and layout only; no product text copied |
| S-19 | `npm pack bootstrap@5.3.9` and `gzip -9` run in the sandbox | Bootstrap CSS size |

## V. Differences from the starting facts and measured results

| Starting fact (owner's assistant, 2026-12-22) | Result here (2026-12-22) | Effect |
|---|---|---|
| Angular core, cdk, material, aria 22.3.4 MIT | Confirmed [S-01] | none |
| @angular/core engines node ^22.22.3 or ^24.15.0 or >=26 | Confirmed [S-01]. Angular 22 also needs TypeScript >=6.0.0 <6.1.0 [S-04] | `typescript` is pinned to 6.0.3. The latest `typescript` on npm is 7.1.2 [S-01] and is NOT usable with Angular 22.3 |
| (not given) | `@angular/build`, `@angular/cli` and `@angular/ssr` latest are 22.3.2, not 22.3.4 [S-01] | pinned at 22.3.2 |
| tailwindcss, @tailwindcss/postcss 4.3.5, bootstrap 5.3.9, ng-bootstrap 21.0.0, @ngrx/signals 22.0.1 all MIT | Confirmed [S-01] | none |
| django 6.1.4 BSD-3-Clause, Python 3.12 or later | Confirmed [S-02][S-12] | Python 3.12 is the floor |
| djangorestframework 3.18.3, Python 3.10 or later | Confirmed. README lists Django 5.2, 6.0, 6.1 and PyPI carries the classifier `Framework :: Django :: 6.1` [S-07][S-02] | DRF supports Django 6.1 |
| django-cors-headers 4.9.0 MIT, pytest-django 4.14.0, gunicorn 27.0.1, drf-spectacular 0.30.0 | Confirmed. pytest-django classifier BSD [S-02]. drf-spectacular BSD-3-Clause [S-02] | cors-headers and gunicorn are not used (D-17, D-19) |
| django-filter 26.2, licence not verified | BSD licence classifier, LICENSE text begins "Copyright (c) Alex Gaynor and individual contributors", BSD style [S-02] | allowed, but not used (D-14) |
| Local run and CSP: "whether a proxy header is trusted: by default it is not" | WRONG for DRF. With `NUM_PROXIES` unset (None) DRF throttling uses the `X-Forwarded-For` header when present and falls back to `REMOTE_ADDR` [S-07 throttling.py `get_ident`] | set `NUM_PROXIES = 0` so only `REMOTE_ADDR` is used (D-16). Without this a client could bypass a limit by sending a changing header |
| (not given) | Django 6.1 has a `MAILERS` setting; the console backend is configured through `MAILERS["default"]["BACKEND"]` and the new deployment-only check `mail.E001` flags a development-only backend in the default entry [S-06 topics/email.txt, ref/checks.txt] | the console backend is a project requirement, so `check --deploy` must silence `mail.E001` with a recorded reason (D-20) |
| psycopg LGPL-3.0, mysqlclient GPL-2.0 | psycopg 3.3.10 is `LGPL-3.0-only`; mysqlclient 2.3.2 is `GPL-2.0-or-later` [S-02] | both outside the allowed list; rejected (D-08) |
| lightningcss MPL-2.0 | Confirmed: lightningcss 1.33.0 and its 11 platform packages are MPL-2.0 [S-01]; the probe lockfile lists them (below) | D-05 licence decision |
| axe-core MPL-2.0 | Confirmed: axe-core 4.14.1 and @axe-core/playwright 4.14.1 are MPL-2.0; @playwright/test 1.66.1 and playwright-core 1.66.1 are Apache-2.0 [S-01] | D-26 |

Probe lockfile (run in the sandbox, `npm install --package-lock-only --ignore-scripts`, the direct dependencies of D-01, 491 packages, not the final lockfile): MIT 426, ISC 16, Apache-2.0 15, MPL-2.0 14, BSD-2-Clause 9, BSD-3-Clause 5, 0BSD 2, BlueOak-1.0.0 2, `(Apache-2.0 AND BSD-3-Clause)` 1 (@bufbuild/protobuf), CC-BY-4.0 1 (caniuse-lite). Outside the allowed list: MPL-2.0 (axe-core, @axe-core/playwright, lightningcss and 11 platform binaries), CC-BY-4.0 (caniuse-lite), and the compound id. The real lockfile is audited by the licence script in batch 1.1; these results show what to expect.

Bundle size measured here: Bootstrap 5.3.9 `bootstrap.min.css` is 232360 bytes, 30812 bytes gzipped [S-19]. Tailwind output size depends on the classes used and cannot be measured before the app exists; it is measured in batch 2.5 and the budget is set from that run (never from a guess).

## D. Decisions

### D-01 Versions and exact pins
- Decision: Angular 22.3.4 family, Django 6.1.4, DRF 3.18.3, Python 3.12 (CI and local), Node 24 (CI uses the 24 line, must satisfy `^24.15.0`; the sandbox has 24.24.0).
- Options: Angular 21 LTS line (21.2.28 per dist-tag `v21-lts` [S-01]); Django 5.2 LTS; both rejected. Newest stable lines chosen so the project starts on current security fixes and current APIs (signal forms, zoneless default).
- Why: security (current line gets fixes), correctness (DRF 3.18.3 declares Django 6.1 support [S-07]). Lost: smaller change (an LTS line would be older but more documented).
- Pins, exact, no ranges (npm `frontend/package.json`, 2026-12-22 registry values [S-01]): @angular/core, common, compiler, forms, router, platform-browser, platform-server, compiler-cli, cdk 22.3.4; @angular/build, @angular/cli, @angular/ssr 22.3.2; typescript 6.0.3; rxjs 7.8.2; tslib 2.8.1 (the latest is 2.9.1, but 2.8.1 is what the probe resolved; Part 1.1 pins whatever `npm ci` locks and records it); @ngrx/signals 22.0.1; tailwindcss, @tailwindcss/postcss 4.3.5; postcss 8.5.35; vitest 5.1.2, @vitest/coverage-v8 5.1.2, jsdom 31.3.0 (Angular new projects ship both [S-04]); eslint 10.17.0, angular-eslint 22.9.0, typescript-eslint 8.77.0; prettier 3.10.3; @playwright/test 1.66.1; @axe-core/playwright 4.14.1; openapi-typescript 7.13.0 (D-15). Batch 1.1 may adjust a patch version only if `npm view` shows it is gone, and records it here.
- Pins, exact (`backend/requirements.in` and compiled `backend/requirements.txt` with hashes, D-02) [S-02]: Django 6.1.4, djangorestframework 3.18.3, drf-spectacular 0.30.0, whitenoise 6.12.0, pytest 9.2.0, pytest-django 4.14.0, pytest-cov 7.1.0, coverage 7.18.0, pip-audit 2.10.1, pip-tools 7.7.0 (build tool only), pip-licenses 6.0.2. Transitive Python packages are whatever the compile locks.
- Not used on purpose: @angular/material, @angular/aria, bootstrap, @ng-bootstrap/ng-bootstrap, django-cors-headers, django-filter, gunicorn, psycopg, mysqlclient, djoser, zod (each with its decision below).

### D-02 Package rules
- Exact versions in package.json and requirements (no `^`, `~`, `>=`); committed `package-lock.json`; `backend/requirements.txt` compiled with `pip-compile --generate-hashes` and installed with `pip install --require-hashes -r` in CI and in `scripts/run-local.sh` (pip supports `--require-hashes`; pip-tools 7.7.0 BSD-3-Clause generates them [S-02]; the exact flag behaviour is checked when batch 1.1 runs it).
- `npm ci --ignore-scripts` in CI. `npm audit` and `pip-audit` run in the CI job `audit` (GitHub Actions only; the sandbox cannot be relied on to reach the advisory services). An accepted advisory is recorded in this file with ID, package, reason and expiry date, and the audit script reads that list; there is none today.
- Every GitHub Action is pinned by full commit SHA, minimal `permissions:` per workflow (`contents: read` by default). SHAs looked up on 2026-12-22 with `gh api` and checked to be commits (tags are lightweight, type `commit`) [S-15]:

| Action | Tag | Commit SHA |
|---|---|---|
| actions/checkout | v7.0.1 | 3d3c42e5aac5ba805825da76410c181273ba90b1 |
| actions/setup-node | v7.2.0 | 8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce |
| actions/setup-python | v7.1.0 | 6d4fd22b20465ccc0f7354476588e8df7c9ca0e0 |
| actions/upload-artifact | v7.0.2 | cf430e030ddbb5b0abf93d22962f4752f3646cd9 |
| actions/download-artifact | v8.0.2 | 9000827ccba6bdab643e8b6fd33ac0654aef8333 |
| actions/configure-pages | v6.0.0 | 45bfe0192ca1faeb007ade9deae92b16b8254a0d |
| actions/upload-pages-artifact | v5.0.1 | 184611a949513b20f61dfa428290541c8711cfdf |
| actions/deploy-pages | v5.0.1 | 368f82528645a54fb793d4d04e342629a3f51346 |

  Only these eight Actions are allowed. A build session that needs another one re-verifies the SHA and adds a row. No third-party Action is used (secret scan and licence audit are own scripts, D-27).
- Why: security first, correctness second. Lost: smaller change (hash-locked requirements add a compile step).

### D-03 Zoneless or zone.js
- Decision: zoneless (no zone.js). Angular 21 and later are zoneless by default and `provideZoneChangeDetection` must not be used [S-04 zoneless.md]. Tests use `await fixture.whenStable()` [S-04].
- Options: zone.js (still supported as a peer dependency, `~0.15 || ~0.16` [S-01]). Rejected: more payload, patches browser APIs, no benefit here.
- Why: correctness (default path, least surprise), smaller change, less code. `provideCheckNoChangesConfig` is developer preview [S-04] and is not used.

### D-04 Which Angular features are stable in 22.3.4
- Read from `@publicApi` markers [S-05] and the guides [S-04]: `signal` (publicApi 17.0), `effect` and `linkedSignal` (20.0), `resource` and `httpResource` (22.0), signal forms `form()` (22.0, with one member `experimentalWebMcpTool` marked `@experimental`), zoneless (default, D-03), built-in control flow (the control-flow guide has no preview label; `@if`, `@for` used), Vitest as the default test runner of new CLI projects [S-04 testing/overview.md]. Not verified: whether `ng test` with the `unit-test` builder is labelled stable (the guide says only that migration from Karma is experimental). Not verified: stability of any `@angular/aria` directive (the guide and package exist, version 22.3.4 published 2026-12-16 [S-01]; no stable marker was read). `no-experimental` and `no-developer-preview` ESLint rules exist in `@angular-eslint/eslint-plugin` [S-16] and are switched on so a build session cannot use an unstable API by accident.
- Decision: use signals, effect, linkedSignal, control flow, zoneless, Vitest. Do not use `@angular/aria` (D-07). Do not use `httpResource` for bookings (writes need an interceptor-friendly `HttpClient`; `resource` family is new and adds a second way to call the API).

### D-05 CSS approach: Tailwind, Bootstrap, plain CSS or Material
- Options and findings:
  - Tailwind CSS 4.3.5 with `@tailwindcss/postcss` and `postcss`, set up by `.postcssrc.json` and `@import 'tailwindcss'` as angular.dev describes [S-04 tailwind.md]. Output is compiled static CSS. Build-time dependency `lightningcss` 1.33.0 and 11 platform binaries are MPL-2.0 [S-01]; `@tailwindcss/node` 4.3.5 depends on it [S-01]. The package is used only by the build, not shipped.
  - Bootstrap 5.3.9 CSS only (232360 bytes, 30812 gzipped [S-19]) with `@ng-bootstrap/ng-bootstrap` 21.0.0 (MIT, peers Angular 22, `@popperjs/core`, `@angular/localize` [S-01]). Default look is recognisable and needs heavy theming; ng-bootstrap brings its own accessibility behaviour that would need its own keyboard and axe notes.
  - Plain CSS with the tokens of UIUX.md only: no extra package, no licence decision, most code to write.
  - Angular Material 22.3.4 (MIT): strong accessibility base, but a recognisable Material look, component styles inserted at runtime (needs a style nonce or `'unsafe-inline'`, D-24) and a large component set that the design does not need.
- Decision: Tailwind CSS 4.3.5 with the tokens of UIUX.md defined once as CSS custom properties per theme and mapped into the Tailwind theme (`@theme`), plus own components on the CDK (D-07). This is the default recommendation and no reason against it was found.
- Licence decision (names the package): `lightningcss` 1.33.0 and `lightningcss-<platform>` 1.33.0 (MPL-2.0) are accepted as build-time dependencies, not shipped in the bundle, not modified, `devDependencies` only. The licence audit script lists them as an explicit exception. MPL-2.0 is file-level copyleft and applies to the library's own files, which are not distributed with this project. Re-check if the dependency ever moves to `dependencies`.
- Why: security (static compiled CSS, no JavaScript from the CSS library, no inline styles needed), then correctness and the owner's stated criterion that the design is the point. Lost: smaller change and less code (plain CSS or Bootstrap would be shorter to start). Bundle size: Tailwind ships only used classes; the number is measured in batch 2.5 [S-19 for Bootstrap].
- Rule: components use utility classes and token variables only. No hardcoded colour in a component or a template (a lint check in batch 1.3 scans for hex, `rgb(` and named colours outside `tokens.css`). Angular component `styles` are avoided; if a component needs CSS it goes through the global stylesheet or Tailwind `@apply`.

### D-06 Fonts
- Decision: system font stack, no web font file.
- Options: self-hosted Inter via `@fontsource-variable/inter` 5.3.2, licence `OFL-1.1` [S-01], which is outside the allowed list and would need its own licence record and a subset file; system stack needs nothing.
- Why: security (no third-party request, nothing to host), less code, performance (no font download, no layout shift from font swap). Lost: a distinctive typeface. The owner may choose a typeface later: that needs an OFL-1.1 licence decision, a subsetting step and a `font-display: swap` rule; NF-PERF-03 then applies.

### D-07 CDK plus own components, Aria, Material
- Decision: `@angular/cdk` 22.3.4 (MIT) for `LiveAnnouncer`, `FocusTrap` and `A11yModule`, `Overlay`, `Dialog`; own components for button, field, stepper, session card, toast. `@angular/aria` is not used and Material is not used.
- Why: the owner wants the UI to be their own design; `@angular/aria` stability was not verified (D-04). No component counts as accessible until the project's own keyboard and axe checks say so, whichever library it comes from.
- Note for CSP: CDK components may insert style elements at runtime; that is tested in batch 2.5 and settled in D-24.

### D-08 Database
- Decision: SQLite through Django, file `backend/.local/db.sqlite3` (gitignored via `.local/`).
- Options: PostgreSQL through `psycopg` 3.3.10 (LGPL-3.0-only [S-02], outside the allowed list; needs a server, so the visitor could not run it with one script); MySQL or MariaDB through `mysqlclient` 2.3.2 (GPL-2.0-or-later [S-02], outside the list, needs a server and system libraries). Both rejected. The owner's earlier project used MySQL; only the idea of a real database is kept.
- Why: security (no network database service, no copyleft driver), correctness (SQLite is a real SQL database with CHECK, UNIQUE and FK enforcement, which Django enables per connection), smaller change. Lost: scale and concurrent write throughput (SQLite has one writer; fine for a demo that runs one local process).
- Alternative recorded: PostgreSQL is a drop-in change of `DATABASES` plus a driver licence decision; `select_for_update` then works (D-09).

### D-09 How overbooking is prevented
- Facts read [S-06 ref/databases.txt]: SQLite has three transaction modes `DEFERRED` (default), `IMMEDIATE`, `EXCLUSIVE`, set with `OPTIONS["transaction_mode"]`; `IMMEDIATE` "makes sure your transactions wait until `timeout` before raising Database is Locked" and transactions should be short; `ATOMIC_REQUESTS` is discouraged with those modes; `QuerySet.select_for_update()` "has no effect" on SQLite.
- Decision: `OPTIONS = {"transaction_mode": "IMMEDIATE", "timeout": 20}`, no `ATOMIC_REQUESTS`; the create, change and restore services run inside `transaction.atomic()`, read the confirmed seat total of the session inside it, compare to capacity, then insert or update. With `IMMEDIATE` the write lock is taken at `BEGIN`, so two bookings for the same session are serialised by SQLite and the second sees the first. Capacity is the same rule for create, change (to the new session) and restore.
- Options rejected: a denormalised `booked_seats` counter with a CHECK constraint (a derived value, breaks third normal form, and one more thing to keep in step); `select_for_update` (no effect on SQLite); an application lock (breaks with a second process); a unique constraint trick (cannot express a sum).
- Proof: batch 7.3 fires parallel HTTP requests at the real running server (threads against `127.0.0.1`), more requests than seats, and asserts the confirmed total never exceeds capacity and that exactly capacity-worth succeed and the rest get E_SESSION_FULL. A lock-timeout (SQLite "database is locked") is mapped to a retryable 503 `E_BUSY`, never to a booking. Not run here (Django cannot run in the sandbox); first run is in GitHub Actions.
- Why: correctness first. Lost: simplicity (the mode is a setting plus a test that must exist).

### D-10 Search
- Decision: server-side search for the real build (ORM `Q` objects with `icontains` on title, summary, description and a normalised tag text, parameters only, no raw SQL). The Demo build filters the same data in the browser with the same rules, and both pass the same contract tests with the same fixtures (F-API-02).
- Options: full-text (SQLite FTS5 through raw SQL, rejected: raw SQL and not portable); trigram or search vectors (PostgreSQL only).
- `LIKE` wildcards in the visitor's text (`%`, `_`) are escaped so they match literally (test).
- Why: security (parameterised), correctness (identical results in both builds), smaller change.

### D-11 Pagination, filtering, ordering
- Decision: `PageNumberPagination` with a page size of 12 for classes and 20 for sessions, `page_size` query parameter allowed, hard maximum 50, written once in SPEC.md section 5.3. Ordering with DRF `OrderingFilter` limited to an allowlist; search with the project's own query code (the `q` rules need normalisation and a cap that `SearchFilter` does not give; `SearchFilter` is used only if it can take the normalised value). Filters (`level`, `max_price`, `min_duration`, `max_duration`, `day`) are validated query serializers in the view.
- Why: smaller change and fewer packages (D-14).

### D-12 Error body
- Decision: RFC 9457 problem details [S-11] with media type `application/problem+json`, members `type` (a relative URI such as `/problems/session-full`, no network lookup), `title`, `status`, `detail`, `instance` (not used), and extension members `code` (the stable E_ code) and per-error extras (`errors` list of `{field, code, message}` for validation; `alternatives` for E_SESSION_FULL; `quote` for E_PRICE_CHANGED; `retry_after` seconds for E_RATE_LIMIT). RFC 9457 says problem types may define extension members and clients must ignore unknown ones [S-11 section "Extension Members"]. The Angular client branches on `code` only, never on `detail` text (the RFC says consumers should not parse `detail` [S-11]).
- Options: DRF default `{"detail": ...}` (not stable per failure); a private envelope (no standard). Rejected.
- Why: correctness and consistency. Lost: smaller change (a custom exception handler is needed).

### D-13 REST conventions
- Plural nouns and `/api/v1/` prefix; statuses 200, 201 with `Location`, 204 only for no body (none used in v1), 400, 404, 405, 409, 412, 413, 415, 428, 429, 503; `PATCH` for partial change; no `PUT`; no `DELETE` on bookings (cancel is a status change, the row stays for audit); safe methods have no side effects (a lookup never changes anything, a quote is `POST` because it takes a body and the apply-code check must not be cacheable). The status code meanings were checked against RFC 9110 by the owner's brief; the RFC 9110 and RFC 6585 texts could not be fetched from the sandbox (rfc-editor.org not reachable), so the 412, 428 and 415 meanings are "not verified in this task" and must be re-read by the session that implements batch 6.2.
- Version conflict: `If-Match` header carrying the booking's `ETag` (the quoted version number, for example `"3"`). A mismatch answers 412 `E_VERSION_CONFLICT`; a missing header answers 428 `E_PRECONDITION_REQUIRED`. 409 is kept for state conflicts (session full, state not allowed). Reason: `If-Match` with 412 is the HTTP mechanism for lost-update protection; the body variant would need a private rule. Lost: smaller change (header handling in the client).
- Email proof: the booking e-mail travels in the request header `X-Booking-Email`, not in the URL, so it does not appear in access logs or browser history. Alternative `GET ...?email=` rejected for that reason.

### D-14 Libraries
- django-filter 26.2: BSD licence [S-02], allowed, NOT used: the five filters are simple and validated by small serializers; one more package and its Django-version coupling is not earned.
- drf-spectacular 0.30.0: BSD-3-Clause [S-02], used (D-15). Its dependencies uritemplate (`BSD 3-Clause OR Apache-2.0`), PyYAML (MIT), jsonschema (MIT), inflection (MIT), attrs (MIT) were read [S-02]; the licence audit must accept SPDX `OR` expressions when one alternative is allowed. asgiref (BSD-3-Clause in the licence field), tzdata (Apache-2.0) and sqlparse (classifier "BSD License") have no SPDX expression in the metadata; the pip licence script uses a reviewed override list for exactly these names.
- whitenoise 6.12.0: MIT [S-02], used to serve the hashed Angular assets from Django (D-24).
- zod 4.6.7: MIT but 6148944 bytes unpacked [S-01]. NOT used: a small hand-written validator module (`frontend/src/app/core/validation`) with one function per contract type is enough for about ten shapes and ships far fewer bytes. Lost: less code (zod would write less code).
- django-cors-headers 4.9.0: not used (D-17). gunicorn 27.0.1: not used, the local run and CI use Django's `runserver` bound to 127.0.0.1 (single process, documented in SPEC.md known limitations); a production server is out of scope.

### D-15 OpenAPI and client types
- Decision: drf-spectacular generates `contracts/openapi.json` (committed, regenerated in CI; CI fails if the committed file differs from a fresh generation). A script validates every example in `contracts/` against the schema. Angular types in `frontend/src/app/core/api/generated.ts` are generated with `openapi-typescript` 7.13.0 (MIT [S-01]; its dependency `@redocly/openapi-core` is audited in batch 2.2) and CI fails if the generated file is out of date.
- Options: hand-written types plus a check script (more code, weaker link to the schema); no types check (rejected).
- Why: correctness. Lost: smaller change (one more dev package; its transitive licences are not verified yet, so batch 2.2 must run the licence audit before the pin lands, and fall back to the hand-written check if one is outside the list).

### D-16 Rate limit numbers and client address
- Decision: DRF `ScopedRateThrottle` with `DEFAULT_THROTTLE_RATES` numbers written once in SPEC.md section 5.4 (catalog_read 60/min, quote 30/min, discount_apply 10/min, booking_create 10/min, booking_lookup 10/min, booking_change 10/min). The three numbers the brief names (60, 10, 10) are used as given; quote, discount_apply and booking_change are chosen here, not measured, because a visitor can change participants or retry a code many times in one minute but not ten times per second.
- Client address: `NUM_PROXIES = 0`, so only `REMOTE_ADDR` is used (see V: DRF's default trusts `X-Forwarded-For` [S-07]). A test sends a changing `X-Forwarded-For` and shows the limit still trips. If the project is ever put behind a proxy, `NUM_PROXIES` must be set to the proxy count first.
- Counters live in Django's cache; the default is `LocMemCache`, which is per process and is lost when the process restarts [S-07 throttling.md "Setting up the cache"]. The local run and CI use one process, so it works; with several workers each worker counts separately and the effective limit is the number times the workers (recorded as a known limit). DRF's own text says throttling is not a security measure against determined attackers and uses non-atomic cache operations so counts can be fuzzy [S-07]; the project states this in docs/SECURITY.md.
- DRF sets `Retry-After` when the throttle's `wait()` returns a number [S-07]; the project's exception handler adds the E_RATE_LIMIT body.
- No test bypass: no setting or environment variable raises or removes a limit. Tests stay inside the limits by design (D-28). A script (`scripts/check-no-bypass.mjs`, batch 7.2) fails CI when a settings file reads a throttle rate from the environment.

### D-17 CORS and CSRF
- CORS: not needed and not installed. Development uses the Angular dev server proxy (`proxy.conf.json` forwarding `/api` to Django); CI and the local run serve the built Angular app from Django on the same origin. No `Access-Control-Allow-*` header is sent (a test asserts it). Lost: none for the owner's workflow.
- CSRF: the API has no cookie authentication (no customer accounts, D-18), so there is no ambient credential that a cross-site page could use. DRF `authentication_classes = []` means DRF does not enforce CSRF. The API accepts only `application/json` (415 otherwise), so a cross-site HTML form or `text/plain` request cannot create a booking, and no CORS headers are sent so a cross-origin script cannot read responses. Django's `CsrfViewMiddleware` stays on for the admin. The admin uses a session cookie and the CSRF cookie; these are the only cookies Django sets.

### D-18 Guest booking, no accounts
- Decision: guest booking proved by reference and e-mail. No customer accounts, no djoser, no tokens.
- Why: smaller scope, less personal data (no password, no profile), no token storage in the browser, fewer attack surfaces; the project's point is the booking flow. Alternative: accounts with DRF token or session authentication and a "my bookings" list; costs a sign-up flow, password reset, and storage decisions that do not add UI/UX proof.
- Consequence: enumeration protection is by an unguessable reference (D-31) and the same answer for a wrong e-mail and an unknown reference (F-MAN-01).

### D-19 Tests and runners
- Backend: pytest 9.2.0 with pytest-django 4.14.0 and pytest-cov 7.1.0. Why over Django's runner: fixtures, parametrisation for the hostile-input corpus and the exact-limit throttle tests, and `--cov`. Lost: one more package. The concurrency test uses `live_server` with threads against the real HTTP server and a file-backed SQLite database (a `transactional_db`; `:memory:` SQLite is not shared across threads).
- Frontend unit and component tests: Angular's default runner, Vitest 5.1.2 with jsdom 31.3.0 [S-04]. End-to-end: @playwright/test 1.66.1 with @axe-core/playwright 4.14.1, only in GitHub Actions (the sandbox cannot run Playwright). Contract tests on both sides over `contracts/`.
- Scripts: `node --test` (Node's built-in runner, no package).
- Not run in this task: any of the above except Node script tests.

### D-20 Console email under Django 6.1
- Facts [S-06 topics/email.txt, ref/checks.txt, releases/6.1.txt]: the console backend exists (`django.core.mail.backends.console.EmailBackend`) and in 6.1 is selected through `MAILERS["default"]["BACKEND"]`; `EMAIL_BACKEND` is described as the older setting kept for compatibility. `mail.E001` (deployment check) reports a development-only backend in the `default` entry; `mail.W001` warns when MAILERS has no `default`.
- Decision: use `MAILERS` with the console backend (nothing is sent anywhere). `manage.py check --deploy` runs in CI; `mail.E001` is added to `SILENCED_SYSTEM_CHECKS` with the comment "console mailer is the product requirement; nothing is sent". A test asserts that the silenced list holds exactly that one id so nothing else is hidden. Not verified in a running Django (not runnable here): the exact `MAILERS` dictionary shape; batch 5.2 reads `topics/email.txt` section "Configuring mailers" before writing it.
- Header injection: names and e-mail addresses with CR, LF, NUL or other control characters are rejected by the validation rules (SPEC.md 5.5) before any mail is built; Django's own mail classes also refuse newlines in headers (not re-verified here).

### D-21 Time zones
- Decision: store UTC (`USE_TZ = True`, `TIME_ZONE = "UTC"`), return UTC instants as ISO 8601 with `Z` (RFC 3339 offset form), show every time in the studio's zone `Asia/Singapore` (UTC+8, no daylight saving) with the zone named, plus the visitor's local time when the browser zone differs, using `Intl.DateTimeFormat`. "Day" filters and "sessions by day" are computed in the studio zone. Tests run with a fixed `TZ` in CI and one test with a different zone (batch 7.4).
- Options: store local time (ambiguous, breaks with a zone change); return local offsets (`+08:00`) from the API (the client still converts; `Z` is simpler to compare). Why: correctness. The brief says "with offset"; `Z` is the UTC offset designator, recorded here.

### D-22 How steps are routed and state ownership
- Decision: steps are routes: `/book/time`, `/book/details`, `/book/review`, `/book/confirmation`, with the chosen class and session in query parameters (`?class=<slug>&session=<id>`); a route guard blocks a step when the earlier step's data is missing and redirects to the first missing step with a message. The browser Back button works because every step is a history entry. Ownership table in SPEC.md section 6.
- SignalStore versus a plain signal service: `@ngrx/signals` 22.0.1 `signalStore` for the draft and the flow state [S-01], because the owner wants to explore it and it gives one place for state, computed values and an explicit method per action. A plain signal service would be less code and one fewer package; lost: smaller change and less code. The decision is recorded as owner-driven (the brief names SignalStore).
- Reactive Forms versus signal forms: Reactive Forms. Signal forms `form()` carry `@publicApi 22.0` [S-05] and are stable in 22.3.4, so the brief's condition is met. Reactive Forms still chosen for correctness: mature touched, dirty and status behaviour for "validate after leaving the field", and the error-summary and `aria-describedby` patterns are well known. Lost: the owner's interest in new APIs. The switch is a product choice the owner can make later; the draft and the form are separate so the form library can change without changing the store.

### D-23 Pages demo versus the real build
- Decision: one code base, two build configurations. `real` provides `HttpBookingApi` (HTTP to `/api/v1`); `demo` provides `DemoBookingApi` (localStorage key `kc.demo.v1`, data from a static `demo-seed.json` and `demo-rates.json`, sessions generated relative to the visitor's today with the same weekly schedule as the seed command) behind the TypeScript interface `BookingApi`. The Pages site is the DEMO build: it never talks to Django. Both implementations run the same contract tests over `contracts/`. The demo build shows the fixed banner "Demo mode: your booking is kept in this browser only; the real version stores it in a Django database". Throttling, 412 version conflicts and capacity races are reproduced by the demo only as far as the contract tests need (single tab); this is a known limitation.
- Why: GitHub Pages is static hosting [S-10]; no cloud and no third party are allowed.

### D-24 Content Security Policy, Trusted Types and serving
- Facts: Angular's minimal policy is `default-src 'self'; style-src 'self' 'nonce-...'; script-src 'self' 'nonce-...'`. Angular inserts `<style>` elements for component styles at runtime, which need a per-response nonce (set with `ngCspNonce` on the root element or the `CSP_NONCE` token) or `'unsafe-inline'` in `style-src`. `security.autoCsp` hashes inline scripts but covers scripts only, writes a `<meta>` tag, cannot be used with server-side rendering, and its `frame-ancestors`, `report-uri` and `sandbox` directives are ignored in meta [S-03]. Inline scripts only appear when critical-CSS inlining or subresource integrity are on; with both off, `script-src 'self'` works [S-03]. Trusted Types policies: `angular` (required when enforced), `angular#bundler` (lazy chunks), `angular#unsafe-bypass` (only if `bypassSecurityTrust*` is used), `angular#unsafe-jit`, `angular#unsafe-upgrade` [S-03]. Header example from the guide: `trusted-types angular; require-trusted-types-for 'script';`, and the guide notes `angular#bundler` is used by the CLI bundler for lazy chunks.
- Django 6.0 and 6.1 [S-06 ref/csp.txt, releases]: `django.middleware.csp.ContentSecurityPolicyMiddleware`; settings `SECURE_CSP` (enforced) and `SECURE_CSP_REPORT_ONLY`; constants in `django.utils.csp.CSP` including `CSP.SELF` and `CSP.NONCE`; per-view overrides `django.views.decorators.csp.csp_override` and `csp_report_only_override` (they replace, not merge; an empty mapping disables the header for that view); nonce through the `django.template.context_processors.csp` context processor; the template tag `csp_nonce_attr` and nonce attributes on admin templates are new in 6.1; system check `security.W027` warns when `CSP.NONCE` is used without the context processor.
- Decision, real build: Django serves everything on one origin. WhiteNoise 6.12.0 serves the hashed Angular files (`script-src 'self'`); a small Django view serves `index.html` and puts a per-response nonce into the `ngCspNonce` attribute of the root element and into the header, so `style-src 'self' 'nonce-<n>'`. The build sets `optimization.styles.inlineCritical = false` and no subresource integrity, so no inline script exists. Enforced policy (from batch 7.4; report-only before): `default-src 'self'; script-src 'self'; style-src 'self' 'nonce-<n>'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'; require-trusted-types-for 'script'; trusted-types angular angular#bundler`. The admin gets its own `csp_override` policy (same without Trusted Types until the admin is shown to work with them; recorded in docs/SECURITY.md). API JSON responses get `default-src 'none'; frame-ancestors 'none'`.
- Not verified, to be proven in batch 2.5 with an enforced-policy page load in GitHub Actions: that Angular 22 and the CDK work under this exact policy with the nonce, including `require-trusted-types-for`. Fallback if the nonce cannot be applied: `style-src 'self' 'unsafe-inline'` as angular.dev documents for static hosts, recorded here with the reason.
- Decision, Pages build: GitHub Pages cannot send headers, so the demo build ships a `<meta http-equiv="Content-Security-Policy">` with `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'self'; object-src 'none'`. MDN states `frame-ancestors`, `sandbox` and `report-uri` are not supported in a meta element [S-08], so clickjacking protection, reporting and Trusted Types cannot be relied on there. The README says the Pages site is less protected than the real build. `autoCsp` is not used (it cannot be combined with prerendering, D-25).
- Rejected: Django nonce in every static file; a separate static server (a second program, a second place for headers).
- Theme without a flash (NF-DM-02): a tiny external script `theme-init.js` loaded synchronously in `<head>` (`<script src="theme-init.js"></script>`, no `defer` or `async`) reads `kc.theme` and sets `data-theme` and `color-scheme` on `<html>` before first paint. Allowed by `script-src 'self'`. Rejected: an inline script with a CSP hash (the hash changes with every edit and `autoCsp` and prerendering interfere).

### D-25 SEO, prerendering and the Pages 404
- robots.txt versus noindex: Google states robots.txt is "not a mechanism for keeping a web page out of Google" and that for `noindex` to work "the page ... must not be blocked by a robots.txt file ... the crawler will never see the noindex rule" [S-09]. Decision: private pages carry `<meta name="robots" content="noindex">` and are NOT disallowed in robots.txt; they stay out of the sitemap.
- Prerender: `@angular/ssr` 22.3.2 supports prerendering routes at build time; `outputMode: "static"` creates a fully static app; `RenderMode.Prerender` with `getPrerenderParams` for parameterised routes; prerendering "may add significant time to your production builds", needs code that does not depend on browser APIs, and many parameterised pages add to deployment size [S-04 ssr.md]. Decision: prerender the public routes (`/`, `/classes`, `/classes/:slug` for the six seeded slugs, `/about`, `/accessibility`, `/privacy`) for the Pages (demo) build only; the real build stays client-rendered. Cost: two more packages (`@angular/ssr`, `@angular/platform-server`, both MIT [S-01]), build time, and browser-only code (localStorage, Intl zone, `window`) guarded by `isPlatformBrowser`. `autoCsp` not used with prerendering [S-03].
- Pages 404: GitHub documents creating `404.html` at the site root for nonexistent pages [S-10 creating-a-custom-404...]. The text read does not say how this behaves for a project site under `/studio-booking/` (not verified; checked at the first deployment in batch 2.5). Decision: all public routes are prerendered (so they exist as files) and `404.html` loads an external script that turns a deep link to a private route (`/studio-booking/book/time`) into `/studio-booking/?redirect=<validated path>` and the app restores the route with `Router`, accepting only paths that match a known route pattern (no open redirect).
- URL: the Pages pattern for a project site is `http(s)://<owner>.github.io/<repositoryname>` [S-10]; the canonical base is `https://jewkoh.github.io/studio-booking/` (host names are case-insensitive; the owner name is lower-cased). Canonicals are only written after batch 2.5 confirms the deployment URL from the `deploy-pages` output.
- Structured data: omitted. The business is fictional and the instruction forbids a made-up address or phone; JSON-LD `LocalBusiness` without an address adds nothing, and a "demo" flag has no schema.org field. Reason: correctness (no false claim).
- Lighthouse: batch 8.2 runs it only if a free route exists in Actions without a new third-party Action (an `npx lighthouse` call would need a pinned package and a licence check, Apache-2.0 expected, not verified). Otherwise recorded as not run. No score is ever written without a run.

### D-26 Test-only packages with MPL-2.0
- Allowed licence ids (from the task brief, used by the audit script): MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0, 0BSD, BlueOak-1.0.0, CC0-1.0, Unlicense. Anything else needs a decision here.
- `axe-core` 4.14.1 and `@axe-core/playwright` 4.14.1 are MPL-2.0 [S-01]. Accepted in `devDependencies` for tests only, not shipped, not modified. Listed as explicit licence exceptions with `lightningcss` (D-05) and `caniuse-lite` 1.0.30001835 (CC-BY-4.0 data, build-time only through browserslist, not shipped). Compound id `(Apache-2.0 AND BSD-3-Clause)` of `@bufbuild/protobuf` 2.17.0 (both parts allowed) is accepted by the audit script's rule "every part of an AND, any part of an OR".

### D-27 Own scripts instead of third-party scanners
- Secret scan, licence audit, no-unsafe-html, check-docs, check-pr-body, check-seo, no-bypass are small Node scripts with `node --test` tests (FEAT-003 of this task writes the first five). Reason: no third-party Action and no extra package, which keeps D-02 small. Lost: a mature scanner finds more patterns; the script's pattern list is documented as limited.
- ESLint (S-16): `eslint-plugin-template` has `no-outerhtml` (disallows `outerHTML` because it breaks change detection; not a security rule) and `no-inline-styles`; there is no rule that forbids `[innerHTML]` or `bypassSecurityTrust*`. `eslint-plugin-no-unsanitized` 4.1.5 would cover DOM sinks but is MPL-2.0 [S-17], outside the list. Decision: the own script `check-no-unsafe-html.mjs` is the gate; ESLint adds `no-inline-styles`, `no-experimental`, `no-developer-preview`, `label-has-associated-control`, `alt-text`, `click-events-have-key-events`, `interactive-supports-focus`, `valid-aria`, `table-scope` from angular-eslint [S-16].

### D-28 Throttle-safe tests
- Decision: end-to-end flows are sequenced and share one set-up; a helper `waitForRetryAfter()` reads the header; the proof run makes fewer than the limit of calls per scope per minute by design (counted in the test plan of batch 8.2). Unit tests of throttles use Django's cache and a frozen clock to prove "trips at exactly N, resets after the window". Lesson from the owner's earlier project applied. Lost: faster e2e runs.

### D-29 Honeypot and CAPTCHA
- Honeypot: not used. A hidden field adds a field screen readers may announce and gives no protection against a targeted script; throttles and idempotency cover the abuse the demo can face.
- CAPTCHA: not used (barrier for disabled visitors, third-party script, forbidden by the no-third-party rule).

### D-30 Discount stacking, use-back, price-change policy, rounding, conversion
- One code per booking (no stacking): simpler to explain, no order-of-discounts rule.
- Use-back: cancelling a confirmed booking returns its discount use (`used_count` decremented in the cancel transaction). Restore takes the use again with an atomic conditional update (`UPDATE ... SET used_count = used_count + 1 WHERE used_count < max_total_uses`); when none is left the restore is refused with `E_DISCOUNT_INVALID` and the visitor is told to book again. The booking's frozen discount amount is never recalculated. Alternative: never give uses back (simpler, but a cancelled booking would burn a limited code).
- Price change: a class price change affects only future bookings; a stale quote on submit answers 409 `E_PRICE_CHANGED` with the new breakdown; changing the session of a booking to another time of the same class keeps the frozen price (the visitor already agreed to it and the class is the same); changing to a different class is not allowed (`E_VALIDATION`, field `session`), the visitor cancels and books again.
- Rounding: `decimal.Decimal` everywhere, `ROUND_HALF_UP` to the currency's minor unit, rounded once at the end of each step, order: subtotal, discount, final price, then conversion. Minor units come from a fixed table (SGD 2, USD 2, EUR 2, GBP 2, JPY 0) in SPEC.md 5.6 (ISO 4217 values are well known; the table is checked by a test against `Intl.NumberFormat` `resolvedOptions().maximumFractionDigits` in the frontend).
- Conversion is display only: rates come from the `ExchangeRate` table (admin maintained) and a static file for the demo; there is no live rate service (no third party, no cloud). Alternative: a free public rate API, rejected for those two constraints and because it adds a runtime dependency to a booking page. Seed rates are labelled SAMPLE RATES with a date and are not real. The studio currency SGD is authoritative: stored amounts are SGD; a converted amount is stored in the snapshot only as "what was shown" and is never used to calculate anything (a test converts there and back and asserts no stored value changes).

### D-31 Reference code, idempotency key, input rules
- Reference: `KC-` plus 8 characters from `ABCDEFGHJKMNPQRSTVWXYZ23456789` (no I, L, O, U, 0, 1), generated with `secrets.choice`, unique by constraint, retried on collision. 30 symbols to the 8th power is about 6.6e11 (30^8 = 656,100,000,000, computed from the alphabet size, not measured); with 10 lookups per minute per address a guess is impractical, and a wrong e-mail answers like an unknown reference.
- Idempotency key: client-generated UUID v4 string sent in the `Idempotency-Key` header, unique in the database. Same key and same body returns the original booking (status 200 with `Idempotency-Replayed: true`); same key with a different body answers 409 `E_IDEMPOTENCY_CONFLICT`.
- Validation rules once in SPEC.md 5.5.

### D-32 Hosting facts used
- GitHub Pages sites are static, limited to 1 GB, soft 100 GB per month bandwidth, soft 10 builds per hour (not for custom Actions workflows) [S-10]. Publishing from Actions uses `configure-pages`, `upload-pages-artifact`, `deploy-pages` (D-02 SHAs) and needs `pages: write` and `id-token: write` in the deploy job only.

### D-33 Method copied from marketplace-trust
- Read only structure and process [S-18]: SPEC.md section layout (purpose, Parts and batches, contracts and constants, requirements index, known limitations, how to work), Part folders with three documents, PROGRESS.md of at most 25 lines, review batches N.1, K-IDs. No product text, names or code were copied. The brief's Part list differs from the marketplace-trust list because this project's features differ.

### D-34 Where the brief and the build plan overlap or conflict (resolved by priority order)
- Throttling is built entirely in batch 7.2 as the brief's Part table says, so Parts 2 to 6 endpoints run unthrottled until Part 7; recorded in known limitations. Higher priority lost: security, for ordering only; the local-only demo is the reason, and the throttle scopes are already declared in SPEC.md so no endpoint is built without a named scope in its design table.
- E_PRICE_CHANGED is built in 4.2 as a quote check (`POST /api/v1/quotes/` with the shown total answers 409 when it differs) and reused by create booking in 5.2 (F-BOOK-03); the race test is in 5.2.
- Time zone display is F-TIME-01 in 3.3; the fixed-zone CI test is NF-TIME-01 in 7.4, as the brief assigns.
- NF-A11Y and NF-DM requirements are implemented where the component is built; the cross-cutting browser suites are requirements of Part 8 (F-PROOF-xx).
- Fonts: the brief's "self-hosted subset fonts" is satisfied by "no web fonts" (D-06).

### D-35 Tags as one text field, not a Tag table
- Decision: `ClassType.tags` is one text field of at most five lowercase words (docs/DATA-MODEL.md section 4). Options: a `Tag` table with a many-to-many link (strict third normal form, two more tables and a join in every search); a JSON list field (not portable to a plain `icontains` search). The search only reads the tags as text and staff edit them as one line.
- Why: smaller change and less code, correctness of the search is the same. Lost: strict normal form for one field (recorded in the data model document as an exception). Priority order: smaller change over a purist schema.
