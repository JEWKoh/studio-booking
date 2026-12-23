# Part 5: Creating a booking, tasks

Format: FRAMEWORK.md section 2.4. Branch `part-5-booking`, one pull request. TDD order in every batch: feature file (already in `features/`, review it first), then failing tests (commit type `test`), then implementation (`feat` or `fix`), then `refactor` only if needed. One side (backend or frontend) per commit; provider first, then contracts, then consumer. Commit message: `<type>(<scope>): <summary> [K-x.y.z]`. Tick a box only after the tests of the task pass.

What each batch covers is in SPEC.md section 4 and section 11; IDs below match them.

## Batch 5.1: Senior review of Part 4      Part 5. Services touched: docs

Covers: NF-PRC-01 (rollout)
Depends on: Part 4 merged

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-5.1.1 | docs | Review and correct Part 5's requirements.md, design.md and tasks.md once against SPEC.md, FRAMEWORK.md and contracts/ (agent rule 1) (no test) | - | - |
| K-5.1.2 | docs | Run the senior review of Part 4 with /code-review-and-quality (or the same labels if the command is missing) and check the note with scripts/check-review-note.mjs (NF-PRC-01 rollout, no new requirement) | - | - |
| K-5.1.3 | fix | Fix the Critical and Required findings in one round (one side per commit, each with its tests); record Optional and Nit in PROGRESS.md (no new requirement) | - | - |

Checklist:

- [x] K-5.1.1 docs(docs): Review and correct Part 5's requirements.md, design.md and tasks.md once against SPEC.md, FRAMEWORK.md and contracts/ (agent rule 1) (no test)
- [ ] K-5.1.2 docs(docs): Run the senior review of Part 4 with /code-review-and-quality (or the same labels if the command is missing) and check the note with scripts/check-review-note.mjs (NF-PRC-01 rollout, no new requirement)
- [ ] K-5.1.3 fix(repo): Fix the Critical and Required findings in one round (one side per commit, each with its tests); record Optional and Nit in PROGRESS.md (no new requirement)

## Batch 5.2: Booking backend      Part 5. Services touched: backend, contracts, frontend (BookingApi create, one per commit)

Covers: F-BOOK-01, F-BOOK-02, F-BOOK-03, F-BOOK-04, F-BOOK-05, NF-PRICE-03, NF-SEC-13, NF-SEC-16, NF-SEC-21
Depends on: 5.1

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-5.2.1 | test | Review features/ scenarios and write failing tests: BookingApi methods (HTTP and Demo) for Create a booking with capacity check and reference; BookingApi methods (HTTP and Demo) for Idempotent create; BookingApi methods (HTTP and Demo) for Write-once price snapshot and price check on submit; BookingApi methods (HTTP and Demo) for E_SESSION_FULL with nearest alternatives; Console confirmation e-mail; Log and mail output rules (no newlines, no personal data); Hostile corpus on the booking API; Cache-Control no-store on booking responses; Snapshot unchanged after class price change or code deletion | F-BOOK-01, F-BOOK-02, F-BOOK-03, F-BOOK-04, F-BOOK-05, NF-SEC-13, NF-SEC-16, NF-SEC-21, NF-PRICE-03 | T-BOOK-001..T-BOOK-028, T-SEC-041, T-SEC-042, T-SEC-046, T-SEC-047, T-SEC-055, T-PRICE-032, T-PRICE-046, T-PRICE-047, T-PRICE-048..T-PRICE-050 |
| K-5.2.2 | feat | Implement until the tests pass: BookingApi methods (HTTP and Demo) for Create a booking with capacity check and reference; BookingApi methods (HTTP and Demo) for Idempotent create; BookingApi methods (HTTP and Demo) for Write-once price snapshot and price check on submit; BookingApi methods (HTTP and Demo) for E_SESSION_FULL with nearest alternatives; Console confirmation e-mail; Log and mail output rules (no newlines, no personal data); Hostile corpus on the booking API; Cache-Control no-store on booking responses; Snapshot unchanged after class price change or code deletion | F-BOOK-01, F-BOOK-02, F-BOOK-03, F-BOOK-04, F-BOOK-05, NF-SEC-13, NF-SEC-16, NF-SEC-21, NF-PRICE-03 | T-BOOK-001..T-BOOK-028, T-SEC-041, T-SEC-042, T-SEC-046, T-SEC-047, T-SEC-055, T-PRICE-032, T-PRICE-046, T-PRICE-047, T-PRICE-048..T-PRICE-050 |
| K-5.2.3 | feat | Add contracts/ example request and response files and update openapi.json for F-BOOK-01, F-BOOK-02, F-BOOK-03, F-BOOK-04; both sides' contract tests read them | F-BOOK-01, F-BOOK-02, F-BOOK-03, F-BOOK-04 | T-BOOK-001..T-BOOK-024 |
| K-5.2.4 | test | Review features/ scenarios and write failing tests: BookingApi methods (HTTP and Demo) for Create a booking with capacity check and reference; BookingApi methods (HTTP and Demo) for Idempotent create; BookingApi methods (HTTP and Demo) for Write-once price snapshot and price check on submit; BookingApi methods (HTTP and Demo) for E_SESSION_FULL with nearest alternatives | F-BOOK-01, F-BOOK-02, F-BOOK-03, F-BOOK-04 | T-BOOK-001..T-BOOK-024 |
| K-5.2.5 | feat | Implement until the tests pass: BookingApi methods (HTTP and Demo) for Create a booking with capacity check and reference; BookingApi methods (HTTP and Demo) for Idempotent create; BookingApi methods (HTTP and Demo) for Write-once price snapshot and price check on submit; BookingApi methods (HTTP and Demo) for E_SESSION_FULL with nearest alternatives | F-BOOK-01, F-BOOK-02, F-BOOK-03, F-BOOK-04 | T-BOOK-001..T-BOOK-024 |
| K-5.2.6 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [ ] K-5.2.1 test(backend): Review features/ scenarios and write failing tests: BookingApi methods (HTTP and Demo) for Create a booking with capacity check and reference; BookingApi methods (HTTP and Demo) for Idempotent create; BookingApi methods (HTTP and Demo) for Write-once price snapshot and price check on submit; BookingApi methods (HTTP and Demo) for E_SESSION_FULL with nearest alternatives; Console confirmation e-mail; Log and mail output rules (no newlines, no personal data); Hostile corpus on the booking API; Cache-Control no-store on booking responses; Snapshot unchanged after class price change or code deletion
- [ ] K-5.2.2 feat(backend): Implement until the tests pass: BookingApi methods (HTTP and Demo) for Create a booking with capacity check and reference; BookingApi methods (HTTP and Demo) for Idempotent create; BookingApi methods (HTTP and Demo) for Write-once price snapshot and price check on submit; BookingApi methods (HTTP and Demo) for E_SESSION_FULL with nearest alternatives; Console confirmation e-mail; Log and mail output rules (no newlines, no personal data); Hostile corpus on the booking API; Cache-Control no-store on booking responses; Snapshot unchanged after class price change or code deletion
- [ ] K-5.2.3 feat(contracts): Add contracts/ example request and response files and update openapi.json for F-BOOK-01, F-BOOK-02, F-BOOK-03, F-BOOK-04; both sides' contract tests read them
- [ ] K-5.2.4 test(frontend): Review features/ scenarios and write failing tests: BookingApi methods (HTTP and Demo) for Create a booking with capacity check and reference; BookingApi methods (HTTP and Demo) for Idempotent create; BookingApi methods (HTTP and Demo) for Write-once price snapshot and price check on submit; BookingApi methods (HTTP and Demo) for E_SESSION_FULL with nearest alternatives
- [ ] K-5.2.5 feat(frontend): Implement until the tests pass: BookingApi methods (HTTP and Demo) for Create a booking with capacity check and reference; BookingApi methods (HTTP and Demo) for Idempotent create; BookingApi methods (HTTP and Demo) for Write-once price snapshot and price check on submit; BookingApi methods (HTTP and Demo) for E_SESSION_FULL with nearest alternatives
- [ ] K-5.2.6 refactor(frontend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 5.3: SignalStore, step guard, draft      Part 5. Services touched: frontend

Covers: F-BOOK-06, F-BOOK-07, NF-ST-01
Depends on: 5.1 (the guard needs the route list of 3.3)

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-5.3.1 | test | Review features/ scenarios and write failing tests: BookingStore and step guard; Draft persistence, Draft restored, Start over; One owner per piece of state | F-BOOK-06, F-BOOK-07, NF-ST-01 | T-BOOK-029..T-BOOK-038, T-ST-001, T-ST-002 |
| K-5.3.2 | feat | Implement until the tests pass: BookingStore and step guard; Draft persistence, Draft restored, Start over; One owner per piece of state | F-BOOK-06, F-BOOK-07, NF-ST-01 | T-BOOK-029..T-BOOK-038, T-ST-001, T-ST-002 |
| K-5.3.3 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [ ] K-5.3.1 test(frontend): Review features/ scenarios and write failing tests: BookingStore and step guard; Draft persistence, Draft restored, Start over; One owner per piece of state
- [ ] K-5.3.2 feat(frontend): Implement until the tests pass: BookingStore and step guard; Draft persistence, Draft restored, Start over; One owner per piece of state
- [ ] K-5.3.3 refactor(frontend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 5.4: Steps 2 to 4      Part 5. Services touched: frontend

Covers: F-BOOK-08, F-BOOK-09, F-BOOK-10, NF-SEC-11, NF-SEC-17, NF-FE-05, NF-A11Y-08, NF-DM-08
Depends on: 5.2, 5.3

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-5.4.1 | test | Review features/ scenarios and write failing tests: Step 2 details form with inline validation and error summary; Step 3 review with edit links and no-payment notice; Step 4 confirmation, .ics download, print stylesheet; .ics output rules (escaping, folding, file name); Hostile corpus in Angular component tests; Form accessibility (labels, instructions, errors linked, summary focus); Print is always light; Input types, autocomplete tokens, inputmode, no silent truncation, paste allowed | F-BOOK-08, F-BOOK-09, F-BOOK-10, NF-SEC-11, NF-SEC-17, NF-A11Y-08, NF-DM-08, NF-FE-05 | T-BOOK-039..T-BOOK-053, T-SEC-034..T-SEC-038, T-SEC-048, T-SEC-049, T-A11Y-013..T-A11Y-015, T-DM-017, T-FE-009..T-FE-011 |
| K-5.4.2 | feat | Implement until the tests pass: Step 2 details form with inline validation and error summary; Step 3 review with edit links and no-payment notice; Step 4 confirmation, .ics download, print stylesheet; .ics output rules (escaping, folding, file name); Hostile corpus in Angular component tests; Form accessibility (labels, instructions, errors linked, summary focus); Print is always light; Input types, autocomplete tokens, inputmode, no silent truncation, paste allowed | F-BOOK-08, F-BOOK-09, F-BOOK-10, NF-SEC-11, NF-SEC-17, NF-A11Y-08, NF-DM-08, NF-FE-05 | T-BOOK-039..T-BOOK-053, T-SEC-034..T-SEC-038, T-SEC-048, T-SEC-049, T-A11Y-013..T-A11Y-015, T-DM-017, T-FE-009..T-FE-011 |
| K-5.4.3 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [ ] K-5.4.1 test(frontend): Review features/ scenarios and write failing tests: Step 2 details form with inline validation and error summary; Step 3 review with edit links and no-payment notice; Step 4 confirmation, .ics download, print stylesheet; .ics output rules (escaping, folding, file name); Hostile corpus in Angular component tests; Form accessibility (labels, instructions, errors linked, summary focus); Print is always light; Input types, autocomplete tokens, inputmode, no silent truncation, paste allowed
- [ ] K-5.4.2 feat(frontend): Implement until the tests pass: Step 2 details form with inline validation and error summary; Step 3 review with edit links and no-payment notice; Step 4 confirmation, .ics download, print stylesheet; .ics output rules (escaping, folding, file name); Hostile corpus in Angular component tests; Form accessibility (labels, instructions, errors linked, summary focus); Print is always light; Input types, autocomplete tokens, inputmode, no silent truncation, paste allowed
- [ ] K-5.4.3 refactor(frontend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 5.5: Part 5 coverage report      Part 5. Services touched: platform

Covers: NF-TST-02 (rollout)
Depends on: 5.4

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-5.5.1 | chore | Run the coverage report for the packages Part 5 touched, compare to the targets of FRAMEWORK.md section 5, record the measured numbers in PROGRESS.md; where a target is missed, list the package (NF-TST-02 rollout, no new requirement) | - | - |
| K-5.5.2 | test | Add the missing tests for any package below its target, or record a decision in DECISIONS.md with the reason (only if the report shows a gap) | - | - |

Checklist:

- [ ] K-5.5.1 chore(platform): Run the coverage report for the packages Part 5 touched, compare to the targets of FRAMEWORK.md section 5, record the measured numbers in PROGRESS.md; where a target is missed, list the package (NF-TST-02 rollout, no new requirement)
- [ ] K-5.5.2 test(backend): Add the missing tests for any package below its target, or record a decision in DECISIONS.md with the reason (only if the report shows a gap)
