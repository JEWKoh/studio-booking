# Part 2: Catalog with search and class details, requirements

Format: FRAMEWORK.md section 2.1. One F-ID or NF-ID per requirement, one observable behaviour per line, every line testable, an error code named for every failure path. Contracts, error codes, numbers and rules are defined once in SPEC.md and are referred to here, not repeated. Scenarios are in `features/`, tests in the design.md T table, tasks in tasks.md. This file holds 42 requirements.

Status: reviewed and corrected once in batch 2.1 (K-2.1.1) against SPEC.md, FRAMEWORK.md and `contracts/`; SPEC.md wins any conflict. Corrections are recorded in D-42, D-43 and D-44 of DECISIONS.md.

### F-CAT-01: Class list API with search, filters, ordering, pagination   (Part 2)

- R1. WHEN a client sends GET /api/v1/classes/ with q, level, max_price, min_duration, max_duration, day, ordering, page and page_size THE system SHALL return a paginated list in the envelope of SPEC.md 5.8 with only matching classes and the normalised filters in "applied".
- R2. WHEN q is given THE system SHALL match title, summary, tags and description through the ORM with parameters only, and "%" and "_" SHALL match literally.
- R3. IF a parameter breaks a rule of SPEC.md 5.5 or is not one of the parameters of SPEC.md 5.2 THEN THE system SHALL answer 400 E_VALIDATION naming the parameter.
- R4. IF q is longer than the cap THEN THE system SHALL cut it, answer 200 and set applied.q_truncated to true.
- R5. WHEN ordering is title, price or next_session, with an optional minus THE system SHALL sort accordingly, and any other ordering SHALL give E_VALIDATION.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-CAT-02: Class by slug with upcoming sessions and seats left   (Part 2)

- R1. WHEN a client sends GET /api/v1/classes/{slug}/ for an existing slug THE system SHALL return the class with all its fields and its upcoming sessions with seats left.
- R2. IF the slug does not exist or breaks the slug format THEN THE system SHALL answer 404 E_NOT_FOUND with the same body.
- R3. WHEN a session has started THE system SHALL NOT list it as upcoming.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-API-01: Problem error body with E_ codes and health endpoint   (Part 2)

- R1. WHEN any API request fails THE system SHALL answer an application/problem+json body with type, title, status, detail and the stable code of SPEC.md 5.3, and SHALL NOT echo raw input.
- R2. WHEN GET /api/v1/health/ is called THE system SHALL answer 200 with the database state and no secret, and 503 E_BUSY when the database cannot be reached.
- R3. WHEN the route does not exist THE system SHALL answer 404 E_NOT_FOUND, and WHEN the verb is not allowed 405 E_METHOD_NOT_ALLOWED with an Allow header.
- R4. WHEN the content type is not application/json THE system SHALL answer 415 E_UNSUPPORTED_MEDIA_TYPE, and WHEN the body is too large 413 E_PAYLOAD_TOO_LARGE, and WHEN the JSON is invalid 400 E_MALFORMED_JSON, in the check order of SPEC.md 5.3.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-API-02: BookingApi interface, HttpBookingApi, DemoBookingApi, shared contract tests   (Part 2)

- R1. WHEN the app asks for data THE system SHALL go through the TypeScript interface BookingApi, implemented by HttpBookingApi (real build) and DemoBookingApi (demo build), selected by the build configuration.
- R2. WHEN the shared contract tests run THE system SHALL pass them for both implementations over the same files in contracts/.
- R3. IF an implementation returns a body that fails its client validator THEN THE system SHALL map it to E_BAD_RESPONSE.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-SRCH-01: Search box, URL state, debounce, Enter, clear   (Part 2)

- R1. WHEN the Classes page is shown THE system SHALL show a search landmark with a visible label and a text box, and take the query and filters from the URL.
- R2. WHEN the visitor types THE system SHALL run the search after a pause in typing and update the URL, and WHEN the visitor presses Enter THE system SHALL run it at once.
- R3. WHEN a query is in the box THE system SHALL show a clear-search button that empties the query and keeps focus in the box.
- R4. WHEN the visitor presses Back THE system SHALL show the earlier query and filters from the URL.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-SRCH-02: Filters and sorting   (Part 2)

- R1. WHEN the visitor sets level, maximum price, duration or day of the week THE system SHALL filter the results and keep every filter in the URL.
- R2. WHEN the visitor chooses a sort (name, lowest price, next available session) THE system SHALL sort accordingly and keep it in the URL.
- R3. WHEN any filter is active THE system SHALL show it as a removable chip with a text label and a "Clear all filters" button.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-SRCH-03: Result cards and result count announced   (Part 2)

- R1. WHEN results are shown THE system SHALL show a card for each class with the name, level, duration, price per person, the next available session and a Book button.
- R2. WHEN the results change THE system SHALL announce the number of results through the polite live region with correct plurals.
- R3. WHEN a class has no upcoming seats THE system SHALL say so on the card in text.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-SRCH-04: Loading, empty, error and too-long-query states   (Part 2)

- R1. WHILE the request is loading THE system SHALL show a skeleton and set aria-busy.
- R2. IF the request fails THEN THE system SHALL show an error state with a Retry button, keep the query and filters in the URL and announce the error.
- R3. IF no class matches THEN THE system SHALL say what was searched, offer "Clear all filters" and show popular classes.
- R4. IF the query is longer than the cap THEN THE system SHALL cut it and show a message saying it was shortened.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-SRCH-05: Match highlighting as text spans   (Part 2)

- R1. WHEN a result holds the visitor's query THE system SHALL highlight the match by splitting the text into spans in code, and SHALL NOT use innerHTML.
- R2. WHEN the query holds markup characters THE system SHALL show them as text.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-CLS-01: Class details page   (Part 2)

- R1. WHEN /classes/:slug is opened for an existing class THE system SHALL show the title, breadcrumb, picture, summary, description, level, duration, price per person with what is included, what to bring, minimum age, group size, room accessibility notes, cancellation policy, upcoming sessions with seats left and a primary "Book this class" button.
- R2. WHEN "Book this class" is activated THE system SHALL open step 1 with the class chosen.
- R3. WHEN the page is shown THE system SHALL set its own title, description and canonical URL.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-CLS-02: Unknown slug shows the 404 page   (Part 2)

- R1. IF the slug is unknown or breaks the slug format THEN THE system SHALL show the 404 page and SHALL NOT show an empty class page.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PAGE-01: Home page   (Part 2)

- R1. WHEN Home is shown THE system SHALL show one h1, a short explanation of the studio, a link to Classes, the featured classes, the steps of booking and a short about, with original drawn shapes (the demo notice was removed in Part 9, D-85; layout is F-UX-02).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PAGE-02: About page   (Part 2)

- R1. WHEN About is shown THE system SHALL describe the studio and its classes and show no street address, phone number or staff (changed in Part 9, D-85; F-UX-07 R3).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PAGE-03: Accessibility statement page   (Part 2)

- R1. WHEN the Accessibility page is shown THE system SHALL say what was tested (axe in Playwright, keyboard-only runs, forced colours emulation, the contrast script) and what was NOT tested (no real screen reader, no test with disabled users) and SHALL make no conformance claim.
- R2. WHEN the page is shown THE system SHALL give a way to report a problem in the same place as help and contact on other pages.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PAGE-04: Privacy page with the localStorage list and Clear my data   (Part 2)

- R1. WHEN the Privacy page is shown THE system SHALL list exactly the localStorage keys of SPEC.md 5.10, say that only a name and an e-mail are kept and that no cookies are set by the app.
- R2. WHEN the visitor activates "Clear my data" THE system SHALL remove every kc. key, confirm it through the live region and keep the visitor on the page.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-DEMO-01: Demo build on GitHub Pages   (Part 2)

- R1. WHEN the pages.yml workflow runs THE system SHALL build the demo configuration with the repository base href, upload it and deploy it to GitHub Pages with only the permissions the deploy job needs.
- R2. WHEN the demo build is shown THE system SHALL show no demo banner and SHALL say in plain words on the confirmation and Privacy pages that bookings made in this browser are kept in this browser (changed in Part 9, D-85; F-UX-08 R3).
- R3. WHEN the README names the Pages site THE system SHALL say it is the demo build with the browser-only store and the real URL only after a deploy run exists.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-DEMO-02: run-local.sh with run, down and reset   (Part 2)

- R1. WHEN scripts/run-local.sh is run THE system SHALL create a Python virtual environment, install the pinned requirements with hashes, generate secrets into the gitignored .local/ folder, migrate, seed, start Django, serve the built app on one origin and print the address and the staff login.
- R2. WHEN "run-local.sh down" is run THE system SHALL stop the server, and WHEN "run-local.sh reset" is run THE system SHALL delete .local/ after asking, and print what it removed.
- R3. IF a step fails THEN THE system SHALL stop and print the failed step.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-DB-01: Indexes match the filters actually used (query plan test)   (Part 2)

- R1. WHEN a list query with a filter is built THE system SHALL have an index that the query plan uses for every filter and ordering the API offers, recorded with its query plan in docs/DATA-MODEL.md.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-API-01: REST conventions: plural nouns, version, methods, status codes, 405, 415   (Part 2)

- R1. WHEN the API is used THE system SHALL use plural nouns, the /api/v1/ prefix, JSON only, and the verbs and status codes of docs/API.md (200, 201 with Location, 400, 404, 405, 409, 412, 413, 415, 428, 429).
- R2. WHEN a safe method is used THE system SHALL change no data.
- R3. WHEN PUT or DELETE is sent THE system SHALL answer 405 E_METHOD_NOT_ALLOWED.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-API-02: Pagination on every list with the recorded caps   (Part 2)

- R1. WHEN a list endpoint is called THE system SHALL paginate with the default and the cap of SPEC.md 5.5 and 5.8, and a page_size above the cap SHALL give E_VALIDATION.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-API-03: Time stored in UTC, ISO 8601 output   (Part 2)

- R1. WHEN an instant is returned THE system SHALL return ISO 8601 UTC with the Z designator, and WHEN an instant is stored THE system SHALL store it in UTC.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-API-04: OpenAPI schema, contract examples and Angular types agree (CI check)   (Part 2)

- R1. WHEN CI runs THE system SHALL regenerate contracts/openapi.json from the code and fail if it differs from the committed file.
- R2. WHEN CI runs THE system SHALL validate every example in contracts/ against the schema and fail on a mismatch.
- R3. WHEN CI runs THE system SHALL regenerate the Angular client types from the schema and fail if the committed file differs.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-01: Server validation rules of 5.5 on every boundary   (Part 2)

- R1. WHEN a request arrives THE system SHALL validate every field by the rules of SPEC.md 5.5: type, length caps, range, NFC, trimming, control characters, bidirectional and zero-width characters, size, content type and unknown fields.
- R2. IF a field fails THEN THE system SHALL answer 400 E_VALIDATION with the field name and a rule code and SHALL NOT echo the raw input.

Out of scope: endpoints that accept a body (quotes in Part 4, bookings in Part 5) get their endpoint tests in those Parts. In Part 2 the body rules are tested on the shared validators and the query rules on the classes list (D-42).

### NF-SEC-02: Store text as typed, escape on output, no stripping   (Part 2)

- R1. WHEN visitor text is stored THE system SHALL store it as typed after trim and NFC, never HTML-escaped and never tag-stripped.
- R2. WHEN visitor text is shown THE system SHALL escape it on output with the framework default and use only interpolation and property binding.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-04: Client validators for API responses and storage   (Part 2)

- R1. WHEN data comes from an API response, localStorage or the demo store THE system SHALL validate it against a hand-written validator for its shape before use.
- R2. IF the shape is wrong THEN THE system SHALL show an error state with E_BAD_RESPONSE or discard the stored value with a message (E_DRAFT_INVALID) and SHALL NOT render the data.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-09: Django serves the Angular build with the strict policy and nonce   (Part 2)

- R1. WHEN the real build is served THE system SHALL serve the built Angular app from Django on one origin, with WhiteNoise for hashed files and a view for index.html that puts a per-response nonce in the policy and in the root element.
- R2. WHEN index.html is served THE system SHALL send the strict policy of docs/SECURITY.md (script-src self, no unsafe-inline, no unsafe-eval) in the header that SPEC.md 5.9 gives for this stage (report-only until batch 7.4).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-10: Pages build meta CSP with supported directives only   (Part 2)

- R1. WHEN the demo build is made THE system SHALL include a meta Content-Security-Policy tag with only the directives that meta tags support, and SHALL NOT list frame-ancestors, report-uri or sandbox.
- R2. WHEN the README names the Pages site THE system SHALL say it is less protected than the real build.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-12: URL output rules (route parameters validated, no user text in href, src, style)   (Part 2)

- R1. WHEN a route parameter is used THE system SHALL validate it against its pattern before use.
- R2. WHEN a link, image or style is built THE system SHALL NOT put visitor text in href, src or style, and SHALL allow only https links to other sites.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-15: Hostile corpus file and search API tests   (Part 2)

- R1. WHEN the corpus contracts/hostile-inputs.json is used by a backend test THE system SHALL reject each value that SPEC.md 5.5 forbids with E_VALIDATION and store and return every other value as plain text in JSON.
- R2. WHEN the search endpoint receives a corpus value THE system SHALL return 200 or 400 E_VALIDATION, never a 500, and never execute the value.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-A11Y-07: docs/ACCESSIBILITY.md criteria table and the public statement   (Part 2)

- R1. WHEN docs/ACCESSIBILITY.md is read THE system SHALL list every WCAG 2.2 level A and AA success criterion that applies, with where it is met and the test, or "not applicable" with the reason, including the six criteria new in 2.2.
- R2. WHEN the Accessibility page is shown THE system SHALL match what docs/ACCESSIBILITY.md says was tested.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-DM-07: Illustrations and icons use theme colours   (Part 2)

- R1. WHEN a picture or icon is drawn THE system SHALL use currentColor or token variables only, so it is readable in both themes.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-FE-06: Plurals handled   (Part 2)

- R1. WHEN a count is shown THE system SHALL use the correct plural ("1 person", "2 people", "1 class", "3 classes").

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-FE-09: Lazy-loaded routes   (Part 2)

- R1. WHEN the app is built THE system SHALL load every page route lazily, so the first load holds only the shell.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-PERF-01: Bundle size measured in Actions and a budget set from it   (Part 2)

- R1. WHEN the production build runs in GitHub Actions THE system SHALL print the size of each initial file and the total, and SHALL record the measured numbers in DECISIONS.md.
- R2. WHEN the first measurement exists THE system SHALL set the bundle budget from the measured number, never from a guess, and fail the build above it.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEO-01: Unique title, description, canonical, one h1, lang per public page   (Part 2)

- R1. WHEN a public page is built THE system SHALL give it a unique title from route data, a meta description, an absolute canonical URL, exactly one h1 and a lang attribute.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEO-02: Open Graph and Twitter tags with an original image   (Part 2)

- R1. WHEN a public page is built THE system SHALL include Open Graph and Twitter card tags with an original static image drawn for the project and descriptive link text and alt text on meaningful images.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEO-03: sitemap.xml from public routes and robots.txt with Sitemap line   (Part 2)

- R1. WHEN the app is built THE system SHALL generate sitemap.xml from the public routes only, and robots.txt SHALL hold a Sitemap line and SHALL NOT disallow the private pages.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEO-04: Private pages carry noindex and are not disallowed   (Part 2)

- R1. WHEN a private page (booking steps, confirmation, manage, error, 404) is shown THE system SHALL carry a robots noindex meta tag.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEO-05: Prerendered public routes and Pages 404 fallback   (Part 2)

- R1. WHEN the demo build is made THE system SHALL prerender the public routes at build time, and the Pages 404.html SHALL turn a deep link to a private route into a validated redirect to the app, accepting only known route patterns.
- R2. IF the redirect target does not match a known route pattern THEN THE system SHALL go to Home and SHALL NOT redirect to another site.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEO-06: check-seo script in CI   (Part 2)

- R1. WHEN check-seo runs on the built output THE system SHALL fail on a public page without or with a duplicate title, without a description or a canonical, without exactly one h1 or without lang, on a private page without noindex, on a sitemap URL for a private page or a missing file, and on a robots.txt without a Sitemap line.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-PRIV-01: No cookies of its own, localStorage listed, only name and e-mail kept   (Part 2)

- R1. WHEN the app runs THE system SHALL set no cookie of its own and keep only the keys of SPEC.md 5.10 in localStorage, and the data kept about a visitor SHALL be a name and an e-mail only.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-PRC-01: Senior review batch N.1 (rollout, Parts 2 to 8)   (Part 2)

- R1. WHEN the first task of a Part from Part 2 on starts THE system (the agent session) SHALL run the senior review of the previous Part as batch N.1, with the labels Critical, Required, Optional and Nit, each with file and line.
- R2. WHEN the review finds Critical or Required items THE session SHALL fix them in one round, and SHALL record Optional and Nit items in PROGRESS.md.
- R3. IF the command /code-review-and-quality does not exist in the session THEN THE session SHALL review with the same labels and say so in PROGRESS.md.

Out of scope: The junior review (NF-PRC-02).
