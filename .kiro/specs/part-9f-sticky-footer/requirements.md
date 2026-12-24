# Part 9f: Sticky footer, requirements

Format: FRAMEWORK.md section 2.1. Contracts, numbers and rules are in SPEC.md and are not repeated. Scenarios are in `features/visual.feature` (tag `@part9f`), tests in design.md (T-VIS-078 to T-VIS-082), tasks in tasks.md. This file holds 1 functional and 1 non-functional requirement. Part 9f changes look only: no behaviour, API, backend, limit, seed number, booking rule or message changes, and the wording rule of Part 9 (no demo wording on the site) stays.

Status: the owner measured the bug in Chrome at 768 x 844. The sandbox has no browser: the CSS is tested by reading it, and the visual result is unverified until the owner's check.

## Measured by the owner (the reason for this Part)

- `/about` at 768 x 844: `document.documentElement.scrollHeight` is 844 and the footer bottom is 730, so 114 px of cream page is drawn below the footer.
- `/nope` (404) at 768 x 844: the footer bottom is 627, so the footer sits in the middle of the screen.
- Cause: `app-root` is `display: inline` (the default of an unknown element) and nothing makes the page one viewport high, so a short page ends where its content ends.

### F-VIS-19: A short page fills the screen and the footer sits at the bottom   (Part 9f)

- R1. THE system SHALL make `app-root` `display: flex` with `flex-direction: column` and `min-block-size: 100vh`, followed by `min-block-size: 100svh` (the first line is the fallback for a browser without `svh`) (T-VIS-078).
- R2. THE system SHALL give `main` `flex: 1 0 auto` and `.site-footer` `flex: none`, so `main` takes the free height and the footer touches the bottom edge on About, 404, Privacy, Accessibility, Manage and the confirmation (T-VIS-079).
- R3. THE system SHALL keep the rule `main > app-home-page, main > app-classes-page, main > app-class-details-page, main > app-time-page { min-block-size: 100svh }` as it is (D-99), keep `.live-region` `position: fixed`, and keep the header sticky (T-VIS-080).
- R4. THE system SHALL keep the fixed bars (`.book-bar`, `.continue-row`), `scroll-padding`, the skip link, the focus order and the 24 px and 44 px targets, add no horizontal scroll from 320 to 768 px, and add no layout shift: the footer is `display: none` while `.is-pending`, and `main` grows to fill the screen (T-VIS-080).
- R5. WHILE printing THE system SHALL reset `app-root` to `display: block` and `min-block-size: 0`, so print gains no blank page; forced colours and reduced motion are unchanged (T-VIS-081).
- R6. WHEN the page is longer than the screen THE system SHALL end the page at the footer bottom (the footer bottom equals `scrollHeight`); this is checked by the owner (T-VIS-078 to T-VIS-081 read the rules only).

Out of scope: any change to the footer content, the header, the pages or the e2e files.

### NF-VIS-13: Part 9f changes look only and says it was not seen   (Part 9f)

- R1. THE system SHALL change no behaviour, API, backend, limit, seed, e2e file, workflow file or `layout-shift-budget.json`, add no dependency, font, raster image or external request, and stay under the bundle cap of 351953 bytes (T-VIS-062 holds).
- R2. THE documents of Part 9f SHALL say that no browser ran and that the result is unverified until the owner's check (T-VIS-082).
