# Part 4: Pricing, discounts and currency, tasks

Format: FRAMEWORK.md section 2.4. Branch `part-4-pricing`, one pull request. TDD order in every batch: feature file (already in `features/`, review it first), then failing tests (commit type `test`), then implementation (`feat` or `fix`), then `refactor` only if needed. One side (backend or frontend) per commit; provider first, then contracts, then consumer. Commit message: `<type>(<scope>): <summary> [K-x.y.z]`. Tick a box only after the tests of the task pass.

What each batch covers is in SPEC.md section 4 and section 11; IDs below match them.

## Batch 4.1: Senior review of Part 3      Part 4. Services touched: docs

Covers: NF-PRC-01 (rollout)
Depends on: Part 3 merged

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-4.1.1 | docs | Review and correct Part 4's requirements.md, design.md and tasks.md once against SPEC.md, FRAMEWORK.md and contracts/ (agent rule 1) (no test) | - | - |
| K-4.1.2 | docs | Run the senior review of Part 3 with /code-review-and-quality (or the same labels if the command is missing) and check the note with scripts/check-review-note.mjs (NF-PRC-01 rollout, no new requirement) | - | - |
| K-4.1.3 | fix | Fix the Critical and Required findings in one round (one side per commit, each with its tests); record Optional and Nit in PROGRESS.md (no new requirement) | - | - |

Checklist:

- [x] K-4.1.1 docs(docs): Review and correct Part 4's requirements.md, design.md and tasks.md once against SPEC.md, FRAMEWORK.md and contracts/ (agent rule 1) (no test)
- [x] K-4.1.2 docs(docs): Run the senior review of Part 3 with /code-review-and-quality (or the same labels if the command is missing) and check the note with scripts/check-review-note.mjs (NF-PRC-01 rollout, no new requirement)
- [x] K-4.1.3 fix(repo): Fix the Critical and Required findings in one round (one side per commit, each with its tests); record Optional and Nit in PROGRESS.md (no new requirement)

## Batch 4.2: Pricing backend      Part 4. Services touched: backend, contracts, frontend (BookingApi methods and demo rules, one per commit)

Covers: F-PRICE-01, F-PRICE-02, F-PRICE-03, F-PRICE-04, F-PRICE-05, F-PRICE-06, F-PRICE-07, NF-PRICE-01, NF-PRICE-02
Depends on: 4.1

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-4.2.1 | test | Review features/ scenarios and write failing tests: No float in money code (check script) | NF-PRICE-01 | T-PRICE-044, T-PRICE-045 |
| K-4.2.2 | feat | Implement until the tests pass: No float in money code (check script) | NF-PRICE-01 | T-PRICE-044, T-PRICE-045 |
| K-4.2.3 | test | Review features/ scenarios and write failing tests: Price change history written by the admin save; BookingApi methods (HTTP and Demo) for Quote endpoint with server breakdown and timestamp; Decimal arithmetic and the rounding rule; DiscountCode model and discount rules; BookingApi methods (HTTP and Demo) for Apply code with one uniform E_DISCOUNT_INVALID; BookingApi methods (HTTP and Demo) for ExchangeRate table and rates endpoint (sample, display only); BookingApi methods (HTTP and Demo) for Stale quote answers E_PRICE_CHANGED with the new breakdown; Converted amounts never feed a stored value | F-PRICE-01, F-PRICE-02, F-PRICE-03, F-PRICE-04, F-PRICE-05, F-PRICE-06, F-PRICE-07, NF-PRICE-02 | T-PRICE-001..T-PRICE-008, T-PRICE-010..T-PRICE-023, T-PRICE-025..T-PRICE-027, T-PRICE-029..T-PRICE-032, T-PRICE-046, T-PRICE-047 |
| K-4.2.4 | feat | Implement until the tests pass: Price change history written by the admin save; BookingApi methods (HTTP and Demo) for Quote endpoint with server breakdown and timestamp; Decimal arithmetic and the rounding rule; DiscountCode model and discount rules; BookingApi methods (HTTP and Demo) for Apply code with one uniform E_DISCOUNT_INVALID; BookingApi methods (HTTP and Demo) for ExchangeRate table and rates endpoint (sample, display only); BookingApi methods (HTTP and Demo) for Stale quote answers E_PRICE_CHANGED with the new breakdown; Converted amounts never feed a stored value | F-PRICE-01, F-PRICE-02, F-PRICE-03, F-PRICE-04, F-PRICE-05, F-PRICE-06, F-PRICE-07, NF-PRICE-02 | T-PRICE-001..T-PRICE-008, T-PRICE-010..T-PRICE-023, T-PRICE-025..T-PRICE-027, T-PRICE-029..T-PRICE-032, T-PRICE-046, T-PRICE-047 |
| K-4.2.5 | feat | Add contracts/ example request and response files, `contracts/rates.sample.json` (the demo's rates, missing so far) and update openapi.json for F-PRICE-02, F-PRICE-05, F-PRICE-06, F-PRICE-07; both sides' contract tests read them | F-PRICE-02, F-PRICE-05, F-PRICE-06, F-PRICE-07 | T-PRICE-005..T-PRICE-009, T-PRICE-020..T-PRICE-033 |
| K-4.2.6 | test | Review features/ scenarios and write failing tests: BookingApi methods (HTTP and Demo) for Quote endpoint with server breakdown and timestamp; BookingApi methods (HTTP and Demo) for Apply code with one uniform E_DISCOUNT_INVALID; BookingApi methods (HTTP and Demo) for ExchangeRate table and rates endpoint (sample, display only); BookingApi methods (HTTP and Demo) for Stale quote answers E_PRICE_CHANGED with the new breakdown | F-PRICE-02, F-PRICE-05, F-PRICE-06, F-PRICE-07 | T-PRICE-005..T-PRICE-009, T-PRICE-020..T-PRICE-033 |
| K-4.2.7 | feat | Implement until the tests pass: BookingApi methods (HTTP and Demo) for Quote endpoint with server breakdown and timestamp; BookingApi methods (HTTP and Demo) for Apply code with one uniform E_DISCOUNT_INVALID; BookingApi methods (HTTP and Demo) for ExchangeRate table and rates endpoint (sample, display only); BookingApi methods (HTTP and Demo) for Stale quote answers E_PRICE_CHANGED with the new breakdown | F-PRICE-02, F-PRICE-05, F-PRICE-06, F-PRICE-07 | T-PRICE-005..T-PRICE-009, T-PRICE-020..T-PRICE-033 |
| K-4.2.8 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [x] K-4.2.1 test(platform): Review features/ scenarios and write failing tests: No float in money code (check script)
- [x] K-4.2.2 feat(platform): Implement until the tests pass: No float in money code (check script)
- [x] K-4.2.3 test(backend): Review features/ scenarios and write failing tests: Price change history written by the admin save; BookingApi methods (HTTP and Demo) for Quote endpoint with server breakdown and timestamp; Decimal arithmetic and the rounding rule; DiscountCode model and discount rules; BookingApi methods (HTTP and Demo) for Apply code with one uniform E_DISCOUNT_INVALID; BookingApi methods (HTTP and Demo) for ExchangeRate table and rates endpoint (sample, display only); BookingApi methods (HTTP and Demo) for Stale quote answers E_PRICE_CHANGED with the new breakdown; Converted amounts never feed a stored value
- [x] K-4.2.4 feat(backend): Implement until the tests pass: Price change history written by the admin save; BookingApi methods (HTTP and Demo) for Quote endpoint with server breakdown and timestamp; Decimal arithmetic and the rounding rule; DiscountCode model and discount rules; BookingApi methods (HTTP and Demo) for Apply code with one uniform E_DISCOUNT_INVALID; BookingApi methods (HTTP and Demo) for ExchangeRate table and rates endpoint (sample, display only); BookingApi methods (HTTP and Demo) for Stale quote answers E_PRICE_CHANGED with the new breakdown; Converted amounts never feed a stored value
- [x] K-4.2.5 feat(contracts): Add contracts/ example request and response files, `contracts/rates.sample.json` and update openapi.json for F-PRICE-02, F-PRICE-05, F-PRICE-06, F-PRICE-07; both sides' contract tests read them
- [x] K-4.2.6 test(frontend): Review features/ scenarios and write failing tests: BookingApi methods (HTTP and Demo) for Quote endpoint with server breakdown and timestamp; BookingApi methods (HTTP and Demo) for Apply code with one uniform E_DISCOUNT_INVALID; BookingApi methods (HTTP and Demo) for ExchangeRate table and rates endpoint (sample, display only); BookingApi methods (HTTP and Demo) for Stale quote answers E_PRICE_CHANGED with the new breakdown
- [x] K-4.2.7 feat(frontend): Implement until the tests pass: BookingApi methods (HTTP and Demo) for Quote endpoint with server breakdown and timestamp; BookingApi methods (HTTP and Demo) for Apply code with one uniform E_DISCOUNT_INVALID; BookingApi methods (HTTP and Demo) for ExchangeRate table and rates endpoint (sample, display only); BookingApi methods (HTTP and Demo) for Stale quote answers E_PRICE_CHANGED with the new breakdown
- [x] K-4.2.8 refactor(frontend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 4.3: Pricing frontend      Part 4. Services touched: frontend

Covers: F-PRICE-08, F-PRICE-09
Depends on: 4.2

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-4.3.1 | test | Review features/ scenarios and write failing tests: Currency selector, Intl formatting, minor units, estimate wording; "Have a code?" field and breakdown table | F-PRICE-08, F-PRICE-09 | T-PRICE-034..T-PRICE-043 |
| K-4.3.2 | feat | Implement until the tests pass: Currency selector, Intl formatting, minor units, estimate wording; "Have a code?" field and breakdown table | F-PRICE-08, F-PRICE-09 | T-PRICE-034..T-PRICE-043 |
| K-4.3.3 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [x] K-4.3.1 test(frontend): Review features/ scenarios and write failing tests: Currency selector, Intl formatting, minor units, estimate wording; "Have a code?" field and breakdown table
- [x] K-4.3.2 feat(frontend): Implement until the tests pass: Currency selector, Intl formatting, minor units, estimate wording; "Have a code?" field and breakdown table
- [x] K-4.3.3 refactor(frontend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 4.4: Part 4 coverage report      Part 4. Services touched: platform

Covers: NF-TST-02 (rollout)
Depends on: 4.3

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-4.4.1 | chore | Run the coverage report for the packages Part 4 touched, compare to the targets of FRAMEWORK.md section 5, record the measured numbers in PROGRESS.md; where a target is missed, list the package (NF-TST-02 rollout, no new requirement) | - | - |
| K-4.4.2 | test | Add the missing tests for any package below its target, or record a decision in DECISIONS.md with the reason (only if the report shows a gap) | - | - |

Checklist:

- [x] K-4.4.1 chore(platform): Run the coverage report for the packages Part 4 touched, compare to the targets of FRAMEWORK.md section 5, record the measured numbers in PROGRESS.md; where a target is missed, list the package (NF-TST-02 rollout, no new requirement)
- [x] K-4.4.2 test(backend): Add the missing tests for any package below its target, or record a decision in DECISIONS.md with the reason (only if the report shows a gap)
