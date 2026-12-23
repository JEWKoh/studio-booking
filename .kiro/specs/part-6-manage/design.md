# Part 6: Managing a booking, design

Format: FRAMEWORK.md section 2.3. This design refers to SPEC.md for contracts (endpoints 5.2, error codes and check order 5.3, throttle scopes 5.4, input rules 5.5, money 5.6, time and studio facts 5.7, headers 5.9, storage 5.10, routes 5.11, state ownership 6). It never redefines one. Decisions are in DECISIONS.md.

## 1. Purpose and boundaries

Builds booking lookup by reference and e-mail, cancel as a status change, restore while seats remain, change of session with an If-Match version, and the manage page (lookup, cancel dialog, Undo without a timer, Restore, change time).

- Owns: lookup and PATCH service, ETag and version rules, manage page, ToastService.
- Never does: hard delete, change of class, change of the frozen snapshot.

## 2. Endpoints

| Method | Path | Caller roles | Request schema | Response schema | Errors | F-IDs |
|---|---|---|---|---|---|---|
| GET | /api/v1/bookings/{reference}/ | guest (reference plus header X-Booking-Email) | bookings.get.request | bookings.get.response, bookings.get-not-found.response | E_VALIDATION, E_NOT_FOUND | F-MAN-01 |
| PATCH | /api/v1/bookings/{reference}/ | guest (reference plus X-Booking-Email plus If-Match) | bookings.cancel.request, bookings.restore.request, bookings.change.request, bookings.change-version-conflict.request, bookings.change-precondition-required.request, bookings.change-state-conflict.request | bookings.cancel.response, bookings.restore.response, bookings.change.response, bookings.change-version-conflict.response, bookings.change-precondition-required.response, bookings.change-state-conflict.response | E_VALIDATION, E_NOT_FOUND, E_STATE_CONFLICT, E_SESSION_CLOSED, E_VERSION_CONFLICT, E_PRECONDITION_REQUIRED, E_SESSION_FULL, E_DISCOUNT_INVALID, plus the generic codes of the table in section 3 | F-MAN-02, F-MAN-03, F-MAN-04 |

No DELETE and no PUT exist (405 E_METHOD_NOT_ALLOWED with an Allow header). The throttle scopes booking_lookup and booking_change (SPEC.md 5.4) are built in Part 7 (D-34); until then these two endpoints are unthrottled and E_RATE_LIMIT is not emitted. The e-mail travels in a header, not in the URL (D-13).

## 3. Errors

| Code | HTTP | When | Safe message |
|---|---|---|---|
| E_VALIDATION | 400 | a field breaks a rule of SPEC.md 5.5 | Some details need fixing. |
| E_NOT_FOUND | 404 | unknown route, slug, session or booking (wrong e-mail looks the same) | We could not find that. |
| E_STATE_CONFLICT | 409 | action not allowed in the booking status | This booking can not do that in its current state. |
| E_SESSION_CLOSED | 409 | session has started | That session has already started. |
| E_VERSION_CONFLICT | 412 | If-Match does not match the version | This booking changed. Please load the latest and try again. |
| E_PRECONDITION_REQUIRED | 428 | PATCH without If-Match | The booking version is required. |
| E_SESSION_FULL | 409 | not enough seats; alternatives in the body | That time is full. Here are the nearest times with room. |
| E_DISCOUNT_INVALID | 400 | a code can not be used (one answer for every reason) | This code can not be used. |
| E_MALFORMED_JSON | 400 | PATCH body is not valid JSON or not an object | The request could not be read. |
| E_METHOD_NOT_ALLOWED | 405 | PUT or DELETE | That action is not available here. |
| E_PAYLOAD_TOO_LARGE | 413 | body over the cap of SPEC.md 5.5 | The request is too large. |
| E_UNSUPPORTED_MEDIA_TYPE | 415 | content type is not application/json | Only JSON is accepted. |
| E_BUSY | 503 | database lock timeout | The studio system is busy. Please try again. |
| E_INTERNAL | 500 | unexpected error | Something went wrong on our side. Nothing was booked. |

## 4. Trust boundaries

- Proof of ownership is the reference plus the e-mail. A wrong e-mail and an unknown reference give the same answer.
- The version in If-Match is checked before any change (lost-update protection).
- The typed reference and e-mail on the manage page are never stored in the browser.

## 5. Data

- Booking.status and Booking.version change; the snapshot never changes. Cancel gives the discount use back; restore takes it again (SPEC.md 5.6).

## 6. F table

Every requirement of this Part (F- and NF-IDs). Requirement text is in requirements.md.

| F-ID | Requirement | Scenario file | Part |
|---|---|---|---|
| F-MAN-01 | Look up a booking by reference and e-mail (uniform not found) | features/manage.feature | 6 |
| F-MAN-02 | Cancel as a status change | features/manage.feature | 6 |
| F-MAN-03 | Restore a cancelled booking while seats remain | features/manage.feature | 6 |
| F-MAN-04 | Change session with If-Match version | features/manage.feature | 6 |
| F-MAN-05 | Manage page lookup | features/manage.feature | 6 |
| F-MAN-06 | Cancel dialog and toast with Undo and no timer | features/manage.feature | 6 |
| F-MAN-07 | Restore action stays while seats remain | features/manage.feature | 6 |
| F-MAN-08 | Change time on the manage page | features/manage.feature | 6 |
| NF-A11Y-09 | No timeouts, no drag-only interaction | features/accessibility.feature | 6 |

## 7. T table

Each T-ID covers exactly one F-ID or NF-ID. A test name carries its T-ID (FRAMEWORK.md 1.1). Levels: unit, API, component, e2e. "unit" for a script means a node --test test; "e2e" tests run in GitHub Actions only.

| T-ID | F-ID | Level | Description |
|---|---|---|---|
| T-MAN-001 | F-MAN-01 | API | A match returns the booking |
| T-MAN-002 | F-MAN-01 | API | Wrong e-mail and unknown reference look the same |
| T-MAN-003 | F-MAN-01 | API | A missing e-mail header |
| T-MAN-004 | F-MAN-01 | API | A malformed reference is not found |
| T-MAN-005 | F-MAN-01 | API | The e-mail is not in the URL |
| T-MAN-006 | F-MAN-01 | unit | Contract: HttpBookingApi and DemoBookingApi both pass the examples of contracts/ for this requirement |
| T-MAN-007 | F-MAN-02 | API | Cancel keeps the row |
| T-MAN-008 | F-MAN-02 | API | Seats are freed |
| T-MAN-009 | F-MAN-02 | API | The discount use is given back |
| T-MAN-010 | F-MAN-02 | API | Cancelling twice |
| T-MAN-011 | F-MAN-02 | API | Cancel after the start |
| T-MAN-012 | F-MAN-02 | API | DELETE does not exist |
| T-MAN-013 | F-MAN-02 | unit | Contract: HttpBookingApi and DemoBookingApi both pass the examples of contracts/ for this requirement |
| T-MAN-014 | F-MAN-03 | API | Restore while seats remain |
| T-MAN-015 | F-MAN-03 | API | No restore when full |
| T-MAN-016 | F-MAN-03 | API | Restore of a confirmed booking |
| T-MAN-017 | F-MAN-03 | API | The snapshot stays |
| T-MAN-018 | F-MAN-03 | API | A used-up code blocks the restore |
| T-MAN-019 | F-MAN-03 | unit | Contract: HttpBookingApi and DemoBookingApi both pass the examples of contracts/ for this requirement |
| T-MAN-020 | F-MAN-04 | API | Change to another time of the same class |
| T-MAN-021 | F-MAN-04 | API | The price is kept |
| T-MAN-022 | F-MAN-04 | API | Missing If-Match |
| T-MAN-023 | F-MAN-04 | API | A stale version |
| T-MAN-024 | F-MAN-04 | API | Another class is refused |
| T-MAN-025 | F-MAN-04 | API | A full session |
| T-MAN-026 | F-MAN-04 | API | Two edits do not overwrite each other |
| T-MAN-027 | F-MAN-04 | unit | Contract: HttpBookingApi and DemoBookingApi both pass the examples of contracts/ for this requirement |
| T-MAN-028 | F-MAN-05 | component | Found booking is shown |
| T-MAN-029 | F-MAN-05 | component | Not found |
| T-MAN-030 | F-MAN-05 | component | Nothing is stored |
| T-MAN-031 | F-MAN-05 | component | The page is noindex |
| T-MAN-032 | F-MAN-06 | component | The dialog traps focus |
| T-MAN-033 | F-MAN-06 | component | Focus returns after closing |
| T-MAN-034 | F-MAN-06 | component | The toast has no timer |
| T-MAN-035 | F-MAN-06 | component | Undo restores |
| T-MAN-036 | F-MAN-06 | component | The cancel is announced |
| T-MAN-037 | F-MAN-07 | component | Restore stays after the toast |
| T-MAN-038 | F-MAN-07 | component | No room |
| T-MAN-039 | F-MAN-07 | component | Restore works |
| T-MAN-040 | F-MAN-08 | component | Change time |
| T-MAN-041 | F-MAN-08 | component | A conflict reloads the booking |
| T-MAN-042 | F-MAN-08 | component | A full session offers alternatives |
| T-A11Y-016 | NF-A11Y-09 | component | No timer on the Undo |
| T-A11Y-017 | NF-A11Y-09 | component | No drag-only interaction |
