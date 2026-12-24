# Part 9f: Sticky footer, tasks

Format: FRAMEWORK.md section 2.4. Branch `part-9e-display-bugs` (pull request #21); Part 9f is added to it as new commits. Tests before code, one service per commit, commit `<type>(<scope>): <summary> [K-9f.n.m]`. The visual result is unverified until the owner's check: no browser ran.

Existing tests changed on purpose: none expected.

## Batch 9f.1: Specification      Services touched: docs

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9f.1.1 | docs | SPEC.md 4.14, requirement index, requirements, design, tasks, features/visual.feature | F-VIS-19, NF-VIS-13 | - |

- [x] K-9f.1.1

## Batch 9f.2: Tests      Services touched: frontend, scripts

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9f.2.1 | test | Failing tests for the flex column, the main and footer growth, the unchanged rules, the print reset | F-VIS-19 | T-VIS-078..081 |

- [x] K-9f.2.1

## Batch 9f.3: Fix      Services touched: frontend

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9f.3.1 | fix | `app-root` flex column with `100vh` then `100svh`, `main` grows, print reset | F-VIS-19 | T-VIS-078..081 |

- [x] K-9f.3.1

## Batch 9f.4: Close-out      Services touched: docs, scripts

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9f.4.1 | chore | Bundle budget if it moves | NF-VIS-13 | T-VIS-062 |
| K-9f.4.2 | docs | D-115, UIUX.md, PROGRESS.md, SPEC.md completion list, T-VIS-082 | NF-VIS-13 | T-VIS-082 |

- [x] K-9f.4.1
- [x] K-9f.4.2
