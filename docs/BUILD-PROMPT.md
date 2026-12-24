# Build prompt (paste once per Part)

Status: Parts 1 to 10b are built; the end-to-end proof ran green on main ([run 51606230117](https://github.com/JEWKoh/studio-booking/actions/runs/51606230117), 23 tests passed). The owner replaces `<N>` and `<folder>` with the next Part from PROGRESS.md and pastes the block below into a new agent session. It holds no rule of its own: the rules are SPEC.md section 8 (agent rules) and section 10 (how to work), so they are written in one place only.

Part folders: 1 `part-1-platform`, 2 `part-2-catalog`, 3 `part-3-scheduling`, 4 `part-4-pricing`, 5 `part-5-booking`, 6 `part-6-manage`, 7 `part-7-resilience`, 8 `part-8-proof`.

```
NEXT PART. Build Part <N> of the repository JEWKoh/studio-booking, folder .kiro/specs/<folder>/.

1. Read PROGRESS.md, then SPEC.md sections 8, 9 and 10 and the sections that the batches of Part <N> name in SPEC.md section 4. Read FRAMEWORK.md when a rule is unclear. Do not scan the repository.
2. If PROGRESS.md says a Part this one depends on is not merged into main, stop (SPEC.md section 8, rule 3) and write that into PROGRESS.md.
3. Work on a new branch part-<N>-<name> from an up to date main. Review and correct requirements.md, design.md and tasks.md of this Part once against SPEC.md, FRAMEWORK.md and contracts/ (SPEC.md wins a conflict; record it in DECISIONS.md). Then build every batch in order, test first, one side per commit, commit messages as in SPEC.md section 10.4.
4. From Part 2 on, the first batch (N.1) is the senior review of the previous Part, by SPEC.md section 10.7. Fix Critical and Required findings in one round; record the rest in PROGRESS.md.
5. Honesty: write only what you ran or read; write "not run" for what you did not run. Do not write "verified" without a run you saw. Say exactly what ran only in GitHub Actions.
6. At the end: run the whole suite of what the Part touched, open ONE pull request into main with a description of at most 10 lines that has one line starting "Noticed, not changed:" and one starting "Skipped:" (CI reads it from the pull_request event; ci.yml has no `edited` type, so editing the description alone does not rerun the check, the next push to the branch does), then overwrite PROGRESS.md as the last commit (25 lines or fewer, the four required lines). Never merge, never push to main, never force push.
```
