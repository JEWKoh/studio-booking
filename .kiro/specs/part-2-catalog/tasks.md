# Part 2: Catalog with search and class details, tasks

Format: FRAMEWORK.md section 2.4. Branch `part-2-catalog`, one pull request. TDD order in every batch: feature file (already in `features/`, review it first), then failing tests (commit type `test`), then implementation (`feat` or `fix`), then `refactor` only if needed. One side (backend or frontend) per commit; provider first, then contracts, then consumer. Commit message: `<type>(<scope>): <summary> [K-x.y.z]`. Tick a box only after the tests of the task pass.

What each batch covers is in SPEC.md section 4 and section 11; IDs below match them.

## Batch 2.1: Senior review of Part 1      Part 2. Services touched: docs

Covers: NF-PRC-01 (first batch; later N.1 batches repeat it as a task)
Depends on: Part 1 pull request merged
Note (D-43): scripts/check-review-note.mjs and its tests exist since K-0.3.1, so K-2.1.2 adds failing tests only for the gaps found in review (a label must be a whole word) and K-2.1.3 closes them.

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-2.1.1 | docs | Review and correct Part 2's requirements.md, design.md and tasks.md once against SPEC.md, FRAMEWORK.md and contracts/ (agent rule 1) (no test) | - | - |
| K-2.1.2 | test | Failing tests for the review-note check (scripts/check-review-note.mjs): a label and a file and line on every finding | NF-PRC-01 | T-PRC-001, T-PRC-002 |
| K-2.1.3 | feat | Implement scripts/check-review-note.mjs, then run the senior review of Part 1 with /code-review-and-quality (or the same labels Critical, Required, Optional, Nit if the command is missing) and check the note with the script | NF-PRC-01 | T-PRC-001, T-PRC-002 |
| K-2.1.4 | fix | Fix the Critical and Required findings in one round (one side per commit, each with its tests); record Optional and Nit in PROGRESS.md (no new requirement) | - | - |

Checklist:

- [x] K-2.1.1 docs(docs): Review and correct Part 2's requirements.md, design.md and tasks.md once against SPEC.md, FRAMEWORK.md and contracts/ (agent rule 1) (no test)
- [x] K-2.1.2 test(platform): Failing tests for the review-note check (scripts/check-review-note.mjs): a label and a file and line on every finding
- [x] K-2.1.3 feat(platform): Implement scripts/check-review-note.mjs, then run the senior review of Part 1 with /code-review-and-quality (or the same labels Critical, Required, Optional, Nit if the command is missing) and check the note with the script
- [x] K-2.1.4 fix(repo): Fix the Critical and Required findings in one round (one side per commit, each with its tests); record Optional and Nit in PROGRESS.md (no new requirement)

## Batch 2.2: Read API, error body, BookingApi, validators      Part 2. Services touched: backend, contracts, frontend (one per commit)

Covers: F-CAT-01, F-CAT-02, F-API-01, F-API-02, NF-API-01, NF-API-02, NF-API-03, NF-API-04, NF-DB-01, NF-SEC-01, NF-SEC-02, NF-SEC-04, NF-SEC-15
Depends on: 2.1

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-2.2.1 | test | Review features/ scenarios and write failing tests: BookingApi methods (HTTP and Demo) for Class list API with search, filters, ordering, pagination; BookingApi methods (HTTP and Demo) for Class by slug with upcoming sessions and seats left; BookingApi methods (HTTP and Demo) for Problem error body with E_ codes and health endpoint; BookingApi interface, HttpBookingApi, DemoBookingApi, shared contract tests; Indexes match the filters actually used (query plan test); REST conventions: plural nouns, version, methods, status codes, 405, 415; Pagination on every list with the recorded caps; Time stored in UTC, ISO 8601 output; OpenAPI schema, contract examples and Angular types agree (CI check); Server validation rules of 5.5 on every boundary; Store text as typed, escape on output, no stripping; Hostile corpus file and search API tests | F-CAT-01, F-CAT-02, F-API-01, F-API-02, NF-DB-01, NF-API-01, NF-API-02, NF-API-03, NF-API-04, NF-SEC-01, NF-SEC-02, NF-SEC-15 | T-CAT-001..T-CAT-015, T-API-001..T-API-022, T-DB-001, T-DB-002, T-SEC-001..T-SEC-008, T-SEC-044, T-SEC-045 |
| K-2.2.2 | feat | Implement until the tests pass: BookingApi methods (HTTP and Demo) for Class list API with search, filters, ordering, pagination; BookingApi methods (HTTP and Demo) for Class by slug with upcoming sessions and seats left; BookingApi methods (HTTP and Demo) for Problem error body with E_ codes and health endpoint; BookingApi interface, HttpBookingApi, DemoBookingApi, shared contract tests; Indexes match the filters actually used (query plan test); REST conventions: plural nouns, version, methods, status codes, 405, 415; Pagination on every list with the recorded caps; Time stored in UTC, ISO 8601 output; OpenAPI schema, contract examples and Angular types agree (CI check); Server validation rules of 5.5 on every boundary; Store text as typed, escape on output, no stripping; Hostile corpus file and search API tests | F-CAT-01, F-CAT-02, F-API-01, F-API-02, NF-DB-01, NF-API-01, NF-API-02, NF-API-03, NF-API-04, NF-SEC-01, NF-SEC-02, NF-SEC-15 | T-CAT-001..T-CAT-015, T-API-001..T-API-022, T-DB-001, T-DB-002, T-SEC-001..T-SEC-008, T-SEC-044, T-SEC-045 |
| K-2.2.3 | feat | Add contracts/ example request and response files and update openapi.json for F-CAT-01, F-CAT-02, F-API-01; both sides' contract tests read them | F-CAT-01, F-CAT-02, F-API-01 | T-CAT-001..T-CAT-015, T-API-001..T-API-008 |
| K-2.2.4 | test | Review features/ scenarios and write failing tests: BookingApi interface, HttpBookingApi, DemoBookingApi, shared contract tests; OpenAPI schema, contract examples and Angular types agree (CI check); Store text as typed, escape on output, no stripping; Client validators for API responses and storage; BookingApi methods (HTTP and Demo) for Class list API with search, filters, ordering, pagination; BookingApi methods (HTTP and Demo) for Class by slug with upcoming sessions and seats left; BookingApi methods (HTTP and Demo) for Problem error body with E_ codes and health endpoint | F-API-02, NF-API-04, NF-SEC-02, NF-SEC-04, F-CAT-01, F-CAT-02, F-API-01 | T-API-001..T-API-011, T-API-019..T-API-022, T-SEC-006..T-SEC-008, T-SEC-013..T-SEC-015, T-CAT-001..T-CAT-015 |
| K-2.2.5 | feat | Implement until the tests pass: BookingApi interface, HttpBookingApi, DemoBookingApi, shared contract tests; OpenAPI schema, contract examples and Angular types agree (CI check); Store text as typed, escape on output, no stripping; Client validators for API responses and storage; BookingApi methods (HTTP and Demo) for Class list API with search, filters, ordering, pagination; BookingApi methods (HTTP and Demo) for Class by slug with upcoming sessions and seats left; BookingApi methods (HTTP and Demo) for Problem error body with E_ codes and health endpoint | F-API-02, NF-API-04, NF-SEC-02, NF-SEC-04, F-CAT-01, F-CAT-02, F-API-01 | T-API-001..T-API-011, T-API-019..T-API-022, T-SEC-006..T-SEC-008, T-SEC-013..T-SEC-015, T-CAT-001..T-CAT-015 |
| K-2.2.6 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [x] K-2.2.1 test(backend): Review features/ scenarios and write failing tests: BookingApi methods (HTTP and Demo) for Class list API with search, filters, ordering, pagination; BookingApi methods (HTTP and Demo) for Class by slug with upcoming sessions and seats left; BookingApi methods (HTTP and Demo) for Problem error body with E_ codes and health endpoint; BookingApi interface, HttpBookingApi, DemoBookingApi, shared contract tests; Indexes match the filters actually used (query plan test); REST conventions: plural nouns, version, methods, status codes, 405, 415; Pagination on every list with the recorded caps; Time stored in UTC, ISO 8601 output; OpenAPI schema, contract examples and Angular types agree (CI check); Server validation rules of 5.5 on every boundary; Store text as typed, escape on output, no stripping; Hostile corpus file and search API tests
- [x] K-2.2.2 feat(backend): Implement until the tests pass: BookingApi methods (HTTP and Demo) for Class list API with search, filters, ordering, pagination; BookingApi methods (HTTP and Demo) for Class by slug with upcoming sessions and seats left; BookingApi methods (HTTP and Demo) for Problem error body with E_ codes and health endpoint; BookingApi interface, HttpBookingApi, DemoBookingApi, shared contract tests; Indexes match the filters actually used (query plan test); REST conventions: plural nouns, version, methods, status codes, 405, 415; Pagination on every list with the recorded caps; Time stored in UTC, ISO 8601 output; OpenAPI schema, contract examples and Angular types agree (CI check); Server validation rules of 5.5 on every boundary; Store text as typed, escape on output, no stripping; Hostile corpus file and search API tests
- [x] K-2.2.3 feat(contracts): Add contracts/ example request and response files and update openapi.json for F-CAT-01, F-CAT-02, F-API-01; both sides' contract tests read them
- [x] K-2.2.4 test(frontend): Review features/ scenarios and write failing tests: BookingApi interface, HttpBookingApi, DemoBookingApi, shared contract tests; OpenAPI schema, contract examples and Angular types agree (CI check); Store text as typed, escape on output, no stripping; Client validators for API responses and storage; BookingApi methods (HTTP and Demo) for Class list API with search, filters, ordering, pagination; BookingApi methods (HTTP and Demo) for Class by slug with upcoming sessions and seats left; BookingApi methods (HTTP and Demo) for Problem error body with E_ codes and health endpoint
- [x] K-2.2.5 feat(frontend): Implement until the tests pass: BookingApi interface, HttpBookingApi, DemoBookingApi, shared contract tests; OpenAPI schema, contract examples and Angular types agree (CI check); Store text as typed, escape on output, no stripping; Client validators for API responses and storage; BookingApi methods (HTTP and Demo) for Class list API with search, filters, ordering, pagination; BookingApi methods (HTTP and Demo) for Class by slug with upcoming sessions and seats left; BookingApi methods (HTTP and Demo) for Problem error body with E_ codes and health endpoint
- [x] K-2.2.6 refactor(frontend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 2.3: Classes page      Part 2. Services touched: frontend

Covers: F-SRCH-01, F-SRCH-02, F-SRCH-03, F-SRCH-04, F-SRCH-05, NF-DM-07, NF-FE-06
Depends on: 2.2

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-2.3.1 | test | Review features/ scenarios and write failing tests: Search box, URL state, debounce, Enter, clear; Filters and sorting; Result cards and result count announced; Loading, empty, error and too-long-query states; Match highlighting as text spans; Illustrations and icons use theme colours; Plurals handled | F-SRCH-01, F-SRCH-02, F-SRCH-03, F-SRCH-04, F-SRCH-05, NF-DM-07, NF-FE-06 | T-SRCH-001..T-SRCH-022, T-DM-015, T-DM-016, T-FE-012 |
| K-2.3.2 | feat | Implement until the tests pass: Search box, URL state, debounce, Enter, clear; Filters and sorting; Result cards and result count announced; Loading, empty, error and too-long-query states; Match highlighting as text spans; Illustrations and icons use theme colours; Plurals handled | F-SRCH-01, F-SRCH-02, F-SRCH-03, F-SRCH-04, F-SRCH-05, NF-DM-07, NF-FE-06 | T-SRCH-001..T-SRCH-022, T-DM-015, T-DM-016, T-FE-012 |
| K-2.3.3 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [x] K-2.3.1 test(frontend): Review features/ scenarios and write failing tests: Search box, URL state, debounce, Enter, clear; Filters and sorting; Result cards and result count announced; Loading, empty, error and too-long-query states; Match highlighting as text spans; Illustrations and icons use theme colours; Plurals handled
- [x] K-2.3.2 feat(frontend): Implement until the tests pass: Search box, URL state, debounce, Enter, clear; Filters and sorting; Result cards and result count announced; Loading, empty, error and too-long-query states; Match highlighting as text spans; Illustrations and icons use theme colours; Plurals handled
- [x] K-2.3.3 refactor(frontend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 2.4: Class details, static pages, SEO      Part 2. Services touched: frontend, platform (scripts)

Covers: F-CLS-01, F-CLS-02, F-PAGE-01, F-PAGE-02, F-PAGE-03, F-PAGE-04, NF-SEO-01, NF-SEO-02, NF-SEO-03, NF-SEO-04, NF-SEO-05, NF-SEO-06, NF-SEC-12, NF-A11Y-07, NF-PRIV-01
Depends on: 2.3

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-2.4.1 | test | Review features/ scenarios and write failing tests: sitemap.xml from public routes and robots.txt with Sitemap line; check-seo script in CI; failing check-workflows test that requires the step "SEO check on the demo build" (node scripts/check-seo.mjs frontend/dist/demo/browser --base /studio-booking/) in the build job of ci.yml (D-40) | NF-SEO-03, NF-SEO-06 | T-SEO-005, T-SEO-006, T-SEO-011..T-SEO-014 |
| K-2.4.2 | feat | Implement until the tests pass: sitemap.xml from public routes and robots.txt with Sitemap line; check-seo script in CI; add the step "SEO check on the demo build" back to the build job of ci.yml with the command node scripts/check-seo.mjs frontend/dist/demo/browser --base /studio-booking/ so that the check-workflows test passes (D-40) | NF-SEO-03, NF-SEO-06 | T-SEO-005, T-SEO-006, T-SEO-011..T-SEO-014 |
| K-2.4.3 | test | Review features/ scenarios and write failing tests: Class details page; Unknown slug shows the 404 page; Home page; About page; Accessibility statement page; Privacy page with the localStorage list and Clear my data; URL output rules (route parameters validated, no user text in href, src, style); Unique title, description, canonical, one h1, lang per public page; Open Graph and Twitter tags with an original image; Private pages carry noindex and are not disallowed; Prerendered public routes and Pages 404 fallback; No cookies of its own, localStorage listed, only name and e-mail kept | F-CLS-01, F-CLS-02, F-PAGE-01, F-PAGE-02, F-PAGE-03, F-PAGE-04, NF-SEC-12, NF-SEO-01, NF-SEO-02, NF-SEO-04, NF-SEO-05, NF-PRIV-01 | T-CLS-001..T-CLS-005, T-PAGE-001..T-PAGE-007, T-SEC-039, T-SEC-040, T-SEO-001..T-SEO-004, T-SEO-007..T-SEO-010, T-PRIV-001, T-PRIV-002 |
| K-2.4.4 | feat | Implement until the tests pass: Class details page; Unknown slug shows the 404 page; Home page; About page; Accessibility statement page; Privacy page with the localStorage list and Clear my data; URL output rules (route parameters validated, no user text in href, src, style); Unique title, description, canonical, one h1, lang per public page; Open Graph and Twitter tags with an original image; Private pages carry noindex and are not disallowed; Prerendered public routes and Pages 404 fallback; No cookies of its own, localStorage listed, only name and e-mail kept | F-CLS-01, F-CLS-02, F-PAGE-01, F-PAGE-02, F-PAGE-03, F-PAGE-04, NF-SEC-12, NF-SEO-01, NF-SEO-02, NF-SEO-04, NF-SEO-05, NF-PRIV-01 | T-CLS-001..T-CLS-005, T-PAGE-001..T-PAGE-007, T-SEC-039, T-SEC-040, T-SEO-001..T-SEO-004, T-SEO-007..T-SEO-010, T-PRIV-001, T-PRIV-002 |
| K-2.4.5 | test | Failing script tests for the document checks of NF-A11Y-07 | NF-A11Y-07 | T-A11Y-011, T-A11Y-012 |
| K-2.4.6 | docs | Write the documents: docs/ACCESSIBILITY.md criteria table and the public statement | NF-A11Y-07 | T-A11Y-011, T-A11Y-012 |
| K-2.4.7 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [x] K-2.4.1 test(platform): Review features/ scenarios and write failing tests: sitemap.xml from public routes and robots.txt with Sitemap line; check-seo script in CI; failing check-workflows test that requires the step "SEO check on the demo build" (node scripts/check-seo.mjs frontend/dist/demo/browser --base /studio-booking/) in the build job of ci.yml (D-40)
- [x] K-2.4.2 feat(platform): Implement until the tests pass: sitemap.xml from public routes and robots.txt with Sitemap line; check-seo script in CI; add the step "SEO check on the demo build" back to the build job of ci.yml with the command node scripts/check-seo.mjs frontend/dist/demo/browser --base /studio-booking/ so that the check-workflows test passes (D-40)
- [x] K-2.4.3 test(frontend): Review features/ scenarios and write failing tests: Class details page; Unknown slug shows the 404 page; Home page; About page; Accessibility statement page; Privacy page with the localStorage list and Clear my data; URL output rules (route parameters validated, no user text in href, src, style); Unique title, description, canonical, one h1, lang per public page; Open Graph and Twitter tags with an original image; Private pages carry noindex and are not disallowed; Prerendered public routes and Pages 404 fallback; No cookies of its own, localStorage listed, only name and e-mail kept
- [x] K-2.4.4 feat(frontend): Implement until the tests pass: Class details page; Unknown slug shows the 404 page; Home page; About page; Accessibility statement page; Privacy page with the localStorage list and Clear my data; URL output rules (route parameters validated, no user text in href, src, style); Unique title, description, canonical, one h1, lang per public page; Open Graph and Twitter tags with an original image; Private pages carry noindex and are not disallowed; Prerendered public routes and Pages 404 fallback; No cookies of its own, localStorage listed, only name and e-mail kept
- [x] K-2.4.5 test(platform): Failing script tests for the document checks of NF-A11Y-07
- [x] K-2.4.6 docs(docs): Write the documents: docs/ACCESSIBILITY.md criteria table and the public statement
- [x] K-2.4.7 refactor(frontend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 2.5: Pages deployment, local run, bundle budget      Part 2. Services touched: platform, backend (serving), frontend (build configurations)

Covers: F-DEMO-01, F-DEMO-02, NF-SEC-09, NF-SEC-10, NF-PERF-01, NF-FE-09
Depends on: 2.4

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-2.5.1 | test | Review features/ scenarios and write failing tests: Demo build on GitHub Pages with the demo banner; run-local.sh with run, down and reset; Bundle size measured in Actions and a budget set from it | F-DEMO-01, F-DEMO-02, NF-PERF-01 | T-DEMO-001..T-DEMO-006, T-PERF-001, T-PERF-002 |
| K-2.5.2 | feat | Implement until the tests pass: Demo build on GitHub Pages with the demo banner; run-local.sh with run, down and reset; Bundle size measured in Actions and a budget set from it | F-DEMO-01, F-DEMO-02, NF-PERF-01 | T-DEMO-001..T-DEMO-006, T-PERF-001, T-PERF-002 |
| K-2.5.3 | test | Review features/ scenarios and write failing tests: Django serves the Angular build with the strict policy and nonce | NF-SEC-09 | T-SEC-029..T-SEC-031 |
| K-2.5.4 | feat | Implement until the tests pass: Django serves the Angular build with the strict policy and nonce | NF-SEC-09 | T-SEC-029..T-SEC-031 |
| K-2.5.5 | test | Review features/ scenarios and write failing tests: Pages build meta CSP with supported directives only; Lazy-loaded routes | NF-SEC-10, NF-FE-09 | T-SEC-032, T-SEC-033, T-FE-016, T-FE-017 |
| K-2.5.6 | feat | Implement until the tests pass: Pages build meta CSP with supported directives only; Lazy-loaded routes | NF-SEC-10, NF-FE-09 | T-SEC-032, T-SEC-033, T-FE-016, T-FE-017 |
| K-2.5.7 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [x] K-2.5.1 test(platform): Review features/ scenarios and write failing tests: Demo build on GitHub Pages with the demo banner; run-local.sh with run, down and reset; Bundle size measured in Actions and a budget set from it
- [x] K-2.5.2 feat(platform): Implement until the tests pass: Demo build on GitHub Pages with the demo banner; run-local.sh with run, down and reset; Bundle size measured in Actions and a budget set from it
- [x] K-2.5.3 test(backend): Review features/ scenarios and write failing tests: Django serves the Angular build with the strict policy and nonce
- [x] K-2.5.4 feat(backend): Implement until the tests pass: Django serves the Angular build with the strict policy and nonce
- [x] K-2.5.5 test(frontend): Review features/ scenarios and write failing tests: Pages build meta CSP with supported directives only; Lazy-loaded routes
- [x] K-2.5.6 feat(frontend): Implement until the tests pass: Pages build meta CSP with supported directives only; Lazy-loaded routes
- [x] K-2.5.7 refactor(frontend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 2.6: Part 2 coverage report      Part 2. Services touched: platform

Covers: NF-TST-02 (rollout)
Depends on: 2.5

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-2.6.1 | chore | Run the coverage report for the packages Part 2 touched, compare to the targets of FRAMEWORK.md section 5, record the measured numbers in PROGRESS.md; where a target is missed, list the package (NF-TST-02 rollout, no new requirement) | - | - |
| K-2.6.2 | test | Add the missing tests for any package below its target, or record a decision in DECISIONS.md with the reason (only if the report shows a gap) | - | - |

Checklist:

- [x] K-2.6.1 chore(platform): Run the coverage report for the packages Part 2 touched, compare to the targets of FRAMEWORK.md section 5, record the measured numbers in PROGRESS.md; where a target is missed, list the package (NF-TST-02 rollout, no new requirement)
- [x] K-2.6.2 test(backend): Add the missing tests for any package below its target, or record a decision in DECISIONS.md with the reason (only if the report shows a gap)
