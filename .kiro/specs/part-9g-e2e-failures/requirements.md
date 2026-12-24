# Part 9g: Failures of the end-to-end run, requirements

Format: FRAMEWORK.md section 2.1. Contracts, numbers and rules are in SPEC.md and are not repeated. Scenarios are in `features/visual.feature` (tag `@part9g`), tests in design.md (T-VIS-083 to T-VIS-086), tasks in tasks.md. This file holds the follow-up of F-VIS-OVF-1 and the requirement F-VIS-OVF-2. Part 9g changes look only: no behaviour, API, backend, limit, seed number, booking rule or message changes, and the wording rule of Part 9 (no demo wording on the site) stays.

Status: the owner's end-to-end run failed two tests. The sandbox has no browser: the CSS is tested by reading it, and the visual result is unverified until the owner's next run.

## Reported by the end-to-end run (the reason for this Part)

- T-PROOF-008: `div.visually-hidden.live-region` overflows its container. `overflow: clip` (D-112, D-113) is a clipped overflow, and its `scrollWidth` is larger than its `clientWidth`.
- T-PROOF-007 at 320 px with text spacing: the chevron (`app-icon`) of the summary toggle has its right edge at 345 px, the viewport is 320 px.

### F-VIS-OVF-1 (follow-up): A hidden-text box never widens the page   (Part 9d, Part 9g)

- R1. THE system SHALL give `.visually-hidden`, `.step-state` and the narrow `.step-label` (under 39.99rem) `contain: paint` and no `overflow` declaration of any kind, so the computed overflow is `visible` and no clipped overflow is reported (T-VIS-083).
- R2. THE system SHALL keep `clip-path: inset(50%)`, the size of 1px, `white-space: nowrap` and `position: absolute` on these rules, and `.live-region` `position: fixed` (T-VIS-083, T-VIS-066, T-VIS-072, T-VIS-073).

### F-VIS-OVF-2: Nothing is beyond the right edge at 320 px with text spacing   (Part 9g)

- R1. WHEN the viewport is 320 px wide and the text spacing of WCAG 1.4.12 is applied, THE system SHALL show every page with no element whose right edge is beyond the viewport and with `scrollWidth` at most `clientWidth` (T-PROOF-007, checked by the owner's run).
- R2. THE rows SHALL wrap instead of overflowing: the children of `.summary-toggle` have `min-inline-size: 0` and may wrap, the toggle has no fixed `block-size` and no `max-block-size`, `min-block-size` is 48px, and the chevron has `flex: none` and stays inside the box (T-VIS-084).
- R3. THE rows of the stepper, the header, the Filters toggle, the continue row and the copy button SHALL not keep a `nowrap` child that cannot shrink or wrap (T-VIS-085).
- R4. THE failure message of T-PROOF-007 SHALL list the first five elements whose right edge is beyond `clientWidth`, and the limit `toBeLessThanOrEqual(wide.clientWidth + 1)` stays (T-VIS-086).

Out of scope: any change to pages, copy, routes, the e2e limit or `layout-shift-budget.json`.
