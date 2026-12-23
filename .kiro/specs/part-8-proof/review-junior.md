# Junior-style review of the documents and code (end of Part 8)

Batch 8.5, task K-8.5.2, requirement NF-PRC-02. Done by the same session that built Part 8, by hand, reading as a newcomer who has only the README and follows its links. It is not a review by a smaller model in a new session (SPEC.md section 12 asks for that), so the owner may still run one. What was read: README.md, docs/UX-CASE-STUDY.md, the links of the README, scripts/run-local.sh header, the first rows of docs/SECURITY.md section 1a and docs/ACCESSIBILITY.md. Not run: scripts/run-local.sh, Playwright, a browser, any GitHub workflow. All links of README.md and docs/UX-CASE-STUDY.md point to files that exist (checked by a loop in the shell).

- Required: the README gave no way to run or check anything: no Python or Node version, no command; a newcomer had to open scripts/run-local.sh to learn them. Fixed in K-8.5.2 by a "Run it" section (README.md:15).
- Required: the case study cited WCAG 2.4.13 for focus appearance, a criterion that is level AAA and is not in docs/ACCESSIBILITY.md; a reader who follows the claim finds nothing. Fixed in K-8.5.2, the line now names 2.4.11 Focus Not Obscured (docs/UX-CASE-STUDY.md:60).
- Optional: the cells of the trust-boundary table are very long, so a newcomer cannot read one row on a screen without scrolling sideways; a short summary column or one sub-table per boundary would help (docs/SECURITY.md:22).
- Optional: README says "Parts 1 to 8 are built on branches" but does not say which are merged; the owner knows, a newcomer does not (README.md:5).
- Nit: the terms "Part", "batch" and "K-8.4.2" appear in the README and PROGRESS.md before any line explains them; SPEC.md section 2 does (README.md:5).
