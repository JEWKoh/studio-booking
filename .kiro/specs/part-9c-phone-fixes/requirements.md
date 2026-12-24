# Part 9c: Phone fixes, requirements

Format: FRAMEWORK.md section 2.1. One F-ID or NF-ID per requirement, one observable behaviour per line, every line testable. Contracts, error codes, numbers and rules are defined once in SPEC.md and are referred to here, not repeated. Scenarios are in `features/visual.feature` (tag `@part9c`), tests in the design.md T table (T-VIS-nnn), tasks in tasks.md. This file holds 7 functional and 4 non-functional requirements (11). Part 9c changes look and layout only: no behaviour, API, backend, limit, seed number, message meaning or booking rule changes, and the wording rule of Part 9 (no demo wording on the site) stays.

Status: written in batch 9c.1 (K-9c.1.2). No browser ran when this Part was built: every width, wrapping and layout-shift statement is calculated from templates and style sheets and is unverified until the owner's screenshots and the next e2e run on GitHub.

## Measured by the owner on Part 9b (the reason for this Part)

- axe at 320, 768 and 1280 px (T-PROOF-003): `button-name` (critical) on `.menu-button` at 320 px, because the label is hidden there.
- Layout shift at 1280 px, 1 s after load (T-PERF-003 method): Home 0, Classes 0, class details 0, Manage 0, `/book/time?class=wheel-throwing-basics` 0.356 (0.424 before Part 9b).
- Phone check at 390 px and 320 px: the brand wraps to four lines, "Menu" wraps letter by letter, the stepper is about 260 px high, class details show a gap and two actions with two labels, the bar button wraps to two lines.

## Requirement texts of earlier Parts changed on purpose (D-105 to D-110)

- F-VIS-01 R1 and R2 (header): below 27rem the menu button and "Book a class" show a shorter visible text (the names stay), and below 40rem the brand shows "Kiln and Clay" (the link name stays "Kiln and Clay Studio").
- F-VIS-05 R2 (booking card): the link is "Book this class", the one label of the page; the second link in the head band is removed.
- F-VIS-06 R1 (stepper): the state word is no longer shown in brackets; it is read as text after a comma ("Choose a time, done"), and below 40rem the stepper is one compact row.
- F-VIS-03 R2 and D-100 (card): the whole card is clickable through its one link (stretched link); the card is still one tab stop.
- F-VIS-06 R4 (placeholders): the size of the session placeholders is the size of a real row.

### F-VIS-09: Every control has an accessible name, the menu button at every width   (Part 9c)

- R1. THE system SHALL give `.menu-button` the accessible name "Menu" at every width by `aria-label="Menu"`, and SHALL keep `aria-controls="site-nav"` and `aria-expanded` on it (T-VIS-046).
- R2. WHEN the window is at least 27rem wide THE system SHALL show the visible text "Menu" next to the icon; WHEN it is narrower THE system SHALL show the icon only, and the visible text SHALL be part of the accessible name (WCAG 2.5.3) (T-VIS-046).
- R3. THE system SHALL give every button that has no visible text an `aria-label` that says what it does: the theme button, the remove-filter chip buttons and any icon-only button; and the Copy reference button and the Filters button SHALL have visible text (T-VIS-047).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-VIS-10: Phone header: one row of at most 64 px, short brand, buttons that never shrink   (Part 9c)

- R1. THE system SHALL show the header row as one row without wrapping, at most 64 px (4rem) high at 320 px and 390 px (T-VIS-048).
- R2. WHILE the window is narrower than 40rem THE system SHALL show the brand as the mark and the text "Kiln and Clay" on one line (no wrap, no ellipsis); WHEN it is at least 40rem wide THE system SHALL show "Kiln and Clay Studio"; the accessible name of the brand link SHALL be "Kiln and Clay Studio" at every width (T-VIS-049).
- R3. THE system SHALL set `flex: none` and `white-space: nowrap` on the menu button, the theme button and "Book a class", with a target of at least 44 by 44 px, so none of them shrinks or wraps (T-VIS-048).
- R4. THE system SHALL fit the row in the window width at 320, 360, 390, 430 and 768 px by the calculation in design.md section 5 (T-VIS-050).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-VIS-11: Compact stepper under 40rem and "Choose a time, done"   (Part 9c)

- R1. WHILE the window is narrower than 40rem THE system SHALL show the stepper as one row at most 56 px (3.5rem) high: four numbered circles and the text "Step n of 4: label" beside them; the progress bar and the full list of labels SHALL NOT take space (T-VIS-051).
- R2. WHILE the window is at least 40rem wide THE system SHALL keep the full stepper (T-VIS-051).
- R3. THE system SHALL keep `aria-current="step"` on the current item, and a done step SHALL read "Choose a time, done" (a comma, no brackets) for assistive technology and show a check icon (hidden from assistive technology) in its circle (T-VIS-052).
- R4. THE system SHALL read the other states as "Your details, current" and "Review, not reached" in the same way, and done steps SHALL stay links to the step (T-VIS-052).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-VIS-12: Class details with one action in one label and no empty gap   (Part 9c)

- R1. WHEN class details are shown THE system SHALL show exactly one primary link to the booking flow and its label SHALL be "Book this class" everywhere on the page (T-VIS-053).
- R2. WHILE the window is narrower than 48rem THE system SHALL show that link in the bottom bar on one line (no wrap) with the price beside it, and no other primary action SHALL be visible (T-VIS-054).
- R3. THE system SHALL leave no empty gap larger than 24 px between the facts of the head band and the drawing on a phone (T-VIS-055).
- R4. WHILE the bar is shown THE system SHALL keep `scroll-padding-bottom` for it, so the bar never covers a focused field (T-VIS-054).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-VIS-13: Time page placeholders with the final height   (Part 9c)

- R1. WHILE the sessions load THE system SHALL show placeholder rows with the height, the gap and the margin of a real session row, and a placeholder for the day heading, so the list does not grow when it arrives (T-VIS-056).
- R2. WHILE the class loads THE system SHALL show the summary card at its final size (T-VIS-057).
- R3. WHILE the price loads THE system SHALL show the quote placeholder with the minimum height of the loaded quote (T-VIS-057).
- R4. THE system SHALL NOT edit `frontend/e2e/layout-shift-budget.json`. The expected layout shift of `/book/time` at 1280 px is below 0.1; the owner's next e2e run measures it (D-109).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-VIS-14: Whole class card clickable through its one link   (Part 9c)

- R1. WHEN a class card is shown THE system SHALL make the whole card clickable through its one link with the stretched-link pattern: the card is `position: relative` and the `::after` of the link covers it (T-VIS-058).
- R2. THE system SHALL keep exactly one focusable element and one tab stop in a card; the title and the drawing are not links (T-VIS-058).
- R3. THE system SHALL name the Home card link "View and book <class name>" and the Classes card link "Book <class name>" with `href` holding `class=<slug>`, as `frontend/e2e/proof.e2e.ts` needs (T-VIS-059).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-VIS-15: Phone check: no overflow, no clipped text, no wrapped button label, target sizes   (Part 9c)

- R1. THE system SHALL let every flex and grid child of a page shrink (`min-width: 0` or `minmax(0, ...)`) and wrap long words (`overflow-wrap`), so there is no horizontal scroll at 320 px (T-VIS-060).
- R2. THE system SHALL keep each short button label (Menu, Book, Continue, Filters, Apply, Retry) on one line (`white-space: nowrap`) (T-VIS-061).
- R3. THE system SHALL give primary buttons a target of at least 44 px high and every other control at least 24 px (T-VIS-061).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-VIS-08: Bundle stays under the D-103 cap   (Part 9c)

- R1. THE system SHALL keep `initialTotalBytes` at most 351953 bytes (the cap of D-103); IF a change would go over THEN the work stops and the numbers are reported (T-VIS-042).

### NF-VIS-09: Look and feel only: selectors, names, behaviour and the wording rule stay   (Part 9c)

- R1. THE system SHALL keep every selector and accessible name that `frontend/e2e/*.ts`, `text-sinks.json` and the scripts rely on, and the deviation of D-110 (the Classes card keeps "Book <title>") is recorded (T-VIS-059).
- R2. THE system SHALL NOT change routes, API calls, booking rules, limits or seed data, and `scripts/check-no-demo-text.mjs` SHALL stay green.

### NF-VIS-10: Accessibility: WCAG 2.2 AA, names, targets, contrast of new pairs   (Part 9c)

- R1. THE system SHALL add every new colour pair to `scripts/check-contrast.mjs` and keep it passing in both themes.
- R2. THE system SHALL keep a visible focus indicator that no bar covers, and SHALL keep reduced motion and forced colours rules.

### NF-VIS-11: Documents say that no browser ran   (Part 9c)

- R1. THE system SHALL say in SPEC.md, design.md, the decisions and the pull request description that widths, wrapping and layout shift are calculated and not measured, and that the owner's screenshots and the next e2e run decide.
