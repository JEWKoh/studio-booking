# Limitations

Each item names where it comes from. Nothing here is hidden elsewhere.

## What this is

- This is a demo. The studio, "Kiln and Clay Studio", is made up. No payment is taken and none will be added. All data is fake: classes, sessions, bookings, discount codes and exchange rates (SAMPLE RATES). Source: [README.md](../README.md), [SPEC.md](../SPEC.md).
- The Django backend is not hosted anywhere. GitHub Pages serves static files only. Source: `.github/workflows/pages.yml`.
- The Pages site is the demo build (`DemoBookingApi`, which keeps bookings in your browser). It is less protected than the real build and cannot show the server's limits: throttles, concurrency and the Content-Security-Policy header. Source: [DECISIONS.md](../DECISIONS.md) D-118, [docs/SECURITY.md](SECURITY.md).
- The Pages data has a fixed clock and a fixed cutoff, `PAGES_CUTOFF_DAY` 2026-12-28 (D-118). The site always starts at 31 December 2026 and does not move on with the real date. A session at or before that clock is closed. If "its own rules" should mean the real clock, the Pages data would go stale; this is an open question for the owner (PROGRESS.md).
- The site address is `https://jewkoh.github.io/studio-booking/`. Source, GitHub API read on 2026-12-24: `repos/JEWKoh/studio-booking/pages` reports `build_type` workflow and `https_enforced` true, and the run record of `pages.yml` (run 51605853650, `gh api repos/JEWKoh/studio-booking/actions/runs/51605853650`) says completed, success, on `a3f96e6`. The site itself was not opened by the author of these documents.

## What the proof does not cover

- The hostile input corpus was sampled on nine of the 19 sinks, because the throttle limits of SPEC.md 5.4 are kept and not raised (D-79). `price-code` ran 16 of 75 entries; `review-name`, `confirmation-name`, `manage-name`, `ics-content` and `admin-booking-list` ran 13 of 54; `review-email`, `confirmation-email` and `manage-email-shown` ran 3 of 3. The first entry of each category ran, and no category was dropped. Source: `corpus.modes` in [proof-report.json](proof/proof-report.json).
- Lighthouse was not run. It needs a package that DECISIONS.md does not record (D-72). No score is claimed.
- Chromium only. No Firefox, no WebKit.
- No usability test with real people and no screen reader test. The accessibility target is WCAG 2.2 AA, with no conformance claim. Automated axe checks at 320, 768 and 1280 px in both themes passed in the proof run, and automated checks do not prove conformance. Source: [docs/UX-CASE-STUDY.md](UX-CASE-STUDY.md), [docs/ACCESSIBILITY.md](ACCESSIBILITY.md).
- The proof is one run (51606230117, commit `a3f96e6`). Later commits are not covered until `e2e.yml` is run again. `ci.yml` (build, test, audit, secret-scan) runs on pull requests, and `e2e.yml` runs only by hand (`workflow_dispatch`).
- Branch protection: the repository ruleset `protect-main` is active on the default branch. It requires the checks `test`, `audit`, `secret-scan` and `build`, with the branch up to date, and a pull request with no required approvals. It blocks deletion and non-fast-forward pushes. Source, GitHub API read on 2026-12-24: `repos/JEWKoh/studio-booking/rulesets/30233710` (enforcement active, target the default branch; rules `required_status_checks` with the four checks and the strict policy, `pull_request` with `required_approving_review_count` 0, `deletion`, `non_fast_forward`). It does not require `e2e.yml`.

## Layout shift budget

- The budget of the Classes page in `frontend/e2e/layout-shift-budget.json` is 0.17473197559780546. It was set from the first run in Actions (51510693939), the budget is above the 0.1 that web.dev calls good, and it comes from one measurement on one run. T-PERF-004 compares later runs with it, so a noisier run could fail it. Run 51606230117 measured 0 for `/classes`, so the budget has not been lowered. The file is not changed here. Source: [PROOF.md](PROOF.md).

## Not verified

These items come from the open problems of PROGRESS.md and are still true.

- 320 px wrapping and clipping of every page was not checked by a test. Screenshots at 320 px exist ([PROOF.md](PROOF.md)), but no check reads them.
- The month calendar cell is about 38 px wide at 320 px (44 px high). Recorded in D-117, not changed.
- The header height (4rem) and the 64rem menu break are computed, not measured (D-106).
- The Part 10 day list shows the sessions of one day only, with placeholders (one row for a class, six groups for All classes); a day with more rows than the placeholder pushes the rest down.
- Focus moves that answer the visitor's own key or click (menu, calendar keys, dialog, error summary) have no guard (noticed, not changed, PROGRESS.md).
- Text that still says sample or fictional in the API `label`, `SAMPLE_LABEL` (`quote.py`), the backend e-mail text, the seed `description` and the discount codes such as SAMPLE10. None is visible on a page.
- Older review notes marked Optional stay open. The list is in PROGRESS.md under Open problems.
