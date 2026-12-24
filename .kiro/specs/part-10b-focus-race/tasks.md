# Part 10b: The focus race after a navigation, tasks

Format: FRAMEWORK.md section 2.4. Branch `part-10b-focus-race` (from main after pull request #23). Tests before code, one service per commit, commit `<type>(<scope>): <summary> [K-10b.n.m]`. No browser ran: the result is unverified until the owner's e2e run.

## Batch 10b.1: Specification      Services touched: docs

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-10b.1.1 | docs | SPEC.md 4.17, requirement index, requirements, design, tasks, features/shell.feature, D-120 | F-SHELL-06 | - |

- [x] K-10b.1.1

## Batch 10b.2: Tests      Services touched: frontend, scripts

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-10b.2.1 | test | Failing tests for the announcer, `focusIsFree` and the manage and error pages | F-SHELL-06 | T-SHELL-015..023 |
| K-10b.2.2 | test | Failing tests for the focus note in the e2e message | F-PROOF-01 | T-PROOF-035, T-PROOF-036 |

- [x] K-10b.2.1
- [x] K-10b.2.2

## Batch 10b.3: Fix      Services touched: frontend, scripts

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-10b.3.1 | fix | `core/focus.ts`, the announcer, the manage page and the error page | F-SHELL-06 | T-SHELL-015..023 |
| K-10b.3.2 | test | `focusNote`, `withFocus` and `checkTyped` read the focus | F-PROOF-01 | T-PROOF-035, T-PROOF-036 |

- [x] K-10b.3.1
- [x] K-10b.3.2

## Batch 10b.4: Close-out      Services touched: docs

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-10b.4.1 | docs | Bundle numbers in D-120 (budget only if it moves), SPEC.md completion list, PROGRESS.md | F-SHELL-06 | - |

- [x] K-10b.4.1
