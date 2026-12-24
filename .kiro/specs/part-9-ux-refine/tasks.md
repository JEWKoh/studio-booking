# Part 9: UI and UX refinement, tasks

Format: FRAMEWORK.md section 2.4. Branch `part-9-ux-refine`, one pull request, commits local until the owner pushes. TDD order in every batch: feature file (features/ux.feature, review it first), then failing tests (commit type `test`), then implementation (`feat` or `fix`), then `refactor` only if needed. One side per commit. Commit message: `<type>(<scope>): <summary> [K-x.y.z]`. Tick a box only after the tests of the task pass.

What each batch covers is in SPEC.md section 4.10 and section 11; IDs below match them. The visual effect of every frontend batch is unverified until the next e2e run on GitHub.

## Batch 9.1: Senior review of Part 8      Part 9. Services touched: docs

Covers: NF-PRC-01 (rollout)
Depends on: Part 8 merged

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9.1.1 | docs | Senior review of Part 8 (PR #18) and of the current UI, note checked with scripts/check-review-note.mjs (NF-PRC-01 rollout, no new requirement) | - | - |
| K-9.1.2 | docs | Audit of every page against the four skills, docs/UX-REFINEMENT.md (no requirement) | - | - |

Checklist:

- [x] K-9.1.1 docs: Senior review of Part 8 (PR #18) and of the current UI, note checked with scripts/check-review-note.mjs (NF-PRC-01 rollout, no new requirement)
- [x] K-9.1.2 docs: Audit of every page against the four skills, docs/UX-REFINEMENT.md (no requirement)

## Batch 9.2: Audit, specification and decisions      Part 9. Services touched: docs

Covers: documents only
Depends on: 9.1

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9.2.1 | docs | SPEC.md Part 9, requirement index, changed demo wording | F-UX-01..08, NF-UX-01..07 | - |
| K-9.2.2 | docs | requirements.md, design.md, tasks.md of Part 9 | - | - |
| K-9.2.3 | docs | features/ux.feature and the updated scenarios of shell, demo, catalog, pricing | F-UX-01..08, NF-UX-01..07 | - |
| K-9.2.4 | docs | DECISIONS.md D-84 to D-87 and UIUX.md | - | - |

Checklist:

- [x] K-9.2.1 docs: SPEC.md Part 9, requirement index, changed demo wording
- [x] K-9.2.2 docs: requirements.md, design.md, tasks.md of Part 9
- [x] K-9.2.3 docs: features/ux.feature and the updated scenarios of shell, demo, catalog, pricing
- [x] K-9.2.4 docs: DECISIONS.md D-84 to D-87 and UIUX.md

## Batch 9.3: No-demo-text check      Part 9. Services touched: scripts

Covers: NF-UX-01
Depends on: 9.2

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9.3.1 | test | Failing node tests for the check script on fixtures | NF-UX-01 | T-UX-001..T-UX-005 |
| K-9.3.2 | feat | scripts/check-no-demo-text.mjs with the documented allow list | NF-UX-01 | T-UX-001..T-UX-005 |
| K-9.3.3 | refactor | Only if needed; the real-tree test (T-UX-006) is added in 9.4 where the copy is clean | - | - |

Checklist:

- [x] K-9.3.1 test: Failing node tests for the check script on fixtures
- [x] K-9.3.2 feat: scripts/check-no-demo-text.mjs with the documented allow list
- [x] K-9.3.3 refactor: Only if needed; the real-tree test (T-UX-006) is added in 9.4 where the copy is clean (not needed, no refactor commit)

## Batch 9.4: Copy rewrite      Part 9. Services touched: frontend, contracts (one text), scripts

Covers: F-UX-07, F-UX-08
Depends on: 9.3

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9.4.1 | test | Failing tests: route text, About, Home, ics, seed text, estimate, payment and storage lines, Privacy purpose, the real-tree run of the NF-UX-01 check (T-UX-006, rollout of batch 9.3), docs demand no demo notice (T-UX-015) | F-UX-07, F-UX-08 | T-UX-006..T-UX-015 |
| K-9.4.2 | feat | Rewrite the copy of the hit table of docs/UX-REFINEMENT.md; seed text through scripts/gen-client-files.mjs | F-UX-07, F-UX-08 | T-UX-006..T-UX-015 |
| K-9.4.3 | refactor | Only if needed; run frontend tests in both time zones | - | - |

Checklist:

- [x] K-9.4.1 test: Failing tests: route text, About, Home, ics, seed text, estimate, payment and storage lines, Privacy purpose, the real-tree run of the NF-UX-01 check (T-UX-006, rollout of batch 9.3), docs demand no demo notice (T-UX-015)
- [x] K-9.4.2 feat: Rewrite the copy of the hit table of docs/UX-REFINEMENT.md; seed text through scripts/gen-client-files.mjs
- [x] K-9.4.3 refactor: Only if needed; run frontend tests in both time zones (not needed, no refactor commit)

## Batch 9.5: Shell and Home      Part 9. Services touched: frontend

Covers: F-UX-01, F-UX-02
Depends on: 9.4

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9.5.1 | test | Failing tests: no strips, header, footer, sticky offset, Home sections | F-UX-01, F-UX-02 | T-UX-016..T-UX-024 |
| K-9.5.2 | feat | Shell, footer links, derived sticky offset, Home landing page with own SVG and CSS | F-UX-01, F-UX-02 | T-UX-016..T-UX-024 |
| K-9.5.3 | refactor | Only if needed; UIUX.md sections 3 and 4 kept true | - | - |

Checklist:

- [x] K-9.5.1 test: Failing tests: no strips, header, footer, sticky offset, Home sections
- [x] K-9.5.2 feat: Shell, footer links, derived sticky offset, Home landing page with own SVG and CSS
- [x] K-9.5.3 refactor: Only if needed; UIUX.md sections 3 and 4 kept true (not needed, no refactor commit)

## Batch 9.6: Classes cards, skeleton and motion      Part 9. Services touched: frontend

Covers: F-UX-03, F-UX-04, NF-UX-02, NF-UX-03
Depends on: 9.5

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9.6.1 | test | Failing tests: card parts, skeleton geometry, motion rules | F-UX-03, F-UX-04, NF-UX-02, NF-UX-03 | T-UX-025..T-UX-030, T-UX-036..T-UX-039 |
| K-9.6.2 | feat | Card, skeleton that reserves the card size, one motion block | F-UX-03, F-UX-04, NF-UX-02, NF-UX-03 | T-UX-025..T-UX-030, T-UX-036..T-UX-039 |
| K-9.6.3 | refactor | Only if needed; the layout-shift budget file is not edited | - | - |

Checklist:

- [x] K-9.6.1 test: Failing tests: card parts, skeleton geometry, motion rules
- [x] K-9.6.2 feat: Card, skeleton that reserves the card size, one motion block
- [x] K-9.6.3 refactor: Only if needed; the layout-shift budget file is not edited (not needed, no refactor commit)

## Batch 9.7: Booking pages and Manage      Part 9. Services touched: frontend

Covers: F-UX-05, F-UX-06, NF-UX-06
Depends on: 9.6

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9.7.1 | test | Failing tests: class details, steps 1 to 3, confirmation, Manage, reflow rules | F-UX-05, F-UX-06, NF-UX-06 | T-UX-031..T-UX-035, T-UX-042, T-UX-043 |
| K-9.7.2 | feat | Layout and tokens of the booking pages and Manage; behaviour unchanged | F-UX-05, F-UX-06, NF-UX-06 | T-UX-031..T-UX-035, T-UX-042, T-UX-043 |
| K-9.7.3 | refactor | Only if needed; run all frontend tests in both time zones | - | - |

Checklist:

- [x] K-9.7.1 test: Failing tests: class details, steps 1 to 3, confirmation, Manage, reflow rules
- [x] K-9.7.2 feat: Layout and tokens of the booking pages and Manage; behaviour unchanged
- [x] K-9.7.3 refactor: Only if needed; run all frontend tests in both time zones (not needed, no refactor commit)

## Batch 9.8: Close-out      Part 9. Services touched: docs, scripts

Covers: NF-UX-04, NF-UX-05, NF-UX-07
Depends on: 9.7

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9.8.1 | test | Failing tests: budget limit, contrast, UX-REFINEMENT and case study statements | NF-UX-04, NF-UX-05, NF-UX-07 | T-UX-040, T-UX-041, T-UX-044, T-UX-045 |
| K-9.8.2 | docs | UX-CASE-STUDY.md with the attribution line and real decisions only; PROGRESS.md; README status line; UX-REFINEMENT.md checked | NF-UX-07 | T-UX-044, T-UX-045 |
| K-9.8.3 | refactor | Only if needed; the whole check list of ci.yml; junior-style read of the Part | - | - |

Checklist:

- [x] K-9.8.1 test: Failing tests: budget limit, contrast, UX-REFINEMENT and case study statements
- [x] K-9.8.2 docs: UX-CASE-STUDY.md with the attribution line and real decisions only; PROGRESS.md; README status line; UX-REFINEMENT.md checked
- [x] K-9.8.3 refactor: Only if needed; the whole check list of ci.yml; junior-style read of the Part (not needed, no refactor commit)
