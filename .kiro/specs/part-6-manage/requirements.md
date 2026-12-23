# Part 6: Managing a booking, requirements

Format: FRAMEWORK.md section 2.1. One F-ID or NF-ID per requirement, one observable behaviour per line, every line testable, an error code named for every failure path. Contracts, error codes, numbers and rules are defined once in SPEC.md and are referred to here, not repeated. Scenarios are in `features/`, tests in the design.md T table, tasks in tasks.md. This file holds 9 requirements.

Status: reviewed once in batch 6.1 (K-6.1.1) against SPEC.md, FRAMEWORK.md and `contracts/`; SPEC.md wins any conflict. Changes: F-MAN-03 R2 and F-MAN-04 R3 name E_SESSION_CLOSED and E_NOT_FOUND for a session, as SPEC.md 5.3 (check order 12) and docs/API.md 4.10 say.

### F-MAN-01: Look up a booking by reference and e-mail (uniform not found)   (Part 6)

- R1. WHEN a client sends GET /api/v1/bookings/{reference}/ with the header X-Booking-Email THE system SHALL return the booking with its frozen snapshot, status, version and ETag when the reference and the e-mail match (e-mail compared without regard to case).
- R2. IF the reference does not exist or the e-mail does not match THEN THE system SHALL answer 404 E_NOT_FOUND with the same status, body and headers for both cases.
- R3. IF the e-mail header is missing or not well formed THEN THE system SHALL answer 400 E_VALIDATION.
- R4. WHEN the lookup is answered THE system SHALL send Cache-Control no-store and change no data.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-MAN-02: Cancel as a status change   (Part 6)

- R1. WHEN a client sends PATCH with {"status": "cancelled"}, X-Booking-Email and a matching If-Match THE system SHALL set the status to cancelled, raise the version, give back the discount use and answer 200 with the new ETag, and the row SHALL stay.
- R2. IF the booking is already cancelled THEN THE system SHALL answer 409 E_STATE_CONFLICT.
- R3. IF the session has started THEN THE system SHALL answer 409 E_SESSION_CLOSED.
- R4. WHILE the API is used THE system SHALL expose no DELETE verb.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-MAN-03: Restore a cancelled booking while seats remain   (Part 6)

- R1. WHEN a client sends PATCH with {"status": "confirmed"} for a cancelled booking and the session still has room and has not started THE system SHALL set it back to confirmed, raise the version, take the discount use again and answer 200.
- R2. IF the session has no room THEN THE system SHALL answer 409 E_SESSION_FULL, and IF the discount has no use left 400 E_DISCOUNT_INVALID, and IF the booking is confirmed 409 E_STATE_CONFLICT, and IF the session has started 409 E_SESSION_CLOSED.
- R3. WHEN a booking is restored THE system SHALL keep its frozen snapshot unchanged.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-MAN-04: Change session with If-Match version   (Part 6)

- R1. WHEN a client sends PATCH with {"session": <id>} and a matching If-Match THE system SHALL move the booking to that session of the same class when it has room and has not started, raise the version and keep the frozen price.
- R2. IF If-Match is missing THEN THE system SHALL answer 428 E_PRECONDITION_REQUIRED, and IF it does not match the version 412 E_VERSION_CONFLICT.
- R3. IF the session belongs to another class THEN THE system SHALL answer 400 E_VALIDATION naming "session", and IF it has no room 409 E_SESSION_FULL with alternatives, and IF the booking is cancelled 409 E_STATE_CONFLICT, and IF the session has started 409 E_SESSION_CLOSED, and IF the session does not exist 404 E_NOT_FOUND.
- R4. WHEN two clients change the same booking with the same version THE system SHALL accept one and answer E_VERSION_CONFLICT to the other.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-MAN-05: Manage page lookup   (Part 6)

- R1. WHEN /manage is shown THE system SHALL show a form with a labelled reference field and a labelled e-mail field, instructions first, and a button "Find my booking".
- R2. WHEN a booking is found THE system SHALL show it from the frozen snapshot with its status and the actions that apply.
- R3. IF the answer is E_NOT_FOUND THEN THE system SHALL show one message that does not say which of the two was wrong, and keep what was typed.
- R4. WHEN the lookup is made THE system SHALL NOT store the typed reference or e-mail in the browser.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-MAN-06: Cancel dialog and toast with Undo and no timer   (Part 6)

- R1. WHEN the visitor activates "Cancel booking" THE system SHALL open a dialog that traps focus, names the booking and the consequence, and returns focus to the button when closed.
- R2. WHEN the booking is cancelled THE system SHALL show a toast with an Undo button that stays until dismissed, with no timer, and announce the result.
- R3. WHEN the visitor activates Undo THE system SHALL restore the booking.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-MAN-07: Restore action stays while seats remain   (Part 6)

- R1. WHILE a booking is cancelled and its session has room and has not started THE system SHALL show a "Restore booking" action on the manage page, after the toast is gone, with no timer.
- R2. IF the session has no room THEN THE system SHALL show a text reason and a link to book again.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-MAN-08: Change time on the manage page   (Part 6)

- R1. WHEN the visitor activates "Change time" THE system SHALL show the other sessions of the same class with seats as a list of options, and send the choice with the booking's version.
- R2. IF the answer is E_VERSION_CONFLICT THEN THE system SHALL say the booking changed, load the latest and keep the visitor's choice for a new try.
- R3. IF the answer is E_SESSION_FULL THEN THE system SHALL offer the alternatives.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-A11Y-09: No timeouts, no drag-only interaction   (Part 6)

- R1. WHEN the visitor uses the manage page THE system SHALL have no timeout that the visitor cannot extend or avoid, and no interaction that needs dragging.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.
