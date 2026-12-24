# Part 2: Catalog with search and class details, design

Format: FRAMEWORK.md section 2.3. This design refers to SPEC.md for contracts (endpoints 5.2, error codes and check order 5.3, throttle scopes 5.4, input rules 5.5, money 5.6, time and studio facts 5.7, headers 5.9, storage 5.10, routes 5.11, state ownership 6). It never redefines one. Decisions are in DECISIONS.md.

## 1. Purpose and boundaries

Builds the read API for classes, the problem error body and health endpoint, the OpenAPI schema and contract check, the BookingApi interface with HttpBookingApi and DemoBookingApi, the Classes page with search and filters, Class details, Home, About, Accessibility and Privacy pages, SEO files, the Pages deployment of the demo build and the local run script.

- Owns: classes API, error handler, validators, BookingApi (catalog methods), catalog and static pages, check-seo, pages.yml, run-local.sh, docs/ACCESSIBILITY.md content check.
- Never does: sessions list (Part 3), quotes and discounts (Part 4), bookings (Parts 5 and 6), throttling (Part 7).

## 2. Endpoints

| Method | Path | Caller roles | Request schema | Response schema | Errors | F-IDs |
|---|---|---|---|---|---|---|
| GET | /api/v1/health/ | any client | none | health.ok.response | E_BUSY | F-API-01 |
| GET | /api/v1/classes/ | visitor (anonymous) | query rules of SPEC.md 5.5, unknown parameters refused; classes.list.request | classes.list.response (envelope of SPEC.md 5.8) | E_VALIDATION | F-CAT-01, NF-SEC-01, NF-SEC-15 |
| GET | /api/v1/classes/{slug}/ | visitor (anonymous) | slug rule of SPEC.md 5.5; classes.detail.request | classes.detail.response | E_NOT_FOUND | F-CAT-02 |
| GET | / | visitor (browser) | none | index.html with CSP nonce (real build) | none | NF-SEC-09 |

Method and path rules for every endpoint are in SPEC.md 5.2. Wrong verbs answer E_METHOD_NOT_ALLOWED, wrong content types E_UNSUPPORTED_MEDIA_TYPE (F-API-01).

## 3. Errors

| Code | HTTP | When | Safe message |
|---|---|---|---|
| E_VALIDATION | 400 | a field breaks a rule of SPEC.md 5.5 | Some details need fixing. |
| E_MALFORMED_JSON | 400 | body is not a JSON object | The request could not be read. |
| E_NOT_FOUND | 404 | unknown route, slug, session or booking (wrong e-mail looks the same) | We could not find that. |
| E_METHOD_NOT_ALLOWED | 405 | verb not allowed (PUT, DELETE) | That action is not available here. |
| E_PAYLOAD_TOO_LARGE | 413 | body over the cap | The request is too large. |
| E_UNSUPPORTED_MEDIA_TYPE | 415 | content type is not application/json | Only JSON is accepted. |
| E_INTERNAL | 500 | unexpected error | Something went wrong on our side. Nothing was booked. |
| E_BUSY | 503 | database lock timeout, or database not reachable on the health endpoint | The studio system is busy. Please try again. |
| E_BAD_RESPONSE | client only | response failed the client validator (client only) | The server answer could not be used. |

E_BAD_RESPONSE is a client-only code (SPEC.md 5.3).

## 4. Trust boundaries

- Visitors are anonymous. Every query parameter is validated on receipt by the rules of SPEC.md 5.5.
- Responses from the API are validated by the client with hand-written validators before use (NF-SEC-04).
- Data in localStorage (theme, currency) is validated on read.
- The demo build never calls the backend; its store is validated like a response.

## 5. Data

- Reads ClassType and Session; writes nothing.
- Static files: contracts/seed.json and contracts/rates.sample.json feed DemoBookingApi (same content as the seed command).
- Build output: sitemap.xml and robots.txt generated from the public routes (SPEC.md 5.11).

## 6. F table

Every requirement of this Part (F- and NF-IDs). Requirement text is in requirements.md.

| F-ID | Requirement | Scenario file | Part |
|---|---|---|---|
| F-CAT-01 | Class list API with search, filters, ordering, pagination | features/catalog.feature | 2 |
| F-CAT-02 | Class by slug with upcoming sessions and seats left | features/catalog.feature | 2 |
| F-API-01 | Problem error body with E_ codes and health endpoint | features/catalog.feature | 2 |
| F-API-02 | BookingApi interface, HttpBookingApi, DemoBookingApi, shared contract tests | features/catalog.feature | 2 |
| F-SRCH-01 | Search box, URL state, debounce, Enter, clear | features/catalog.feature | 2 |
| F-SRCH-02 | Filters and sorting | features/catalog.feature | 2 |
| F-SRCH-03 | Result cards and result count announced | features/catalog.feature | 2 |
| F-SRCH-04 | Loading, empty, error and too-long-query states | features/catalog.feature | 2 |
| F-SRCH-05 | Match highlighting as text spans | features/catalog.feature | 2 |
| F-CLS-01 | Class details page | features/catalog.feature | 2 |
| F-CLS-02 | Unknown slug shows the 404 page | features/catalog.feature | 2 |
| F-PAGE-01 | Home page | features/catalog.feature | 2 |
| F-PAGE-02 | About page | features/catalog.feature | 2 |
| F-PAGE-03 | Accessibility statement page | features/catalog.feature | 2 |
| F-PAGE-04 | Privacy page with the localStorage list and Clear my data | features/catalog.feature | 2 |
| F-DEMO-01 | Demo build on GitHub Pages | features/demo.feature | 2 |
| F-DEMO-02 | run-local.sh with run, down and reset | features/demo.feature | 2 |
| NF-DB-01 | Indexes match the filters actually used (query plan test) | features/quality.feature | 2 |
| NF-API-01 | REST conventions: plural nouns, version, methods, status codes, 405, 415 | features/quality.feature | 2 |
| NF-API-02 | Pagination on every list with the recorded caps | features/quality.feature | 2 |
| NF-API-03 | Time stored in UTC, ISO 8601 output | features/quality.feature | 2 |
| NF-API-04 | OpenAPI schema, contract examples and Angular types agree (CI check) | features/quality.feature | 2 |
| NF-SEC-01 | Server validation rules of 5.5 on every boundary | features/security.feature | 2 |
| NF-SEC-02 | Store text as typed, escape on output, no stripping | features/security.feature | 2 |
| NF-SEC-04 | Client validators for API responses and storage | features/security.feature | 2 |
| NF-SEC-09 | Django serves the Angular build with the strict policy and nonce | features/security.feature | 2 |
| NF-SEC-10 | Pages build meta CSP with supported directives only | features/security.feature | 2 |
| NF-SEC-12 | URL output rules (route parameters validated, no user text in href, src, style) | features/security.feature | 2 |
| NF-SEC-15 | Hostile corpus file and search API tests | features/security.feature | 2 |
| NF-A11Y-07 | docs/ACCESSIBILITY.md criteria table and the public statement | features/accessibility.feature | 2 |
| NF-DM-07 | Illustrations and icons use theme colours | features/darkmode.feature | 2 |
| NF-FE-06 | Plurals handled | features/quality.feature | 2 |
| NF-FE-09 | Lazy-loaded routes | features/quality.feature | 2 |
| NF-PERF-01 | Bundle size measured in Actions and a budget set from it | features/quality.feature | 2 |
| NF-SEO-01 | Unique title, description, canonical, one h1, lang per public page | features/seo.feature | 2 |
| NF-SEO-02 | Open Graph and Twitter tags with an original image | features/seo.feature | 2 |
| NF-SEO-03 | sitemap.xml from public routes and robots.txt with Sitemap line | features/seo.feature | 2 |
| NF-SEO-04 | Private pages carry noindex and are not disallowed | features/seo.feature | 2 |
| NF-SEO-05 | Prerendered public routes and Pages 404 fallback | features/seo.feature | 2 |
| NF-SEO-06 | check-seo script in CI | features/seo.feature | 2 |
| NF-PRIV-01 | No cookies of its own, localStorage listed, only name and e-mail kept | features/seo.feature | 2 |
| NF-PRC-01 | Senior review batch N.1 (rollout, Parts 2 to 8) | features/quality.feature | 2 |

## 7. T table

Each T-ID covers exactly one F-ID or NF-ID. A test name carries its T-ID (FRAMEWORK.md 1.1). Levels: unit, API, component, e2e. "unit" for a script means a node --test test; "e2e" tests run in GitHub Actions only.

| T-ID | F-ID | Level | Description |
|---|---|---|---|
| T-CAT-001 | F-CAT-01 | API | Search matches title |
| T-CAT-002 | F-CAT-01 | API | Search matches tags and description |
| T-CAT-003 | F-CAT-01 | API | Filters combine |
| T-CAT-004 | F-CAT-01 | API | Day filter uses the studio zone |
| T-CAT-005 | F-CAT-01 | API | A percent sign matches literally |
| T-CAT-006 | F-CAT-01 | API | A bad level is refused |
| T-CAT-007 | F-CAT-01 | API | A long query is cut |
| T-CAT-008 | F-CAT-01 | API | Ordering and pages |
| T-CAT-009 | F-CAT-01 | API | An unknown ordering is refused |
| T-CAT-010 | F-CAT-01 | unit | Contract: HttpBookingApi and DemoBookingApi both pass the examples of contracts/ for this requirement |
| T-CAT-011 | F-CAT-02 | API | A class with sessions |
| T-CAT-012 | F-CAT-02 | API | Past sessions are hidden |
| T-CAT-013 | F-CAT-02 | API | Unknown slug |
| T-CAT-014 | F-CAT-02 | API | A malformed slug looks the same |
| T-CAT-015 | F-CAT-02 | unit | Contract: HttpBookingApi and DemoBookingApi both pass the examples of contracts/ for this requirement |
| T-API-001 | F-API-01 | API | Health is up |
| T-API-002 | F-API-01 | API | An unknown route is a problem body |
| T-API-003 | F-API-01 | API | DELETE is not allowed |
| T-API-004 | F-API-01 | API | Wrong content type |
| T-API-005 | F-API-01 | API | Body too large |
| T-API-006 | F-API-01 | API | Broken JSON |
| T-API-007 | F-API-01 | API | Raw input is not echoed |
| T-API-008 | F-API-01 | unit | Contract: HttpBookingApi and DemoBookingApi both pass the examples of contracts/ for this requirement |
| T-API-009 | F-API-02 | API | Both implementations pass the same contract |
| T-API-010 | F-API-02 | API | The build picks the implementation |
| T-API-011 | F-API-02 | API | A wrong shape is an error |
| T-SRCH-001 | F-SRCH-01 | component | The search has a visible label |
| T-SRCH-002 | F-SRCH-01 | component | Typing searches after a pause |
| T-SRCH-003 | F-SRCH-01 | component | Enter searches at once |
| T-SRCH-004 | F-SRCH-01 | component | A shared URL restores the search |
| T-SRCH-005 | F-SRCH-01 | component | Back restores the earlier search |
| T-SRCH-006 | F-SRCH-01 | component | Clear search |
| T-SRCH-007 | F-SRCH-02 | component | Level filter |
| T-SRCH-008 | F-SRCH-02 | component | Price and duration filters |
| T-SRCH-009 | F-SRCH-02 | component | Day filter |
| T-SRCH-010 | F-SRCH-02 | component | Sort by lowest price |
| T-SRCH-011 | F-SRCH-02 | component | Clear all filters |
| T-SRCH-012 | F-SRCH-03 | component | Cards show the facts |
| T-SRCH-013 | F-SRCH-03 | component | The count is announced |
| T-SRCH-014 | F-SRCH-03 | component | One result uses the singular |
| T-SRCH-015 | F-SRCH-03 | component | Book starts the flow with the class chosen |
| T-SRCH-016 | F-SRCH-04 | component | Loading skeleton |
| T-SRCH-017 | F-SRCH-04 | component | Error with Retry |
| T-SRCH-018 | F-SRCH-04 | component | Retry works |
| T-SRCH-019 | F-SRCH-04 | component | Empty result |
| T-SRCH-020 | F-SRCH-04 | component | Long query |
| T-SRCH-021 | F-SRCH-05 | component | A match is highlighted with a span |
| T-SRCH-022 | F-SRCH-05 | component | Markup in the query is text |
| T-CLS-001 | F-CLS-01 | component | The details are shown |
| T-CLS-002 | F-CLS-01 | component | Book this class opens step 1 |
| T-CLS-003 | F-CLS-01 | component | The page has its own metadata |
| T-CLS-004 | F-CLS-01 | component | The picture has alternative text |
| T-CLS-005 | F-CLS-02 | component | Unknown slug shows 404 |
| T-PAGE-001 | F-PAGE-01 | component | Home has one h1 and a way to the classes |
| T-PAGE-002 | F-PAGE-02 | component | About describes the studio and shows no address or phone |
| T-PAGE-003 | F-PAGE-03 | component | The statement lists tested and untested |
| T-PAGE-004 | F-PAGE-03 | component | No conformance claim |
| T-PAGE-005 | F-PAGE-04 | component | The page lists the keys |
| T-PAGE-006 | F-PAGE-04 | component | Clear my data removes the keys |
| T-PAGE-007 | F-PAGE-04 | component | The page matches storage |
| T-DEMO-001 | F-DEMO-01 | unit | The workflow uses the right pieces |
| T-DEMO-002 | F-DEMO-01 | unit | The demo build shows no banner and the storage line |
| T-DEMO-003 | F-DEMO-01 | unit | The demo build uses the base href |
| T-DEMO-004 | F-DEMO-02 | unit | Subcommands exist |
| T-DEMO-005 | F-DEMO-02 | unit | Secrets stay local |
| T-DEMO-006 | F-DEMO-02 | unit | The server answers after a run |
| T-DB-001 | NF-DB-01 | API | The plan uses the index |
| T-DB-002 | NF-DB-01 | API | The plans are recorded |
| T-API-012 | NF-API-01 | API | GET changes nothing |
| T-API-013 | NF-API-01 | API | PUT and DELETE are refused |
| T-API-014 | NF-API-01 | API | Paths follow the convention |
| T-API-015 | NF-API-02 | API | Default page size |
| T-API-016 | NF-API-02 | API | The cap is enforced |
| T-API-017 | NF-API-03 | API | Instants end with Z |
| T-API-018 | NF-API-03 | API | USE_TZ is on |
| T-API-019 | NF-API-04 | API | The schema is up to date |
| T-API-020 | NF-API-04 | API | Examples match the schema |
| T-API-021 | NF-API-04 | API | Client types are up to date |
| T-API-022 | NF-API-04 | API | A drifted example is caught |
| T-SEC-001 | NF-SEC-01 | API | Control characters are refused |
| T-SEC-002 | NF-SEC-01 | API | Unknown fields are refused (an unknown query parameter on the classes list, and an unknown body field on the shared body validator) |
| T-SEC-003 | NF-SEC-01 | unit | Participants must be an integer (shared validator; no Part 2 endpoint takes participants) |
| T-SEC-004 | NF-SEC-01 | API | Text is normalised and trimmed |
| T-SEC-005 | NF-SEC-01 | unit | The reference format is exact (shared validator; the lookup endpoint arrives in Part 6) |
| T-SEC-006 | NF-SEC-02 | API | Text with markup is stored as typed |
| T-SEC-007 | NF-SEC-02 | API | JSON output is JSON |
| T-SEC-008 | NF-SEC-02 | API | Components render text |
| T-SEC-013 | NF-SEC-04 | component | A wrong API shape gives an error state |
| T-SEC-014 | NF-SEC-04 | component | A corrupt storage value is discarded |
| T-SEC-015 | NF-SEC-04 | component | A valid shape passes |
| T-SEC-029 | NF-SEC-09 | API | index.html carries the nonce |
| T-SEC-030 | NF-SEC-09 | API | The policy has no unsafe allowances |
| T-SEC-031 | NF-SEC-09 | API | Hashed files are served |
| T-SEC-032 | NF-SEC-10 | component | The meta policy is valid for meta |
| T-SEC-033 | NF-SEC-10 | component | The README states the limit |
| T-SEC-039 | NF-SEC-12 | component | A bad slug is not used |
| T-SEC-040 | NF-SEC-12 | component | Visitor text never reaches href |
| T-SEC-044 | NF-SEC-15 | API | Corpus values on search |
| T-SEC-045 | NF-SEC-15 | API | Corpus file is valid |
| T-A11Y-011 | NF-A11Y-07 | unit | The table has every criterion |
| T-A11Y-012 | NF-A11Y-07 | unit | Every row has a test or a reason |
| T-DM-015 | NF-DM-07 | component | Pictures hold no colour value |
| T-DM-016 | NF-DM-07 | component | Pictures are readable in dark |
| T-FE-012 | NF-FE-06 | component | Plurals are correct |
| T-FE-016 | NF-FE-09 | component | Routes are lazy |
| T-FE-017 | NF-FE-09 | component | The first bundle excludes pages |
| T-PERF-001 | NF-PERF-01 | unit | The size script prints sizes |
| T-PERF-002 | NF-PERF-01 | unit | The budget is enforced |
| T-SEO-001 | NF-SEO-01 | component | Public pages have the metadata |
| T-SEO-002 | NF-SEO-01 | component | Titles are unique |
| T-SEO-003 | NF-SEO-02 | component | Social tags exist |
| T-SEO-004 | NF-SEO-02 | component | The image is original and local |
| T-SEO-005 | NF-SEO-03 | unit | The sitemap lists public pages only |
| T-SEO-006 | NF-SEO-03 | unit | robots.txt has a Sitemap line |
| T-SEO-007 | NF-SEO-04 | component | Private pages are noindex |
| T-SEO-008 | NF-SEO-05 | component | Public routes exist as files |
| T-SEO-009 | NF-SEO-05 | component | A known private path is restored |
| T-SEO-010 | NF-SEO-05 | component | An open redirect is refused |
| T-SEO-011 | NF-SEO-06 | unit | A duplicate title fails |
| T-SEO-012 | NF-SEO-06 | unit | A private page without noindex fails |
| T-SEO-013 | NF-SEO-06 | unit | A good build passes |
| T-SEO-014 | NF-SEO-06 | unit | A sitemap entry for a missing file fails |
| T-PRIV-001 | NF-PRIV-01 | component | No cookie from the app |
| T-PRIV-002 | NF-PRIV-01 | component | Only listed keys are written |
| T-PRC-001 | NF-PRC-01 | unit | A review record has labels and locations |
| T-PRC-002 | NF-PRC-01 | unit | A finding without a label fails |
