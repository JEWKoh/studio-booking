# Part 9: UI and UX refinement, requirements

Format: FRAMEWORK.md section 2.1. One F-ID or NF-ID per requirement, one observable behaviour per line, every line testable. Contracts, error codes, numbers and rules are defined once in SPEC.md and are referred to here, not repeated. Scenarios are in `features/` (new file `features/ux.feature`), tests in the design.md T table (T-UX-nnn), tasks in tasks.md. This file holds 8 functional and 7 non-functional requirements (15). Part 9 changes look, layout and visitor-visible copy only: no behaviour, API, backend, limit or seed number changes. The only data text that changes is the `cancellation_policy` wording (D-86).

Status: written in batch 9.2 (K-9.2.2). Visual effects and layout shift are unverified until the next e2e run on GitHub.

## Requirement texts of earlier Parts changed on purpose (D-85)

The owner states the demo status in the README only. These lines demanded a demo notice and were changed in the same commit as the Part 9 documents:

- F-SHELL-01 (part-1-platform/requirements.md R1, R2): the banner and the demo-mode strip are removed; the header, navigation, theme control, main landmark and footer help and contact stay. New title: "App shell: header, navigation, footer help and contact, landmarks".
- F-PAGE-01 (part-2-catalog/requirements.md R1): "the demo notice" is removed from Home.
- F-PAGE-02 (part-2-catalog/requirements.md R1): About describes the studio and no longer says it is fictional or a demo project; it still shows no address, phone or staff.
- F-DEMO-01 (part-2-catalog/requirements.md title and R2): the Pages build shows no demo-mode banner; R2 now says the storage line of F-UX-08. R1 and R3 (README says it is the demo build) are unchanged. New title: "Demo build on GitHub Pages".
- SPEC.md line 19, section 3, 5.6, 4.1 row 1 and section 12 and UIUX.md sections 3, 4.7, 4.9, 5 and 8: wording changed to match; section 12 keeps the statement that the project is a demo because it is about the repository.
- Not changed: F-PRICE-06 R2 (the API still says the rates are estimates and keeps `label` and `is_sample`), F-PRICE-08 R1, F-BOOK-09 R1 (no payment notice), F-PAGE-03, F-PAGE-04 (only the key purpose wording, F-UX-08 R4).

### F-UX-01: Shell: header and footer of a finished studio site   (Part 9)

- R1. WHEN any page is shown THE system SHALL show no strip, banner, badge or notice about demo status above, inside or below the header (T-UX-016).
- R2. WHEN any page is shown THE system SHALL show in the header the brand "Kiln and Clay Studio" as a link to Home, the navigation labelled "Main" with Home, Classes, Book a class, Manage a booking and About, the theme control, and SHALL style "Book a class" as the one primary action of the header (T-UX-017).
- R3. WHEN any page is shown THE system SHALL show in the footer, in the same place on every page, the links About, Accessibility, Privacy and Manage a booking and the existing line "Need help? Email hello@example.com" (the contact line is kept as the pages hold it) (T-UX-018).
- R4. WHILE the header is sticky THE system SHALL set `--sticky-header-h` from the real header height tokens so that a focused element is never covered, and SHALL NOT keep the old 7rem value sized for the two strips (T-UX-019).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-UX-02: Home as a landing page   (Part 9)

- R1. WHEN Home is shown THE system SHALL show one h1 with the studio name, one sentence about the studio, and one primary link "Book a class" in the first section, and SHALL keep the link "Browse classes" in the classes section (T-UX-020).
- R2. WHEN Home is shown THE system SHALL show a section "How booking works" with three ordered steps (choose a time, enter your details, review and confirm) (T-UX-021).
- R3. WHEN Home is shown THE system SHALL show the six classes from the catalogue as class cards, each with one link to the class and a short about section of at most 60 words (T-UX-022).
- R4. WHEN Home is shown THE system SHALL show no testimonial, rating, review, press logo, award, staff name or photo, street address, phone number or social account, and SHALL use only own CSS or inline SVG shapes, with no external image (T-UX-023, T-UX-024).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-UX-03: Class card with one primary action   (Part 9)

- R1. WHEN the Classes list shows a class THE system SHALL show the card parts in this order: picture, title, summary, three facts, next session, one "Book" link styled as the primary action, and every card of a row SHALL have the same height with the action at the foot (T-UX-025).
- R2. WHEN a card is hovered or pressed THE system SHALL react only on devices with hover and only with the motion rule of NF-UX-03 (T-UX-026).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-UX-04: Loading skeleton reserves the card size   (Part 9)

- R1. WHEN the Classes list is loading THE system SHALL show a result-count placeholder and as many skeleton cards as a normal result page shows (the page size of the list), each with the same parts, the same picture aspect ratio and the same number of text lines as a real card at every width (T-UX-027, T-UX-028, T-UX-029).
- R2. WHEN the data arrives THE system SHALL replace the skeleton in place, SHALL NOT hide, fade or delay content to mask a shift, and SHALL keep `aria-busy` true only while loading (T-UX-030).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-UX-05: Class details and booking steps 1 to 3 laid out for the task   (Part 9)

- R1. WHEN Class details is shown THE system SHALL cap the picture to a fixed width, put the Book action in the head block with the title and show the facts as a list (T-UX-031).
- R2. WHEN step 1, 2 or 3 is shown THE system SHALL keep its fields, buttons, errors and order of content, and SHALL set field border width and height from tokens so that focus and error states do not move a field (T-UX-032).
- R3. WHEN step 3 is shown THE system SHALL show exactly one primary button, "Confirm booking", and SHALL restack the price table at 320 CSS px without horizontal scroll (T-UX-033).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-UX-06: Confirmation and Manage presentation   (Part 9)

- R1. WHEN step 4 is shown THE system SHALL show the booking reference in its own framed block, the remaining details in plain lines and the existing buttons (calendar file, print, Manage this booking) (T-UX-034).
- R2. WHEN Manage shows a booking, the cancel dialog or a toast THE system SHALL use the shared tokens and the motion rule of NF-UX-03 and SHALL keep the behaviour, focus handling and text meaning unchanged (T-UX-035).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-UX-07: Visitor-visible copy without demo wording   (Part 9)

- R1. WHEN any route title, meta description, page text, button, empty state, toast, error text or .ics file text is produced THE system SHALL NOT contain the word demo or the words fictional, made up, SAMPLE RATES, fake, not real or test data as a disclaimer (T-UX-006 to T-UX-012).
- R2. WHEN the class details page shows `cancellation_policy` THE system SHALL show "Cancel in the app up to the session start. No payment is taken." for every class, and the text SHALL be the same in contracts/seed.json, the generated demo seed and contracts/classes.detail.response.json, with no other field changed (T-UX-011).
- R3. WHEN About is shown THE system SHALL describe the studio and its six classes, give the contact line that the page already holds, and show no street address, phone number, staff name or photo (T-UX-008).
- R4. WHEN SPEC.md, UIUX.md and the files of features/ are read THE system SHALL demand no demo banner, demo notice, SAMPLE RATES label or fictional disclaimer on a page (T-UX-015).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-UX-08: Truthful lines about payment, rates and storage   (Part 9)

- R1. WHEN the price area, review page or confirmation page shows a price THE system SHALL say "No payment is taken" and SHALL NOT say that the visitor pays at the studio or that payment is due anywhere (T-UX-013).
- R2. WHEN a converted estimate is shown THE system SHALL say that rates are set by the studio, are for guidance only and that the studio charges SGD, from the `is_sample` and `rate_is_sample` flags, and SHALL NOT print the API `label` or the words SAMPLE RATES (T-UX-012).
- R3. WHEN the site runs without the booking server (the Pages build) THE system SHALL say on the confirmation page and on the Privacy page, in plain words, that bookings made in this browser are kept in this browser, and WHEN the site runs with the server THE system SHALL NOT show that line on the confirmation page (T-UX-013, T-UX-014).
- R4. WHEN the Privacy page lists the browser storage keys THE system SHALL still list exactly the keys of SPEC.md 5.10, including `kc.demo.v1` printed verbatim (the name is stored data and is not renamed, D-87), and SHALL describe its purpose as "the bookings made in this browser when the site runs without the booking server" (T-UX-014).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-UX-01: No visitor-visible demo word (script check)   (Part 9)

- R1. WHEN `node scripts/check-no-demo-text.mjs` runs on frontend/src, frontend/public, frontend/public-demo, the index files and the generated seo files THE system SHALL fail and name file and line for every visitor-visible string that contains demo (case-insensitive) outside the documented allow list (T-UX-001, T-UX-002).
- R2. WHEN a hit is a code identifier (for example DemoBookingApi, DEMO_MODE), a file name, an import path or a comment THE check SHALL NOT report it (T-UX-003).
- R3. WHEN the string is the storage key name `kc.demo.v1` THE check SHALL accept it by name only, with the reason written in the allow list, and SHALL fail on any other string that contains demo (T-UX-004, T-UX-005).
- R4. WHEN ci.yml runs the script tests THE check and its test SHALL be part of `node --test "scripts/*.test.mjs"`; ci.yml is not edited in Part 9 (the real-tree test T-UX-006 runs the check) (T-UX-006).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-UX-02: Skeleton and layout reservation   (Part 9)

- R1. WHEN the Classes page loads THE system SHALL reserve the card geometry before data arrives as in F-UX-04, and the layout-shift budget of the Classes page SHALL stay as the file holds it (0.1747); the effect is unverified until the next e2e run on GitHub and no number is claimed before then (T-UX-027 to T-UX-030, T-PERF-004 unchanged).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-UX-03: Motion rules   (Part 9)

- R1. WHEN any transition or animation is defined THE system SHALL use only `--dur-fast` or `--dur-base` and `--ease`, SHALL animate only `transform`, `opacity` and colour properties, SHALL NOT use `transition: all`, and SHALL NOT change width, height, margin, padding or position (T-UX-036, T-UX-037).
- R2. WHEN the visitor has `prefers-reduced-motion: reduce` THE system SHALL run no transform animation and no looping animation, and SHALL keep every duration at the existing reduced value (T-UX-038).
- R3. WHEN a hover effect is defined THE system SHALL set it inside `@media (hover: hover)` only, and the loading pulse SHALL last at least 1 s per cycle and stop under reduced motion (T-UX-039).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-UX-04: Bundle stays within 5 percent   (Part 9)

- R1. WHEN `node scripts/bundle-size.mjs` runs on the built app THE system SHALL stay at or below 325130 bytes of initialTotalBytes (5 percent over 309648), and WHEN the budget file is raised THE raise SHALL be below that limit and SHALL be recorded as a D-nn with the bytes before and after (T-UX-040).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-UX-05: Contrast unchanged   (Part 9)

- R1. WHEN `node scripts/check-contrast.mjs frontend/src/styles/tokens.css` runs THE system SHALL pass every pair in both themes, WHEN a colour token is added THE token SHALL be in tokens.css and in UIUX.md 2.1 and SHALL pass the same script, and no existing pair threshold SHALL be loosened (T-UX-041).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-UX-06: Reflow, zoom, target size and focus unchanged   (Part 9)

- R1. WHEN any page is shown at 320 CSS px, at 200 percent and at 400 percent zoom, with WCAG 1.4.12 text spacing, and in forced colours THE system SHALL keep the result of NF-A11Y-05, NF-A11Y-06 and F-PROOF-03, F-PROOF-04: no horizontal scroll, no clipped content, targets of at least 24 CSS px (project rule 44 px), focus ring visible and not covered by the header. The e2e specs are not edited; the check in Part 9 is a static test of the stylesheet rules and the run on GitHub (T-UX-042, T-UX-043).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-UX-07: Documents and attribution stay true   (Part 9)

- R1. WHEN docs/UX-REFINEMENT.md is read THE system SHALL have at most 120 lines, at most 12 findings, no em dash, the statement that the visual effect and the layout shift are unverified until the next e2e run, and one sentence that the four skills were read from a directory outside the repository and are guidance only (T-UX-044).
- R2. WHEN docs/UX-CASE-STUDY.md is read THE system SHALL carry the attribution line naming the four skills and their URLs, MIT licence, read at build time and not included in the repository, and each new decision SHALL name a test or check that exists (T-UX-045).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

## Tests (final)

The T-IDs of design.md section 7, each with the test file that holds it. Written in batches 9.3 to 9.8; no Playwright test is added or edited. Check: `node scripts/check-test-names.mjs`.

| T-ID | Requirement | Test file |
|---|---|---|
| T-UX-001 | NF-UX-01 | scripts/check-no-demo-text.test.mjs |
| T-UX-002 | NF-UX-01 | scripts/check-no-demo-text.test.mjs |
| T-UX-003 | NF-UX-01 | scripts/check-no-demo-text.test.mjs |
| T-UX-004 | NF-UX-01 | scripts/check-no-demo-text.test.mjs |
| T-UX-005 | NF-UX-01 | scripts/check-no-demo-text.test.mjs |
| T-UX-006 | NF-UX-01 | scripts/check-no-demo-text.test.mjs |
| T-UX-007 | F-UX-07 | frontend/src/app/pages/static-pages.spec.ts |
| T-UX-008 | F-UX-07 | frontend/src/app/pages/static-pages.spec.ts |
| T-UX-009 | F-UX-07 | frontend/src/app/pages/static-pages.spec.ts |
| T-UX-010 | F-UX-07 | frontend/src/app/features/booking/ics.spec.ts |
| T-UX-011 | F-UX-07 | scripts/check-no-demo-text.test.mjs |
| T-UX-012 | F-UX-08 | frontend/src/app/features/booking/quote-table.spec.ts |
| T-UX-013 | F-UX-08 | frontend/src/app/features/booking/confirmation-page.spec.ts, frontend/src/app/pages/static-pages.spec.ts |
| T-UX-014 | F-UX-08 | frontend/src/app/pages/static-pages.spec.ts |
| T-UX-015 | F-UX-07 | scripts/ux-close-out.test.mjs |
| T-UX-016 | F-UX-01 | frontend/src/app/shell.spec.ts |
| T-UX-017 | F-UX-01 | frontend/src/app/shell.spec.ts |
| T-UX-018 | F-UX-01 | frontend/src/app/shell.spec.ts |
| T-UX-019 | F-UX-01 | frontend/src/app/a11y.spec.ts |
| T-UX-020 | F-UX-02 | frontend/src/app/pages/home-page.spec.ts |
| T-UX-021 | F-UX-02 | frontend/src/app/pages/home-page.spec.ts |
| T-UX-022 | F-UX-02 | frontend/src/app/pages/home-page.spec.ts |
| T-UX-023 | F-UX-02 | frontend/src/app/pages/home-page.spec.ts |
| T-UX-024 | F-UX-02 | frontend/src/app/pages/home-page.spec.ts |
| T-UX-025 | F-UX-03 | frontend/src/app/features/classes/class-card-skeleton.spec.ts |
| T-UX-026 | F-UX-03 | scripts/ux-close-out.test.mjs |
| T-UX-027 | F-UX-04 | frontend/src/app/features/classes/class-card-skeleton.spec.ts |
| T-UX-028 | F-UX-04 | frontend/src/app/features/classes/class-card-skeleton.spec.ts |
| T-UX-029 | F-UX-04 | frontend/src/app/features/classes/class-card-skeleton.spec.ts |
| T-UX-030 | F-UX-04 | frontend/src/app/features/classes/class-card-skeleton.spec.ts |
| T-UX-031 | F-UX-05 | frontend/src/app/booking-layout.spec.ts |
| T-UX-032 | F-UX-05 | frontend/src/app/booking-layout.spec.ts |
| T-UX-033 | F-UX-05 | frontend/src/app/booking-layout.spec.ts |
| T-UX-034 | F-UX-06 | frontend/src/app/booking-layout.spec.ts |
| T-UX-035 | F-UX-06 | frontend/src/app/booking-layout.spec.ts |
| T-UX-036 | NF-UX-03 | frontend/src/app/motion.spec.ts |
| T-UX-037 | NF-UX-03 | frontend/src/app/motion.spec.ts |
| T-UX-038 | NF-UX-03 | frontend/src/app/motion.spec.ts |
| T-UX-039 | NF-UX-03 | frontend/src/app/motion.spec.ts |
| T-UX-040 | NF-UX-04 | scripts/ux-close-out.test.mjs |
| T-UX-041 | NF-UX-05 | scripts/ux-close-out.test.mjs |
| T-UX-042 | NF-UX-06 | frontend/src/app/booking-layout.spec.ts |
| T-UX-043 | NF-UX-06 | frontend/src/app/booking-layout.spec.ts |
| T-UX-044 | NF-UX-07 | scripts/ux-close-out.test.mjs |
| T-UX-045 | NF-UX-07 | scripts/ux-close-out.test.mjs |
