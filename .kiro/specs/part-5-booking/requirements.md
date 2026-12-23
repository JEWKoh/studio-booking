# Part 5: Creating a booking, requirements

Format: FRAMEWORK.md section 2.1. One F-ID or NF-ID per requirement, one observable behaviour per line, every line testable, an error code named for every failure path. Contracts, error codes, numbers and rules are defined once in SPEC.md and are referred to here, not repeated. Scenarios are in `features/`, tests in the design.md T table, tasks in tasks.md. This file holds 20 requirements.

Status: reviewed once in batch 5.1 (K-5.1.1) against SPEC.md, FRAMEWORK.md and `contracts/`; corrections are listed in DECISIONS.md D-58. SPEC.md wins any conflict.

### F-BOOK-01: Create a booking with capacity check and reference   (Part 5)

- R1. WHEN a client sends POST /api/v1/bookings/ with session, participants, name, email, the header Idempotency-Key and, optionally, discount_code, shown_total and display_currency (field rules of SPEC.md 5.5) THE system SHALL, in one transaction, check the session, the discount, the price and the capacity in the order of SPEC.md 5.3, create the booking with status confirmed and a unique reference, and answer 201 with a Location header, an ETag and Cache-Control no-store.
- R2. IF a field breaks a rule of SPEC.md 5.5 THEN THE system SHALL answer 400 E_VALIDATION, and IF the session does not exist 404 E_NOT_FOUND, and IF it has started 409 E_SESSION_CLOSED.
- R3. WHEN the reference is made THE system SHALL use the format of SPEC.md 5.5 from a cryptographic source and retry on a collision.
- R4. IF the database is locked longer than its timeout THEN THE system SHALL answer 503 E_BUSY with the header Retry-After 1 and create nothing.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-BOOK-02: Idempotent create   (Part 5)

- R1. WHEN the same Idempotency-Key and the same body are sent again THE system SHALL return the original booking with status 200 and the header Idempotency-Replayed true and create nothing new.
- R2. IF the same key is sent with a different body THEN THE system SHALL answer 409 E_IDEMPOTENCY_CONFLICT.
- R3. IF the key is not a UUID v4 in canonical form THEN THE system SHALL answer 400 E_VALIDATION.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-BOOK-03: Write-once price snapshot and price check on submit   (Part 5)

- R1. WHEN a booking is created THE system SHALL calculate the price on the server and store the write-once snapshot of SPEC.md 5.6 on the booking: class title, unit price, currency, participants, subtotal, discount code, discount amount, total, and when a display currency was shown the display currency, rate, rate date and converted amount.
- R2. WHEN the client sends shown_total and it differs from the server's total THE system SHALL answer 409 E_PRICE_CHANGED with the new breakdown and create nothing.
- R3. WHEN a discount code is sent THE system SHALL check it at step 9 of SPEC.md 5.3 (E_DISCOUNT_INVALID comes before E_PRICE_CHANGED at step 10), take one use of it at step 12 in the same transaction with an atomic conditional update, and IF none is left THEN answer 400 E_DISCOUNT_INVALID and create nothing.
- R4. WHILE a booking exists THE system SHALL NOT let the API or the admin change a snapshot field.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-BOOK-04: E_SESSION_FULL with nearest alternatives   (Part 5)

- R1. IF the session has fewer seats than the participants THEN THE system SHALL answer 409 E_SESSION_FULL with up to 3 nearest sessions of the same class that have enough seats in "alternatives", and create nothing.
- R2. WHEN there is no alternative THE system SHALL answer with an empty list.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-BOOK-05: Console confirmation e-mail   (Part 5)

- R1. WHEN a booking is created THE system SHALL print one confirmation message through the Django console mailer, with the reference, class, time in the studio zone and the SGD total, and send nothing anywhere else.
- R2. IF the name or e-mail has a line break or control character THEN THE system SHALL refuse the booking before any message is built (E_VALIDATION).
- R3. WHEN the check --deploy runs THE system SHALL silence only the mail.E001 check, with the reason in a comment.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-BOOK-06: BookingStore and step guard   (Part 5)

- R1. WHEN a booking step route is opened THE system SHALL read the step from the URL and the class, session and participants from the URL query, and the BookingStore SHALL hold the draft and expose explicit methods only.
- R2. IF an earlier step has no data THEN THE system SHALL redirect to the first missing step, announce why and keep the data that exists.
- R3. WHEN the visitor goes Back or Forward THE system SHALL keep the data.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-BOOK-07: Draft persistence, Draft restored, Start over   (Part 5)

- R1. WHEN the draft changes THE system SHALL save it to kc.draft.v1 with a schema version, and WHEN the app starts THE system SHALL read it once and validate it against the schema.
- R2. WHEN a draft is restored THE system SHALL show "Draft restored" with a "Start over" button, announce it and keep the focus where it was.
- R3. IF the draft is corrupt, tampered or from another schema version THEN THE system SHALL discard it with a message (E_DRAFT_INVALID) and never use it.
- R4. WHEN the booking succeeds or the visitor starts over THE system SHALL remove the draft.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-BOOK-08: Step 2 details form with inline validation and error summary   (Part 5)

- R1. WHEN step 2 is shown THE system SHALL show instructions before the form, a visible label on every field, name and e-mail fields with the right type, autocomplete and inputmode, and the rules of SPEC.md 5.5 as client validation.
- R2. WHEN a field is left THE system SHALL validate it and show an inline error linked with aria-describedby, and SHALL NOT show an error while the visitor types the first time.
- R3. WHEN the visitor submits with errors THE system SHALL show an error summary with links to the fields and move focus to it.
- R4. WHEN the form is valid THE system SHALL go to step 3.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-BOOK-09: Step 3 review with edit links and no-payment notice   (Part 5)

- R1. WHEN step 3 is shown THE system SHALL show the class, time, participants, details and a fresh server quote with the breakdown, an edit link per section, and the notice that no payment is taken.
- R2. WHEN the visitor submits THE system SHALL send the quote's total as shown_total and the draft's idempotency key.
- R3. IF the server answers E_PRICE_CHANGED THEN THE system SHALL explain the change with the new breakdown and require a new confirmation.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-BOOK-10: Step 4 confirmation, .ics download, print stylesheet   (Part 5)

- R1. WHEN the booking succeeds THE system SHALL show step 4 with the reference code, the details from the frozen snapshot, the SGD total, the converted estimate if one was shown, and a button to download a calendar file (.ics) made in the browser.
- R2. WHEN the page is printed THE system SHALL use a print stylesheet that shows the confirmation on one page in light colours.
- R3. WHEN the page is shown THE system SHALL move focus to the step heading and announce the reference.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-11: .ics output rules (escaping, folding, file name)   (Part 5)

- R1. WHEN the .ics file is made THE system SHALL escape text per RFC 5545 (backslash, semicolon, comma and newline), fold lines at 75 octets, remove CR and LF from visitor text, and give the download the file name of the reference code only.
- R2. WHEN the file is parsed THE system SHALL show exactly the expected properties and no property made from visitor text.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-13: Log and mail output rules (no newlines, no personal data)   (Part 5)

- R1. WHEN the server logs an event or builds a mail THE system SHALL NOT write visitor text with a line break or personal data (name, e-mail) to a log, and a reference code may be logged.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-16: Hostile corpus on the booking API   (Part 5)

- R1. WHEN the hostile corpus is sent to the booking API THE system SHALL reject each forbidden value with E_VALIDATION, store each allowed value exactly as typed and return it as JSON text, never executed.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-17: Hostile corpus in Angular component tests   (Part 5)

- R1. WHEN the hostile corpus is rendered in Angular component tests THE system SHALL show each value as text, with no new element and no script run.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-21: Cache-Control no-store on booking responses   (Part 5)

- R1. WHEN a booking response is sent THE system SHALL send Cache-Control no-store.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-A11Y-08: Form accessibility (labels, instructions, errors linked, summary focus)   (Part 5)

- R1. WHEN a form is shown THE system SHALL put the instructions before the form, give every field a visible label, link errors with aria-describedby, show an error summary that takes focus and ask nothing twice in the flow.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-DM-08: Print is always light   (Part 5)

- R1. WHEN a page is printed THE system SHALL use light colours whatever the theme.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-FE-05: Input types, autocomplete tokens, inputmode, no silent truncation, paste allowed   (Part 5)

- R1. WHEN a form field is shown THE system SHALL use the right input type, an autocomplete token for name and e-mail, an inputmode where it helps, allow paste, associate the label, and never cut the visitor's text silently by maxlength.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-PRICE-03: Snapshot unchanged after class price change or code deletion   (Part 5)

- R1. WHEN the class price changes or a discount code is deleted after a booking THE system SHALL leave every existing booking snapshot unchanged, and the confirmation page, the .ics and the manage page SHALL show the snapshot, never the live price.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-ST-01: One owner per piece of state   (Part 5)

- R1. WHEN state is held THE system SHALL keep one owner per piece of state as the table of SPEC.md section 6 says, and copy it only through an explicit named action.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.
