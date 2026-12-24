# Part 10: A calendar to choose the day, tasks

Format: FRAMEWORK.md section 2.4. Branch `part-10-calendar` (from main after pull request #22). Tests before code, one service per commit, commit `<type>(<scope>): <summary> [K-10.n.m]`. The visual result is unverified until the owner's check: no browser ran.

Existing tests changed on purpose: the list is in design.md (end of section 7) and in the PR description; each change has its reason in the commit message.

## Batch 10.1: Specification      Services touched: docs

Covers: F-CAL-01 to F-CAL-07, NF-CAL-01 to NF-CAL-04

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-10.1.1 | docs | SPEC.md 4.16, requirement index, requirements, design, tasks, features/calendar.feature, UIUX.md 4.14, D-117 and D-118 | F-CAL-01..07, NF-CAL-01..04 | - |

- [x] K-10.1.1

## Batch 10.2: Tests      Services touched: frontend, scripts   Depends on: Batch 10.1

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-10.2.1 | test | Failing tests: date functions, calendar component, style rules, cutoff token, Pages clock | F-CAL-02..04, F-CAL-06, NF-CAL-01, NF-CAL-02 | T-CAL-001..022, T-CAL-037..044 |
| K-10.2.2 | test | Failing tests of the time page; the old tests that read the weekday select and the long list change on purpose | F-CAL-01, F-CAL-05, F-CAL-07, NF-CAL-02 | T-CAL-023..036, T-CAL-049..052 |
| K-10.2.3 | test | Failing script tests: calendar contrast pairs, the seat day and the keyboard walk | NF-CAL-02, NF-CAL-04 | T-CAL-045..047 |
| K-10.2.4 | test | Existing time page tests changed on purpose (reason in the commit message) | F-CAL-05 | T-SESS-008..017 |

- [x] K-10.2.1
- [x] K-10.2.2
- [x] K-10.2.3
- [x] K-10.2.4

## Batch 10.3: The calendar      Services touched: frontend   Depends on: Batch 10.2

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-10.3.1 | feat | `core/calendar.ts` and `core/cutoff.ts` | F-CAL-02, F-CAL-04, F-CAL-06 | T-CAL-001..007, T-CAL-037 |
| K-10.3.2 | feat | `ui/day-calendar.ts` and its style rules | F-CAL-02..04, NF-CAL-01, NF-CAL-02 | T-CAL-008..022 |

- [x] K-10.3.1
- [x] K-10.3.2

## Batch 10.4: The time page and the Pages clock      Services touched: frontend   Depends on: Batch 10.3

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-10.4.1 | feat | Time page: filters, calendar, day list, summary below, one request per class | F-CAL-01, F-CAL-05, F-CAL-07, NF-CAL-01 | T-CAL-023..036, T-CAL-043, T-CAL-044, T-CAL-049..052 |
| K-10.4.2 | feat | `DemoOptions.firstDay` and the Pages clock | F-CAL-06 | T-CAL-038..042 |

- [x] K-10.4.1
- [x] K-10.4.2

## Batch 10.5: Contrast and end-to-end helpers      Services touched: scripts, frontend   Depends on: Batch 10.4

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-10.5.1 | feat | `CALENDAR_PAIRS` in check-contrast.mjs | NF-CAL-02 | T-CAL-045 |
| K-10.5.2 | fix | e2e helpers: the seat has a day and the keyboard walk chooses it in the calendar | NF-CAL-04 | T-CAL-046, T-CAL-047 |

- [x] K-10.5.1
- [x] K-10.5.2

## Batch 10.6: Close-out      Services touched: docs, scripts

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-10.6.1 | chore | Bundle budget, close-out tests | NF-CAL-03 | T-CAL-048, T-CAL-054 |
| K-10.6.2 | docs | D-119, UIUX.md, UX case study, PROGRESS.md, SPEC.md completion list | NF-CAL-03 | - |

- [x] K-10.6.1
- [x] K-10.6.2
