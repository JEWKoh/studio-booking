# Part 9g: Failures of the end-to-end run, tasks

Format: FRAMEWORK.md section 2.4. Branch `part-9g-e2e-failures`. Tests before code, one service per commit, commit `<type>(<scope>): <summary> [K-9g.n.m]`. The visual result is unverified until the owner's run: no browser ran.

Existing tests changed on purpose: T-VIS-066, T-VIS-072, T-VIS-074 (`contain: paint` replaces `overflow: clip`, same protection by another property) and T-VIS-068 (the summary toggle may wrap, F-VIS-OVF-2). The reason is in the commit message.

## Batch 9g.1: Specification      Services touched: docs

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9g.1.1 | docs | SPEC.md 4.15, requirement index, requirements, design, tasks, features/visual.feature, UIUX.md | F-VIS-OVF-1, F-VIS-OVF-2 | - |

- [x] K-9g.1.1

## Batch 9g.2: Tests      Services touched: frontend, scripts

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9g.2.1 | test | Failing tests for `contain: paint`, the wrapping summary toggle, the nowrap audit; changed tests; the T-PROOF-007 message | F-VIS-OVF-1, F-VIS-OVF-2 | T-VIS-083..086 |

- [x] K-9g.2.1

## Batch 9g.3: Fix      Services touched: frontend

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9g.3.1 | fix | `contain: paint` on the three hidden-text rules, wrapping summary toggle and the rows of the audit | F-VIS-OVF-1, F-VIS-OVF-2 | T-VIS-083..085 |

- [x] K-9g.3.1

## Batch 9g.4: Close-out      Services touched: docs, scripts

| Task | Commit type | Description | F-IDs | T-IDs |
|---|---|---|---|---|
| K-9g.4.1 | chore | Bundle budget if it moves | F-VIS-OVF-2 | T-VIS-062 |
| K-9g.4.2 | docs | Decision, UIUX.md, PROGRESS.md, SPEC.md completion list | F-VIS-OVF-2 | - |

- [x] K-9g.4.1
- [x] K-9g.4.2
