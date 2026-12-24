# Security and input handling

Status: built in Parts 1 to 8; the browser proof ran once on GitHub and passed ([run 51510693939](https://github.com/JEWKoh/studio-booking/actions/runs/51510693939), 2026-12-24). Facts about Angular, Django, MDN and Google were read from the sources listed in [DECISIONS.md](../DECISIONS.md) (S-03, S-06 to S-09, S-11, S-16, S-17; read 2026-12-22) and are starting points for the build session, which re-checks the ones marked "not verified". Rules and numbers are defined once in [SPEC.md](../SPEC.md) (input rules 5.5, headers 5.9, throttle scopes 5.4). Requirements: NF-SEC-01 to NF-SEC-21, F-RATE-01 to F-RATE-04.

## 1. Principles

1. Validate on both sides, trust only the server. The client validates for helpfulness only.
2. Store the text as the visitor typed it and escape it on output. Never store HTML-escaped text. Never use stripping as a sanitiser.
3. Every output context has its own rule and a test.
4. Defence in depth: Content Security Policy, Trusted Types, headers, throttles, a hostile input corpus used on every place user text appears.
5. No secret in the repository, a log or an artifact.

## 1a. Trust boundaries

State column: planned (not built yet) or built in Part N. A Part marks its rows built only for what it ran and saw pass.

Zero trust here has a narrow meaning. No service calls another service, so there are no service-to-service tokens. The boundaries are browser to API, API to database, browser to its own storage and the URL, and staff to the Django admin. At each one the receiver validates what it gets and trusts nothing the other side claims. Every cell comes from an existing document; "not specified" means the documents do not say. Section numbers (5.3 and so on) are those of [SPEC.md](../SPEC.md); T-IDs are in the design.md of each Part.

| Boundary | Who may cross it | What is validated on receipt | What is NOT trusted | On failure (error code and status) | Requirement IDs | Test IDs | State |
|---|---|---|---|---|---|---|---|
| Browser to API: read endpoints (classes, class, sessions, exchange-rates) | Any anonymous visitor (Part 2 design.md 4); throttle scope `catalog_read` (SPEC.md 5.4) | Query parameters by SPEC.md 5.5: `q` normalised and cut to 64, `%` and `_` literal, `level`, `max_price`, durations, `day`, `date`, `ordering` allowlist, `page`, `page_size` caps, slug pattern | Every query parameter; `q` goes to the ORM as a parameter | 400 `E_VALIDATION`; 404 `E_NOT_FOUND` (unknown or malformed slug); 429 `E_RATE_LIMIT`. An over-long `q` is cut, not refused (`applied.q_truncated`). Unknown query parameters: not specified | F-CAT-01, F-CAT-02, F-SESS-01, NF-SEC-01, NF-SEC-15, F-RATE-01 | T-CAT-005 to T-CAT-009, T-CAT-013, T-CAT-014, T-SEC-001 to T-SEC-005, T-SEC-044 (pass in Part 2, classes and class endpoints only), T-SESS-005 (pass in Part 3, sessions endpoint), T-PRICE-025 to T-PRICE-027 (pass in Part 4, exchange-rates endpoint). T-RATE-001 to T-RATE-006 (pass in Part 7, backend test_api_rate.py, scope `catalog_read`) | built in Parts 2, 3, 4 and 7 |
| Browser to API: quote and discount apply | Any anonymous visitor; scopes `quote` and `discount_apply` | Class slug pattern, `participants` integer 1 to 4, code pattern after trim and upper-casing, `shown_total` format, class exists (SPEC.md 5.3 and 5.5) | `shown_total` as a price (compared only); every code (one answer for all unusable codes) | 400 `E_VALIDATION`; 404 `E_NOT_FOUND`; 400 `E_DISCOUNT_INVALID` (same for every bad code); 409 `E_PRICE_CHANGED` with the new breakdown; 429 `E_RATE_LIMIT` | F-PRICE-02, F-PRICE-05, F-PRICE-07, F-RATE-01 | T-PRICE-005 to T-PRICE-008, T-PRICE-020 to T-PRICE-023, T-PRICE-029 to T-PRICE-032 (pass in Part 4; T-PRICE-032 also on the create path, with T-PRICE-046 and T-PRICE-047, pass in Part 5). T-RATE-001 to T-RATE-006 (pass in Part 7, backend test_api_rate.py, scopes `quote` and `discount_apply`) | built in Parts 4 and 7 |
| Browser to API: create booking | Any anonymous visitor; scope `booking_create` | Content type, size cap, JSON object, unknown fields, `name`, `email`, `participants`, `session`, `discount_code`, `shown_total`, `display_currency` (SPEC.md 5.5); `Idempotency-Key` UUID v4; order of checks SPEC.md 5.3 | The price the client says it was shown (`shown_total`); participants, code, name and e-mail are claims to check; the server recalculates price and seats (Part 5 design.md 4) | 415 `E_UNSUPPORTED_MEDIA_TYPE`; 413 `E_PAYLOAD_TOO_LARGE`; 400 `E_MALFORMED_JSON`; 400 `E_VALIDATION` (also a bad key); 409 `E_IDEMPOTENCY_CONFLICT`; 404 `E_NOT_FOUND`; 409 `E_SESSION_CLOSED`; 400 `E_DISCOUNT_INVALID`; 409 `E_PRICE_CHANGED`; 409 `E_SESSION_FULL`; 429 `E_RATE_LIMIT`. Same key and body: 200 with the original booking | F-BOOK-01, F-BOOK-02, F-BOOK-03, F-BOOK-04, F-API-01, NF-SEC-01, NF-SEC-16, F-RATE-01 | T-BOOK-003 to T-BOOK-006, T-BOOK-009 to T-BOOK-012, T-BOOK-015 to T-BOOK-017, T-BOOK-020 to T-BOOK-023, T-API-004 to T-API-006, T-SEC-046, T-SEC-047 (pass in Part 5). T-RATE-001 to T-RATE-006 (pass in Part 7, backend test_api_rate.py, scope `booking_create`) | built in Parts 5 and 7 |
| Browser to API: booking lookup, change, cancel, restore | Whoever holds the reference and the matching e-mail (no accounts; SECURITY.md section 8, F-MAN-01); scopes `booking_lookup` and `booking_change` | Reference pattern; `X-Booking-Email` present and well formed, compared without regard to case; `If-Match` present and equal to the version, checked before any change; PATCH body is exactly one of three forms; booking status; session open; capacity (SPEC.md 5.3) | The reference alone; any hint whether a reference exists (unknown reference and wrong e-mail give the same status, body and headers) | 400 `E_VALIDATION` (e-mail header missing or malformed); 404 `E_NOT_FOUND` (unknown reference, wrong e-mail, malformed reference); 428 `E_PRECONDITION_REQUIRED`; 412 `E_VERSION_CONFLICT`; 409 `E_STATE_CONFLICT`; 409 `E_SESSION_CLOSED`; 409 `E_SESSION_FULL`; 400 `E_DISCOUNT_INVALID` (restore); 429 `E_RATE_LIMIT`. `Cache-Control: no-store` on the answers | F-MAN-01, F-MAN-02, F-MAN-03, F-MAN-04, NF-SEC-21, F-RATE-01 | T-MAN-002 to T-MAN-005, T-MAN-010, T-MAN-011, T-MAN-015, T-MAN-016, T-MAN-018, T-MAN-022 to T-MAN-026 (pass in Part 6: backend test_api_manage.py, frontend demo-booking-manage.spec.ts). T-RATE-001 to T-RATE-006 (pass in Part 7, backend test_api_rate.py, scopes `booking_lookup` and `booking_change`). T-SEC-055 passes for the create answer only (Part 5), no test of it on the lookup and change answers | built in Parts 6 and 7 |
| API to database | Backend code only | Database constraints (price at least 0, participants 1 to 4, unique slug, a class with sessions cannot be deleted); ORM only, no SQL from strings (check script); capacity read inside an `IMMEDIATE` transaction; discount use taken by an atomic conditional update (SPEC.md 5.6, SECURITY.md section 12) | Any string from a request as SQL; a capacity or use count read outside the transaction | 503 `E_BUSY` on a lock timeout (SPEC.md 5.3); 409 `E_SESSION_FULL`; 400 `E_DISCOUNT_INVALID`. Response to a constraint violation: not specified | NF-DB-02, F-DATA-01, F-CONC-01, F-CONC-02 | T-DB-003, T-DB-004, T-DATA-001 to T-DATA-004, T-CONC-001 to T-CONC-005 | partly built in Parts 5 and 7 (the create transaction: T-BOOK-001 lock timeout gives `E_BUSY`, T-BOOK-016 atomic discount use, T-BOOK-023 full session; pass in Part 5. T-CONC-001 to T-CONC-005 pass in Part 7 against a real runserver process on a copied SQLite file, backend test_concurrency.py, D-67; five reruns after the first pass); planned Part 1 |
| API responses into the Angular app | The app's own API (or the demo store) | Hand-written validator for the shape before use (D-14) | Every response, even from the app's own API | Client-only `E_BAD_RESPONSE` (SPEC.md 5.3): error state, data not rendered | NF-SEC-04, F-API-02 | T-SEC-013, T-SEC-015, T-API-011 (pass in Part 2) | built in Part 2 |
| Browser storage (`kc.theme`, `kc.currency`, `kc.draft.v1`, `kc.demo.v1`, SPEC.md 5.10) | The app only; the typed reference and e-mail of the manage page are never stored (Part 6 design.md 4) | Validator or schema and schema version when the value is read | A stored value of any kind (tampered, corrupt, old version) | Draft: discarded with a message, client-only `E_DRAFT_INVALID`. Theme and currency: value ignored. Message or code for theme, currency and demo store: not specified | NF-SEC-04, F-BOOK-07, NF-DM-02, F-PRICE-08, F-MAN-05, NF-PRIV-01 | T-SEC-014, T-DM-006, T-PRIV-002 (pass in Part 2), T-PRICE-036, T-PRICE-037 (pass in Part 4, `kc.currency`). T-BOOK-036, T-BOOK-037 (pass in Part 5, `kc.draft.v1`). Not built yet: T-MAN-030 | partly built in Parts 2, 4 and 5; planned Parts 1 and 6 |
| The URL (route and query parameters) | Any visitor, or anyone who shares a link | Route parameter against its pattern (NF-SEC-12); participants 1 to 4; search state; `class` and `session` query values: "validated and replaced by safe defaults" (Part 3 design.md 4) | The URL query (class, session, participants) | Bad slug: the 404 page (F-CLS-02). Bad participants: 1 and a note (F-SESS-05). Bad `class` or `session`: not specified | NF-SEC-12, F-CLS-02, F-SESS-05, F-SRCH-01 | T-SEC-039, T-SRCH-004, T-SRCH-020 (pass in Part 2), T-SESS-021 (pass in Part 3) | built in Parts 2 and 3 |
| User text on output (HTML, JSON, URLs, logs, Django admin; SECURITY.md section 4) | Any visitor who can type text | Stored as typed, escaped per output context; no unsafe HTML (script check, empty allowlist); no visitor text in `href`, `src` or `style`; no name or e-mail in logs | Visitor text in every output context | Forbidden input: 400 `E_VALIDATION`. An unsafe pattern fails CI (NF-SEC-03). Escaping failure at run time: not specified | NF-SEC-02, NF-SEC-03, NF-SEC-12, NF-SEC-13, NF-SEC-14, NF-SEC-16, NF-SEC-17, NF-SEC-18, F-PROOF-05 | T-SEC-006 to T-SEC-012, T-SEC-039, T-SEC-040, T-SEC-043 (pass in Part 2), T-SEC-041, T-SEC-042, T-SEC-048 (pass in Part 5). T-SEC-050 (pass in Part 7, scripts/e2e-sinks.test.mjs over the real templates and frontend/e2e/text-sinks.json). T-SEC-051 (frontend/e2e/text-sinks.e2e.ts), T-PROOF-009 and T-PROOF-011 (frontend/e2e/proof.e2e.ts) pass in the browser in [run 51510693939](https://github.com/JEWKoh/studio-booking/actions/runs/51510693939) (2026-12-24, Chromium, real server); their helper logic also passes in Node (scripts/e2e-proof.test.mjs, scripts/e2e-sinks.test.mjs). The report records 10 sinks in full and 9 sampled (section 10.1) | built in Parts 2, 5, 7 and 8; planned Part 1 |
| Page content in the browser: CSP and Trusted Types | The app's own origin only | Policy per SECURITY.md section 5: report-only first (NF-SEC-07), enforced from batch 7.4 with `require-trusted-types-for 'script'` (NF-SEC-08), nonce on `index.html` (NF-SEC-09), meta policy on Pages (NF-SEC-10) | Any script, style or object not allowed by the policy; no inline script | The browser blocks it; a `securitypolicyviolation` event fails the end-to-end run (F-PROOF-06). Pages build: no `frame-ancestors`, no Trusted Types (SECURITY.md section 5) | NF-SEC-07, NF-SEC-08, NF-SEC-09, NF-SEC-10, F-PROOF-06 | T-SEC-023 to T-SEC-025, T-SEC-029 to T-SEC-033 (pass in Part 2; T-SEC-029 to T-SEC-031 run on a stand-in build folder, T-SEC-032 and T-SEC-033 read the files, the browser is not run). T-SEC-023 to T-SEC-025, T-SEC-029, T-SEC-030 read the enforced header from Part 7. T-SEC-026 to T-SEC-028 (pass in Part 7, backend test_csp_enforced.py, API level; a headless Chromium load of eight app pages of the real build in the sandbox saw no `securitypolicyviolation`, not Playwright, admin pages not checked, D-70). T-PROOF-012 to T-PROOF-015 (frontend/e2e/proof.e2e.ts) pass in the browser in [run 51510693939](https://github.com/JEWKoh/studio-booking/actions/runs/51510693939) (no `securitypolicyviolation` event on any page of the suite, every request to the own origin, console of the short flow inside the expected list) | built in Parts 2, 7 and 8; planned Part 1 |
| The `.ics` download | The visitor who has just booked | RFC 5545 escaping, folding at 75 octets, CR and LF removed from user text, file name made of the reference only, parsed in a test for the expected properties | Names and other visitor text placed in the file | Not specified (no error code; the tests fail the build) | NF-SEC-11, F-BOOK-10, NF-SEC-17 | T-SEC-034 to T-SEC-038, T-SEC-049 (pass in Part 5, frontend unit tests, the file is not opened in a browser). T-PROOF-010 (frontend/e2e/proof.e2e.ts) passes in the browser in [run 51510693939](https://github.com/JEWKoh/studio-booking/actions/runs/51510693939): the calendar file of a booking with a hostile name holds only the expected properties (sampled, 13 of 54 names) | built in Parts 5 and 8 |
| The console e-mail | The create-booking path only; printed through the Django console mailer, nothing sent elsewhere | Name and e-mail checked for line breaks and control characters before any message is built | Name and e-mail text (header injection); no name or e-mail in the application log. Exception: the console mailer prints the message, so its `To:` line holds the visitor's e-mail in the process output (D-62) | 400 `E_VALIDATION`, no booking created. May contain: reference, class, studio-zone time, SGD total (F-BOOK-05 R1) | F-BOOK-05, NF-SEC-13 | T-BOOK-025 to T-BOOK-028, T-SEC-041, T-SEC-042 (pass in Part 5) | built in Part 5 |
| Django admin | Staff with a login (session cookie and CSRF cookie); nobody else (Part 1 design.md 4). The staff password comes from `DJANGO_ADMIN_PASSWORD`, no default | A visitor who is not logged in is redirected to the login page and sees no data. Staff may list, create, change and delete ClassType and Session, and list and read Booking; version, reference and status are read-only. A price change writes a history row (who, when, old, new), read-only. ExchangeRate rows are kept in the admin. Roles beyond "staff": not specified | Visitor text shown in the admin (escaped); a missing admin password (no staff user is created) | Redirect to the login page (status not specified). Missing password: exit non-zero, no staff user | F-DATA-04, F-DATA-03, F-PRICE-01, F-PRICE-06, NF-SEC-14, NF-SEC-05, NF-SEC-07 | T-DATA-013 to T-DATA-016, T-PRICE-001 to T-PRICE-003, T-PRICE-026, T-SEC-043, T-SEC-016, T-SEC-025 (pass in Part 4, run with the whole backend suite) | built in Parts 1 and 4 |
| Client address for throttling | Any client | `REMOTE_ADDR` only, `NUM_PROXIES = 0`; no bypass setting (F-RATE-03) | `X-Forwarded-For` and any forwarding header | 429 `E_RATE_LIMIT` with `Retry-After`. Throttles are built in Part 7 (batch 7.2). Counters are per process | F-RATE-01, F-RATE-02, F-RATE-03 | T-RATE-003, T-RATE-005, T-RATE-006 (pass in Part 7, backend test_api_rate.py), T-RATE-007 to T-RATE-009 (pass in Part 7, scripts/check-no-bypass.test.mjs) | built in Part 7 |
| CORS and CSRF | Same origin only | No CORS header sent; the API accepts only `application/json`; no cookie authentication, so no ambient credential; CSRF middleware stays on for the admin (SECURITY.md section 8) | A cross-origin script reading responses; a cross-site form or `text/plain` request | 415 `E_UNSUPPORTED_MEDIA_TYPE` for a wrong content type. CORS: the browser blocks the read, no code. Admin CSRF failure: not specified | NF-SEC-20, F-API-01 | T-SEC-053, T-SEC-054, T-API-004 (pass in Part 2) | built in Parts 1 and 2 |
| Host header and secrets at start-up | Any request must name a host of `DJANGO_ALLOWED_HOSTS`; the app starts only with its secrets | `ALLOWED_HOSTS` holds only the hosts of the environment variable; with DEBUG off a missing `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS` or `DJANGO_ADMIN_PASSWORD` stops the start and names the variable | Any default secret (none exists in code) | Unknown host: refused, status not specified. Missing variable: refuses to start | NF-SEC-05 | T-SEC-016 to T-SEC-018 | planned, Part 1 |

The Part 1 and Part 8 design.md files also list CI boundaries (scripts read tracked files only, the e2e workflow keeps its generated secrets out of artifacts, the proof branch job never pushes to main). They are not browser or API boundaries and are not rows here.

### Gaps

A document describes each item below, but no requirement ID, test ID or error code covers it. None is fixed here. Proposed changes are in the pull request description.

- Admin CSRF: [SECURITY.md](SECURITY.md) line 131 ("`CsrfViewMiddleware` stays on for the admin") and Part 1 design.md line 30. NF-SEC-20 R3 covers only which cookies are set. No requirement or test says a request without a valid token is refused.
- URL `class` and `session` query values: Part 3 design.md line 31 says they are validated and replaced by safe defaults. F-SESS-05 R3 and T-SESS-021 cover `participants` only. The default and the message are not specified.
- Discount codes edited in the admin: Part 4 design.md line 35 ("Staff edit prices, codes and rates only in the admin"). F-DATA-04 R1 lists ClassType, Session and Booking only, and F-PRICE-04 does not mention the admin. Who may change a code has no requirement or test.
- Unguessable reference: [SECURITY.md](SECURITY.md) lines 132 and 170 rely on it. SPEC.md 5.5 gives the format only (`KC-` and 8 characters), and the tests T-SEC-005 and T-BOOK-007 check format and uniqueness, not guessability.
- Demo store: SPEC.md 5.5 (last paragraph) and Part 2 design.md line 44 say it is validated like a response. NF-SEC-04 R1 names it, but no test ID names the demo store (T-SEC-014 says "a corrupt storage value"), and the failure message for it is not specified.
- Unknown query parameters on read endpoints: SPEC.md line 336 refuses unknown fields in a request body. No document says what happens to an unknown query parameter.
- Status codes of an unknown host and of an admin CSRF failure: [SECURITY.md](SECURITY.md) line 119 (`ALLOWED_HOSTS`) and line 131. Neither has an error code or status in SPEC.md 5.3.

## 2. Validation on the server (NF-SEC-01)

The exact rules are SPEC.md 5.5 (types, caps, ranges, NFC, trimming, control characters, bidirectional controls, zero-width characters, body size, JSON only, unknown fields refused, reference format). Order of checks: SPEC.md 5.3. Points that matter:

- The forbidden-character check runs on the raw value before trim and NFC, so a leading byte order mark is refused, not trimmed (the corpus `expect` values follow this).
- A failure is 400 `E_VALIDATION` with the field name and a rule code. The body never repeats the raw input.
- A request over the size cap is 413, a wrong content type is 415, broken JSON is 400 `E_MALFORMED_JSON`.
- Search `q` is normalised, capped and its `%` and `_` match literally; it is passed to the ORM as a parameter. No raw SQL exists anywhere; a check script fails CI on string-built SQL (NF-DB-02).

## 3. Escape on output, no unsafe HTML (NF-SEC-02, NF-SEC-03)

- Angular: only interpolation and property binding show visitor text. Forbidden in `frontend/src` with an empty allowlist: `[innerHTML]`, `bypassSecurityTrustHtml`, `bypassSecurityTrustScript`, `bypassSecurityTrustStyle`, `bypassSecurityTrustUrl`, `bypassSecurityTrustResourceUrl`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`, and `nativeElement` property writes from user text. To highlight a search match the text is split into spans in code.
- Django: no `mark_safe`, no `|safe`, no `format_html` with a variable that holds user text.
- `scripts/check-no-unsafe-html.mjs` (with unit tests) fails CI on any of these. An exception needs a DECISIONS.md reference; the allowlist starts empty.
- ESLint: the check of the plugin lists (S-16, S-17) found no rule in angular-eslint that forbids `[innerHTML]` or `bypassSecurityTrust*` (`no-outerhtml` is about change detection, not security), and `eslint-plugin-no-unsanitized` is MPL-2.0, outside the allowed list. The own script is the gate (D-27).

## 4. Output contexts (NF-SEC-11, NF-SEC-12, NF-SEC-13)

| Context | Rule | Test |
|---|---|---|
| HTML text | Angular interpolation, default escaping kept | component tests with the corpus (NF-SEC-17), Playwright (F-PROOF-05) |
| `.ics` file | RFC 5545 text escaping (backslash, semicolon, comma, newline), line folding at 75 octets, CR and LF removed from user text, fixed file name made only of the reference code, parsed in a test for exactly the expected properties | NF-SEC-11 with names that hold newlines, commas, semicolons, backslashes and a fake `ATTENDEE` line |
| JSON | API returns `application/json`; visitor text is a JSON string value | NF-SEC-02, NF-SEC-16 |
| JSON-LD | not used (D-25) | none needed |
| URLs | route parameters validated by pattern; visitor text is never put in `href`, `src` or `style`; only https links to other sites | NF-SEC-12 |
| Logs | no visitor text with a line break, no name or e-mail | NF-SEC-13 |
| Console e-mail | a name or e-mail with a line break or control character is refused before a message is built (no header injection). The body has no name. The console backend prints the `To:` line, so the address appears in the process output of a running server (D-62; seen by running the mailer in the Django shell) | F-BOOK-05 |
| Django admin | escaped by default, kept that way; corpus names listed in a staff session | NF-SEC-14, F-PROOF-05 |

## 5. Content Security Policy and Trusted Types (NF-SEC-07, NF-SEC-08, NF-SEC-09, NF-SEC-10)

Facts read (S-03, S-06, S-08; see D-24):

- Django 6.0 and 6.1 provide `django.middleware.csp.ContentSecurityPolicyMiddleware`, the settings `SECURE_CSP` (enforced) and `SECURE_CSP_REPORT_ONLY`, the constants `CSP.SELF` and `CSP.NONCE`, per-view `csp_override` and `csp_report_only_override` (they replace the policy, they do not merge), and the `django.template.context_processors.csp` context processor for nonces.
- Angular's minimal policy is `default-src 'self'; style-src 'self' 'nonce-...'; script-src 'self' 'nonce-...'`. Angular adds component styles at runtime, so styles need a nonce (`ngCspNonce` or the `CSP_NONCE` token) or `'unsafe-inline'`. `security.autoCsp` hashes inline scripts only, cannot be used with server-side rendering, and is not used here. With critical-CSS inlining and subresource integrity off, no inline script exists.
- Trusted Types policy names for Angular: `angular`, `angular#bundler` (lazy chunks), and `angular#unsafe-bypass`, `angular#unsafe-jit`, `angular#unsafe-upgrade` (not needed: no bypass, no JIT).
- MDN: `frame-ancestors`, `report-uri` and `sandbox` are not honoured in a `<meta>` policy.

Plan by build:

| Build | How the policy is sent | Policy |
|---|---|---|
| Real, from Django (enforced from batch 7.4, report-only before, NF-SEC-07) | header from the Django middleware; `index.html` served by a small view that adds the per-response nonce | `default-src 'self'; script-src 'self'; style-src 'self' 'nonce-<n>'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'; require-trusted-types-for 'script'; trusted-types angular angular#bundler` |
| API JSON responses | header | `default-src 'none'; frame-ancestors 'none'` |
| Django admin | `csp_override` for the admin views | the same without Trusted Types until the admin is shown to work with them (recorded here when proven) |
| Demo on GitHub Pages | meta tag only; Pages cannot send response headers | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'self'; object-src 'none'` |

The Pages site is less protected than the real build: no `frame-ancestors` (clickjacking), no reporting, no Trusted Types, and `'unsafe-inline'` for styles. The README says so. The end-to-end proof runs with the policy ENFORCED on the real build and fails on any `securitypolicyviolation` event or console error (F-PROOF-06).

Not verified: that Angular 22 and the CDK run under this exact enforced policy with the nonce and Trusted Types. Batch 2.5 proves it in GitHub Actions with an enforced-policy page load. Batch 7.4 (D-70): the policy is enforced; a headless Chromium in the build sandbox (DevTools protocol, not Playwright) loaded eight pages of the real build from Django (home, classes, class details, step 1, manage, about, privacy, accessibility) and saw no `securitypolicyviolation` event and no console error, with a control page that did report one. The admin pages and the booking steps after step 1 were not loaded in a browser. Fallback, recorded if needed: `style-src 'self' 'unsafe-inline'`, as angular.dev documents for static hosts.

Theme without a flash (NF-DM-02): an external script `theme-init.js` loaded synchronously in `<head>` sets the theme before first paint. It is allowed by `script-src 'self'`. An inline script with a hash was rejected (D-24).

## 6. Other headers and settings (NF-SEC-06, NF-SEC-20, NF-SEC-21)

A settings test with DEBUG off checks every row.

| Header or setting | Value rule | Note |
|---|---|---|
| `X-Content-Type-Options` | `nosniff` | Django security middleware |
| `Referrer-Policy` | a strict value, recorded when set | Django security middleware |
| `Cross-Origin-Opener-Policy` | `same-origin` | Django security middleware |
| Clickjacking | `X-Frame-Options: DENY` from Django's clickjacking middleware plus CSP `frame-ancestors 'none'` | both, because old browsers read only the first |
| `Permissions-Policy` | not set by Django settings in 6.1 as far as read; not verified. If no setting exists the header is added by a small middleware and tested, otherwise documented as not set | build session checks `ref/settings.txt` |
| `Cache-Control` | `no-store` on every booking response | NF-SEC-21 |
| HSTS | `SECURE_HSTS_SECONDS` set only for HTTPS runs; the local run is HTTP, so it is off there and the settings test asserts both states | |
| Stack traces | none in any response; DEBUG off in CI; unhandled errors answer `E_INTERNAL` | |
| `ALLOWED_HOSTS` | only from the environment | NF-SEC-05 |
| CORS | not installed, no `Access-Control-*` header (D-17) | NF-SEC-20 |
| Cookies | the API sets none; Django sets only the admin session and CSRF cookies | NF-SEC-20, NF-PRIV-01 |

## 7. Secrets and start-up (NF-SEC-05, NF-CI-06)

`DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS` and `DJANGO_ADMIN_PASSWORD` come from the environment, generated by `scripts/run-local.sh` into the gitignored `.local/run.env`. With DEBUG off the app refuses to start when one is missing and names the variable, never the value. No default secret exists in code. The e2e workflow keeps the generated file out of every artifact and log. A secret scan script (own, tested) fails CI on token-shaped strings (D-27).

## 8. CSRF and authentication (D-17, D-18)

- There are no customer accounts and the API uses no cookie authentication, so there is no ambient credential that a cross-site page could use. DRF with `authentication_classes = []` does not enforce CSRF.
- The API accepts only `application/json` (415 otherwise), so a cross-site HTML form or `text/plain` request cannot create a booking. No CORS header is sent, so a cross-origin script cannot read responses.
- Django's `CsrfViewMiddleware` stays on for the admin, which uses a session cookie.
- Proof of ownership of a booking is the reference plus the e-mail in a header. The reference is unguessable (SPEC.md 5.5, D-31) and a wrong e-mail looks the same as an unknown reference (F-MAN-01).

## 9. Abuse and enumeration (F-RATE-01 to F-RATE-04, NF-SEC-01)

- DRF `ScopedRateThrottle` on search and read, quote, apply code, create, lookup and change, with the scopes and numbers of SPEC.md 5.4. Over the limit: 429, `Retry-After`, `E_RATE_LIMIT`. The client reads `Retry-After`, tells the visitor, disables the action and never retries blindly.
- Client address: `REMOTE_ADDR` only (`NUM_PROXIES = 0`). DRF trusts `X-Forwarded-For` when `NUM_PROXIES` is unset, so the setting is explicit and a test sends a changing header (S-07, D-16).
- Counters live in the Django cache. With the default local memory cache they are per process: fine for the one local process; several workers would count separately. DRF itself says throttling is not a defence against a determined attacker and its cache operations are not atomic, so counts can be fuzzy.
- There is NO test-only bypass: no environment switch raises or removes a limit, and a limit is never raised to make a test pass. `scripts/check-no-bypass.mjs` fails CI when a settings file reads a rate from the environment. End-to-end flows stay inside the limits by design (D-28).
- Same answer for a wrong e-mail and an unknown reference; same answer for every bad discount code; idempotency keys make a retry safe; errors are not verbose.
- Honeypot field: not used (screen readers may announce it, it does not stop a targeted script). CAPTCHA: not used (it blocks disabled visitors and needs a third party). Both are D-29.

## 10. Hostile input corpus (NF-SEC-15, NF-SEC-16, NF-SEC-17, NF-SEC-18, F-PROOF-05)

[contracts/hostile-inputs.json](../contracts/hostile-inputs.json) holds script tags, event-handler attributes, `javascript:` URLs, SVG payloads, `{{7*7}}` and `${7*7}`, right-to-left override and zero-width characters, very long strings (generated by the test), NUL, CRLF, SQL-looking strings and `.ics` injection lines. Each entry carries the expected outcome for a name, an e-mail, a discount code and the search parameter, computed from SPEC.md 5.5.

| Where it is used | What is asserted |
|---|---|
| Backend API tests (search, booking) | each forbidden value is rejected with `E_VALIDATION`; each allowed value is stored as typed and returned as a JSON string with the right content type; never a 500; never executed |
| Angular component tests | each value is rendered as text, no new element, no script run |
| Playwright on every place user text appears (details form, review, confirmation, manage lookup, `.ics` content, Django admin list in a staff session) | `window.__pwned` stays undefined, no CSP violation, the text is visible as text; a registry of text sinks makes a new sink fail the test until it is added |

### 10.1 Time of the browser run (K-8.8.3, D-79)

The browser run waits for the limits of [SPEC.md section 5.4](../SPEC.md) and never raises or bypasses them (D-28). The minutes of one sink are its calls of each throttle scope divided by the limit of that scope per minute; the slowest scope sets the minutes, and the sinks add up because they share one rate window. A sink whose calls for each entry use a scope with a limit of 30 per minute or less (`discount_apply`, `booking_create`, `booking_lookup`, `booking_change`, `quote`) runs the first entry of each category of its values (16 of the 75 entries for a field, 13 of 54 for a name that is stored, 3 of 3 for an e-mail that is stored) and is recorded in `proof-report.json` as `sampled (n of total)`. The others run every value. Every category runs on every sink; T-PROOF-009 asserts it from the record. The table is computed by `frontend/e2e/sink-plan.mjs` from `frontend/e2e/text-sinks.json` (`setup` and `perEntry` calls), the limits of SPEC.md 5.4 and `PAGE_READS`, and `scripts/e2e-sinks.test.mjs` fails if this text differs from it. It is an estimate from the code, not a measurement of a run.

| Sink | Entries run | Calls per scope | Minutes |
|---|---|---|---|
| details-name | 75 (full) | catalog_read 4 | 0.07 |
| details-email | 75 (full) | catalog_read 4 | 0.07 |
| price-code | 16 (sampled (16 of 75)) | catalog_read 4, quote 1, discount_apply 16 | 1.60 |
| class-search (with search-chip, search-chip-label, search-empty) | 75 (full) | catalog_read 153 | 2.55 |
| class-max-price | 75 (full) | catalog_read 153 | 2.55 |
| class-max-duration | 75 (full) | catalog_read 153 | 2.55 |
| manage-reference | 75 (full) | catalog_read 3 | 0.05 |
| manage-email | 75 (full) | catalog_read 3 | 0.05 |
| review-name | 13 (sampled (13 of 54)) | catalog_read 27, quote 13 | 0.45 |
| review-email | 3 (sampled (3 of 3)) | catalog_read 7, quote 3 | 0.12 |
| confirmation-name | 13 (sampled (13 of 54)) | catalog_read 52, booking_create 13, quote 13 | 1.30 |
| confirmation-email | 3 (sampled (3 of 3)) | catalog_read 12, booking_create 3, quote 3 | 0.30 |
| manage-name | 13 (sampled (13 of 54)) | catalog_read 91, booking_create 13, booking_lookup 13, quote 13 | 1.52 |
| manage-email-shown | 3 (sampled (3 of 3)) | catalog_read 21, booking_create 3, booking_lookup 3, quote 3 | 0.35 |
| ics-content | 13 (sampled (13 of 54)) | catalog_read 52, booking_create 13, quote 13 | 1.30 |
| admin-booking-list | 13 (sampled (13 of 54)) | none | 0.00 |
| Free seats before the run (first read of T-SEC-051) | | catalog_read 1 | 0.02 |
| Total of T-SEC-051 | | | 14.83 |

The proof tests (`proof.e2e.ts`) count the calls of their `reserve()` lines (axe sweeps, keyboard walks, zoom, first frame, layout shift, the sample of the calendar file and the admin list). The whole job:

| Part of the e2e job | Calls per scope | Minutes |
|---|---|---|
| Set-up and restart (assumed) | | 10.00 |
| T-SEC-051 (table above) | | 14.83 |
| Wait for an empty rate window before T-PROOF-001 (at most 61 s, once) | | 1.02 |
| proof.e2e.ts | catalog_read 604, quote 49, booking_create 20, booking_lookup 11, booking_change 6 | 10.07 |
| Total of the e2e job | | 35.92 |

Measured in [run 51510693939](https://github.com/JEWKoh/studio-booking/actions/runs/51510693939): T-SEC-051 13.5 min, the 23 Playwright tests 24.3 min, the job 25 min 22 s. The estimates above were higher.

Seats: the job makes at most 65 bookings of one participant each (T-SEC-051 45: confirmation-name 13, confirmation-email 3, manage-name 13, manage-email-shown 3, ics-content 13; proof.e2e.ts 20). The seed gives, with the anchor of today and no session of today left, 407 free seats in 66 sessions (55 in the wheel class, 352 in the others), and 445 with the whole of today ahead. The bookings are 16.0 percent of 407 (18.5 percent of the 352 seats of the other classes, which the helpers take first); `scripts/e2e-seats.test.mjs` fails above 60 percent.

Since K-8.11.1 every helper that books (`book()`, `bookOne()`, `bookingFor()`, the sweep, the keyboard walk) takes its seat from `openSession()`: it reads `GET /api/v1/sessions/?page_size=100` for all classes (the class of a result is `class.slug`; the `next` link is followed, the seed makes 72 sessions at most), takes the earliest session with a free seat that is not sold out and starts in more than 10 minutes, from a class other than `wheel-throwing-basics`, and uses that class and session in the page address. Only when no other class has a seat does it take a wheel session, never one of the first two (the sold-out and the nearly-full session of the seed, D-78). The run writes the free seats before (first read of T-SEC-051) and after (`afterAll` of `proof.e2e.ts`) into `seats` of `proof-report.json`; the table above counts the two reads. The count of 65 is from the plans (calls of `booking_create`, an upper bound); the owner counted 37 posts in T-SEC-051 alone on a local run, the plan says 45 there.

Since K-8.10.1 the job has one more line: the wait for an empty rate window. Playwright starts one worker for each project (`sinks` and `proof` in `playwright.config.ts`), so the proof worker did not know what T-SEC-051 had sent in its last minute. The `Budget` now writes the calls it records to `rate-window.json` in the proof folder (`PROOF_DIR`, times only) and the next worker starts from that file. The first test of `proof.e2e.ts` calls `budget.idle()`, which returns when no scope has a recorded call in the last 61 seconds: at most 61 s once (1.02 minutes), counted in the table. T-SEC-051 was 14.82 minutes and the job 35.83 minutes at K-8.10.1 (since K-8.11.1: 14.83 and 35.92, both under the limits of 15 and 40). The reserves also gained the quote of the review page (`book()`, walk, `visit()` of the time and review pages) and two catalog reads; no scope with a small limit became the slowest one.

The estimate of D-76 counted `catalog_read` alone. Since K-8.9.1 the `price-code` reach action opens the page once, clicks "Have a code?" and then, for each entry, fills `#price-code` and presses Apply, so the 16 `discount_apply` calls of the table are made by the action itself (one `reserve('discount_apply')` per press). The table did not change.

### 10.2 Where each sink is when the page opens (K-8.9.1, D-80)

Read from the templates named in `text-sinks.json`. "after" means an `@if`, `@case`, `@default` or a closed panel hides the place first; the `reveal` record of the sink in `text-sinks.json` names what shows it, and `scripts/e2e-sinks.test.mjs` fails while a hidden place has no record. Only `price-code` needed a new open step (a click); the others are shown by the page's own load or by an action the reach action makes anyway.

| Sink | Selector | When it is there |
|---|---|---|
| details-name, details-email | `#details-name`, `#details-email` | always there |
| price-code | `#price-code` | after a click on "Have a code?" (inside `@if (open())`); the error text after Apply |
| class-search, class-max-price, class-max-duration | `#class-search`, `#class-max-price`, `#class-max-duration` | always there |
| manage-reference, manage-email | `#manage-reference`, `#manage-email` | always there |
| review-name, review-email | `main .review-value` | after the page's load (`@default` of its `@switch`) |
| confirmation-name, confirmation-email | `main .review-value` | after the booking is confirmed (`@if (store.booking())`) |
| manage-name, manage-email-shown | `main .review-value` | after Find my booking (`@if (booking())`) |
| search-chip, search-chip-label | `.chips .chip span`, `.chips .chip button` | after the search is committed (`@if (chips().length > 0)`) |
| search-empty | `main .state-box p` | after a search with no result (`@default` of the results `@switch`) |
| ics-content | `main` (download) | after the booking is confirmed and Add to calendar is pressed |
| admin-booking-list | `#result_list` | after the staff login and the list page (Django admin, not a template) |

## 11. Third parties and browser storage (NF-SEC-19, NF-SEC-04, NF-PRIV-01)

- No third-party script, font, analytics or CDN. The end-to-end test asserts every request goes to the app's own origin (F-PROOF-06). Fonts: system stack (D-06).
- localStorage keys are only those of SPEC.md 5.10, listed on the Privacy page, with a "Clear my data" button. No token or secret is stored.
- The draft, the demo store, the theme and the currency are validated when read; a tampered, corrupt or old-version value is discarded with a message and never trusted. API responses are validated by hand-written validators; a wrong shape gives an error state, not a broken page (a small validator was chosen over zod, D-14).

## 12. Threat table

| Threat | Control | Requirement |
|---|---|---|
| Script injection through a name or e-mail | escape on output, no unsafe HTML, CSP, Trusted Types | NF-SEC-02, NF-SEC-03, NF-SEC-08 |
| Injection through a calendar file | RFC 5545 escaping and folding, fixed file name | NF-SEC-11 |
| E-mail header injection | refuse control characters before a mail is built | F-BOOK-05 |
| SQL injection | ORM only, check script | NF-DB-02 |
| Overbooking by parallel requests | `IMMEDIATE` transactions, capacity read inside, parallel test on a real server | F-CONC-01 |
| Double booking by retry or double click | idempotency key, disabled button | F-BOOK-02, NF-FE-04 |
| Lost update on a booking | `If-Match` version, 412 | F-MAN-04 |
| Guessing references or codes | unguessable reference, uniform answers, throttles | F-MAN-01, F-PRICE-05, F-RATE-01 |
| Price tampering | server calculates and freezes price | F-BOOK-03, F-PRICE-07 |
| Clickjacking | `frame-ancestors`, `X-Frame-Options` (real build only) | NF-SEC-06 |
| Leaked secret | environment variables, secret scan, no secrets in artifacts | NF-SEC-05, NF-CI-06 |
| Vulnerable or wrongly licensed dependency | audits, exact pins, licence audit | NF-CI-04, NF-CI-05 |

## 13. Known limits

The Pages demo has a weaker policy (section 5). Throttle counters are per process. SQLite has one writer at a time. The tests named here ran in the build sandbox, and the browser tests of Part 8 ran in [run 51510693939](https://github.com/JEWKoh/studio-booking/actions/runs/51510693939) (2026-12-24): 23 passed. A "test" in this file that has no run behind it is a plan; Lighthouse was not run.
