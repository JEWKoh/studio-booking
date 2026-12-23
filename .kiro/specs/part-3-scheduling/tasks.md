# Part 3: Scheduling, choose a time, tasks

Format: FRAMEWORK.md section 2.4. Branch `part-3-scheduling`, one pull request. TDD order in every batch: feature file (already in `features/`, review it first), then failing tests (commit type `test`), then implementation (`feat` or `fix`), then `refactor` only if needed. One side (backend or frontend) per commit; provider first, then contracts, then consumer. Commit message: `<type>(<scope>): <summary> [K-x.y.z]`. Tick a box only after the tests of the task pass.

What each batch covers is in SPEC.md section 4 and section 11; IDs below match them.

## Batch 3.1: Senior review of Part 2      Part 3. Services touched: docs

Covers: NF-PRC-01 (rollout)
Depends on: Part 2 merged

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-3.1.1 | docs | Review and correct Part 3's requirements.md, design.md and tasks.md once against SPEC.md, FRAMEWORK.md and contracts/ (agent rule 1) (no test) | - | - |
| K-3.1.2 | docs | Run the senior review of Part 2 with /code-review-and-quality (or the same labels if the command is missing) and check the note with scripts/check-review-note.mjs (NF-PRC-01 rollout, no new requirement) | - | - |
| K-3.1.3 | fix | Fix the Critical and Required findings in one round (one side per commit, each with its tests); record Optional and Nit in PROGRESS.md (no new requirement) | - | - |

Checklist:

- [x] K-3.1.1 docs(docs): Review and correct Part 3's requirements.md, design.md and tasks.md once against SPEC.md, FRAMEWORK.md and contracts/ (agent rule 1) (no test)
- [x] K-3.1.2 docs(docs): Run the senior review of Part 2 with /code-review-and-quality (or the same labels if the command is missing) and check the note with scripts/check-review-note.mjs (NF-PRC-01 rollout, no new requirement)
- [x] K-3.1.3 fix(repo): Fix the Critical and Required findings in one round (one side per commit, each with its tests); record Optional and Nit in PROGRESS.md (no new requirement)

## Batch 3.2: Sessions API      Part 3. Services touched: backend, contracts, frontend (BookingApi methods, one per commit)

Covers: F-SESS-01
Depends on: 3.1

Review note (K-3.1.1): K-3.2.4 and K-3.2.5 are the frontend half (HttpBookingApi and DemoBookingApi session methods); K-3.2.1 to K-3.2.3 are the backend half and the contract files.

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-3.2.1 | test | Review features/ scenarios and write failing tests: BookingApi methods (HTTP and Demo) for Sessions list API with seats left and filters | F-SESS-01 | T-SESS-001..T-SESS-007 |
| K-3.2.2 | feat | Implement until the tests pass: BookingApi methods (HTTP and Demo) for Sessions list API with seats left and filters | F-SESS-01 | T-SESS-001..T-SESS-007 |
| K-3.2.3 | feat | Add contracts/ example request and response files and update openapi.json for F-SESS-01; both sides' contract tests read them | F-SESS-01 | T-SESS-001..T-SESS-007 |
| K-3.2.4 | test | Review features/ scenarios and write failing tests: BookingApi methods (HTTP and Demo) for Sessions list API with seats left and filters | F-SESS-01 | T-SESS-001..T-SESS-007 |
| K-3.2.5 | feat | Implement until the tests pass: BookingApi methods (HTTP and Demo) for Sessions list API with seats left and filters | F-SESS-01 | T-SESS-001..T-SESS-007 |
| K-3.2.6 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [ ] K-3.2.1 test(backend): Review features/ scenarios and write failing tests: BookingApi methods (HTTP and Demo) for Sessions list API with seats left and filters
- [ ] K-3.2.2 feat(backend): Implement until the tests pass: BookingApi methods (HTTP and Demo) for Sessions list API with seats left and filters
- [ ] K-3.2.3 feat(contracts): Add contracts/ example request and response files and update openapi.json for F-SESS-01; both sides' contract tests read them
- [ ] K-3.2.4 test(frontend): Review features/ scenarios and write failing tests: BookingApi methods (HTTP and Demo) for Sessions list API with seats left and filters
- [ ] K-3.2.5 feat(frontend): Implement until the tests pass: BookingApi methods (HTTP and Demo) for Sessions list API with seats left and filters
- [ ] K-3.2.6 refactor(frontend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 3.3: Step 1 Choose a time      Part 3. Services touched: frontend

Covers: F-SESS-02, F-SESS-03, F-SESS-04, F-SESS-05, F-TIME-01, NF-FE-07
Depends on: 3.2

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-3.3.1 | test | Review features/ scenarios and write failing tests: Step 1 route, class choice, sessions grouped by day; Session filters by level and day; Sold-out sessions stay visible with reason and next available; Participants control 1 to 4; Studio time with zone named plus visitor time; Dates and money through Intl | F-SESS-02, F-SESS-03, F-SESS-04, F-SESS-05, F-TIME-01, NF-FE-07 | T-SESS-008..T-SESS-021, T-TIME-001..T-TIME-004, T-FE-013, T-FE-014 |
| K-3.3.2 | feat | Implement until the tests pass: Step 1 route, class choice, sessions grouped by day; Session filters by level and day; Sold-out sessions stay visible with reason and next available; Participants control 1 to 4; Studio time with zone named plus visitor time; Dates and money through Intl | F-SESS-02, F-SESS-03, F-SESS-04, F-SESS-05, F-TIME-01, NF-FE-07 | T-SESS-008..T-SESS-021, T-TIME-001..T-TIME-004, T-FE-013, T-FE-014 |
| K-3.3.3 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [ ] K-3.3.1 test(frontend): Review features/ scenarios and write failing tests: Step 1 route, class choice, sessions grouped by day; Session filters by level and day; Sold-out sessions stay visible with reason and next available; Participants control 1 to 4; Studio time with zone named plus visitor time; Dates and money through Intl
- [ ] K-3.3.2 feat(frontend): Implement until the tests pass: Step 1 route, class choice, sessions grouped by day; Session filters by level and day; Sold-out sessions stay visible with reason and next available; Participants control 1 to 4; Studio time with zone named plus visitor time; Dates and money through Intl
- [ ] K-3.3.3 refactor(frontend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 3.4: Part 3 coverage report      Part 3. Services touched: platform

Covers: NF-TST-02 (rollout)
Depends on: 3.3

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-3.4.1 | chore | Run the coverage report for the packages Part 3 touched, compare to the targets of FRAMEWORK.md section 5, record the measured numbers in PROGRESS.md; where a target is missed, list the package (NF-TST-02 rollout, no new requirement) | - | - |
| K-3.4.2 | test | Add the missing tests for any package below its target, or record a decision in DECISIONS.md with the reason (only if the report shows a gap) | - | - |

Checklist:

- [ ] K-3.4.1 chore(platform): Run the coverage report for the packages Part 3 touched, compare to the targets of FRAMEWORK.md section 5, record the measured numbers in PROGRESS.md; where a target is missed, list the package (NF-TST-02 rollout, no new requirement)
- [ ] K-3.4.2 test(backend): Add the missing tests for any package below its target, or record a decision in DECISIONS.md with the reason (only if the report shows a gap)
