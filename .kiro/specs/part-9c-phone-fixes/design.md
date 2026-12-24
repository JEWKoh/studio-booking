# Part 9c: Phone fixes, design

Format: FRAMEWORK.md section 2.3. This design refers to SPEC.md for contracts and to UIUX.md for tokens and component rules. It never redefines one. Decisions are in DECISIONS.md (D-104 to D-110).

## 1. Purpose and boundaries

Fixes the phone defects (390 px and 320 px) and the two measured failures of Part 9b. No browser ran: every width and height below is a calculation from templates, tokens and style sheets, and the result is unverified until the owner's screenshots and the next e2e run.

- Owns: `frontend/src/styles.css`, `app.ts` (header), `ui/stepper.ts`, `features/classes/class-card.ts` and `class-details-page.ts`, `features/booking/time-page.ts` and `price-area.ts` (placeholders), the tests, UIUX.md, docs.
- Never does: change routes, validation, API calls, booking rules, limits, seed numbers, backend source, contracts, `ci.yml`, `e2e.yml`, `pages.yml`, `layout-shift-budget.json`, or add a dependency, a web font, a raster image or an external request.
- Keeps every selector and accessible name that the e2e specs use (NF-VIS-09, list in section 5).

## 2. Endpoints

This Part adds no endpoint and no request.

## 3. Errors

No error code is emitted and no message meaning changes.

## 4. Trust boundaries

No template gets a new visitor value. Accessible names are fixed strings or the class title (a value the server made, already shown as text).

## 5. Design

Selectors and names kept (NF-VIS-09), checked by reading `frontend/e2e/*.ts`, `sink-reach.ts` and `text-sinks.json`: the link `Book a class` (header, name from `aria-label`), the Home card link `View and book <title>`, the Classes card link with name `/^Book /` and `href` holding `class=<slug>` (`proof.e2e.ts:222`), `a.brand`, `.menu-button`, `.stepper-summary` text, `ol.stepper li` and `[aria-current="step"]`, `#session-<id>`, `input[name="session"]`, `.skeleton-card`, `.quote-skeleton`, `.session-skeleton`.

### 5.1 Accessible names (F-VIS-09, D-105)

The rule: a control with visible text is named by that text or by an `aria-label` that starts with it (WCAG 2.5.3); a control with no visible text has an `aria-label`. `.menu-button` gets `aria-label="Menu"` and keeps `aria-controls` and `aria-expanded`; its `.menu-label` text shows from 27rem and is hidden below it, so the name never depends on the width. Before: the label was `display: none` under 22rem, which left a button with no name (axe `button-name`, critical).

### 5.2 Header (F-VIS-10, D-106)

One row, `flex-wrap: nowrap`, height token `--sticky-header-h` lowered from 4.5rem to 4rem (64 px). Items: the brand (mark, text), "Book a class", the menu button; from 64rem the navigation and the theme button replace the menu button. The theme button is in the menu panel below 64rem (unchanged), so the row holds three items on a phone.

The visible text changes with the width; the accessible names do not:

| Part | Below 22.5rem | 22.5rem to 26.99rem | 27rem to 39.99rem | 40rem and wider |
|---|---|---|---|---|
| Brand mark | hidden | shown | shown | shown |
| Brand text | "Kiln and Clay" | "Kiln and Clay" | "Kiln and Clay" | "Kiln and Clay Studio" |
| "Book a class" text | "Book" | "Book" | "Book" | "Book a class" |
| Menu button | icon | icon | icon and "Menu" | icon and "Menu" |

Names: brand link `aria-label="Kiln and Clay Studio"`; CTA `aria-label="Book a class"`; menu `aria-label="Menu"`. Markup: `brand-name` holds `<span class="brand-short">Kiln and Clay</span><span class="brand-rest"> Studio</span>`; the CTA holds `Book<span class="cta-rest"> a class</span>`; `.brand-rest` and `.cta-rest` are `display: none` below 40rem.

Width calculation (not measured in a browser). Constants: row padding 2 x 16 = 32 px; gap between items 12 px (`--s-3`); target 44 px; mark 32 px plus 8 px gap = 40 px; brand text 13 characters (short) or 20 (full) at 0.6 em per character, 17 px below 40rem (`.brand` is `--text-base` there) and 20 px from 40rem (`--text-lg`); T-VIS-050 reads both sizes from the style sheet; button text at 0.55 em per character at 17 px; button padding 2 x 18 px (16 px and a 2 px border). Results:

| Window | Row width available | Brand | "Book" button | Menu button | 2 gaps | Sum | Slack |
|---|---|---|---|---|---|---|---|
| 320 | 288 | 132.6 (no mark) | 73.4 | 44 | 24 | 274.0 | 14.0 |
| 360 | 328 | 172.6 (mark shown) | 73.4 | 44 | 24 | 314.0 | 14.0 |
| 390 | 358 | 172.6 | 73.4 | 44 | 24 | 314.0 | 44.0 |
| 430 | 398 | 172.6 | 73.4 | 44 | 24 | 314.0 | 84.0 |
| 768 | 736 | 280.0 (mark and full name) | 148.2 ("Book a class") | 93.4 (with "Menu") | 24 | 545.6 | 190.4 |

Edges: at 432 (27rem) the menu has its label: 172.6 + 73.4 + 93.4 + 24 = 363.4 against 400, slack 36.6. At 640 (40rem) the full name and "Book a class": 280.0 + 148.2 + 93.4 + 24 = 545.6 against 608, slack 62.4. At 359 (just under 22.5rem) the mark is hidden: 274.0 against 327. At 360 the mark shows: 314.0 against 328, slack 14.0. At 320 the mark does not fit (314.0 against 288), so it stays hidden there: a deviation from the brief, which asked for mark plus text. The brand has `min-inline-size: 0`, but `white-space: nowrap`, so a mistake in the estimate would clip and not wrap; the slack of at least 14 px at 320 is the margin for that. The height is one row of at most 64 px at every width (the 44 px targets sit inside it).

Buttons: `.menu-button`, `.theme-button` and `.nav-cta` have `flex: none`, `white-space: nowrap`, `min-inline-size` and `min-block-size` of `--target-min` (44 px). The brand takes the remaining width.

### 5.3 Compact stepper (F-VIS-11, D-107)

Below 40rem (`max-width: 39.99rem`) `.stepper-nav` is one flex row, `max-block-size: 3.5rem` (56 px): the four circles (`.stepper`, `display: flex`, circles of 1.5rem with a 0.25rem gap, so each link target is at least 24 px) and `.stepper-summary` beside them ("Step 2 of 4: Your details", one line at 17 px: about 26 characters x 0.55 x 17 = 243 px, plus 4 x 24 + 3 x 4 = 108 px for the circles: 351 px, which is more than 288 px at 320; the summary therefore wraps to two lines of 1.6 x 17 = 27 px, 54 px in all, below the 56 px limit). `.stepper-bar` is `display: none` there (the circles show the progress). The label of each step is `<span class="step-label">`; under 40rem `.step-label` is visually hidden (`position: absolute` with a clip) and read by assistive technology. From 40rem the stepper keeps the grid of four columns.

Markup: the state is text after a comma in a visually hidden span: `<span class="step-label">Choose a time</span><span class="step-state">, done</span>`; `.step-state` is visually hidden (`position: absolute` with a clip) at every width (the shapes show the state: check, filled ring, number). The circle is `aria-hidden`; a done circle holds the check icon. `aria-current="step"` stays on the `li`.

### 5.4 Class details and bar (F-VIS-12, D-108)

One primary link "Book this class" in `.book-bar`; the link in the head band is removed. Below 48rem `.book-bar` is the fixed bar: price (`.bar-price`) and the link in one row, `white-space: nowrap` on the link; "SGD 85.00 per person" at 17 px is about 20 x 0.55 x 17 = 187 px and "Book this class" (15 characters, 140 px + 36 px padding = 176 px) makes 187 + 176 + 12 gap + 32 padding = 407 px, too wide at 320 (288 + 32). So the bar shows the price as "SGD 85.00" (the "per person" part is visually hidden below 48rem, still read) which is 9 x 0.55 x 17 = 84 px: 84 + 176 + 12 + 32 = 304 px against 320, slack 16 px. `scroll-padding-bottom` and the page end keep room for the bar (`--bar-h` is 4.5rem). The head band grid gap and the padding of the drawing add up to at most 1.5rem (24 px) between the facts and the drawing on a phone; the head text column has no trailing margin.

### 5.5 Time page placeholders (F-VIS-13, D-109)

The causes of 0.356 (read from the code): the session list placeholder is three rows of `3.5rem` while a loaded row is a label of two or three lines plus padding (about 6.5 rem with the local-time line), and the list has a day heading that the placeholder lacks; the summary card is absent until the class title is known, so below 64rem it appears first in the page and pushes the form down; the quote placeholder is `12rem` and the loaded quote table is taller. Fix: one token `--session-row-h` (3 lines of body text plus padding and border: `calc(3 * var(--lh-body) * var(--text-base) + 2 * var(--s-3) + 2px)`) is the `min-block-size` of `.session` and of `.session-skeleton`, with the same `gap` of the list (`--s-2`); the placeholder shows a heading line (`.session-day-skeleton`, the height of an `h2`) and three rows; the summary placeholder (`.summary-skeleton`) has the `min-block-size` of the loaded card and is shown while the title is unknown; `.quote-skeleton` has the `min-block-size` of the loaded quote (token `--quote-h`). Expected result: the loaded list is at least as tall as the placeholder in the common case (one day or more with three rows), so nothing below moves; the expected layout shift at 1280 px is below 0.1. The calculation is not a measurement; `layout-shift-budget.json` is not touched and the next e2e run gives the number.

### 5.6 Class card (F-VIS-14, D-110)

`.class-card { position: relative }` and `.card-action-slot::after { content: ""; position: absolute; inset: 0 }` (the stretched link); the hover and focus lift rules stay. The card stays one tab stop. Names: Home `View and book <title>` (visible "View and book"), Classes `Book <title>` (visible "Book"). The brief asked for `View and book <title>` on both; the Classes card keeps `Book <title>` because `proof.e2e.ts:222` selects `getByRole('link', { name: /^Book / })` with `href` holding `class=<slug>`, and an e2e selector cannot change in this Part (deviation, D-110).

### 5.7 Phone check (F-VIS-15)

Rules that can be tested without a browser: `min-width: 0` on flex and grid children, `overflow-wrap: anywhere` on text containers, `white-space: nowrap` on short button labels, `min-block-size: var(--target-min)` on primary buttons, 24 px on the others. Not testable here: real wrapping, clipping and scroll width on Home, Classes with Filters open, class details, `/book/time`, `/book/details`, review, confirmation, Manage, About and 404 at 320 px. The owner's screenshots decide.

## 6. F table

| F-ID | Requirement | Scenario file | Part |
|---|---|---|---|
| F-VIS-09 | Every control has an accessible name, the menu button at every width | features/visual.feature | 9c |
| F-VIS-10 | Phone header: one row of at most 64 px, short brand, buttons that never shrink | features/visual.feature | 9c |
| F-VIS-11 | Compact stepper under 40rem and "Choose a time, done" | features/visual.feature | 9c |
| F-VIS-12 | Class details with one action in one label and no empty gap | features/visual.feature | 9c |
| F-VIS-13 | Time page placeholders with the final height | features/visual.feature | 9c |
| F-VIS-14 | Whole class card clickable through its one link | features/visual.feature | 9c |
| F-VIS-15 | Phone check: no overflow, no clipped text, no wrapped button label, target sizes | features/visual.feature | 9c |
| NF-VIS-08 | Bundle stays under the D-103 cap | features/visual.feature | 9c |
| NF-VIS-09 | Look and feel only: selectors, names, behaviour and the wording rule stay | features/visual.feature | 9c |
| NF-VIS-10 | Accessibility: WCAG 2.2 AA, names, targets, contrast of new pairs | features/visual.feature | 9c |
| NF-VIS-11 | Documents say that no browser ran | features/visual.feature | 9c |

## 7. T table

| T-ID | F-ID | Level | Description |
|---|---|---|---|
| T-VIS-046 | F-VIS-09 | component | `.menu-button` has `aria-label="Menu"`, `aria-controls`, `aria-expanded`; the label text is hidden by CSS only below 27rem and the name does not depend on it |
| T-VIS-047 | F-VIS-09 | unit | Every `<button>` in the templates has visible text or an `aria-label`; the theme, remove-filter and menu buttons are named |
| T-VIS-048 | F-VIS-10 | unit | The header row does not wrap, is at most 64 px; menu, theme and CTA are `flex: none`, `nowrap` and 44 px |
| T-VIS-049 | F-VIS-10 | component | The brand shows "Kiln and Clay" with a "Studio" part shown from 40rem; the link name is "Kiln and Clay Studio"; the CTA keeps the name "Book a class" |
| T-VIS-050 | F-VIS-10 | unit | The calculated row width fits at 320, 360, 390, 430, 640 and 768 px |
| T-VIS-051 | F-VIS-11 | unit | Under 40rem the stepper is one row of at most 56 px, the bar is hidden; from 40rem the grid stays |
| T-VIS-052 | F-VIS-11 | component | `aria-current="step"` stays; a done step reads "Choose a time, done" with a hidden check; no brackets |
| T-VIS-053 | F-VIS-12 | component | One primary link with the label "Book this class", none labelled "Choose a time" |
| T-VIS-054 | F-VIS-12 | unit | The bar link is on one line with the price beside it; `scroll-padding-bottom` stays |
| T-VIS-055 | F-VIS-12 | unit | The gap between the facts and the drawing is at most 24 px on a phone |
| T-VIS-056 | F-VIS-13 | unit | Session placeholders use the row height token and gap of real rows and have a heading placeholder |
| T-VIS-057 | F-VIS-13 | component | A summary placeholder and the quote placeholder have the final minimum height |
| T-VIS-058 | F-VIS-14 | component | A card has one focusable link, the stretched rule, no linked title or picture |
| T-VIS-059 | F-VIS-14 | component | The Home link is "View and book <title>"; the Classes link name matches `/^Book /` with `class=<slug>` in the href |
| T-VIS-060 | F-VIS-15 | unit | Flex and grid children shrink and long words wrap |
| T-VIS-061 | F-VIS-15 | unit | Short button labels do not wrap; primary buttons are 44 px, others 24 px |
| T-VIS-062 | NF-VIS-08 | script | The budget is at most 351953 bytes (T-VIS-042 holds; a D-nn gives the numbers) |
| T-VIS-063 | NF-VIS-09 | unit | The e2e selectors of section 5 are still in the templates |
| T-VIS-064 | NF-VIS-10 | script | The contrast script lists every new colour pair (none is expected) and passes |
| T-VIS-065 | NF-VIS-11 | script | SPEC.md, design.md and the decisions say that no browser ran |

T-VIS-062 to T-VIS-065 are written in batch 9c.6 (close-out); T-VIS-046 to T-VIS-061 are written first in batches 9c.2 to 9c.5.
