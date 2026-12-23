# Part 8: Proof, tasks

Format: FRAMEWORK.md section 2.4. Branch `part-8-proof`, one pull request. TDD order in every batch: feature file (already in `features/`, review it first), then failing tests (commit type `test`), then implementation (`feat` or `fix`), then `refactor` only if needed. One side (backend or frontend) per commit; provider first, then contracts, then consumer. Commit message: `<type>(<scope>): <summary> [K-x.y.z]`. Tick a box only after the tests of the task pass.

What each batch covers is in SPEC.md section 4 and section 11; IDs below match them.

## Batch 8.1: Senior review of Part 7      Part 8. Services touched: docs

Covers: NF-PRC-01 (rollout)
Depends on: Part 7 merged

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-8.1.1 | docs | Review and correct Part 8's requirements.md, design.md and tasks.md once against SPEC.md, FRAMEWORK.md and contracts/ (agent rule 1) (no test) | - | - |
| K-8.1.2 | docs | Run the senior review of Part 7 with /code-review-and-quality (or the same labels if the command is missing) and check the note with scripts/check-review-note.mjs (NF-PRC-01 rollout, no new requirement) | - | - |
| K-8.1.3 | fix | Fix the Critical and Required findings in one round (one side per commit, each with its tests); record Optional and Nit in PROGRESS.md (no new requirement) | - | - |

Checklist:

- [x] K-8.1.1 docs(docs): Review and correct Part 8's requirements.md, design.md and tasks.md once against SPEC.md, FRAMEWORK.md and contracts/ (agent rule 1) (no test)
- [x] K-8.1.2 docs(docs): Run the senior review of Part 7 with /code-review-and-quality (or the same labels if the command is missing) and check the note with scripts/check-review-note.mjs (NF-PRC-01 rollout, no new requirement)
- [x] K-8.1.3 fix(repo): Fix the Critical and Required findings in one round (one side per commit, each with its tests); record Optional and Nit in PROGRESS.md (no new requirement)

## Batch 8.2: Playwright suites      Part 8. Services touched: e2e

Covers: F-PROOF-01, F-PROOF-02, F-PROOF-03, F-PROOF-04, F-PROOF-05, F-PROOF-06, F-PROOF-07, F-PROOF-08, NF-PERF-02, NF-SEO-07
Depends on: 8.1

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-8.2.1 | test | Review features/ scenarios and write failing tests: Lighthouse numbers recorded only if it runs free in Actions | NF-SEO-07 | T-SEO-015, T-SEO-016 |
| K-8.2.2 | feat | Implement until the tests pass: Lighthouse numbers recorded only if it runs free in Actions | NF-SEO-07 | T-SEO-015, T-SEO-016 |
| K-8.2.3 | test | Review features/ scenarios and write failing tests: Keyboard-only end-to-end flow; axe on every step and state at 320, 768, 1280 in both themes; Forced colours emulation, flow still usable; Zoom 200 and 400 percent, reflow at 320, text spacing; Hostile corpus in every place user text appears; Own-origin requests only, clean console, no CSP violation; First-frame theme check (no flash); End-to-end stays inside the throttle limits by design; Layout shift measured | F-PROOF-01, F-PROOF-02, F-PROOF-03, F-PROOF-04, F-PROOF-05, F-PROOF-06, F-PROOF-07, F-PROOF-08, NF-PERF-02 | T-PROOF-001..T-PROOF-020, T-PERF-003, T-PERF-004 |
| K-8.2.4 | feat | Implement until the tests pass: Keyboard-only end-to-end flow; axe on every step and state at 320, 768, 1280 in both themes; Forced colours emulation, flow still usable; Zoom 200 and 400 percent, reflow at 320, text spacing; Hostile corpus in every place user text appears; Own-origin requests only, clean console, no CSP violation; First-frame theme check (no flash); End-to-end stays inside the throttle limits by design; Layout shift measured | F-PROOF-01, F-PROOF-02, F-PROOF-03, F-PROOF-04, F-PROOF-05, F-PROOF-06, F-PROOF-07, F-PROOF-08, NF-PERF-02 | T-PROOF-001..T-PROOF-020, T-PERF-003, T-PERF-004 |
| K-8.2.5 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [x] K-8.2.1 test(platform): Review features/ scenarios and write failing tests: Lighthouse numbers recorded only if it runs free in Actions
- [x] K-8.2.2 feat(platform): Implement until the tests pass: Lighthouse numbers recorded only if it runs free in Actions
- [x] K-8.2.3 test(e2e): Review features/ scenarios and write failing tests: Keyboard-only end-to-end flow; axe on every step and state at 320, 768, 1280 in both themes; Forced colours emulation, flow still usable; Zoom 200 and 400 percent, reflow at 320, text spacing; Hostile corpus in every place user text appears; Own-origin requests only, clean console, no CSP violation; First-frame theme check (no flash); End-to-end stays inside the throttle limits by design; Layout shift measured
- [x] K-8.2.4 feat(e2e): Implement until the tests pass: Keyboard-only end-to-end flow; axe on every step and state at 320, 768, 1280 in both themes; Forced colours emulation, flow still usable; Zoom 200 and 400 percent, reflow at 320, text spacing; Hostile corpus in every place user text appears; Own-origin requests only, clean console, no CSP violation; First-frame theme check (no flash); End-to-end stays inside the throttle limits by design; Layout shift measured
- [x] K-8.2.5 refactor(platform): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 8.3: e2e.yml and proof      Part 8. Services touched: platform

Covers: F-PROOF-09, F-PROOF-10, F-PROOF-11, F-PROOF-12
Depends on: 8.2

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-8.3.1 | test | Review features/ scenarios and write failing tests: e2e.yml with the real backend and the restart survival check; Screenshots and an honest proof-report.json; Optional proof branch job; run-local.sh tested in the e2e workflow | F-PROOF-09, F-PROOF-10, F-PROOF-11, F-PROOF-12 | T-PROOF-021..T-PROOF-031 |
| K-8.3.2 | ci | Implement until the tests pass: e2e.yml with the real backend and the restart survival check; Screenshots and an honest proof-report.json; Optional proof branch job; run-local.sh tested in the e2e workflow | F-PROOF-09, F-PROOF-10, F-PROOF-11, F-PROOF-12 | T-PROOF-021..T-PROOF-031 |
| K-8.3.3 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [ ] K-8.3.1 test(platform): Review features/ scenarios and write failing tests: e2e.yml with the real backend and the restart survival check; Screenshots and an honest proof-report.json; Optional proof branch job; run-local.sh tested in the e2e workflow
- [ ] K-8.3.2 ci(platform): Implement until the tests pass: e2e.yml with the real backend and the restart survival check; Screenshots and an honest proof-report.json; Optional proof branch job; run-local.sh tested in the e2e workflow
- [ ] K-8.3.3 refactor(platform): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 8.4: UX case study and README with proof      Part 8. Services touched: docs

Covers: F-PROOF-13, NF-DOC-01
Depends on: 8.3 (a workflow run exists)

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-8.4.1 | test | Failing script tests for the document checks of F-PROOF-13, NF-DOC-01 | F-PROOF-13, NF-DOC-01 | T-PROOF-032..T-PROOF-034, T-DOC-001..T-DOC-003 |
| K-8.4.2 | docs | Write the documents: UX case study; README at most 70 lines with proof and honest limits | F-PROOF-13, NF-DOC-01 | T-PROOF-032..T-PROOF-034, T-DOC-001..T-DOC-003 |
| K-8.4.3 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [ ] K-8.4.1 test(platform): Failing script tests for the document checks of F-PROOF-13, NF-DOC-01
- [ ] K-8.4.2 docs(docs): Write the documents: UX case study; README at most 70 lines with proof and honest limits
- [ ] K-8.4.3 refactor(platform): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed

## Batch 8.5: Junior review and final README check      Part 8. Services touched: docs

Covers: NF-PRC-02
Depends on: 8.4

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-8.5.1 | test | Failing script tests for the document checks of NF-PRC-02 | NF-PRC-02 | T-PRC-003, T-PRC-004 |
| K-8.5.2 | docs | Write the documents: Junior review at the end | NF-PRC-02 | T-PRC-003, T-PRC-004 |
| K-8.5.3 | refactor | Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed | - | - |

Checklist:

- [ ] K-8.5.1 test(platform): Failing script tests for the document checks of NF-PRC-02
- [ ] K-8.5.2 docs(docs): Write the documents: Junior review at the end
- [ ] K-8.5.3 refactor(platform): Refactor only if the code needs it (no new behaviour); run the whole suite of what this batch touched and update the SPEC.md and design.md tables if a name changed
