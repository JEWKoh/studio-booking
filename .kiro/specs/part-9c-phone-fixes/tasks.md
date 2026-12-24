# Part 9c: Phone fixes, tasks

Format: FRAMEWORK.md section 2.4. Branch `part-9b-visual-design`, pull request #20 (no second pull request; Part 9c adds commits). TDD order in every batch: feature file (features/visual.feature), then failing tests (commit type `test`, allowed to fail and marked so in the message), then implementation (`feat` or `fix`), then `refactor` only if needed. One service per commit. Commit message: `<type>(<scope>): <summary> [K-x.y.z]`. Tick a box only after the tests of the task pass.

What each batch covers is in SPEC.md section 4.12 and section 11. The visual result of every frontend batch is unverified until the owner's screenshots and the next e2e run: no browser ran.

Existing tests that read markup that changes on purpose (each is changed in a separate `test` commit with the reason, never weakened):

- T-A11Y-004 (`a11y.spec.ts`): the header token is `4rem` (64 px), not `4.5rem` (F-VIS-10 R1, D-106).
- T-VIS-026 (`visual-booking.spec.ts`): the state word is `, done` at the end of the item and not `(done)` in brackets (D-107). The new check is stricter.
- T-VIS-029 (`visual-booking.spec.ts`): the placeholder rules use `--session-row-h` and `--quote-h`, not `3.5rem` and `12rem` (D-109).
- T-VIS-023 (`visual-details.spec.ts`) and T-UX-031 (`booking-layout.spec.ts`): the link of the booking card is "Book this class" and the head band has no link (D-108).

## Batch 9c.1: Specification and decisions      Part 9c. Services touched: docs

Covers: documents only
Depends on: Part 9b built

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9c.1.1 | docs | SPEC.md section 4.12, requirement index | F-VIS-09..15, NF-VIS-08..11 | - |
| K-9c.1.2 | docs | requirements.md, design.md, tasks.md of Part 9c | - | - |
| K-9c.1.3 | docs | features/visual.feature scenarios tagged @part9c | F-VIS-09..15, NF-VIS-08..11 | - |
| K-9c.1.4 | docs | DECISIONS.md D-104 to D-110 | - | - |

Checklist:

- [x] K-9c.1.1 docs: SPEC.md Part 9c
- [x] K-9c.1.2 docs: requirements, design, tasks
- [x] K-9c.1.3 docs: scenarios
- [x] K-9c.1.4 docs: decisions

## Batch 9c.2: Header, menu button and names      Part 9c. Services touched: frontend

Covers: F-VIS-09, F-VIS-10
Depends on: 9c.1

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9c.2.1 | test | Failing tests for names and the one-row header | F-VIS-09, F-VIS-10 | T-VIS-046..050 |
| K-9c.2.2 | feat | Menu button name, short brand, nowrap and flex none, header 4rem | F-VIS-09, F-VIS-10 | T-VIS-046..050 |

Checklist:

- [x] K-9c.2.1 test: Failing tests for the header
- [x] K-9c.2.2 feat: header

## Batch 9c.3: Compact stepper      Part 9c. Services touched: frontend

Covers: F-VIS-11
Depends on: 9c.2

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9c.3.1 | test | Failing tests for the compact stepper and the done text | F-VIS-11 | T-VIS-051, T-VIS-052 |
| K-9c.3.2 | feat | Compact stepper under 40rem, ", done" text, check icon | F-VIS-11 | T-VIS-051, T-VIS-052 |

Checklist:

- [x] K-9c.3.1 test: Failing tests for the stepper
- [x] K-9c.3.2 feat: stepper

## Batch 9c.4: Class details and class cards      Part 9c. Services touched: frontend

Covers: F-VIS-12, F-VIS-14
Depends on: 9c.3

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9c.4.1 | test | Failing tests for one action, the gap and the stretched link | F-VIS-12, F-VIS-14 | T-VIS-053..055, T-VIS-058, T-VIS-059 |
| K-9c.4.2 | feat | One "Book this class" link in the bar, no gap, stretched card link | F-VIS-12, F-VIS-14 | T-VIS-053..055, T-VIS-058, T-VIS-059 |

Checklist:

- [x] K-9c.4.1 test: Failing tests for class details and cards
- [x] K-9c.4.2 feat: class details and cards

## Batch 9c.5: Time page placeholders      Part 9c. Services touched: frontend

Covers: F-VIS-13
Depends on: 9c.4

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9c.5.1 | test | Failing tests for placeholder heights | F-VIS-13 | T-VIS-056, T-VIS-057 |
| K-9c.5.2 | feat | Row height token, heading placeholder, summary and quote placeholders | F-VIS-13 | T-VIS-056, T-VIS-057 |

Checklist:

- [x] K-9c.5.1 test: Failing tests for placeholders
- [x] K-9c.5.2 feat: placeholders

## Batch 9c.6: Phone check of every page and close-out      Part 9c. Services touched: frontend, scripts, docs

Covers: F-VIS-15, NF-VIS-08, NF-VIS-09, NF-VIS-10, NF-VIS-11
Depends on: 9c.5

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9c.6.1 | test | Failing tests for overflow rules, nowrap and targets | F-VIS-15 | T-VIS-060, T-VIS-061 |
| K-9c.6.2 | feat | Overflow, wrap and target rules on every page | F-VIS-15 | T-VIS-060, T-VIS-061 |
| K-9c.6.3 | test | Close-out tests: budget, selectors, contrast, honest note | NF-VIS-08..11 | T-VIS-062..065 |
| K-9c.6.4 | docs | UIUX.md, ACCESSIBILITY.md, PROGRESS.md, SPEC completion list, PR description | NF-VIS-11 | T-VIS-065 |

Checklist:

- [x] K-9c.6.1 test: Failing tests for the phone check
- [x] K-9c.6.2 feat: phone check rules
- [x] K-9c.6.3 test: Close-out tests
- [x] K-9c.6.4 docs: documents and PROGRESS.md

Checks to run at the close: pytest, node --test scripts, ng test in Asia/Singapore and America/New_York, ng build, build:demo, bundle-size against the budget, check-seo, check-contrast, check-no-demo-text, check-no-float, secret-scan.
