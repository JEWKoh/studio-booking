# Part 1: Platform skeleton, tasks

Format: FRAMEWORK.md section 2.4. Branch `part-1-platform`, one pull request. TDD order in every batch: feature file (already in `features/`, review it first), then failing tests (commit type `test`), then implementation (`feat` or `fix`), then `refactor` only if needed. One side (backend or frontend) per commit; provider first, then contracts, then consumer. Commit message: `<type>(<scope>): <summary> [K-x.y.z]`. Tick a box only after the tests of the task pass.

What each batch covers is in SPEC.md section 4 and section 11; IDs below match them.

## Batch 1.1: Repository skeleton, toolchains and CI gates      Part 1. Services touched: platform (scripts, workflows), backend and frontend skeletons one per commit

Covers: NF-CI-01, NF-CI-02, NF-CI-03, NF-CI-04, NF-CI-05, NF-CI-06, NF-SEC-03, NF-TST-01, NF-DB-02
Depends on: none

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-1.1.1 | docs | Review and correct this Part's requirements.md, design.md and tasks.md once against SPEC.md, FRAMEWORK.md and contracts/ (agent rule 1); record the result for the pull request description (no test) | - | - |
| K-1.1.2 | test | Review features/ scenarios and write failing tests: ci.yml with jobs build, test, audit, secret-scan; check-docs: PROGRESS.md 25 lines and four lines; check-pr-body: 10 lines, Noticed and Skipped; Licence audit for npm and pip with the allowed ids and recorded exceptions; npm audit, pip-audit, exact pins, lockfiles, SHA-pinned Actions, minimal permissions; Secret scan; No SQL built from strings (check script); check-no-unsafe-html for frontend and Django | NF-CI-01, NF-CI-02, NF-CI-03, NF-CI-04, NF-CI-05, NF-CI-06, NF-DB-02, NF-SEC-03 | T-CI-001..T-CI-017, T-DB-003, T-DB-004, T-SEC-009..T-SEC-012 |
| K-1.1.3 | feat | Implement until the tests pass: ci.yml with jobs build, test, audit, secret-scan; check-docs: PROGRESS.md 25 lines and four lines; check-pr-body: 10 lines, Noticed and Skipped; Licence audit for npm and pip with the allowed ids and recorded exceptions; npm audit, pip-audit, exact pins, lockfiles, SHA-pinned Actions, minimal permissions; Secret scan; No SQL built from strings (check script); check-no-unsafe-html for frontend and Django | NF-CI-01, NF-CI-02, NF-CI-03, NF-CI-04, NF-CI-05, NF-CI-06, NF-DB-02, NF-SEC-03 | T-CI-001..T-CI-017, T-DB-003, T-DB-004, T-SEC-009..T-SEC-012 |
| K-1.1.4 | test | Review features/ scenarios and write failing tests: Backend runner and layout: pytest-django configured from backend/, a contract test that reads every example in contracts/ (NF-TST-01 R1, R2) | NF-TST-01 | T-TST-001, T-TST-002 |
| K-1.1.5 | feat | Implement until the tests pass: Backend runner and layout: pytest-django configured from backend/, a contract test that reads every example in contracts/ (NF-TST-01 R1, R2) | NF-TST-01 | T-TST-001, T-TST-002 |
| K-1.1.6 | test | Review features/ scenarios and write failing tests: Frontend runner and layout: Vitest through the Angular test builder, a contract test that reads every example in contracts/ (NF-TST-01 R1, R2); the node --test runner and the test-name check (NF-TST-01 R3) already exist in scripts/ | NF-TST-01 | T-TST-001, T-TST-002 |
| K-1.1.7 | feat | Implement until the tests pass: Frontend runner and layout: Vitest through the Angular test builder, a contract test that reads every example in contracts/ (NF-TST-01 R1, R2); the node --test runner and the test-name check (NF-TST-01 R3) already exist in scripts/ | NF-TST-01 | T-TST-001, T-TST-002 |
| K-1.1.8 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [x] K-1.1.1 docs(docs): Review and correct this Part's requirements.md, design.md and tasks.md once against SPEC.md, FRAMEWORK.md and contracts/ (agent rule 1); record the result for the pull request description (no test)
- [x] K-1.1.2 test(platform): Review features/ scenarios and write failing tests: ci.yml with jobs build, test, audit, secret-scan; check-docs: PROGRESS.md 25 lines and four lines; check-pr-body: 10 lines, Noticed and Skipped; Licence audit for npm and pip with the allowed ids and recorded exceptions; npm audit, pip-audit, exact pins, lockfiles, SHA-pinned Actions, minimal permissions; Secret scan; No SQL built from strings (check script); check-no-unsafe-html for frontend and Django
- [x] K-1.1.3 feat(platform): Implement until the tests pass: ci.yml with jobs build, test, audit, secret-scan; check-docs: PROGRESS.md 25 lines and four lines; check-pr-body: 10 lines, Noticed and Skipped; Licence audit for npm and pip with the allowed ids and recorded exceptions; npm audit, pip-audit, exact pins, lockfiles, SHA-pinned Actions, minimal permissions; Secret scan; No SQL built from strings (check script); check-no-unsafe-html for frontend and Django
- [x] K-1.1.4 test(backend): Review features/ scenarios and write failing tests: Backend runner and layout: pytest-django configured from backend/, a contract test that reads every example in contracts/ (NF-TST-01 R1, R2)
- [x] K-1.1.5 feat(backend): Implement until the tests pass: Backend runner and layout: pytest-django configured from backend/, a contract test that reads every example in contracts/ (NF-TST-01 R1, R2)
- [x] K-1.1.6 test(frontend): Review features/ scenarios and write failing tests: Frontend runner and layout: Vitest through the Angular test builder, a contract test that reads every example in contracts/ (NF-TST-01 R1, R2); the node --test runner and the test-name check (NF-TST-01 R3) already exist in scripts/
- [x] K-1.1.7 feat(frontend): Implement until the tests pass: Frontend runner and layout: Vitest through the Angular test builder, a contract test that reads every example in contracts/ (NF-TST-01 R1, R2); the node --test runner and the test-name check (NF-TST-01 R3) already exist in scripts/
- [x] K-1.1.8 refactor(frontend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 1.2: Backend data model, security settings, admin      Part 1. Services touched: backend

Covers: F-DATA-01, F-DATA-02, F-DATA-03, F-DATA-04, NF-SEC-05, NF-SEC-06, NF-SEC-07, NF-SEC-14, NF-SEC-20
Depends on: 1.1

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-1.2.1 | test | Review features/ scenarios and write failing tests: Data model with constraints (ClassType, Session, Booking); Migrations apply from empty and reverse; Seed command (6 classes, 14 days, fixed anchor, fake data); Django admin for staff; Secrets from environment, refuse to start without them, ALLOWED_HOSTS; Security headers and settings test with DEBUG off, no stack traces; Django CSP in report-only mode; Django admin escapes user text; No CORS headers and no cookies from the API | F-DATA-01, F-DATA-02, F-DATA-03, F-DATA-04, NF-SEC-05, NF-SEC-06, NF-SEC-07, NF-SEC-14, NF-SEC-20 | T-DATA-001..T-DATA-016, T-SEC-016..T-SEC-025, T-SEC-043, T-SEC-053, T-SEC-054 |
| K-1.2.2 | feat | Implement until the tests pass: Data model with constraints (ClassType, Session, Booking); Migrations apply from empty and reverse; Seed command (6 classes, 14 days, fixed anchor, fake data); Django admin for staff; Secrets from environment, refuse to start without them, ALLOWED_HOSTS; Security headers and settings test with DEBUG off, no stack traces; Django CSP in report-only mode; Django admin escapes user text; No CORS headers and no cookies from the API | F-DATA-01, F-DATA-02, F-DATA-03, F-DATA-04, NF-SEC-05, NF-SEC-06, NF-SEC-07, NF-SEC-14, NF-SEC-20 | T-DATA-001..T-DATA-016, T-SEC-016..T-SEC-025, T-SEC-043, T-SEC-053, T-SEC-054 |
| K-1.2.3 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [x] K-1.2.1 test(backend): Review features/ scenarios and write failing tests: Data model with constraints (ClassType, Session, Booking); Migrations apply from empty and reverse; Seed command (6 classes, 14 days, fixed anchor, fake data); Django admin for staff; Secrets from environment, refuse to start without them, ALLOWED_HOSTS; Security headers and settings test with DEBUG off, no stack traces; Django CSP in report-only mode; Django admin escapes user text; No CORS headers and no cookies from the API
- [x] K-1.2.2 feat(backend): Implement until the tests pass: Data model with constraints (ClassType, Session, Booking); Migrations apply from empty and reverse; Seed command (6 classes, 14 days, fixed anchor, fake data); Django admin for staff; Secrets from environment, refuse to start without them, ALLOWED_HOSTS; Security headers and settings test with DEBUG off, no stack traces; Django CSP in report-only mode; Django admin escapes user text; No CORS headers and no cookies from the API
- [x] K-1.2.3 refactor(backend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 1.3: Frontend foundation      Part 1. Services touched: frontend

Covers: F-SHELL-01, F-SHELL-02, F-SHELL-03, F-SHELL-04, F-SHELL-05, NF-A11Y-01, NF-A11Y-02, NF-A11Y-03, NF-A11Y-04, NF-A11Y-05, NF-A11Y-06, NF-DM-01, NF-DM-02, NF-DM-03, NF-DM-04, NF-DM-05, NF-DM-06, NF-DM-09, NF-FE-01, NF-FE-08, NF-PERF-03, NF-SEC-19
Depends on: 1.1

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-1.3.1 | test | Review features/ scenarios and write failing tests: Contrast script on all token pairs in both themes | NF-DM-04 | T-DM-010, T-DM-011 |
| K-1.3.2 | feat | Implement until the tests pass: Contrast script on all token pairs in both themes | NF-DM-04 | T-DM-010, T-DM-011 |
| K-1.3.3 | test | Review features/ scenarios and write failing tests: App shell: banner, header, navigation, footer help and contact, landmarks; Stepper progress indicator; Friendly error page and 404 page with a way back; Route announcements, focus move and scroll restoration; One polite live region; No third-party scripts, fonts, analytics or CDN; Skip link, unique landmarks, one h1, ordered headings; Visible focus not hidden by a sticky header; Targets at least 44 px (WCAG minimum recorded too); prefers-reduced-motion removes animation; Layout supports zoom, reflow at 320 px and text spacing; axe on the shell pages in both themes; Three-way theme control, labelled, keyboard operable; Choice kept in localStorage and applied before first paint; Tokens only, no hardcoded colour, color-scheme set; Focus ring visible in both themes; Status never by colour alone in either theme; Forced colours support in the stylesheet; Global ErrorHandler; browserslist from Angular's supported browsers; No web font and no third-party font request | F-SHELL-01, F-SHELL-02, F-SHELL-03, F-SHELL-04, F-SHELL-05, NF-SEC-19, NF-A11Y-01, NF-A11Y-02, NF-A11Y-03, NF-A11Y-04, NF-A11Y-05, NF-A11Y-06, NF-DM-01, NF-DM-02, NF-DM-03, NF-DM-05, NF-DM-06, NF-DM-09, NF-FE-01, NF-FE-08, NF-PERF-03 | T-SHELL-001..T-SHELL-014, T-SEC-052, T-A11Y-001..T-A11Y-010, T-DM-001..T-DM-009, T-DM-012..T-DM-014, T-DM-018, T-FE-001, T-FE-015, T-PERF-005 |
| K-1.3.4 | feat | Implement until the tests pass: App shell: banner, header, navigation, footer help and contact, landmarks; Stepper progress indicator; Friendly error page and 404 page with a way back; Route announcements, focus move and scroll restoration; One polite live region; No third-party scripts, fonts, analytics or CDN; Skip link, unique landmarks, one h1, ordered headings; Visible focus not hidden by a sticky header; Targets at least 44 px (WCAG minimum recorded too); prefers-reduced-motion removes animation; Layout supports zoom, reflow at 320 px and text spacing; axe on the shell pages in both themes; Three-way theme control, labelled, keyboard operable; Choice kept in localStorage and applied before first paint; Tokens only, no hardcoded colour, color-scheme set; Focus ring visible in both themes; Status never by colour alone in either theme; Forced colours support in the stylesheet; Global ErrorHandler; browserslist from Angular's supported browsers; No web font and no third-party font request | F-SHELL-01, F-SHELL-02, F-SHELL-03, F-SHELL-04, F-SHELL-05, NF-SEC-19, NF-A11Y-01, NF-A11Y-02, NF-A11Y-03, NF-A11Y-04, NF-A11Y-05, NF-A11Y-06, NF-DM-01, NF-DM-02, NF-DM-03, NF-DM-05, NF-DM-06, NF-DM-09, NF-FE-01, NF-FE-08, NF-PERF-03 | T-SHELL-001..T-SHELL-014, T-SEC-052, T-A11Y-001..T-A11Y-010, T-DM-001..T-DM-009, T-DM-012..T-DM-014, T-DM-018, T-FE-001, T-FE-015, T-PERF-005 |
| K-1.3.5 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [ ] K-1.3.1 test(platform): Review features/ scenarios and write failing tests: Contrast script on all token pairs in both themes
- [ ] K-1.3.2 feat(platform): Implement until the tests pass: Contrast script on all token pairs in both themes
- [ ] K-1.3.3 test(frontend): Review features/ scenarios and write failing tests: App shell: banner, header, navigation, footer help and contact, landmarks; Stepper progress indicator; Friendly error page and 404 page with a way back; Route announcements, focus move and scroll restoration; One polite live region; No third-party scripts, fonts, analytics or CDN; Skip link, unique landmarks, one h1, ordered headings; Visible focus not hidden by a sticky header; Targets at least 44 px (WCAG minimum recorded too); prefers-reduced-motion removes animation; Layout supports zoom, reflow at 320 px and text spacing; axe on the shell pages in both themes; Three-way theme control, labelled, keyboard operable; Choice kept in localStorage and applied before first paint; Tokens only, no hardcoded colour, color-scheme set; Focus ring visible in both themes; Status never by colour alone in either theme; Forced colours support in the stylesheet; Global ErrorHandler; browserslist from Angular's supported browsers; No web font and no third-party font request
- [ ] K-1.3.4 feat(frontend): Implement until the tests pass: App shell: banner, header, navigation, footer help and contact, landmarks; Stepper progress indicator; Friendly error page and 404 page with a way back; Route announcements, focus move and scroll restoration; One polite live region; No third-party scripts, fonts, analytics or CDN; Skip link, unique landmarks, one h1, ordered headings; Visible focus not hidden by a sticky header; Targets at least 44 px (WCAG minimum recorded too); prefers-reduced-motion removes animation; Layout supports zoom, reflow at 320 px and text spacing; axe on the shell pages in both themes; Three-way theme control, labelled, keyboard operable; Choice kept in localStorage and applied before first paint; Tokens only, no hardcoded colour, color-scheme set; Focus ring visible in both themes; Status never by colour alone in either theme; Forced colours support in the stylesheet; Global ErrorHandler; browserslist from Angular's supported browsers; No web font and no third-party font request
- [ ] K-1.3.5 refactor(frontend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 1.4: Part 1 coverage report      Part 1. Services touched: platform

Covers: NF-TST-02
Depends on: 1.2, 1.3

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-1.4.1 | test | Failing tests for the coverage report script (scripts/coverage-report.mjs): per package line coverage against 90, 80 and 70 percent | NF-TST-02 | T-TST-003, T-TST-004 |
| K-1.4.2 | feat | Implement the coverage report script and run it for this Part | NF-TST-02 | T-TST-003, T-TST-004 |
| K-1.4.3 | chore | Run the coverage report for the packages Part 1 touched, compare to the targets of FRAMEWORK.md section 5, record the measured numbers in PROGRESS.md; where a target is missed, list the package (NF-TST-02 rollout, no new requirement) | - | - |
| K-1.4.4 | test | Add the missing tests for any package below its target, or record a decision in DECISIONS.md with the reason (only if the report shows a gap) | - | - |

Checklist:

- [ ] K-1.4.1 test(platform): Failing tests for the coverage report script (scripts/coverage-report.mjs): per package line coverage against 90, 80 and 70 percent
- [ ] K-1.4.2 feat(platform): Implement the coverage report script and run it for this Part
- [ ] K-1.4.3 chore(platform): Run the coverage report for the packages Part 1 touched, compare to the targets of FRAMEWORK.md section 5, record the measured numbers in PROGRESS.md; where a target is missed, list the package (NF-TST-02 rollout, no new requirement)
- [ ] K-1.4.4 test(backend): Add the missing tests for any package below its target, or record a decision in DECISIONS.md with the reason (only if the report shows a gap)
