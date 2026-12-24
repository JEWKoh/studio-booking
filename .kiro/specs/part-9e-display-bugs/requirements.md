# Part 9e: Display bugs on a phone, requirements

Format: FRAMEWORK.md section 2.1. Contracts, numbers and rules are in SPEC.md and are not repeated. Scenarios are in `features/visual.feature` (tag `@part9e`), tests in design.md (T-VIS-070 to T-VIS-076), tasks in tasks.md. This file holds 3 functional and 1 non-functional requirement. Part 9e changes look only: no behaviour, API, backend, limit, seed number, booking rule or message changes, and the wording rule of Part 9 (no demo wording on the site) stays.

Status: the owner saw three bugs on a real iPhone (390 px, portrait, Safari) on the live site and reproduced them in Chrome at 390 px. The sandbox has no browser: the CSS and markup below are tested by reading them, and the visual result is unverified until the owner's screenshots.

## Measured by the owner (the reason for this Part)

- The heading "Price breakdown" is drawn one letter per line. The `<caption>` has `display: table-caption` and is 14 px wide inside a table whose display is `block`.
- Review page at 390 px: the footer ends at 2058 px and `document.documentElement.scrollHeight` is 2085 px (27 px of empty page below the footer). Hiding the live region div in `app.ts` brings it back to 2058.
- Home, "How booking works": each step card is about 160 px high (circle, icon and text in three rows), and three cards fill two screens.

### F-VIS-16: The price table keeps its caption when it becomes blocks   (Part 9e)

- R1. WHILE the window is 40rem wide or narrower THE system SHALL give `.price-table caption` `display: block` and `inline-size: 100%` in the same media query that makes the table a block (T-VIS-070).
- R2. THE system SHALL keep the `<caption>`, the `th` and `td` cells, and give the table, its row groups, rows, header cells and cells explicit ARIA roles (`table`, `rowgroup`, `row`, `columnheader`, `cell`), so a screen reader that drops table semantics for `display: block` still reads a table (T-VIS-071).
- R3. THE system SHALL have one table only (`app-quote-table`, used on class details, review, confirmation and Manage); every `.price-table` rule is checked and no other table or session list is made a block under 40rem (T-VIS-071).

Out of scope: the price values and the table on a wide screen.

### F-VIS-17: A visually hidden element never makes the page taller   (Part 9e)

- R1. THE system SHALL give `.visually-hidden` `position: absolute`, a 1px size, `margin: -1px`, `overflow: clip`, `clip-path: inset(50%)` and `white-space: nowrap`, and no `overflow: hidden` (T-VIS-072, T-A11Y-008 holds).
- R2. THE system SHALL give the live region of `app.ts` the extra class `live-region` with `position: fixed` and an offset of 0 at the start corner, so it is outside the scroll area (T-VIS-073).
- R3. THE system SHALL have no page (Home, Classes, class details, `/book/time`, details, review, confirmation, Manage, About, 404, Privacy, Accessibility) whose scroll height is larger than its footer bottom; this is checked by the owner's screenshots (T-VIS-074 reads the rules only).

Out of scope: a new e2e test (the e2e files are not changed in this Part).

### F-VIS-18: Compact Home steps under 640 px   (Part 9e)

- R1. WHILE the window is narrower than 40rem THE system SHALL show each Home step as one row: the number circle at the start, the icon beside it, the text at the end, at most 88 px high (T-VIS-075).
- R2. WHEN the window is 40rem wide or wider THE system SHALL keep the present card layout (T-VIS-075).
- R3. THE system SHALL keep the ordered list (`ol[role="list"]`), the three `li.home-step`, the heading order and the three texts, and the same sage band and colours (T-VIS-076).

Out of scope: the other Home sections.

### NF-VIS-12: Part 9e changes look only and says it was not seen   (Part 9e)

- R1. THE system SHALL change no behaviour, API, backend, limit, seed, e2e file, workflow file or `layout-shift-budget.json`, add no dependency, font, raster image or external request, and stay under the bundle cap of 351953 bytes (T-VIS-062 holds).
- R2. THE documents of Part 9e SHALL say that no browser ran and that the result is unverified until the owner's screenshots (T-VIS-077).
