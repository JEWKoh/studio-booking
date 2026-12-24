# Part 9b: Visual design, tasks

Format: FRAMEWORK.md section 2.4. Branch `part-9b-visual-design`, one pull request, based on the merged Part 9. TDD order in every batch: feature file (features/visual.feature), then failing tests (commit type `test`), then implementation (`feat` or `fix`), then `refactor` only if needed. One service per commit. Commit message: `<type>(<scope>): <summary> [K-x.y.z]`. Tick a box only after the tests of the task pass.

What each batch covers is in SPEC.md section 4.11 and section 11. The visual result of every frontend batch is unverified until the owner's screenshots and the next e2e run.

## Batch 9b.1: Senior review of Part 9      Part 9b. Services touched: docs

Covers: NF-PRC-01 (rollout)
Depends on: Part 9 merged

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9b.1.1 | docs | Senior review of Part 9 (PR #19) and of the current look, note checked with scripts/check-review-note.mjs (no new requirement) | - | - |

Checklist:

- [x] K-9b.1.1 docs: Senior review of Part 9 (PR #19) and of the current look

## Batch 9b.2: Specification, tokens and decisions      Part 9b. Services touched: docs

Covers: documents only
Depends on: 9b.1

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9b.2.1 | docs | SPEC.md Part 9b, requirement index | F-VIS-01..08, NF-VIS-01..07 | - |
| K-9b.2.2 | docs | requirements.md, design.md, tasks.md of Part 9b | - | - |
| K-9b.2.3 | docs | features/visual.feature | F-VIS-01..08, NF-VIS-01..07 | - |
| K-9b.2.4 | docs | DECISIONS.md D-96 to D-101, UIUX.md colour tokens | - | - |

Checklist:

- [x] K-9b.2.1 docs: SPEC.md Part 9b, requirement index
- [x] K-9b.2.2 docs: requirements.md, design.md, tasks.md of Part 9b
- [x] K-9b.2.3 docs: features/visual.feature
- [x] K-9b.2.4 docs: DECISIONS.md D-96 to D-101, UIUX.md colour tokens

## Batch 9b.3: Colour tokens and the contrast script      Part 9b. Services touched: scripts, frontend

Covers: F-VIS-08, NF-VIS-01
Depends on: 9b.2

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9b.3.1 | test | Failing tests: the contrast script lists every pair of bands, tints, teal and clay; tokens.css equals UIUX.md | NF-VIS-01, F-VIS-08 | T-VIS-032, T-VIS-035, T-VIS-036 |
| K-9b.3.2 | feat | scripts/check-contrast.mjs with the new pair lists | NF-VIS-01 | T-VIS-035, T-VIS-036 |
| K-9b.3.3 | feat | frontend tokens.css: new palette, teal, bands, tints, shadows, fluid type, spacing | F-VIS-08 | T-VIS-032, T-VIS-033 |

Checklist:

- [x] K-9b.3.1 test: Failing tests for the contrast pair lists and the token table
- [x] K-9b.3.2 feat: scripts/check-contrast.mjs with the new pair lists
- [x] K-9b.3.3 feat: frontend tokens.css

## Batch 9b.4: Shell, header, menu, theme button, footer and layout-shift fixes      Part 9b. Services touched: frontend

Covers: F-VIS-01, NF-VIS-02, NF-VIS-03
Depends on: 9b.3

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9b.4.1 | test | Failing tests: header parts, menu, theme button, footer pending, scroll padding, scrollbar gutter, motion rule | F-VIS-01, NF-VIS-02, NF-VIS-03 | T-VIS-001..007, T-VIS-037, T-VIS-039..041 |
| K-9b.4.2 | feat | app.ts shell, theme button, menu, footer, base styles, motion, layout-shift fixes | F-VIS-01, NF-VIS-02, NF-VIS-03 | T-VIS-001..007, T-VIS-037, T-VIS-039..041 |
| K-9b.4.3 | docs | UIUX.md header, menu, theme button, footer, links; D-98, D-99 | - | - |

Checklist:

- [x] K-9b.4.1 test: Failing tests for the shell
- [x] K-9b.4.2 feat: shell, theme button, menu, footer, base styles
- [x] K-9b.4.3 docs: UIUX.md shell rules

## Batch 9b.5: Home      Part 9b. Services touched: frontend

Covers: F-VIS-02
Depends on: 9b.4

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9b.5.1 | test | Tests for the Home sections and the card (also the Classes head, T-VIS-018..021) | F-VIS-02, F-VIS-03 | T-VIS-008..021 |
| K-9b.5.2 | feat | Home: hero, still life, wave, steps, strip, about, shared card | F-VIS-02 | T-VIS-008..017 |

Checklist:

- [x] K-9b.5.1 test: Failing tests for Home
- [x] K-9b.5.2 feat: Home

## Batch 9b.6: Class cards and the Classes page      Part 9b. Services touched: frontend

Covers: F-VIS-03, F-VIS-04
Depends on: 9b.5

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9b.6.1 | test | Failing tests for the card and the Classes page | F-VIS-03, F-VIS-04 | T-VIS-014..021 |
| K-9b.6.2 | feat | app-class-card, per-class drawings, Classes hero, search icon, Filters disclosure | F-VIS-03, F-VIS-04 | T-VIS-014..021 |

Checklist:

- [x] K-9b.6.1 test: Failing tests for cards and Classes
- [x] K-9b.6.2 feat: cards and Classes

## Batch 9b.7: Class details      Part 9b. Services touched: frontend

Covers: F-VIS-05
Depends on: 9b.6

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9b.7.1 | test | Failing tests for the details head, booking card and bar | F-VIS-05 | T-VIS-022..025 |
| K-9b.7.2 | feat | Class details: tinted head, sticky booking card, bottom bar | F-VIS-05 | T-VIS-022..025 |

Checklist:

- [x] K-9b.7.1 test: Failing tests for class details
- [x] K-9b.7.2 feat: class details

## Batch 9b.8: Booking flow and confirmation      Part 9b. Services touched: frontend

Covers: F-VIS-06, F-VIS-07
Depends on: 9b.7

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9b.8.1 | test | Failing tests for stepper, summary, errors, time skeleton, confirmation | F-VIS-06, F-VIS-07 | T-VIS-026..031 |
| K-9b.8.2 | feat | Stepper states, summary, fields, time page skeleton, confirmation check and copy | F-VIS-06, F-VIS-07 | T-VIS-026..031 |

Checklist:

- [x] K-9b.8.1 test: Failing tests for the flow
- [x] K-9b.8.2 feat: the flow

## Batch 9b.9: Close-out      Part 9b. Services touched: scripts, docs

Covers: NF-VIS-04, NF-VIS-05, NF-VIS-06, NF-VIS-07
Depends on: 9b.8

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9b.9.1 | test | Close-out tests: tokens, type, links, placeholders, accessibility rules, budget, selectors, external requests, document limits | F-VIS-08, NF-VIS-02, NF-VIS-04..07 | T-VIS-032..034, T-VIS-038, T-VIS-042..045 |
| K-9b.9.2 | chore | Bundle budget raised with D-nn | NF-VIS-04 | T-VIS-042 |
| K-9b.9.3 | docs | UX-REFINEMENT.md Pass 2, UX-CASE-STUDY.md, ACCESSIBILITY.md, README, PROGRESS.md, SPEC completion list | NF-VIS-07 | T-VIS-045 |

Checklist:

- [x] K-9b.9.1 test: Close-out tests
- [x] K-9b.9.2 chore: Bundle budget
- [x] K-9b.9.3 docs: Documents and PROGRESS.md

Order of work, as it happened: in batches 9b.5 to 9b.9 the first working version of the code was written before its tests, and the tests were then committed as the `test` commit before the `feat` commit. The tests were checked by breaking the code on purpose (a removed `aria-controls`, a removed `position: sticky`, a removed id, a removed `text-decoration: none`, a renamed token) and each broke the test that names it. The commits show the order of the files, not the order of the work.
