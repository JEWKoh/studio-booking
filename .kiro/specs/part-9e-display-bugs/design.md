# Part 9e: Display bugs on a phone, design

Format: FRAMEWORK.md section 2.3. Contracts and tokens are in SPEC.md and UIUX.md. Decisions: D-113 (and D-114 if the bundle budget moves).

## 1. Purpose and boundaries

Fixes three display bugs seen at 390 px. Owns `frontend/src/styles.css`, `frontend/src/app/app.ts` (one class on the live region), `features/booking/quote-table.ts` (ARIA roles), `pages/home-page.ts` (markup kept), the tests, the documents. Never changes routes, API, backend, e2e files, workflows or `layout-shift-budget.json`. No browser ran.

## 2. Endpoints, 3. Errors, 4. Trust boundaries

None. No request, no error code, no visitor value in a template.

## 5. Design

### 5.1 Price table caption (F-VIS-16)

Cause (read from `styles.css`): under `max-width: 40rem` the table, `tbody` and `tr` are `display: block`; the `<caption>` keeps `display: table-caption` and, with no table box around it, shrinks to its shortest content width. Fix: in the same media query `.price-table caption { display: block; inline-size: 100% }`. A block table loses its table semantics in some browsers (Safari with VoiceOver, older Chrome), so `quote-table.ts` gets `role="table"`, `rowgroup`, `row`, `columnheader`, `cell`; this is the native mapping and changes nothing where the semantics were kept. The only table in the templates is `app-quote-table` (grep of `<table`), used by price-area (class details, time page), review, confirmation and Manage; there is no table in the session lists.

### 5.2 Page height (F-VIS-17)

Cause: `.visually-hidden` had `clip-path` but no `overflow`, so the text of the live region overflowed its 1px box, and the box has no positioned ancestor, so it sat after the footer and extended the scroll area. Fix: `overflow: clip` on the rule (T-A11Y-008 forbids `hidden`), and the live region is also `position: fixed; inset-block-start: 0; inset-inline-start: 0` (class `live-region`, after the `.visually-hidden` rule), which cannot extend the scroll area. Other `.visually-hidden` users sit inside their parents and now clip their text too.

### 5.3 Home steps (F-VIS-18)

Under `39.99rem` `.home-step` is a grid with three columns `auto auto minmax(0, 1fr)`, `align-items: center`, block padding `--s-3`: the number circle (`::before`, 2.25rem), the icon (1.75rem) and the text. Height: padding 2 x 12 px plus two text lines of 17 px x 1.6 = 54.4 px gives 78.4 px at most, at most 88 px (calculated). The markup is unchanged. From 40rem the rules of Part 9b stay.

Selectors kept (checked in `frontend/e2e/*.ts`, `*.mjs`, `text-sinks.json`): nothing there reads the Home steps (no match for `home-step`, "How booking works", `.price-table`, `aria-live`, `visually-hidden`). No e2e file is touched.

## 6. F table

| F-ID | Requirement | Scenario file | Part |
|---|---|---|---|
| F-VIS-16 | The price table keeps its caption when it becomes blocks | features/visual.feature | 9e |
| F-VIS-17 | A visually hidden element never makes the page taller | features/visual.feature | 9e |
| F-VIS-18 | Compact Home steps under 640 px | features/visual.feature | 9e |
| NF-VIS-12 | Part 9e changes look only and says it was not seen | features/visual.feature | 9e |

## 7. T table

| T-ID | F-ID | Level | Description |
|---|---|---|---|
| T-VIS-070 | F-VIS-16 | unit | In the `max-width: 40rem` block `.price-table caption` is `display: block` with `inline-size: 100%` |
| T-VIS-071 | F-VIS-16 | component | The quote table keeps `<caption>`, `th`, `td` and has the ARIA roles; no other `<table>` in the templates |
| T-VIS-072 | F-VIS-17 | unit | `.visually-hidden` is absolute, 1px, `overflow: clip`, `clip-path`, `nowrap`; no `overflow: hidden` |
| T-VIS-073 | F-VIS-17 | component | The live region has `visually-hidden live-region`, `aria-live="polite"`; `.live-region` is fixed at offset 0 |
| T-VIS-074 | F-VIS-17 | unit | No visually hidden rule sets a size above 1px or an offset beyond the start corner |
| T-VIS-075 | F-VIS-18 | unit | Under 39.99rem `.home-step` is a grid with the circle, icon and text in one row, at most 88 px; the wide rules stay |
| T-VIS-076 | F-VIS-18 | component | Home steps: `ol[role="list"]`, three `li.home-step` with icon and text, heading order h1, h2 |
| T-VIS-077 | NF-VIS-12 | script | SPEC.md, design.md and D-113 say that no browser ran |

The owner's e2e adds no new test; the real check of all three is the owner's screenshots at 390 px, and for F-VIS-17 `scrollHeight` against the footer bottom on the twelve pages.
