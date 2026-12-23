# Part 7: Resilience, tasks

Format: FRAMEWORK.md section 2.4. Branch `part-7-resilience`, one pull request. TDD order in every batch: feature file (already in `features/`, review it first), then failing tests (commit type `test`), then implementation (`feat` or `fix`), then `refactor` only if needed. One side (backend or frontend) per commit; provider first, then contracts, then consumer. Commit message: `<type>(<scope>): <summary> [K-x.y.z]`. Tick a box only after the tests of the task pass.

What each batch covers is in SPEC.md section 4 and section 11; IDs below match them.

## Batch 7.1: Senior review of Part 6      Part 7. Services touched: docs

Covers: NF-PRC-01 (rollout)
Depends on: Part 6 merged

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-7.1.1 | docs | Review and correct Part 7's requirements.md, design.md and tasks.md once against SPEC.md, FRAMEWORK.md and contracts/ (agent rule 1) (no test) | - | - |
| K-7.1.2 | docs | Run the senior review of Part 6 with /code-review-and-quality (or the same labels if the command is missing) and check the note with scripts/check-review-note.mjs (NF-PRC-01 rollout, no new requirement) | - | - |
| K-7.1.3 | fix | Fix the Critical and Required findings in one round (one side per commit, each with its tests); record Optional and Nit in PROGRESS.md (no new requirement) | - | - |

Checklist:

- [x] K-7.1.1 docs(docs): Review and correct Part 7's requirements.md, design.md and tasks.md once against SPEC.md, FRAMEWORK.md and contracts/ (agent rule 1) (no test)
- [x] K-7.1.2 docs(docs): Run the senior review of Part 6 with /code-review-and-quality (or the same labels if the command is missing) and check the note with scripts/check-review-note.mjs (NF-PRC-01 rollout, no new requirement)
- [x] K-7.1.3 fix(repo): Fix the Critical and Required findings in one round (one side per commit, each with its tests); record Optional and Nit in PROGRESS.md (no new requirement)

## Batch 7.2: Scoped throttles      Part 7. Services touched: backend, frontend, platform (one per commit)

Covers: F-RATE-01, F-RATE-02, F-RATE-03, F-RATE-04
Depends on: 7.1

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-7.2.1 | test | Review features/ scenarios and write failing tests: No throttle bypass (check script) | F-RATE-03 | T-RATE-007..T-RATE-009 |
| K-7.2.2 | feat | Implement until the tests pass: No throttle bypass (check script) | F-RATE-03 | T-RATE-007..T-RATE-009 |
| K-7.2.3 | test | Review features/ scenarios and write failing tests: Scoped throttles trip at the exact number and reset; 429 shape with Retry-After and E_RATE_LIMIT | F-RATE-01, F-RATE-02 | T-RATE-001..T-RATE-006 |
| K-7.2.4 | feat | Implement until the tests pass: Scoped throttles trip at the exact number and reset; 429 shape with Retry-After and E_RATE_LIMIT | F-RATE-01, F-RATE-02 | T-RATE-001..T-RATE-006 |
| K-7.2.5 | test | Review features/ scenarios and write failing tests: Client reads Retry-After, waits, disables the action | F-RATE-04 | T-RATE-010..T-RATE-012 |
| K-7.2.6 | feat | Implement until the tests pass: Client reads Retry-After, waits, disables the action | F-RATE-04 | T-RATE-010..T-RATE-012 |
| K-7.2.7 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [x] K-7.2.1 test(platform): Review features/ scenarios and write failing tests: No throttle bypass (check script)
- [x] K-7.2.2 feat(platform): Implement until the tests pass: No throttle bypass (check script)
- [x] K-7.2.3 test(backend): Review features/ scenarios and write failing tests: Scoped throttles trip at the exact number and reset; 429 shape with Retry-After and E_RATE_LIMIT
- [x] K-7.2.4 feat(backend): Implement until the tests pass: Scoped throttles trip at the exact number and reset; 429 shape with Retry-After and E_RATE_LIMIT
- [x] K-7.2.5 test(frontend): Review features/ scenarios and write failing tests: Client reads Retry-After, waits, disables the action
- [x] K-7.2.6 feat(frontend): Implement until the tests pass: Client reads Retry-After, waits, disables the action
- [x] K-7.2.7 refactor(frontend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 7.3: Parallel-request tests against the real server      Part 7. Services touched: backend

Covers: F-CONC-01, F-CONC-02
Depends on: 7.2

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-7.3.1 | test | Review features/ scenarios and write failing tests: Parallel bookings never exceed capacity (real server); Parallel bookings never exceed a code's last use (real server) | F-CONC-01, F-CONC-02 | T-CONC-001..T-CONC-005 |
| K-7.3.2 | feat | Implement until the tests pass: Parallel bookings never exceed capacity (real server); Parallel bookings never exceed a code's last use (real server) | F-CONC-01, F-CONC-02 | T-CONC-001..T-CONC-005 |
| K-7.3.3 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [x] K-7.3.1 test(backend): Review features/ scenarios and write failing tests: Parallel bookings never exceed capacity (real server); Parallel bookings never exceed a code's last use (real server)
- [x] K-7.3.2 feat(backend): Implement until the tests pass: Parallel bookings never exceed capacity (real server); Parallel bookings never exceed a code's last use (real server)
- [x] K-7.3.3 refactor(backend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 7.4: Recovery, interceptor, CSP enforced      Part 7. Services touched: frontend, backend (CSP switch), e2e helpers (one per commit)

Covers: F-REC-01, F-REC-02, F-REC-03, NF-FE-02, NF-FE-03, NF-FE-04, NF-TIME-01, NF-SEC-08, NF-SEC-18
Depends on: 7.3

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-7.4.1 | test | Review features/ scenarios and write failing tests: CSP switched to enforced, Trusted Types | NF-SEC-08 | T-SEC-026..T-SEC-028 |
| K-7.4.2 | feat | Implement until the tests pass: CSP switched to enforced, Trusted Types | NF-SEC-08 | T-SEC-026..T-SEC-028 |
| K-7.4.3 | test | Review features/ scenarios and write failing tests: Slot taken: alternatives offered, details kept; Failed request: clear message, Retry with the same key; Offline banner; CSP switched to enforced, Trusted Types; HTTP interceptor: timeout, mapped codes, safe-method retries only; In-flight requests cancelled on navigation; Double-submit protection (disabled button and idempotency key); Time display tested with a fixed time zone in CI | F-REC-01, F-REC-02, F-REC-03, NF-SEC-08, NF-FE-02, NF-FE-03, NF-FE-04, NF-TIME-01 | T-REC-001..T-REC-008, T-SEC-026..T-SEC-028, T-FE-002..T-FE-008, T-TIME-005, T-TIME-006 |
| K-7.4.4 | feat | Implement until the tests pass: Slot taken: alternatives offered, details kept; Failed request: clear message, Retry with the same key; Offline banner; CSP switched to enforced, Trusted Types; HTTP interceptor: timeout, mapped codes, safe-method retries only; In-flight requests cancelled on navigation; Double-submit protection (disabled button and idempotency key); Time display tested with a fixed time zone in CI | F-REC-01, F-REC-02, F-REC-03, NF-SEC-08, NF-FE-02, NF-FE-03, NF-FE-04, NF-TIME-01 | T-REC-001..T-REC-008, T-SEC-026..T-SEC-028, T-FE-002..T-FE-008, T-TIME-005, T-TIME-006 |
| K-7.4.5 | test | Review features/ scenarios and write failing tests: Hostile corpus wired into the Playwright helpers and a registry of text sinks | NF-SEC-18 | T-SEC-050, T-SEC-051 |
| K-7.4.6 | feat | Implement until the tests pass: Hostile corpus wired into the Playwright helpers and a registry of text sinks | NF-SEC-18 | T-SEC-050, T-SEC-051 |
| K-7.4.7 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [x] K-7.4.1 test(backend): Review features/ scenarios and write failing tests: CSP switched to enforced, Trusted Types
- [x] K-7.4.2 feat(backend): Implement until the tests pass: CSP switched to enforced, Trusted Types
- [x] K-7.4.3 test(frontend): Review features/ scenarios and write failing tests: Slot taken: alternatives offered, details kept; Failed request: clear message, Retry with the same key; Offline banner; CSP switched to enforced, Trusted Types; HTTP interceptor: timeout, mapped codes, safe-method retries only; In-flight requests cancelled on navigation; Double-submit protection (disabled button and idempotency key); Time display tested with a fixed time zone in CI
- [x] K-7.4.4 feat(frontend): Implement until the tests pass: Slot taken: alternatives offered, details kept; Failed request: clear message, Retry with the same key; Offline banner; CSP switched to enforced, Trusted Types; HTTP interceptor: timeout, mapped codes, safe-method retries only; In-flight requests cancelled on navigation; Double-submit protection (disabled button and idempotency key); Time display tested with a fixed time zone in CI
- [x] K-7.4.5 test(e2e): Review features/ scenarios and write failing tests: Hostile corpus wired into the Playwright helpers and a registry of text sinks
- [x] K-7.4.6 feat(e2e): Implement until the tests pass: Hostile corpus wired into the Playwright helpers and a registry of text sinks
- [x] K-7.4.7 refactor(frontend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 7.5: Part 7 coverage report      Part 7. Services touched: platform

Covers: NF-TST-02 (rollout)
Depends on: 7.4

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-7.5.1 | chore | Run the coverage report for the packages Part 7 touched, compare to the targets of FRAMEWORK.md section 5, record the measured numbers in PROGRESS.md; where a target is missed, list the package (NF-TST-02 rollout, no new requirement) | - | - |
| K-7.5.2 | test | Add the missing tests for any package below its target, or record a decision in DECISIONS.md with the reason (only if the report shows a gap) | - | - |

Checklist:

- [x] K-7.5.1 chore(platform): Run the coverage report for the packages Part 7 touched, compare to the targets of FRAMEWORK.md section 5, record the measured numbers in PROGRESS.md; where a target is missed, list the package (NF-TST-02 rollout, no new requirement)
- [x] K-7.5.2 test(backend): Add the missing tests for any package below its target, or record a decision in DECISIONS.md with the reason (only if the report shows a gap)
