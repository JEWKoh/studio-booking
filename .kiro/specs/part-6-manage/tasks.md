# Part 6: Managing a booking, tasks

Format: FRAMEWORK.md section 2.4. Branch `part-6-manage`, one pull request. TDD order in every batch: feature file (already in `features/`, review it first), then failing tests (commit type `test`), then implementation (`feat` or `fix`), then `refactor` only if needed. One side (backend or frontend) per commit; provider first, then contracts, then consumer. Commit message: `<type>(<scope>): <summary> [K-x.y.z]`. Tick a box only after the tests of the task pass.

What each batch covers is in SPEC.md section 4 and section 11; IDs below match them.

## Batch 6.1: Senior review of Part 5      Part 6. Services touched: docs

Covers: NF-PRC-01 (rollout)
Depends on: Part 5 merged

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-6.1.1 | docs | Review and correct Part 6's requirements.md, design.md and tasks.md once against SPEC.md, FRAMEWORK.md and contracts/ (agent rule 1) (no test) | - | - |
| K-6.1.2 | docs | Run the senior review of Part 5 with /code-review-and-quality (or the same labels if the command is missing) and check the note with scripts/check-review-note.mjs (NF-PRC-01 rollout, no new requirement) | - | - |
| K-6.1.3 | fix | Fix the Critical and Required findings in one round (one side per commit, each with its tests); record Optional and Nit in PROGRESS.md (no new requirement) | - | - |

Checklist:

- [ ] K-6.1.1 docs(docs): Review and correct Part 6's requirements.md, design.md and tasks.md once against SPEC.md, FRAMEWORK.md and contracts/ (agent rule 1) (no test)
- [ ] K-6.1.2 docs(docs): Run the senior review of Part 5 with /code-review-and-quality (or the same labels if the command is missing) and check the note with scripts/check-review-note.mjs (NF-PRC-01 rollout, no new requirement)
- [ ] K-6.1.3 fix(repo): Fix the Critical and Required findings in one round (one side per commit, each with its tests); record Optional and Nit in PROGRESS.md (no new requirement)

## Batch 6.2: Manage backend      Part 6. Services touched: backend, contracts, frontend (BookingApi methods, one per commit)

Covers: F-MAN-01, F-MAN-02, F-MAN-03, F-MAN-04
Depends on: 6.1

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-6.2.1 | test | Review features/ scenarios and write failing tests: BookingApi methods (HTTP and Demo) for Look up a booking by reference and e-mail (uniform not found); BookingApi methods (HTTP and Demo) for Cancel as a status change; BookingApi methods (HTTP and Demo) for Restore a cancelled booking while seats remain; BookingApi methods (HTTP and Demo) for Change session with If-Match version | F-MAN-01, F-MAN-02, F-MAN-03, F-MAN-04 | T-MAN-001..T-MAN-027 |
| K-6.2.2 | feat | Implement until the tests pass: BookingApi methods (HTTP and Demo) for Look up a booking by reference and e-mail (uniform not found); BookingApi methods (HTTP and Demo) for Cancel as a status change; BookingApi methods (HTTP and Demo) for Restore a cancelled booking while seats remain; BookingApi methods (HTTP and Demo) for Change session with If-Match version | F-MAN-01, F-MAN-02, F-MAN-03, F-MAN-04 | T-MAN-001..T-MAN-027 |
| K-6.2.3 | feat | Add contracts/ example request and response files and update openapi.json for F-MAN-01, F-MAN-02, F-MAN-03, F-MAN-04; both sides' contract tests read them | F-MAN-01, F-MAN-02, F-MAN-03, F-MAN-04 | T-MAN-001..T-MAN-027 |
| K-6.2.4 | test | Review features/ scenarios and write failing tests: BookingApi methods (HTTP and Demo) for Look up a booking by reference and e-mail (uniform not found); BookingApi methods (HTTP and Demo) for Cancel as a status change; BookingApi methods (HTTP and Demo) for Restore a cancelled booking while seats remain; BookingApi methods (HTTP and Demo) for Change session with If-Match version | F-MAN-01, F-MAN-02, F-MAN-03, F-MAN-04 | T-MAN-001..T-MAN-027 |
| K-6.2.5 | feat | Implement until the tests pass: BookingApi methods (HTTP and Demo) for Look up a booking by reference and e-mail (uniform not found); BookingApi methods (HTTP and Demo) for Cancel as a status change; BookingApi methods (HTTP and Demo) for Restore a cancelled booking while seats remain; BookingApi methods (HTTP and Demo) for Change session with If-Match version | F-MAN-01, F-MAN-02, F-MAN-03, F-MAN-04 | T-MAN-001..T-MAN-027 |
| K-6.2.6 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [ ] K-6.2.1 test(backend): Review features/ scenarios and write failing tests: BookingApi methods (HTTP and Demo) for Look up a booking by reference and e-mail (uniform not found); BookingApi methods (HTTP and Demo) for Cancel as a status change; BookingApi methods (HTTP and Demo) for Restore a cancelled booking while seats remain; BookingApi methods (HTTP and Demo) for Change session with If-Match version
- [ ] K-6.2.2 feat(backend): Implement until the tests pass: BookingApi methods (HTTP and Demo) for Look up a booking by reference and e-mail (uniform not found); BookingApi methods (HTTP and Demo) for Cancel as a status change; BookingApi methods (HTTP and Demo) for Restore a cancelled booking while seats remain; BookingApi methods (HTTP and Demo) for Change session with If-Match version
- [ ] K-6.2.3 feat(contracts): Add contracts/ example request and response files and update openapi.json for F-MAN-01, F-MAN-02, F-MAN-03, F-MAN-04; both sides' contract tests read them
- [ ] K-6.2.4 test(frontend): Review features/ scenarios and write failing tests: BookingApi methods (HTTP and Demo) for Look up a booking by reference and e-mail (uniform not found); BookingApi methods (HTTP and Demo) for Cancel as a status change; BookingApi methods (HTTP and Demo) for Restore a cancelled booking while seats remain; BookingApi methods (HTTP and Demo) for Change session with If-Match version
- [ ] K-6.2.5 feat(frontend): Implement until the tests pass: BookingApi methods (HTTP and Demo) for Look up a booking by reference and e-mail (uniform not found); BookingApi methods (HTTP and Demo) for Cancel as a status change; BookingApi methods (HTTP and Demo) for Restore a cancelled booking while seats remain; BookingApi methods (HTTP and Demo) for Change session with If-Match version
- [ ] K-6.2.6 refactor(frontend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 6.3: Manage page      Part 6. Services touched: frontend

Covers: F-MAN-05, F-MAN-06, F-MAN-07, F-MAN-08, NF-A11Y-09
Depends on: 6.2

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-6.3.1 | test | Review features/ scenarios and write failing tests: Manage page lookup; Cancel dialog and toast with Undo and no timer; Restore action stays while seats remain; Change time on the manage page; No timeouts, no drag-only interaction | F-MAN-05, F-MAN-06, F-MAN-07, F-MAN-08, NF-A11Y-09 | T-MAN-028..T-MAN-042, T-A11Y-016, T-A11Y-017 |
| K-6.3.2 | feat | Implement until the tests pass: Manage page lookup; Cancel dialog and toast with Undo and no timer; Restore action stays while seats remain; Change time on the manage page; No timeouts, no drag-only interaction | F-MAN-05, F-MAN-06, F-MAN-07, F-MAN-08, NF-A11Y-09 | T-MAN-028..T-MAN-042, T-A11Y-016, T-A11Y-017 |
| K-6.3.3 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [ ] K-6.3.1 test(frontend): Review features/ scenarios and write failing tests: Manage page lookup; Cancel dialog and toast with Undo and no timer; Restore action stays while seats remain; Change time on the manage page; No timeouts, no drag-only interaction
- [ ] K-6.3.2 feat(frontend): Implement until the tests pass: Manage page lookup; Cancel dialog and toast with Undo and no timer; Restore action stays while seats remain; Change time on the manage page; No timeouts, no drag-only interaction
- [ ] K-6.3.3 refactor(frontend): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 6.4: Part 6 coverage report      Part 6. Services touched: platform

Covers: NF-TST-02 (rollout)
Depends on: 6.3

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-6.4.1 | chore | Run the coverage report for the packages Part 6 touched, compare to the targets of FRAMEWORK.md section 5, record the measured numbers in PROGRESS.md; where a target is missed, list the package (NF-TST-02 rollout, no new requirement) | - | - |
| K-6.4.2 | test | Add the missing tests for any package below its target, or record a decision in DECISIONS.md with the reason (only if the report shows a gap) | - | - |

Checklist:

- [ ] K-6.4.1 chore(platform): Run the coverage report for the packages Part 6 touched, compare to the targets of FRAMEWORK.md section 5, record the measured numbers in PROGRESS.md; where a target is missed, list the package (NF-TST-02 rollout, no new requirement)
- [ ] K-6.4.2 test(backend): Add the missing tests for any package below its target, or record a decision in DECISIONS.md with the reason (only if the report shows a gap)
