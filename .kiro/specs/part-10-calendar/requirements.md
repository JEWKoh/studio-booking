# Part 10: A calendar to choose the day, requirements

Format: FRAMEWORK.md section 2.1. Contracts, numbers and rules are in SPEC.md and are not repeated. Scenarios are in `features/calendar.feature` (tag `@part10`), tests in design.md (T-CAL-001 to T-CAL-054), tasks in tasks.md. Decisions: D-117 (calendar design), D-118 (cutoff date and the Pages clock), D-119 (bundle).

Status: the owner asked whether a calendar is better than a day-of-the-week select and a long list of all days. It is: the day is the thing the visitor knows ("Saturday the 26th"), a weekday select cannot say which Saturday, and a month grid shows at once which days have a class. The sandbox has no browser: the look and the layout shift are unverified until the owner's check.

Owner request: (1) choose a date in a calendar and see every class and time slot of that day; (2) no class that day: say so; (3) the calendar never allows a past date; the cutoff may be a fixed date; (4) the calendar and the filters are on top, the booking summary is not.

## F-CAL-01: Order of the time page and the booking summary   (Part 10)

- R1. THE system SHALL show on `/book/time`, from top to bottom: the heading and the stepper, the filters (Class, Participants and, with "All classes", Level), the calendar, the list of the sessions of the chosen day, the booking summary, the price area and the Continue row.
- R2. WHILE the viewport is 64rem or wider THE system SHALL show the summary card beside the content, sticky, as before.
- R3. WHILE the viewport is narrower than 64rem THE summary SHALL be below the list and closed by default (`aria-expanded="false"`); the bottom bar with Continue stays as before.
- R4. THE booking summary on the details step SHALL stay above the form (DOM order and place).
- R5. WHEN the page opens with no `session` parameter THE system SHALL choose no session: Continue is disabled and the text beside it says "Choose a time to continue".
- R6. WHEN the page opens with `?session=<id>` (a deep link, "Next available", "Book again", the Home strip) THE system SHALL select that session and its day.

Out of scope: the details, review and confirmation pages, the price area, the class details page.

## F-CAL-02: A month grid with limits   (Part 10)

- R1. THE calendar SHALL show one month as a grid of seven columns (weekday headers) and six rows (always six, so the height never changes), the month and year as a title, and the buttons "Previous month" and "Next month".
- R2. THE first column SHALL be the first day of the week the site already uses: Monday (the `DAYS` list of the site starts with `mon`, D-117). The grid function takes the first weekday as a parameter.
- R3. THE "Previous month" button SHALL be disabled in the month of the cutoff date and the "Next month" button SHALL be disabled in the last month that has a session (in the month of the cutoff date when no session is loaded). A disabled month button stays focusable (`aria-disabled`) so that the focus is not lost.
- R4. WHEN the month changes THE system SHALL announce the new month in the live region.

## F-CAL-03: Days   (Part 10)

- R1. EVERY day of the month SHALL be a button, at least 44 px high (D-117: at least 24 px wide at 320 px), with an accessible name of the form "Saturday 26 December 2026, 3 sessions", "..., 1 session" or "..., no classes".
- R2. A day with a session SHALL show a dot (a shape, not colour alone). A day without a session SHALL be selectable and its name SHALL end with "no classes".
- R3. A day before the cutoff date SHALL be `aria-disabled="true"`, ignore Enter, Space and click, be reachable by the arrow keys but not by Tab, and look different without colour alone (struck-through number and a hatched background), and its name SHALL end with "not available".
- R4. THE cutoff day SHALL be marked (a bar under the number and the words "first day you can choose" in its name).
- R5. THE selected day SHALL have `aria-pressed="true"` and a filled style with a bold number (not colour alone).
- R6. THE cells outside the shown month SHALL be empty, not buttons.

## F-CAL-04: Keyboard   (Part 10)

- R1. THE grid SHALL be one Tab stop (roving `tabindex`): the selected day, else the cutoff day, in the shown month.
- R2. Arrow Left and Right SHALL move the focus by one day and Arrow Up and Down by one week, Home and End to the first and last day of the week, PageUp and PageDown by one month (same day number, or the last day of a shorter month). The month changes with the focus. A move outside the first and the last month of the limits (F-CAL-02 R3) SHALL do nothing.
- R3. Enter and Space SHALL select the focused day (a native button). The focus ring SHALL be visible and not hidden by the sticky header or the bottom bar.

## F-CAL-05: The list of the day   (Part 10)

- R1. THE system SHALL list under the calendar every session of the chosen day for the chosen class, or of ALL classes when "All classes" is chosen, grouped by class with the class name, level, duration and price per person. Each session is the radio row of Part 3 (time, seats left, the reason and "Next available" when it can not be chosen).
- R2. WHEN the chosen day has no session THE system SHALL show "No classes on this day." and say it in the polite live region of the page (`LiveRegionService`: a component owns no region, T-ST-001), with "Choose another day, or try another class." only when another day has a session and a class is chosen (when "All classes" is chosen: "Choose another day."; when no other day has a session and a class is chosen: "Try another class.").
- R3. WHEN the day changes, or a new answer arrives, THE system SHALL show and say the number of sessions of the day ("3 sessions on Saturday 26 December 2026") in the same way. The first text after the page opens is shown and not said, so that the sentence of the route announcer or of a step guard (T-BOOK-029) is not replaced.
- R4. THE first day chosen SHALL be the day of the arrival session when the page came with one, else the first day that has a session (never a day before the cutoff).
- R5. THE "Day of the week" select SHALL be removed. THE Class select (id `time-class`, label "Class", first option "All classes"), the Participants select (`time-participants`) and the Level select (`time-level`, only with "All classes") SHALL keep their ids and labels.

## F-CAL-06: The cutoff date   (Part 10)

- R1. THE calendar SHALL not allow a day before the cutoff date.
- R2. IN the real build THE cutoff date SHALL be today in Asia/Singapore (the backend already hides sessions that started).
- R3. IN the static Pages build THE cutoff date SHALL be the one named constant `PAGES_CUTOFF_DAY` (a comment and D-118); DemoBookingApi SHALL build its sessions from that date, not from the real clock, and the first session SHALL be a few days after it.
- R4. THE cutoff SHALL not weaken a booking rule: DemoBookingApi and the backend still refuse a session at or before their own clock (`E_SESSION_CLOSED`); the Pages clock is the fixed cutoff instant.
- R5. THE visitor SHALL never see the words demo, sample or test.

## F-CAL-07: Requests   (Part 10)

- R1. THE page SHALL build the calendar and the day list from ONE sessions request per class selection (one request, without a `class`, for "All classes"), and filter in the browser.
- R2. A change of month, day, participants or level SHALL send no sessions request.

## NF-CAL-01: No layout shift   (Part 10)

- R1. WHILE the data loads THE calendar SHALL show six week rows of the same size as the loaded calendar, and the day list SHALL keep a reserved minimum height. The budget file stays 0.17473197559780546 and T-PERF-003 and T-PERF-004 must pass; `/book/time` is expected to measure below 0.1 (a target, not a result).

## NF-CAL-02: Accessibility and look   (Part 10)

- R1. THE calendar SHALL work at 320 px without sideways scroll, with the text spacing of WCAG 1.4.12 (flex or grid rows with `min-inline-size: 0`, no `overflow` clip or hidden on text), in the dark theme, in forced colours, with reduced motion (no animation) and in print.
- R2. EVERY new colour pair SHALL be in `scripts/check-contrast.mjs` and pass WCAG 2.2 AA.
- R3. THE headings SHALL stay in order (h1, h2 month, h2 day, h3 class).

## NF-CAL-03: Bundle   (Part 10)

- R1. THE bundle SHALL stay at or under the cap of D-103 (351953 bytes) when it can; a rise over 12 percent of the cap needs a D-nn with before and after bytes, and over 15 percent stops the work.

## NF-CAL-04: The end-to-end helpers keep working   (Part 10)

- R1. THE helpers of `frontend/e2e` that pick a session SHALL choose the day in the calendar first and then the session radio (the first enabled day with a session that has enough free seats, from any class); the ids, names and the keyboard order of Part 8 stay; no test is skipped, weakened or deleted.

Out of scope: any backend, API, limit or seed change; a date library; a date input; a second sessions request per class.
