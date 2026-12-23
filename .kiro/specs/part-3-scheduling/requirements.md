# Part 3: Scheduling, choose a time, requirements

Format: FRAMEWORK.md section 2.1. One F-ID or NF-ID per requirement, one observable behaviour per line, every line testable, an error code named for every failure path. Contracts, error codes, numbers and rules are defined once in SPEC.md and are referred to here, not repeated. Scenarios are in `features/`, tests in the design.md T table, tasks in tasks.md. This file holds 7 requirements.

Status: reviewed once in batch 3.1 (K-3.1.1) against SPEC.md, FRAMEWORK.md and `contracts/`; SPEC.md wins any conflict. Correction: F-SESS-01 R1 names `ordering` and SPEC.md 5.5 allows only `starts_at` for sessions (SPEC.md 5.2 lists no ordering; 5.5 and docs/API.md 4.4 win, D-51). Page size for sessions: default 20, cap 100 (SPEC.md 5.5 and 5.8).

### F-SESS-01: Sessions list API with seats left and filters   (Part 3)

- R1. WHEN a client sends GET /api/v1/sessions/ with class, date, day, level, available_only, ordering, page and page_size THE system SHALL return a paginated list of upcoming sessions with starts_at, class summary, capacity, seats_left and a sold_out flag.
- R2. WHEN seats_left is computed THE system SHALL use capacity minus the participants of the confirmed bookings of the session.
- R3. IF a parameter breaks a rule of SPEC.md 5.5 THEN THE system SHALL answer 400 E_VALIDATION naming the parameter.
- R4. WHEN a session has started THE system SHALL leave it out of the list.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-SESS-02: Step 1 route, class choice, sessions grouped by day   (Part 3)

- R1. WHEN /book/time is opened THE system SHALL show step 1 with the stepper, the chosen class (or a class choice when none is chosen) and the sessions grouped by day with the day as a heading.
- R2. WHEN the visitor chooses a session THE system SHALL put the session id in the URL and enable "Continue".
- R3. WHEN the page is shown THE system SHALL use a list of radio options for the sessions and no pop-up calendar.
- R4. WHILE no session is chosen THE system SHALL explain in text why "Continue" cannot be used.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-SESS-03: Session filters by level and day   (Part 3)

- R1. WHEN the visitor filters by level or by day THE system SHALL show only matching sessions, keep the filter in the URL and announce the count through the live region.
- R2. IF no session matches THEN THE system SHALL say so and offer to clear the filters.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-SESS-04: Sold-out sessions stay visible with reason and next available   (Part 3)

- R1. WHEN a session is sold out THE system SHALL keep it visible, not selectable, with the reason "Sold out" in text and the next available session of the same class as a link.
- R2. WHEN a session has fewer seats than the participants chosen THE system SHALL show "Only N seats left" and make it not selectable.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-SESS-05: Participants control 1 to 4   (Part 3)

- R1. WHEN step 1 is shown THE system SHALL offer a participants control from 1 to 4 with a visible label, keyboard operation and the plural text ("1 person", "2 people").
- R2. WHEN the participants change THE system SHALL put the number in the URL and update which sessions can be selected.
- R3. IF the URL holds a number outside 1 to 4 or a non-number THEN THE system SHALL use 1 and show a note.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-TIME-01: Studio time with zone named plus visitor time   (Part 3)

- R1. WHEN a session time is shown THE system SHALL show it in studio time with the zone named ("10:00 SGT, Asia/Singapore") and WHEN the browser zone differs THE system SHALL also show the visitor's local time, using the Intl API.
- R2. WHEN a day heading is shown THE system SHALL use the studio-zone day.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-FE-07: Dates and money through Intl   (Part 3)

- R1. WHEN a date, time or money value is formatted THE system SHALL use Intl.DateTimeFormat and Intl.NumberFormat, with no hand-built format string.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.
