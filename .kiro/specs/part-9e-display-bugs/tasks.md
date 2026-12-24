# Part 9e: Display bugs on a phone, tasks

Format: FRAMEWORK.md section 2.4. Branch `part-9e-display-bugs` from main (pull request #20 is merged). Tests before code, one service per commit, commit `<type>(<scope>): <summary> [K-9e.n.m]`. The visual result is unverified until the owner's screenshots: no browser ran.

Existing tests changed on purpose: none expected; a test that reads changed markup is changed in its own `test` commit with the reason.

## Batch 9e.1: Specification      Services touched: docs

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9e.1.1 | docs | SPEC.md 4.13, requirement index, requirements, design, tasks, features/visual.feature | F-VIS-16..18, NF-VIS-12 | - |

- [x] K-9e.1.1

## Batch 9e.2: Tests      Services touched: frontend

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9e.2.1 | test | Failing tests for the caption, the hidden rule, the live region, the Home steps | F-VIS-16..18 | T-VIS-070..076 |

- [x] K-9e.2.1

## Batch 9e.3: Fixes      Services touched: frontend

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9e.3.1 | fix | Caption block and ARIA roles of the price table | F-VIS-16 | T-VIS-070, 071 |
| K-9e.3.2 | fix | `overflow: clip` on `.visually-hidden`, fixed live region | F-VIS-17 | T-VIS-072..074 |
| K-9e.3.3 | feat | Compact Home steps under 40rem | F-VIS-18 | T-VIS-075, 076 |

- [x] K-9e.3.1
- [x] K-9e.3.2
- [x] K-9e.3.3

## Batch 9e.4: Close-out      Services touched: docs, scripts

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9e.4.1 | chore | Bundle budget if it moves (D-114) | NF-VIS-12 | T-VIS-062 |
| K-9e.4.2 | docs | D-113, UIUX.md, PROGRESS.md, SPEC.md completion list, T-VIS-077 | NF-VIS-12 | T-VIS-077 |

- [x] K-9e.4.1
- [x] K-9e.4.2
