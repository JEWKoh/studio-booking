# Security and input handling

Status: planning stage. Nothing is built yet and no security test has run. Facts about Angular, Django, MDN and Google were read from the sources listed in [DECISIONS.md](../DECISIONS.md) (S-03, S-06 to S-09, S-11, S-16, S-17; read 2026-12-22) and are starting points for the build session, which re-checks the ones marked "not verified". Rules and numbers are defined once in [SPEC.md](../SPEC.md) (input rules 5.5, headers 5.9, throttle scopes 5.4). Requirements: NF-SEC-01 to NF-SEC-21, F-RATE-01 to F-RATE-04.

## 1. Principles

1. Validate on both sides, trust only the server. The client validates for helpfulness only.
2. Store the text as the visitor typed it and escape it on output. Never store HTML-escaped text. Never use stripping as a sanitiser.
3. Every output context has its own rule and a test.
4. Defence in depth: Content Security Policy, Trusted Types, headers, throttles, a hostile input corpus used on every place user text appears.
5. No secret in the repository, a log or an artifact.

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
| Console e-mail | a name or e-mail with a line break or control character is refused before a message is built (no header injection) | F-BOOK-05 |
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

Not verified: that Angular 22 and the CDK run under this exact enforced policy with the nonce and Trusted Types. Batch 2.5 proves it in GitHub Actions with an enforced-policy page load. Fallback, recorded if needed: `style-src 'self' 'unsafe-inline'`, as angular.dev documents for static hosts.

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

The Pages demo has a weaker policy (section 5). Throttle counters are per process. SQLite has one writer at a time. Nothing in this file has been run: Django 6.1, Playwright and axe could not run in the planning sandbox, so every "test" above is a plan until a GitHub Actions run exists.
