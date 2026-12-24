# Part 10: A calendar to choose the day, design

Format: FRAMEWORK.md section 2.3. Contracts and tokens are in SPEC.md and UIUX.md. Decisions: D-117, D-118, D-119.

## 1. Purpose and boundaries

Owns the time page (`features/booking/time-page.ts`), a calendar component (`ui/day-calendar.ts`), pure date functions (`core/calendar.ts`), the cutoff token (`core/cutoff.ts`), the Pages clock (`core/api/pages-cutoff.ts`, used by `api.provider.demo.ts` only), `DemoBookingApi` (one option, `firstDay`), the style sheet, the e2e helpers that pick a session, `scripts/check-contrast.mjs` and the documents. Never changes the backend, the API, a contract, a limit, the seed, `ci.yml`, `e2e.yml`, `pages.yml` or `layout-shift-budget.json`. No browser ran: the look and the layout shift are unverified until the owner's check.

## 2. Endpoints, 3. Errors, 4. Trust boundaries

No new endpoint and no new error code. The page still calls `listClasses` (once per page), `listSessions` (once per class selection) and `quote` (price area). The sessions come from `BookingApi` and are validated as before; the day keys are computed from the `starts_at` instants in the studio zone. A visitor value is never written into a template as HTML. `?class`, `?level`, `?session` and `?participants` are checked as before; the old `?day` (weekday) is ignored.

## 5. Design

### 5.1 Where the date comes from

- `CUTOFF_DAY` (injection token, `core/cutoff.ts`): the first day the calendar allows, as `YYYY-MM-DD`. Real build: the factory reads today in Asia/Singapore from the browser clock. Pages build: `api.provider.demo.ts` provides `PAGES_CUTOFF_DAY` (`core/api/pages-cutoff.ts`), and the same file provides `DEMO_OPTIONS` with `now` = start of that day in the studio zone and `firstDay` = the cutoff plus 3 days. Tests: the harness provides the day of `TEST_NOW`.
- `DemoBookingApi` builds its 14 days from `firstDay` when it is given, else from the studio day of `now` (the rule of Part 2). Its rules (`startsAt <= now` is closed) are unchanged: `now` is the fixed Pages clock, so no session of the Pages world is in the past and none before the cutoff exists.

### 5.2 Page state (no request for these)

`pickedDay` (signal, the visitor's own choice, reset when the class or the session of the URL changes), `dayCounts` (Map day to number of sessions, from the sessions of the one request, filtered by level in the browser, days before the cutoff left out), `selectedDay` = `pickedDay` else the day of the URL session else the first day with a session. The list is the sessions of `selectedDay`. The URL keeps `class`, `level`, `session`, `participants`; the day is not in the URL.

### 5.3 The calendar component

Inputs: `cutoff`, `counts`, `selected`, `lastDay`, `loading`. Output: `picked`. Markup: a title row (previous button, month title, next button), then `role="grid"` with a header row (`columnheader`, abbreviation with the full name) and six `role="row"` rows of seven `gridcell`s; a cell holds a `button` or nothing (outside the month). Name by `aria-label`. One tab stop (`tabindex="0"` on the focus day, `-1` on the others). Focus moves after the render with `afterNextRender`. The month buttons use `aria-disabled`, not `disabled`, so a focus on them is kept at the limit. The loading state renders the same grid with empty cells, so the two states have the same height.

### 5.4 Layout

`.flow` keeps two columns from 64rem. On the time page its children are `.flow-main` (filters, calendar, day list), the summary card and `.flow-after` (price area, Continue row); from 64rem the summary spans both rows of column 2, so the DOM order is the visual order on a phone and the summary is still beside the content on a desktop. The Continue row is the bottom bar below 48rem as before.

### 5.5 Colour pairs (scripts/check-contrast.mjs, `CALENDAR_PAIRS`)

Day number `--c-text` on `--c-surface`; past day `--c-text-muted` on `--c-surface-2`; the hatch line `--c-border` on `--c-surface-2` (3 to 1); selected `--c-on-accent` on `--c-accent`; the dot `--c-accent` on `--c-surface` and the dot `--c-on-accent` on `--c-accent` (3 to 1); the cutoff bar `--c-teal` on `--c-surface` (3 to 1); the focus ring `--c-focus` on `--c-surface` and `--c-surface-2`. No new token: every pair uses existing tokens.

## 6. F table

| F-ID | Requirement | Scenario file | Part |
|---|---|---|---|
| F-CAL-01 | Order of the time page and the booking summary | features/calendar.feature | 10 |
| F-CAL-02 | A month grid with limits | features/calendar.feature | 10 |
| F-CAL-03 | Days: names, dots, disabled, cutoff, selected | features/calendar.feature | 10 |
| F-CAL-04 | Keyboard | features/calendar.feature | 10 |
| F-CAL-05 | The list of the day, empty message, count | features/calendar.feature | 10 |
| F-CAL-06 | The cutoff date | features/calendar.feature | 10 |
| F-CAL-07 | One request per class selection | features/calendar.feature | 10 |
| NF-CAL-01 | No layout shift | features/calendar.feature | 10 |
| NF-CAL-02 | Accessibility and look | features/calendar.feature | 10 |
| NF-CAL-03 | Bundle | features/calendar.feature | 10 |
| NF-CAL-04 | The end-to-end helpers keep working | features/calendar.feature | 10 |

F-SESS-03 (filters by level and day): the weekday filter is retired by F-CAL-05 R5; the level filter stays. F-SESS-02 R "no calendar widget" (T-SESS-011) is changed on purpose.

## 7. T table

| T-ID | F-ID | Level | Description |
|---|---|---|---|
| T-CAL-001 | F-CAL-02 | unit | Month grid of December 2026 with Monday first: first cell 30 November, 42 cells |
| T-CAL-002 | F-CAL-02 | unit | The grid has six rows for every month of 2027 (February 2027 starts on a Monday) |
| T-CAL-003 | F-CAL-02 | unit | The first weekday is a parameter: Sunday first starts on 29 November 2026 |
| T-CAL-004 | F-CAL-02 | unit | Day arithmetic: add days, add months with clamp (31 January plus one month is 28 February), month of a day, last day of a month |
| T-CAL-005 | F-CAL-04 | unit | Key moves: arrows by day and week, Home and End by week, PageUp and PageDown by month; other keys give nothing |
| T-CAL-006 | F-CAL-03 | unit | Day names: "Saturday 26 December 2026, 3 sessions", "1 session", "no classes", "not available", the cutoff words |
| T-CAL-007 | F-CAL-02 | unit | The week starts on Monday as the `DAYS` list of the site does; the weekday headers follow the first weekday |
| T-CAL-008 | F-CAL-02 | component | Title, previous and next buttons, grid with seven column headers and six rows |
| T-CAL-009 | F-CAL-03 | component | Every day of the month is a button with the right name |
| T-CAL-010 | F-CAL-03 | component | Days before the cutoff are aria-disabled, not on Tab, focusable, and ignore click and keys |
| T-CAL-011 | F-CAL-02 | component | Previous is aria-disabled in the cutoff month, next after the last month with a session; neither moves |
| T-CAL-012 | F-CAL-03 | component | The selected day has aria-pressed true; the cutoff day is marked; a day with sessions has a dot |
| T-CAL-013 | F-CAL-04 | component | One tab stop: the selected day, else the cutoff day |
| T-CAL-014 | F-CAL-04 | component | Arrow keys move the focus by day and week, across a month edge, and the month follows |
| T-CAL-015 | F-CAL-04 | component | Home and End go to the first and last day of the week |
| T-CAL-016 | F-CAL-04 | component | PageUp and PageDown change the month and stop at the limits |
| T-CAL-017 | F-CAL-04 | component | Enter, Space and click on an open day emit the day; a day before the cutoff emits nothing |
| T-CAL-018 | NF-CAL-01 | component | The loading state has the same six rows and 42 cells and no button in the grid |
| T-CAL-019 | F-CAL-02 | component | A month change by button is announced in the live region |
| T-CAL-020 | NF-CAL-02 | unit | Style: day buttons at least 44 px high, columns shrink (`minmax(0, 1fr)`), no `overflow` clip or hidden, no fixed height |
| T-CAL-021 | F-CAL-03 | unit | Style: a past day has line-through, a hatch and a lighter text; the selected day is filled and bold; the dot is a shape |
| T-CAL-022 | NF-CAL-02 | unit | Style: tokens only, forced-colours rules, no motion longer than 200 ms, print |
| T-CAL-023 | F-CAL-01 | component | Order on the page: stepper, filters, calendar, day list, summary, price area, Continue |
| T-CAL-024 | F-CAL-01 | component | The summary is closed by default on step 1; on step 2 it is above the form |
| T-CAL-025 | F-CAL-01 | component | No session is chosen at first, Continue is disabled and says "Choose a time to continue" |
| T-CAL-026 | F-CAL-01 | component | `?session=` selects the session and its day |
| T-CAL-027 | F-CAL-05 | component | Without a session the first day with a session is selected |
| T-CAL-028 | F-CAL-05 | component | The list shows only the sessions of the chosen day and changes with the day |
| T-CAL-029 | F-CAL-05 | component | "All classes": sessions grouped by class with name, level, duration and price per person |
| T-CAL-030 | F-CAL-05 | component | A day without a session: the message, the true hint only, in a polite live region |
| T-CAL-031 | F-CAL-05 | component | The count of the day is announced when the day changes |
| T-CAL-032 | F-CAL-05 | component | "Day of the week" is gone; Class, Participants and Level keep ids and labels; the first option is "All classes" |
| T-CAL-033 | F-CAL-07 | component | One sessions request per class selection; none for a month, a day, participants or level change |
| T-CAL-034 | F-CAL-07 | component | "All classes" sends one request without a class |
| T-CAL-035 | F-CAL-05 | component | The level filter works in the browser |
| T-CAL-036 | F-CAL-05 | component | A sold-out session keeps its reason and "Next available" link; the link moves the day |
| T-CAL-037 | F-CAL-06 | unit | The real cutoff is today in Asia/Singapore (23:30 UTC is already the next day) |
| T-CAL-038 | F-CAL-06 | unit | `PAGES_CUTOFF_DAY` is one named constant with a comment, used by the Pages provider only |
| T-CAL-039 | F-CAL-06 | unit | The Pages sessions start from the fixed date whatever the real clock says |
| T-CAL-040 | F-CAL-06 | unit | The first Pages session is three days after the cutoff; the studio is closed on Mondays |
| T-CAL-041 | F-CAL-06 | unit | A session at or before the clock is not listed and is refused with E_SESSION_CLOSED |
| T-CAL-042 | F-CAL-06 | unit | The new files hold no demo, sample or test wording a visitor can read |
| T-CAL-043 | F-CAL-01 | unit | Style: the summary spans two rows beside the content from 64rem and is sticky |
| T-CAL-044 | NF-CAL-01 | unit | Style: reserved heights of the calendar, the day list and its placeholders |
| T-CAL-045 | NF-CAL-02 | script | `check-contrast.mjs` checks the calendar pairs in both themes and they pass |
| T-CAL-046 | NF-CAL-04 | script | The helper of the seat returns its day; the keyboard walk chooses the day in the calendar |
| T-CAL-047 | NF-CAL-04 | script | The e2e selectors and `PAGE_READS` stay |
| T-CAL-048 | NF-CAL-03 | script | The bundle budget is at or under the cap |
| T-CAL-049 | NF-CAL-02 | component | Headings stay in order on the time page |
| T-CAL-050 | NF-CAL-02 | component | axe finds no violation on the time page with the calendar |
| T-CAL-051 | F-CAL-05 | component | The day heading and the radio rows keep their time, seats and zone texts |
| T-CAL-052 | F-CAL-06 | component | The calendar never offers a day before the cutoff in the page, and the arrival day is never a past day |
| T-CAL-053 | F-CAL-07 | component | A next page of sessions is said, not hidden: "More sessions exist than the calendar shows" |
| T-CAL-054 | NF-CAL-03 | script | No new dependency; every requirement has a scenario; every T-CAL id of this table is in a test file |

Changed on purpose (reason in the commit message of K-10.2.4): T-SESS-008 (day headings, the notice of a next page, the request without a day), T-SESS-009 (first option "All classes", an unknown class is All classes), T-SESS-010 (the day is chosen first), T-SESS-011 (a grid is allowed, no date input), T-SESS-013 (the day is chosen in the calendar), T-SESS-014 (class groups), T-SESS-015 (a level with no session), T-SESS-016 (no weekday in the sold-out line), T-SESS-017 (one day at a time); T-DM-010 (the pair count 113 becomes 121 per theme). T-CAL-029, T-CAL-030, T-CAL-031, T-CAL-041, T-CAL-044 and the calendar spec were changed after they were first written, with the reason in the commit message.
