# Part 1: Platform skeleton, design

Format: FRAMEWORK.md section 2.3. This design refers to SPEC.md for contracts (endpoints 5.2, error codes and check order 5.3, throttle scopes 5.4, input rules 5.5, money 5.6, time and studio facts 5.7, headers 5.9, storage 5.10, routes 5.11, state ownership 6). It never redefines one. Decisions are in DECISIONS.md.

## 1. Purpose and boundaries

Builds the empty but gated repository: Angular and Django projects with committed lockfiles, the CI gates, the data model with constraints, indexes, migrations, seed and admin, the environment-driven security settings and headers, and the frontend foundation (tokens in both themes, theme switch without a flash, app shell, stepper, live region, error and 404 pages).

- Owns: repository layout, ci.yml, Node check scripts, Django project "studio" and app "booking" (models, admin, seed, settings), Angular shell and tokens.
- Never does: any public API endpoint (Part 2), any price or discount model (Part 4), any booking logic (Part 5), any call from the shell to the backend.

## 2. Endpoints

| Method | Path | Caller roles | Request schema | Response schema | Errors | F-IDs |
|---|---|---|---|---|---|---|
| GET, POST | /admin/ (Django admin) | staff (Django session login) | Django admin forms | Django admin pages, escaped by default | login redirect when not logged in | F-DATA-04, NF-SEC-14 |

This Part adds no public API endpoint. The API starts in Part 2.

## 3. Errors

| Code | HTTP | When | Safe message |
|---|---|---|---|
| E_INTERNAL | 500 | unexpected error | Something went wrong on our side. Nothing was booked. |

E_INTERNAL as a JSON body is produced by the problem exception handler of F-API-01 in Part 2. In this Part a 500 is a plain error response with no stack trace (NF-SEC-06).

## 4. Trust boundaries

- Staff reach the admin through a Django session and the CSRF cookie; nobody else reaches it.
- No request body is accepted from visitors in this Part.
- Secrets come only from environment variables (SPEC.md section 9); the app refuses to start without them when DEBUG is off.
- The CI scripts read tracked files only and never print a matched secret.

## 5. Data

- SQLite file below the gitignored .local/ folder; tables ClassType, Session, Booking (SPEC.md 5.6 and 5.7; docs/DATA-MODEL.md).
- Seed: six classes and 14 days of sessions from a fixed anchor, fake bookings on example.com, no real personal data.
- Migrations are committed and tested from an empty database and in reverse.

## 6. F table

Every requirement of this Part (F- and NF-IDs). Requirement text is in requirements.md.

| F-ID | Requirement | Scenario file | Part |
|---|---|---|---|
| F-DATA-01 | Data model with constraints (ClassType, Session, Booking) | features/data.feature | 1 |
| F-DATA-02 | Migrations apply from empty and reverse | features/data.feature | 1 |
| F-DATA-03 | Seed command (6 classes, 14 days, fixed anchor, fake data) | features/data.feature | 1 |
| F-DATA-04 | Django admin for staff | features/data.feature | 1 |
| F-SHELL-01 | App shell: header, navigation, footer help and contact, landmarks | features/shell.feature | 1 |
| F-SHELL-02 | Stepper progress indicator | features/shell.feature | 1 |
| F-SHELL-03 | Friendly error page and 404 page with a way back | features/shell.feature | 1 |
| F-SHELL-04 | Route announcements, focus move and scroll restoration | features/shell.feature | 1 |
| F-SHELL-05 | One polite live region | features/shell.feature | 1 |
| NF-CI-01 | ci.yml with jobs build, test, audit, secret-scan | features/quality.feature | 1 |
| NF-CI-02 | check-docs: PROGRESS.md 25 lines and four lines | features/quality.feature | 1 |
| NF-CI-03 | check-pr-body: 10 lines, Noticed and Skipped | features/quality.feature | 1 |
| NF-CI-04 | Licence audit for npm and pip with the allowed ids and recorded exceptions | features/quality.feature | 1 |
| NF-CI-05 | npm audit, pip-audit, exact pins, lockfiles, SHA-pinned Actions, minimal permissions | features/quality.feature | 1 |
| NF-CI-06 | Secret scan | features/quality.feature | 1 |
| NF-TST-01 | Test runners and layout (pytest-django, Vitest, node --test, contracts) | features/quality.feature | 1 |
| NF-TST-02 | Coverage report per Part against the targets | features/quality.feature | 1 |
| NF-DB-02 | No SQL built from strings (check script) | features/quality.feature | 1 |
| NF-SEC-03 | check-no-unsafe-html for frontend and Django | features/security.feature | 1 |
| NF-SEC-05 | Secrets from environment, refuse to start without them, ALLOWED_HOSTS | features/security.feature | 1 |
| NF-SEC-06 | Security headers and settings test with DEBUG off, no stack traces | features/security.feature | 1 |
| NF-SEC-07 | Django CSP in report-only mode | features/security.feature | 1 |
| NF-SEC-14 | Django admin escapes user text | features/security.feature | 1 |
| NF-SEC-19 | No third-party scripts, fonts, analytics or CDN | features/security.feature | 1 |
| NF-SEC-20 | No CORS headers and no cookies from the API | features/security.feature | 1 |
| NF-A11Y-01 | Skip link, unique landmarks, one h1, ordered headings | features/accessibility.feature | 1 |
| NF-A11Y-02 | Visible focus not hidden by a sticky header | features/accessibility.feature | 1 |
| NF-A11Y-03 | Targets at least 44 px (WCAG minimum recorded too) | features/accessibility.feature | 1 |
| NF-A11Y-04 | prefers-reduced-motion removes animation | features/accessibility.feature | 1 |
| NF-A11Y-05 | Layout supports zoom, reflow at 320 px and text spacing | features/accessibility.feature | 1 |
| NF-A11Y-06 | axe on the shell pages in both themes | features/accessibility.feature | 1 |
| NF-DM-01 | Three-way theme control, labelled, keyboard operable | features/darkmode.feature | 1 |
| NF-DM-02 | Choice kept in localStorage and applied before first paint | features/darkmode.feature | 1 |
| NF-DM-03 | Tokens only, no hardcoded colour, color-scheme set | features/darkmode.feature | 1 |
| NF-DM-04 | Contrast script on all token pairs in both themes | features/darkmode.feature | 1 |
| NF-DM-05 | Focus ring visible in both themes | features/darkmode.feature | 1 |
| NF-DM-06 | Status never by colour alone in either theme | features/darkmode.feature | 1 |
| NF-DM-09 | Forced colours support in the stylesheet | features/darkmode.feature | 1 |
| NF-FE-01 | Global ErrorHandler | features/quality.feature | 1 |
| NF-FE-08 | browserslist from Angular's supported browsers | features/quality.feature | 1 |
| NF-PERF-03 | No web font and no third-party font request | features/quality.feature | 1 |

## 7. T table

Each T-ID covers exactly one F-ID or NF-ID. A test name carries its T-ID (FRAMEWORK.md 1.1). Levels: unit, API, component, e2e. "unit" for a script means a node --test test; "e2e" tests run in GitHub Actions only.

| T-ID | F-ID | Level | Description |
|---|---|---|---|
| T-DATA-001 | F-DATA-01 | API | A negative price is refused by the database |
| T-DATA-002 | F-DATA-01 | API | Participants outside 1 to 4 are refused by the database |
| T-DATA-003 | F-DATA-01 | API | A duplicate slug is refused |
| T-DATA-004 | F-DATA-01 | API | A class with sessions cannot be deleted |
| T-DATA-005 | F-DATA-01 | API | Timestamps are stored in UTC |
| T-DATA-006 | F-DATA-02 | API | Migrations apply to an empty database |
| T-DATA-007 | F-DATA-02 | API | Migrations reverse |
| T-DATA-008 | F-DATA-02 | API | Model and migration drift is caught |
| T-DATA-009 | F-DATA-03 | API | The seed creates six classes and 14 days |
| T-DATA-010 | F-DATA-03 | API | The seed is repeatable |
| T-DATA-011 | F-DATA-03 | API | The seed has a sold-out and a nearly full session |
| T-DATA-012 | F-DATA-03 | API | All seeded personal data is fake |
| T-DATA-013 | F-DATA-03 | API | The staff user needs a generated password |
| T-DATA-014 | F-DATA-04 | API | Staff can manage classes |
| T-DATA-015 | F-DATA-04 | API | A visitor cannot read the admin |
| T-DATA-016 | F-DATA-04 | API | Booking identity fields are read-only |
| T-SHELL-001 | F-SHELL-01 | component | The page shows no demo strip and has one header, main and footer |
| T-SHELL-002 | F-SHELL-01 | component | Landmarks are present and unique |
| T-SHELL-003 | F-SHELL-01 | component | Help and contact are in the same place |
| T-SHELL-004 | F-SHELL-02 | component | The stepper marks the current step |
| T-SHELL-005 | F-SHELL-02 | component | Steps use text for state |
| T-SHELL-006 | F-SHELL-03 | component | Unknown route shows the 404 page |
| T-SHELL-007 | F-SHELL-03 | component | The error page is friendly |
| T-SHELL-008 | F-SHELL-03 | component | Error pages are noindex |
| T-SHELL-009 | F-SHELL-04 | component | Focus moves to the heading |
| T-SHELL-010 | F-SHELL-04 | component | The title is announced once |
| T-SHELL-011 | F-SHELL-04 | component | Scroll is restored on Back |
| T-SHELL-012 | F-SHELL-05 | component | One live region on every page |
| T-SHELL-013 | F-SHELL-05 | component | A message is announced |
| T-SHELL-014 | F-SHELL-05 | component | A repeated message is announced again |
| T-CI-001 | NF-CI-01 | unit | ci.yml has the four named jobs |
| T-CI-002 | NF-CI-01 | unit | build and test cover both sides |
| T-CI-003 | NF-CI-02 | unit | A valid PROGRESS.md passes |
| T-CI-004 | NF-CI-02 | unit | A long PROGRESS.md fails |
| T-CI-005 | NF-CI-02 | unit | A missing line fails |
| T-CI-006 | NF-CI-03 | unit | A valid description passes |
| T-CI-007 | NF-CI-03 | unit | An 11 line description fails |
| T-CI-008 | NF-CI-03 | unit | A missing Skipped line fails |
| T-CI-009 | NF-CI-04 | unit | An allowed licence passes |
| T-CI-010 | NF-CI-04 | unit | An unlisted licence fails |
| T-CI-011 | NF-CI-04 | unit | OR and AND expressions follow the rule |
| T-CI-012 | NF-CI-04 | unit | A recorded exception passes |
| T-CI-013 | NF-CI-05 | unit | An unpinned Action fails the workflow check |
| T-CI-014 | NF-CI-05 | unit | A version range fails |
| T-CI-015 | NF-CI-05 | unit | A workflow without permissions fails |
| T-CI-016 | NF-CI-06 | unit | A fake token is found |
| T-CI-017 | NF-CI-06 | unit | A clean tree passes |
| T-TST-001 | NF-TST-01 | API | Runners are configured |
| T-TST-002 | NF-TST-01 | unit | A test without a T-ID fails the name check |
| T-TST-003 | NF-TST-02 | unit | The report compares to targets |
| T-TST-004 | NF-TST-02 | unit | A report is printed for a Part |
| T-DB-003 | NF-DB-02 | unit | A formatted cursor.execute is refused |
| T-DB-004 | NF-DB-02 | unit | ORM code passes |
| T-SEC-009 | NF-SEC-03 | unit | innerHTML binding is refused |
| T-SEC-010 | NF-SEC-03 | unit | bypassSecurityTrust is refused |
| T-SEC-011 | NF-SEC-03 | unit | mark_safe is refused in Django code |
| T-SEC-012 | NF-SEC-03 | unit | A clean tree passes with an empty allowlist |
| T-SEC-016 | NF-SEC-05 | API | A missing secret stops the start |
| T-SEC-017 | NF-SEC-05 | API | No secret is printed |
| T-SEC-018 | NF-SEC-05 | API | A host not in ALLOWED_HOSTS is refused |
| T-SEC-019 | NF-SEC-06 | API | Security headers are present |
| T-SEC-020 | NF-SEC-06 | API | Clickjacking is blocked |
| T-SEC-021 | NF-SEC-06 | API | HSTS follows the scheme |
| T-SEC-022 | NF-SEC-06 | API | No stack trace in a 500 |
| T-SEC-023 | NF-SEC-07 | API | Report-only header on a response |
| T-SEC-024 | NF-SEC-07 | API | The header has no inline allowance |
| T-SEC-025 | NF-SEC-07 | API | The admin has its own policy |
| T-SEC-043 | NF-SEC-14 | API | Hostile names are escaped in the admin list |
| T-SEC-052 | NF-SEC-19 | component | No third-party host in the build |
| T-SEC-053 | NF-SEC-20 | API | No CORS headers |
| T-SEC-054 | NF-SEC-20 | API | No cookie from the API |
| T-A11Y-001 | NF-A11Y-01 | component | The skip link is first and works |
| T-A11Y-002 | NF-A11Y-01 | component | One h1 and an ordered outline |
| T-A11Y-003 | NF-A11Y-02 | component | Focus is visible |
| T-A11Y-004 | NF-A11Y-02 | component | The sticky header does not hide focus |
| T-A11Y-005 | NF-A11Y-03 | component | Controls meet 44 px |
| T-A11Y-006 | NF-A11Y-04 | component | Reduced motion removes animation |
| T-A11Y-007 | NF-A11Y-05 | component | No horizontal scroll at 320 px |
| T-A11Y-008 | NF-A11Y-05 | component | Text spacing does not clip |
| T-A11Y-009 | NF-A11Y-05 | component | Orientation is not locked |
| T-A11Y-010 | NF-A11Y-06 | component | axe on the shell pages in both themes |
| T-DM-001 | NF-DM-01 | component | Three choices with System selected |
| T-DM-002 | NF-DM-01 | component | Choosing Dark changes the page at once |
| T-DM-003 | NF-DM-01 | component | The group is labelled |
| T-DM-004 | NF-DM-02 | component | The choice is saved |
| T-DM-005 | NF-DM-02 | component | The saved choice is applied before paint |
| T-DM-006 | NF-DM-02 | component | A tampered value is ignored |
| T-DM-007 | NF-DM-02 | component | There is no inline script |
| T-DM-008 | NF-DM-03 | component | A hardcoded colour fails lint |
| T-DM-009 | NF-DM-03 | component | color-scheme follows the theme |
| T-DM-010 | NF-DM-04 | unit | Every token pair passes |
| T-DM-011 | NF-DM-04 | unit | A failing pair is reported |
| T-DM-012 | NF-DM-05 | component | Focus ring in both themes |
| T-DM-013 | NF-DM-06 | component | Status has text |
| T-DM-014 | NF-DM-06 | component | Error status has text |
| T-DM-018 | NF-DM-09 | component | Forced colours CSS exists |
| T-FE-001 | NF-FE-01 | component | The error handler shows the error page |
| T-FE-015 | NF-FE-08 | unit | Browserslist matches the Angular list |
| T-PERF-005 | NF-PERF-03 | component | No font requests |
