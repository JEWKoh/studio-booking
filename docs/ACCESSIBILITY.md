# Accessibility

Status: Parts 1 to 10b are built. The end-to-end proof ran axe at 320, 768 and 1280 px in both themes, the keyboard walk and the forced-colours walk, and passed ([run 51606230117](https://github.com/JEWKoh/studio-booking/actions/runs/51606230117), 2026-12-24, Chromium only). No screen reader test and no usability test with people has run. The target is WCAG 2.2 level AA. **No conformance claim is made.** The criteria text was read from the W3C source (S-13 in [DECISIONS.md](../DECISIONS.md), `w3c/wcag` guidelines, read 2026-12-22). Look and tokens: [UIUX.md](../UIUX.md). Requirements: NF-A11Y-01 to NF-A11Y-09, NF-DM-01 to NF-DM-09, F-PROOF-01 to F-PROOF-04 and the shell and form requirements named below.

## 1. What is tested and what is not

Four automated checks are defined. The first three ran in [run 51606230117](https://github.com/JEWKoh/studio-booking/actions/runs/51606230117) and passed. The contrast script runs in CI (`ci.yml`, step check-contrast):

- automated axe checks in Playwright on every step and state at 320, 768 and 1280 CSS px in the light and the dark theme (F-PROOF-02);
- a keyboard-only run of the whole flow with no mouse (F-PROOF-01);
- emulated forced colours (F-PROOF-03);
- a script that computes the contrast of every colour token pair in both themes (NF-DM-04).

Other checks: zoom, reflow and text spacing checks (F-PROOF-04), and the unit and component tests named in the table below.

NOT tested: no real screen reader (NVDA, JAWS, VoiceOver, TalkBack) and no test with disabled users. Automated checks find only part of the possible problems. The public Accessibility page and the README say exactly this (F-PAGE-03, NF-DOC-01).

## 2. How to read the table

The table lists every WCAG 2.2 level A and AA success criterion: 55 rows (31 at level A, 24 at level AA; criterion 4.1.1 Parsing was removed in 2.2 and is not listed). The six criteria that are new in 2.2 at these levels are marked "new in 2.2": 2.4.11 Focus Not Obscured (Minimum), 2.5.7 Dragging Movements, 2.5.8 Target Size (Minimum), 3.2.6 Consistent Help, 3.3.7 Redundant Entry, 3.3.8 Accessible Authentication (Minimum). "Test" gives the requirement ID and the first and last T-ID of its tests (the T tables are in `.kiro/specs/part-<N>-<name>/design.md`). Where no automated test fits, the cell says so and names the review that covers it.

## 3. WCAG 2.2 level A and AA criteria

| SC | Name | Level | Applies | Where it is met, or why not | Test |
|---|---|---|---|---|---|
| 1.1.1 | Non-text Content | A | yes | Class pictures are original drawn SVG files with a text alternative on the details page; icons are decorative (empty alt) or carry a text label; the price table and status use text, not only icons (UIUX.md 9). | F-CLS-01 (T-CLS-001..T-CLS-004); F-PROOF-02 (T-PROOF-003..T-PROOF-005) |
| 1.2.1 | Audio-only and Video-only (Prerecorded) | A | not applicable | The app has no audio or video. | none needed |
| 1.2.2 | Captions (Prerecorded) | A | not applicable | The app has no audio or video. | none needed |
| 1.2.3 | Audio Description or Media Alternative (Prerecorded) | A | not applicable | The app has no audio or video. | none needed |
| 1.2.4 | Captions (Live) | AA | not applicable | The app has no live audio or video. | none needed |
| 1.2.5 | Audio Description (Prerecorded) | AA | not applicable | The app has no video. | none needed |
| 1.3.1 | Info and Relationships | A | yes | Landmarks, one h1 and ordered headings, labels tied to fields, `fieldset` and `legend` for radio groups, a real table with headers for the price breakdown, errors linked with `aria-describedby`. | NF-A11Y-01 (T-A11Y-001..T-A11Y-002); NF-A11Y-08 (T-A11Y-013..T-A11Y-015); F-PRICE-09 (T-PRICE-039..T-PRICE-043); F-PROOF-02 (T-PROOF-003..T-PROOF-005) |
| 1.3.2 | Meaningful Sequence | A | yes | The reading order equals the visual order, with one exception: from 64rem the booking summary comes before the form in the DOM and sits to the right of it, so a screen reader meets the summary first. On the time page (Part 10) the summary is after the list in the DOM and beside the content from 64rem, so the order there is the visual order. Everything else is one column that grows to more with CSS, without reordering. | F-PROOF-01 (T-PROOF-001..T-PROOF-002); F-VIS-06 (T-VIS-027) |
| 1.3.3 | Sensory Characteristics | A | yes | Instructions never rely on colour, shape or position alone (content rules, UIUX.md 5). | none automated; read in the junior review (NF-PRC-02) |
| 1.3.4 | Orientation | AA | yes | No orientation lock in the manifest or CSS. | NF-A11Y-05 (T-A11Y-007..T-A11Y-009) |
| 1.3.5 | Identify Input Purpose | AA | yes | Name and e-mail fields carry `autocomplete="name"` and `autocomplete="email"` and the right input type. | NF-FE-05 (T-FE-009..T-FE-011); F-BOOK-08 (T-BOOK-039..T-BOOK-043) |
| 1.4.1 | Use of Color | A | yes | Status (sold out, error, success, warning) is shown with text and an icon shape as well as colour, in both themes. A step of the booking is a number or a check, the text ", done" or ", current" (hidden, read by screen readers) and `aria-current`. Links are underlined in running text; navigation, buttons, cards, the stepper and the footer links are marked by a pill with a border, a button shape or weight, not by colour alone (D-102). | NF-DM-06 (T-DM-013..T-DM-014); F-SESS-04 (T-SESS-016..T-SESS-018); F-VIS-06 (T-VIS-026); F-VIS-11 (T-VIS-052); F-VIS-08 (T-VIS-034) |
| 1.4.2 | Audio Control | A | not applicable | No audio plays. | none needed |
| 1.4.3 | Contrast (Minimum) | AA | yes | Every text token pair on every surface token, in both themes, is computed against 4.5 to 1 (3 to 1 for large text) by a script that fails CI. | NF-DM-04 (T-DM-010..T-DM-011); F-PROOF-02 (T-PROOF-003..T-PROOF-005) |
| 1.4.4 | Resize Text | AA | yes | Sizes are in `rem`; text zoom to 200 percent keeps the layout and content usable. | NF-A11Y-05 (T-A11Y-007..T-A11Y-009); F-PROOF-04 (T-PROOF-007..T-PROOF-008) |
| 1.4.5 | Images of Text | AA | yes | No text is drawn inside pictures; all text is real text. | NF-DM-07 (T-DM-015..T-DM-016) |
| 1.4.10 | Reflow | AA | yes | No horizontal scroll at 320 CSS px (equal to 400 percent zoom of 1280 px); mobile-first layout. | NF-A11Y-05 (T-A11Y-007..T-A11Y-009); F-PROOF-04 (T-PROOF-007..T-PROOF-008) |
| 1.4.11 | Non-text Contrast | AA | yes | Borders of fields and buttons, the focus ring and the accent are computed at 3 to 1 against every surface token in both themes. | NF-DM-04 (T-DM-010..T-DM-011); NF-DM-05 (T-DM-012) |
| 1.4.12 | Text Spacing | AA | yes | No fixed heights on text containers; a test injects the spacing values of the criterion and checks for overflow. | NF-A11Y-05 (T-A11Y-007..T-A11Y-009); F-PROOF-04 (T-PROOF-007..T-PROOF-008) |
| 1.4.13 | Content on Hover or Focus | AA | not applicable | No content appears only on hover or focus (no tooltips or flyouts). If one is added it needs a row and a test. | none needed |
| 2.1.1 | Keyboard | A | yes | Every function works with the keyboard, including theme choice, search, filters, session choice, the cancel dialog and Undo. | F-PROOF-01 (T-PROOF-001..T-PROOF-002); NF-DM-01 (T-DM-001..T-DM-003) |
| 2.1.2 | No Keyboard Trap | A | yes | The dialog traps focus on purpose and Escape or a close button leaves it; focus returns to the opener. Nothing else holds focus. | F-MAN-06 (T-MAN-032..T-MAN-036); F-PROOF-01 (T-PROOF-001..T-PROOF-002) |
| 2.1.4 | Character Key Shortcuts | A | not applicable | No single-character shortcuts exist. | none needed |
| 2.2.1 | Timing Adjustable | A | yes | There are no time limits. The Undo toast keeps its button until dismissed (no timer) and a Restore action stays on the manage page while seats remain. A saved draft does not expire. | NF-A11Y-09 (T-A11Y-016..T-A11Y-017); F-MAN-06 (T-MAN-032..T-MAN-036); F-MAN-07 (T-MAN-037..T-MAN-039) |
| 2.2.2 | Pause, Stop, Hide | A | yes | Nothing moves or updates on its own for more than five seconds; skeleton and progress animations are short and are removed under `prefers-reduced-motion`. | NF-A11Y-04 (T-A11Y-006) |
| 2.3.1 | Three Flashes or Below Threshold | A | yes | Nothing flashes. | none automated; no flashing element exists (reviewed) |
| 2.4.1 | Bypass Blocks | A | yes | Skip link as the first focusable item, plus landmarks. | NF-A11Y-01 (T-A11Y-001..T-A11Y-002) |
| 2.4.2 | Page Titled | A | yes | Each route sets a unique, descriptive title. | F-SHELL-04 (T-SHELL-009..T-SHELL-011); NF-SEO-01 (T-SEO-001..T-SEO-002) |
| 2.4.3 | Focus Order | A | yes | DOM order is the focus order; on a route change focus moves to the main heading; steps are routes. | F-SHELL-04 (T-SHELL-009..T-SHELL-011); F-PROOF-01 (T-PROOF-001..T-PROOF-002) |
| 2.4.4 | Link Purpose (In Context) | A | yes | Link and button text names the action ("Book this class", "Edit your details"); repeated buttons carry the class name in their accessible name. | F-SRCH-03 (T-SRCH-012..T-SRCH-015); F-PROOF-02 (T-PROOF-003..T-PROOF-005) |
| 2.4.5 | Multiple Ways | AA | yes | Header navigation, the footer links and the class search reach every public page. The booking steps are exempt (pages in a process). | F-SHELL-01 (T-SHELL-001..T-SHELL-003); F-SRCH-01 (T-SRCH-001..T-SRCH-006) |
| 2.4.6 | Headings and Labels | AA | yes | Headings describe the page or section; every field has a visible label that describes its purpose. | NF-A11Y-01 (T-A11Y-001..T-A11Y-002); NF-A11Y-08 (T-A11Y-013..T-A11Y-015) |
| 2.4.7 | Focus Visible | AA | yes | A 3 px focus ring from the focus token, visible in both themes and in forced colours. | NF-A11Y-02 (T-A11Y-003..T-A11Y-004); NF-DM-05 (T-DM-012); NF-DM-09 (T-DM-018) |
| 2.4.11 | Focus Not Obscured (Minimum) (new in 2.2) | AA | yes | The sticky header cannot cover a focused element: `scroll-padding-top` and `scroll-margin-top` use the header height token. The fixed bottom bar of class details and of steps 1 and 2 below 48rem is covered by `scroll-padding-bottom` and extra page padding (the `has-bar` class on the root). A test tabs down a long page and checks the focused element is not covered. Dialogs and toasts do not cover the focused element of the page below because the dialog traps focus. | NF-A11Y-02 (T-A11Y-003..T-A11Y-004); F-PROOF-01 (T-PROOF-001..T-PROOF-002); F-VIS-05 (T-VIS-024); NF-VIS-05 (T-VIS-043) |
| 2.5.1 | Pointer Gestures | A | not applicable | Every action is a single click or tap; there are no multi-point or path gestures. | none needed |
| 2.5.2 | Pointer Cancellation | A | yes | Native buttons and links fire on the up event; no custom `mousedown` or `pointerdown` action handler is written. | none automated; checked in the senior review of each Part |
| 2.5.3 | Label in Name | A | yes | The accessible name of a control starts with its visible label. | NF-A11Y-08 (T-A11Y-013..T-A11Y-015); F-PROOF-02 (T-PROOF-003..T-PROOF-005) |
| 2.5.4 | Motion Actuation | A | not applicable | No function uses device motion. | none needed |
| 2.5.7 | Dragging Movements (new in 2.2) | AA | yes | No drag exists: participants use a stepper or select, the day is a button in a month grid and the sessions are radio options, nothing is reordered. The date and time choice is a calendar on the page, not a pop-up. | NF-A11Y-09 (T-A11Y-016..T-A11Y-017) |
| 2.5.8 | Target Size (Minimum) (new in 2.2) | AA | yes | The criterion asks for at least 24 by 24 CSS px (with exceptions). The project rule is 44 by 44 CSS px (`--target-min`), which is larger. Both numbers are recorded; the test uses 44. Other controls are at least 24 px (T-VIS-061); the compact stepper circles are 24 px. | NF-A11Y-03 (T-A11Y-005); F-VIS-15 (T-VIS-061) |
| 3.1.1 | Language of Page | A | yes | `lang="en"` on the html element of every page. | NF-SEO-01 (T-SEO-001..T-SEO-002) |
| 3.1.2 | Language of Parts | AA | not applicable | All site text is English. Text typed by a visitor is shown as typed and is not marked up. | none needed |
| 3.2.1 | On Focus | A | yes | Focus never starts a change of context. | F-PROOF-01 (T-PROOF-001..T-PROOF-002) |
| 3.2.2 | On Input | A | yes | No form submits or navigates on input. Filters update the list in place and announce the count; the theme control applies the choice the visitor made and announces it. | F-SRCH-02 (T-SRCH-007..T-SRCH-011); NF-DM-01 (T-DM-001..T-DM-003) |
| 3.2.3 | Consistent Navigation | AA | yes | The same header, navigation and footer on every page, in the same order. | F-SHELL-01 (T-SHELL-001..T-SHELL-003) |
| 3.2.4 | Consistent Identification | AA | yes | The same function has the same name everywhere (content rules, UIUX.md 5). | none automated; read in the junior review (NF-PRC-02) |
| 3.2.6 | Consistent Help (new in 2.2) | A | yes | Help and contact links are in the footer, in the same place on every page. | F-SHELL-01 (T-SHELL-001..T-SHELL-003) |
| 3.3.1 | Error Identification | A | yes | An error is shown in text next to the field and in a summary; the field has `aria-invalid`. | F-BOOK-08 (T-BOOK-039..T-BOOK-043); NF-A11Y-08 (T-A11Y-013..T-A11Y-015) |
| 3.3.2 | Labels or Instructions | A | yes | Instructions come before the form and every field has a visible label; placeholders are never the only label. | NF-A11Y-08 (T-A11Y-013..T-A11Y-015) |
| 3.3.3 | Error Suggestion | AA | yes | Messages say what to do ("Enter an e-mail like name@example.com"). | F-BOOK-08 (T-BOOK-039..T-BOOK-043) |
| 3.3.4 | Error Prevention (Legal, Financial, Data) | AA | yes | A booking changes stored data. The review step shows everything with edit links before submit; a booking can be cancelled and restored; changes use a version so edits cannot overwrite each other. No payment is taken. | F-BOOK-09 (T-BOOK-044..T-BOOK-048); F-MAN-06 (T-MAN-032..T-MAN-036); F-MAN-07 (T-MAN-037..T-MAN-039) |
| 3.3.7 | Redundant Entry (new in 2.2) | A | yes | The draft keeps what was typed; the review page shows details as text and does not ask for them again; nothing is asked twice in the flow. | NF-A11Y-08 (T-A11Y-013..T-A11Y-015); F-BOOK-07 (T-BOOK-033..T-BOOK-038); F-BOOK-09 (T-BOOK-044..T-BOOK-048) |
| 3.3.8 | Accessible Authentication (Minimum) (new in 2.2) | AA | yes | There is no login. The manage lookup uses a reference and an e-mail that the visitor already has; paste is allowed, autocomplete tokens are set, and there is no puzzle, memory test or CAPTCHA (D-29). | NF-FE-05 (T-FE-009..T-FE-011); F-MAN-05 (T-MAN-028..T-MAN-031) |
| 4.1.2 | Name, Role, Value | A | yes | Native elements first; ARIA only where a native element does not exist; own components are checked with axe and keyboard walk-through, whichever library the primitive comes from. Every button has a name that does not depend on a style rule: the menu button has `aria-label="Menu"` (axe `button-name` failed at 320 px in Part 9b). | F-PROOF-02 (T-PROOF-003..T-PROOF-005); NF-A11Y-06 (T-A11Y-010); F-VIS-09 (T-VIS-046, T-VIS-047) |
| 4.1.3 | Status Messages | AA | yes | One polite live region (`LiveRegionService`) announces result counts, errors, draft restored, cancel and restore, code applied. | F-SHELL-05 (T-SHELL-012..T-SHELL-014); F-SRCH-03 (T-SRCH-012..T-SRCH-015) |

## 4. Project rules that go beyond or sharpen the criteria

| Rule | Detail | Requirement |
|---|---|---|
| Target size | 44 by 44 CSS px for every control (the WCAG 2.2 minimum is 24 by 24 with exceptions; both are recorded) | NF-A11Y-03 |
| Skip link | first focusable item, moves focus to the main landmark | NF-A11Y-01 |
| Headings and landmarks | exactly one h1 per page, no skipped level, unique landmark labels | NF-A11Y-01 |
| Focus | visible ring in both themes; a sticky header cannot cover it; moved to the step heading on every step change | NF-A11Y-02, F-SHELL-04 |
| Live region | one polite region for all status messages | F-SHELL-05 |
| Forms | instructions before the form, visible labels, errors linked by `aria-describedby`, an error summary that takes focus, validation after the field is left (not while typing the first time) | NF-A11Y-08, F-BOOK-08 |
| Dialogs | CDK focus trap, Escape closes, focus returns to the opener | F-MAN-06 |
| Date and time choice | a month calendar of buttons on the page (arrows, Home, End, PageUp and PageDown move the focus, a day before the cutoff is `aria-disabled`), then radio options of the chosen day, grouped by class for All classes; never a pop-up | F-SESS-02, F-CAL-01 to F-CAL-05 |
| Motion | `prefers-reduced-motion` removes animation | NF-A11Y-04 |
| Themes | System, Light, Dark; contrast computed for both; focus ring visible in both | NF-DM-01 to NF-DM-06 |
| Forced colours | stylesheet keeps text, borders and focus visible; emulated in Playwright | NF-DM-09, F-PROOF-03 |
| Zoom and reflow | 200 percent text zoom, reflow at 320 CSS px and at 400 percent, text spacing overrides | NF-A11Y-05, F-PROOF-04 |
| Timing | no timeouts; Undo has no timer | NF-A11Y-09 |
| Orientation | not locked | NF-A11Y-05 |

## 5. Known gaps

- The [proof run](https://github.com/JEWKoh/studio-booking/actions/runs/51510693939) of 2026-12-24 passed, in Chromium: the keyboard run (T-PROOF-001, T-PROOF-002), axe at 320, 768 and 1280 px and in both themes (T-PROOF-003, T-PROOF-004), the flow under emulated forced colours with the focus indicator drawn (T-PROOF-006), no horizontal scroll at 200 and 400 percent zoom and text spacing without overflow (T-PROOF-007, T-PROOF-008). Not run: Lighthouse, other browsers, a screen reader. The contrast script and the unit and component tests ran in the build sandbox.
- axe finds roughly the machine-checkable part of the criteria. Rows marked "none automated" rest on review.
- Own components (stepper, session card, toast, dialog) are not called accessible until the project's own keyboard and axe checks pass, even where they are built on the Angular CDK.
- The effect of dark mode and forced colours on every drawn picture is checked by screenshots, which need a human to look at them.

## 6. Public statement

This section is the text of the public Accessibility page (F-PAGE-03). The page lists the same items, and `scripts/check-a11y-doc.mjs` and the page tests check that they agree.

No conformance claim is made. The site is built towards WCAG 2.2 level AA.

Automated checks:

- axe checks in a real browser at 320, 768 and 1280 CSS px, in the light and the dark theme
- A keyboard-only run of the whole booking flow, with no mouse
- Emulated forced colours
- A script that computes the contrast of every colour pair in both themes

Not tested:

- No real screen reader (NVDA, JAWS, VoiceOver, TalkBack)
- No test with disabled users
