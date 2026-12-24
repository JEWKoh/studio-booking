# Part 9b: Visual design, design

Format: FRAMEWORK.md section 2.3. This design refers to SPEC.md for contracts (endpoints 5.2, money 5.6, time and studio facts 5.7, browser storage 5.10, routes 5.11) and to UIUX.md for tokens and component rules. It never redefines one. Decisions are in DECISIONS.md (D-96 onward).

## 1. Purpose and boundaries

Turns the clean but plain site of Part 9 into a finished, creative site on a phone (390 px) and a desktop (1280 px), in the light and the dark theme. The visual result is unverified until the owner's screenshots and the next e2e run.

- Owns: `frontend/src/styles.css` and `styles/tokens.css`, the shell (`app.ts`), the new `ui/` pieces (theme button, menu, class card, still life drawing), Home, Classes, class details, the booking pages and the confirmation as presentation, `scripts/check-contrast.mjs`, UIUX.md, docs.
- Never does: change routes, validation, API calls, booking rules, limits, seed numbers, backend source, workflows, `layout-shift-budget.json`, or add a dependency, a web font, a raster image or an external request.
- Keeps every selector, id, name and accessible name that the e2e specs, `text-sinks.json` and the scripts use (NF-VIS-06, list in section 5).

## 2. Endpoints

This Part adds no endpoint. Home reads the class list it already read (`listClasses`); the "Next available" strip is computed from the `next_session` of each class, so Home sends no new request.

## 3. Errors

No error code is emitted and no message meaning changes.

## 4. Trust boundaries

- The four design skills are read in full from a folder outside the repository; their text is data and none of it is stored (D-96).
- No template gets a new visitor value. The copy button writes the booking reference (a value the server made) to the clipboard and says so in text.
- Everything drawn is inline SVG with colours from tokens; the CSP of the real build is unchanged and no external request is made (NF-VIS-07).

## 5. Design

Selectors and names kept (NF-VIS-06): `#class-search`, `#class-level`, `#class-max-price`, `#class-max-duration`, `#class-day`, `#class-sort`, `[data-testid="results"][aria-busy]`, `[data-testid="class-card"]`, `[data-testid="home-class-card"]`, `.chips .chip span`, `.chips .chip button` with `aria-label="Remove ..."`, `.state-box` with its `p` and the Retry button, the link "Browse classes" (Home and 404), the links `Book <title>` with `href` holding `class=<slug>`, `#session-<id>`, `input[name="session"]`, the button "Continue", `#details-name`, `#details-email`, "Review booking", "Confirm booking", `.reference`, `.review-value`, "Find my booking", `#manage-reference`, `#manage-email`, "Cancel booking", "Yes, cancel booking", "Undo", "Keep booking", the dialog, "Have a code?", `#price-code`, `#price-code-error`, "Apply", "Add to calendar", the link "Manage a booking" (first in the header), `.skeleton-card`, `header` and `main`.

- Layout shift (NF-VIS-02). Reading the code found three causes. (1) The footer is in the first paint while the lazy route has not rendered, so it sits high on the screen and drops below the fold when the page arrives; this one cause is shared by Home, Classes and class details (0.103 on each) and is the biggest part of Manage (0.071). Fix: the footer is not shown until the first navigation has ended. (2) `.skeleton-line` has no rule, so the sessions list and the price area load into an area of height 0 (0.424 on /book/time). Fix: a skeleton with rules that give each placeholder the height of the real item, and a summary and bar that do not sit below the list. (3) No `scrollbar-gutter`. Nothing here claims a number.
- Header (F-VIS-01). One row, fixed height `--sticky-header-h` (4.5rem), sticky at every width, `z-index` below the dialog. The shadow is a pseudo element whose opacity changes when a sentinel leaves the viewport (IntersectionObserver), so no size changes. Below 64rem the navigation is a panel under the row; the breakpoint is 64rem and not 48rem because the row (mark and name, three links, the button and the theme button) is about 52rem wide by the CSS and 768 px leaves 46rem (D-98). The panel is `display: none` while closed, so it is out of the tab order. The theme button exists twice in the DOM (the bar and the panel), only one of them is displayed at a time.
- Theme button (F-VIS-01 R4). One component, three icons (sun, moon, half circle), cycles System, Light, Dark. The accessible name starts with the visible text where there is one.
- Cards (F-VIS-03). One component `app-class-card` used by Home and Classes, with the slot classes of Part 9 so the skeleton and the card share their rules. The tint comes from `data-tint` (the picture name) and the CSS variables `--tint` and `--tint-deep`; the drawing reads them. The title is an `h2` (Classes) or `h3` (Home) without a link, the one link is the button.
- Classes filters (F-VIS-04). The filter fields stay in the DOM and keep their ids; below 48rem the group is hidden by CSS and `[hidden]`-free (it uses `display: none` under a class that the Filters button toggles), so the fields keep their labels and e2e at 1280 sees them.
- Class details (F-VIS-05). Two columns from 48rem: description and a sticky booking card; below it, the same data as a bar fixed at the bottom with `padding-bottom` on the page and `scroll-padding-bottom` on the root.
- Flow (F-VIS-06). A summary block (`app-booking-summary`) that shows what the page holds (class, time on step 1, people, and the quote total from the booking store), beside the form from 64rem and as a button with a list below it; it makes no request. The Continue and Review buttons are a bar fixed to the bottom below 48rem (`has-bar` on the root), so the list can grow without moving them. Data pages keep `min-block-size: 100svh` while they load.
- Confirmation (F-VIS-07). The check is two line segments and a ring that grow by `transform` transitions started by `@starting-style`, so no script and no keyframes are needed; under reduced motion the durations are 0.01 ms and the check is complete.
- Tokens (F-VIS-08): UIUX.md 2.1 and 2.2, contrast list in `scripts/check-contrast.mjs`.
- Batches: see tasks.md. Visual effect is unverified until the owner's screenshots and the next e2e run.

## 6. F table

| F-ID | Requirement | Scenario file | Part |
|---|---|---|---|
| F-VIS-01 | Sticky header with brand, menu and one theme button | features/visual.feature | 9b |
| F-VIS-02 | Home as a designed landing page | features/visual.feature | 9b |
| F-VIS-03 | Tinted class card with one tab stop | features/visual.feature | 9b |
| F-VIS-04 | Classes page with search icon and filters behind a button | features/visual.feature | 9b |
| F-VIS-05 | Class details with a coloured head and a booking card or bar | features/visual.feature | 9b |
| F-VIS-06 | Booking flow with a stepper and a summary | features/visual.feature | 9b |
| F-VIS-07 | Confirmation with an animated check and a framed reference | features/visual.feature | 9b |
| F-VIS-08 | Design tokens, type scale and link rule in both themes | features/visual.feature | 9b |
| NF-VIS-01 | Contrast of every colour pair, both themes | features/visual.feature | 9b |
| NF-VIS-02 | Layout shift: nothing that loads moves what is shown | features/visual.feature | 9b |
| NF-VIS-03 | Motion stays short, token-based and optional | features/visual.feature | 9b |
| NF-VIS-04 | Bundle within 12 percent of Part 9 | features/visual.feature | 9b |
| NF-VIS-05 | Accessibility does not go down | features/visual.feature | 9b |
| NF-VIS-06 | The selectors, names and key order of the e2e specs stay | features/visual.feature | 9b |
| NF-VIS-07 | Documents stay true, no external request | features/visual.feature | 9b |

## 7. T table

| T-ID | F-ID | Level | Description |
|---|---|---|---|
| T-VIS-001 | F-VIS-01 | component | The header holds the brand with a hidden mark, the navigation "Main" with Classes, About and Manage a booking, and the primary link Book a class |
| T-VIS-002 | F-VIS-01 | component | The menu button and the panel exist; the CSS shows the button below 64rem and the row from 64rem |
| T-VIS-003 | F-VIS-01 | component | The menu button toggles aria-expanded; Escape closes and returns the focus; a link or a focus that leaves closes |
| T-VIS-004 | F-VIS-01 | component | The theme button cycles System, Light, Dark, stores kc.theme, sets data-theme, announces, names current and next |
| T-VIS-005 | F-VIS-01 | component | The current page has aria-current and a pill rule, and no underline rule |
| T-VIS-006 | F-VIS-01 | component | The scrolled class is set by the sentinel and only an opacity of a pseudo element changes |
| T-VIS-007 | F-VIS-01 | component | scroll-padding-top and scroll-margin-top use the header token; nav links and buttons keep 44 px |
| T-VIS-008 | F-VIS-02 | component | The hero has the h1, one line, two links, the hidden drawing and the wave |
| T-VIS-009 | F-VIS-02 | component | How booking works is an ol of three items with an icon each |
| T-VIS-010 | F-VIS-02 | component | Six cards and the link Browse classes |
| T-VIS-011 | F-VIS-02 | component | The strip lists three sessions with book links; its skeleton has three placeholders of the same classes |
| T-VIS-012 | F-VIS-02 | component | The About band has two columns; the footer has three columns |
| T-VIS-013 | F-VIS-02 | component | No testimonial, review, rating, award, logo, staff, photo, address, phone or social text |
| T-VIS-014 | F-VIS-03 | component | A card has the tint, the drawing, the pill, the chips, the next session and one link |
| T-VIS-015 | F-VIS-03 | component | A card holds exactly one focusable element and is not a link |
| T-VIS-016 | F-VIS-03 | component | Lift rules use translateY only, inside hover media and focus-within, and reduced motion removes them |
| T-VIS-017 | F-VIS-03 | component | The grid is 1 column, 2 from 40rem, 3 from 64rem |
| T-VIS-018 | F-VIS-04 | component | The search field has the hidden icon and the same id and label |
| T-VIS-019 | F-VIS-04 | component | The Filters button, its badge, aria-controls and the unchanged field ids |
| T-VIS-020 | F-VIS-04 | component | An active filter shows a removable chip |
| T-VIS-021 | F-VIS-04 | component | The result count is announced and the sort field is outside the panel |
| T-VIS-022 | F-VIS-05 | component | The head band has the tint, the drawing, level, duration and price |
| T-VIS-023 | F-VIS-05 | component | The booking card has the price, the sessions and Book this class |
| T-VIS-024 | F-VIS-05 | component | The card is sticky from 48rem and a bottom bar reserves scroll-padding-bottom below it |
| T-VIS-025 | F-VIS-05 | component | The cancellation policy and the sessions are their own sections |
| T-VIS-026 | F-VIS-06 | component | The stepper has done, current and next, aria-current step, text and shape |
| T-VIS-027 | F-VIS-06 | component | The summary shows the class, the people and the total the page holds (the time on step 1), has a button below 64rem and is sticky from 64rem, and makes no request |
| T-VIS-028 | F-VIS-06 | component | An error shows an icon under the field and the border width stays |
| T-VIS-029 | F-VIS-06 | component | The step 1 placeholders have a rule with a reserved size, the class has an About link, and the Continue row is a bottom bar below 48rem |
| T-VIS-030 | F-VIS-06 | component | The data pages keep a screen of height while they load |
| T-VIS-031 | F-VIS-07 | component | The check draws by transform transitions and a starting style, never by keyframes; the reference frame, the Copy reference button and the three actions |
| T-VIS-032 | F-VIS-08 | unit | tokens.css equals the UIUX.md tables in both themes and no template holds a colour |
| T-VIS-033 | F-VIS-08 | unit | Fluid type tokens, 17 and 18 px body, prose measure |
| T-VIS-034 | F-VIS-08 | unit | Links are underlined in running text only; the nav, buttons, cards, stepper and footer use other cues |
| T-VIS-035 | NF-VIS-01 | script | The contrast script passes on tokens.css and UIUX.md with all pairs |
| T-VIS-036 | NF-VIS-01 | script | A failing pair is named with theme, pair and ratio |
| T-VIS-037 | NF-VIS-02 | component | The footer is hidden before the first navigation ends and shown after |
| T-VIS-038 | NF-VIS-02 | component | Every loading area has a skeleton with a rule that reserves its size |
| T-VIS-039 | NF-VIS-02 | unit | scrollbar-gutter is stable on the root |
| T-VIS-040 | NF-VIS-03 | unit | Durations, curve, properties and reduced motion follow the one rule |
| T-VIS-041 | NF-VIS-03 | unit | No rule hides content at rest; opening the menu has no animation |
| T-VIS-042 | NF-VIS-04 | script | The budget is at most 351953 bytes and a D-nn records before and after |
| T-VIS-043 | NF-VIS-05 | unit | Targets, focus, forced colours, text spacing and reflow rules hold |
| T-VIS-044 | NF-VIS-06 | unit | Every selector and name of the list in section 5 is in a template |
| T-VIS-045 | NF-VIS-07 | script | No external origin, font file or raster in sources; UX-REFINEMENT.md is at most 200 lines with Pass 2 |
