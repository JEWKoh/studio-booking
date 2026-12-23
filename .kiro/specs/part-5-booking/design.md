# Part 5: Creating a booking, design

Format: FRAMEWORK.md section 2.3. This design refers to SPEC.md for contracts (endpoints 5.2, error codes and check order 5.3, throttle scopes 5.4, input rules 5.5, money 5.6, time and studio facts 5.7, headers 5.9, storage 5.10, routes 5.11, state ownership 6). It never redefines one. Decisions are in DECISIONS.md.

## 1. Purpose and boundaries

Builds booking creation with a capacity check, idempotency, the write-once price snapshot, E_SESSION_FULL with alternatives, the console confirmation e-mail, the reference format and the log and mail output rules, then the BookingStore (SignalStore), step guard, draft persistence and steps 2 to 4 (details, review, confirmation with the .ics file and print styles).

- Owns: Booking creation service, snapshot fields, console mailer, BookingStore, draft storage, steps 2 to 4, .ics builder.
- Never does: take a payment, send a real e-mail, change or cancel a booking (Part 6), throttle (Part 7).
- Handed over from Part 4 (PROGRESS.md, D-54): the create-path versions of T-PRICE-032 (race between review and submit), T-PRICE-046 and T-PRICE-047 (converted amount only as shown), the discount use count and the order 9 and 10 of SPEC.md 5.3 for bookings. They are tested in batch 5.2 together with the T-BOOK rows.
- T-PRICE-050 ("the manage view shows the snapshot"): `GET /api/v1/bookings/{reference}/` is built in Part 6 (batch 6.2). In Part 5 the test reads the snapshot through the create response, the replay response and the model; Part 6 repeats it on the GET (D-58).
- The mail setting: DECISIONS.md D-20 says to read `topics/email.txt`, section "Configuring mailers", of the installed Django before writing the `MAILERS` entry; batch 5.2 does that and does not guess the dictionary shape.

## 2. Endpoints

| Method | Path | Caller roles | Request schema | Response schema | Errors | F-IDs |
|---|---|---|---|---|---|---|
| POST | /api/v1/bookings/ | visitor (anonymous, guest) | bookings.create.request (header Idempotency-Key) | bookings.create.response (201), bookings.create-replay.response (200), bookings.create-full.response, bookings.create-price-changed.response | E_MALFORMED_JSON, E_VALIDATION, E_NOT_FOUND, E_SESSION_CLOSED, E_DISCOUNT_INVALID, E_PRICE_CHANGED, E_SESSION_FULL, E_IDEMPOTENCY_CONFLICT, E_PAYLOAD_TOO_LARGE, E_UNSUPPORTED_MEDIA_TYPE, E_BUSY (E_RATE_LIMIT arrives with the throttle in Part 7) | F-BOOK-01 to F-BOOK-05 |

Check order for this endpoint is in SPEC.md 5.3.

## 3. Errors

| Code | HTTP | When | Safe message |
|---|---|---|---|
| E_MALFORMED_JSON | 400 | body is not valid JSON or not an object | The request could not be read. |
| E_VALIDATION | 400 | a field breaks a rule of SPEC.md 5.5 | Some details need fixing. |
| E_NOT_FOUND | 404 | unknown route, slug, session or booking (wrong e-mail looks the same) | We could not find that. |
| E_SESSION_CLOSED | 409 | session has started | That session has already started. |
| E_DISCOUNT_INVALID | 400 | a code can not be used (one answer for every reason) | This code can not be used. |
| E_PRICE_CHANGED | 409 | shown_total differs; new quote in the body | The price changed. Please check the new price. |
| E_SESSION_FULL | 409 | not enough seats; alternatives in the body | That time is full. Here are the nearest times with room. |
| E_IDEMPOTENCY_CONFLICT | 409 | same key, different body | This request was already used for a different booking. |
| E_PAYLOAD_TOO_LARGE | 413 | body over 16384 bytes | The request is too large. |
| E_UNSUPPORTED_MEDIA_TYPE | 415 | content type is not application/json | Only JSON is accepted. |
| E_BUSY | 503 | database lock timeout (header Retry-After 1) | The studio system is busy. Please try again. |
| E_INTERNAL | 500 | unexpected error | Something went wrong on our side. Nothing was booked. |
| E_DRAFT_INVALID | client only | stored draft failed its schema (client only) | Your saved draft could not be used and was removed. |

E_DRAFT_INVALID is a client-only code (SPEC.md 5.3).

## 4. Trust boundaries

- Anonymous guest. Every field validated on the server by SPEC.md 5.5; the client validates for helpfulness only.
- The server recalculates the price and the seats; it trusts nothing but the session id, participants, code, name, e-mail and shown_total as claims to check.
- The draft in localStorage is validated against a schema when read; a tampered draft is discarded.
- Names and e-mails with line breaks are refused before a mail is built.

## 5. Data

- Booking rows with the write-once snapshot (SPEC.md 5.6). Booking write runs in one transaction with the capacity check (D-09) and the discount use.
- Browser: kc.draft.v1 (SPEC.md 5.10). The confirmation page reads the snapshot, never the live price.

## 6. F table

Every requirement of this Part (F- and NF-IDs). Requirement text is in requirements.md.

| F-ID | Requirement | Scenario file | Part |
|---|---|---|---|
| F-BOOK-01 | Create a booking with capacity check and reference | features/booking.feature | 5 |
| F-BOOK-02 | Idempotent create | features/booking.feature | 5 |
| F-BOOK-03 | Write-once price snapshot and price check on submit | features/booking.feature | 5 |
| F-BOOK-04 | E_SESSION_FULL with nearest alternatives | features/booking.feature | 5 |
| F-BOOK-05 | Console confirmation e-mail | features/booking.feature | 5 |
| F-BOOK-06 | BookingStore and step guard | features/booking.feature | 5 |
| F-BOOK-07 | Draft persistence, Draft restored, Start over | features/booking.feature | 5 |
| F-BOOK-08 | Step 2 details form with inline validation and error summary | features/booking.feature | 5 |
| F-BOOK-09 | Step 3 review with edit links and no-payment notice | features/booking.feature | 5 |
| F-BOOK-10 | Step 4 confirmation, .ics download, print stylesheet | features/booking.feature | 5 |
| NF-SEC-11 | .ics output rules (escaping, folding, file name) | features/security.feature | 5 |
| NF-SEC-13 | Log and mail output rules (no newlines, no personal data) | features/security.feature | 5 |
| NF-SEC-16 | Hostile corpus on the booking API | features/security.feature | 5 |
| NF-SEC-17 | Hostile corpus in Angular component tests | features/security.feature | 5 |
| NF-SEC-21 | Cache-Control no-store on booking responses | features/security.feature | 5 |
| NF-A11Y-08 | Form accessibility (labels, instructions, errors linked, summary focus) | features/accessibility.feature | 5 |
| NF-DM-08 | Print is always light | features/darkmode.feature | 5 |
| NF-FE-05 | Input types, autocomplete tokens, inputmode, no silent truncation, paste allowed | features/quality.feature | 5 |
| NF-PRICE-03 | Snapshot unchanged after class price change or code deletion | features/pricing.feature | 5 |
| NF-ST-01 | One owner per piece of state | features/booking.feature | 5 |

## 7. T table

Each T-ID covers exactly one F-ID or NF-ID. A test name carries its T-ID (FRAMEWORK.md 1.1). Levels: unit, API, component, e2e. "unit" for a script means a node --test test; "e2e" tests run in GitHub Actions only.

| T-ID | F-ID | Level | Description |
|---|---|---|---|
| T-BOOK-001 | F-BOOK-01 | API | A booking is created |
| T-BOOK-002 | F-BOOK-01 | API | Location and caching headers |
| T-BOOK-003 | F-BOOK-01 | API | Participants outside 1 to 4 are refused |
| T-BOOK-004 | F-BOOK-01 | API | A missing Idempotency-Key is refused |
| T-BOOK-005 | F-BOOK-01 | API | An unknown session |
| T-BOOK-006 | F-BOOK-01 | API | A session in the past |
| T-BOOK-007 | F-BOOK-01 | API | References are unique |
| T-BOOK-008 | F-BOOK-01 | unit | Contract: HttpBookingApi and DemoBookingApi both pass the examples of contracts/ for this requirement |
| T-BOOK-009 | F-BOOK-02 | API | A retry returns the same booking |
| T-BOOK-010 | F-BOOK-02 | API | A retry creates no second booking |
| T-BOOK-011 | F-BOOK-02 | API | A different body with the same key |
| T-BOOK-012 | F-BOOK-02 | API | A malformed key is refused |
| T-BOOK-013 | F-BOOK-02 | unit | Contract: HttpBookingApi and DemoBookingApi both pass the examples of contracts/ for this requirement |
| T-BOOK-014 | F-BOOK-03 | API | The snapshot is stored |
| T-BOOK-015 | F-BOOK-03 | API | A stale total is refused |
| T-BOOK-016 | F-BOOK-03 | API | A discount use is taken |
| T-BOOK-017 | F-BOOK-03 | API | A used-up code is refused |
| T-BOOK-018 | F-BOOK-03 | API | Snapshot fields are write-once |
| T-BOOK-019 | F-BOOK-03 | unit | Contract: HttpBookingApi and DemoBookingApi both pass the examples of contracts/ for this requirement |
| T-BOOK-020 | F-BOOK-04 | API | A full session gives alternatives |
| T-BOOK-021 | F-BOOK-04 | API | Alternatives have enough seats |
| T-BOOK-022 | F-BOOK-04 | API | No alternative |
| T-BOOK-023 | F-BOOK-04 | API | Nothing is created |
| T-BOOK-024 | F-BOOK-04 | unit | Contract: HttpBookingApi and DemoBookingApi both pass the examples of contracts/ for this requirement |
| T-BOOK-025 | F-BOOK-05 | API | A message is printed |
| T-BOOK-026 | F-BOOK-05 | API | Nothing is sent outside |
| T-BOOK-027 | F-BOOK-05 | API | A name with a line break is refused |
| T-BOOK-028 | F-BOOK-05 | API | Only one check is silenced |
| T-BOOK-029 | F-BOOK-06 | component | The guard blocks a skipped step |
| T-BOOK-030 | F-BOOK-06 | component | The step comes from the URL |
| T-BOOK-031 | F-BOOK-06 | component | Back and Forward keep the data |
| T-BOOK-032 | F-BOOK-06 | component | The store changes only through methods |
| T-BOOK-033 | F-BOOK-07 | component | The draft is saved |
| T-BOOK-034 | F-BOOK-07 | component | The draft is restored after reload |
| T-BOOK-035 | F-BOOK-07 | component | Start over |
| T-BOOK-036 | F-BOOK-07 | component | A tampered draft is discarded |
| T-BOOK-037 | F-BOOK-07 | component | An old schema is discarded |
| T-BOOK-038 | F-BOOK-07 | component | The draft is removed after booking |
| T-BOOK-039 | F-BOOK-08 | component | Inline error after leaving the field |
| T-BOOK-040 | F-BOOK-08 | component | No error while typing the first time |
| T-BOOK-041 | F-BOOK-08 | component | The error summary takes focus |
| T-BOOK-042 | F-BOOK-08 | component | Fields have labels and tokens |
| T-BOOK-043 | F-BOOK-08 | component | A valid form continues |
| T-BOOK-044 | F-BOOK-09 | component | The review shows the sections |
| T-BOOK-045 | F-BOOK-09 | component | Edit links go back |
| T-BOOK-046 | F-BOOK-09 | component | The no-payment notice |
| T-BOOK-047 | F-BOOK-09 | component | A price change needs a new confirmation |
| T-BOOK-048 | F-BOOK-09 | component | The review does not ask again |
| T-BOOK-049 | F-BOOK-10 | component | The confirmation shows the reference and the snapshot |
| T-BOOK-050 | F-BOOK-10 | component | The calendar file downloads |
| T-BOOK-051 | F-BOOK-10 | component | The page uses the snapshot not the live price |
| T-BOOK-052 | F-BOOK-10 | component | Focus and announcement |
| T-BOOK-053 | F-BOOK-10 | component | Print is on one page |
| T-SEC-034 | NF-SEC-11 | component | Special characters are escaped |
| T-SEC-035 | NF-SEC-11 | component | A fake property line stays text |
| T-SEC-036 | NF-SEC-11 | component | Lines are folded |
| T-SEC-037 | NF-SEC-11 | component | The file name is the reference |
| T-SEC-038 | NF-SEC-11 | component | The file parses with the expected properties |
| T-SEC-041 | NF-SEC-13 | API | Logs hold no personal data |
| T-SEC-042 | NF-SEC-13 | API | A newline is not logged |
| T-SEC-046 | NF-SEC-16 | API | Corpus on the booking API |
| T-SEC-047 | NF-SEC-16 | API | No 500 from the corpus |
| T-SEC-048 | NF-SEC-17 | component | Corpus in the details form and review |
| T-SEC-049 | NF-SEC-17 | component | Corpus in the .ics builder |
| T-SEC-055 | NF-SEC-21 | API | No-store on booking responses |
| T-A11Y-013 | NF-A11Y-08 | component | Instructions come first |
| T-A11Y-014 | NF-A11Y-08 | component | Errors are linked |
| T-A11Y-015 | NF-A11Y-08 | component | Nothing is asked twice |
| T-DM-017 | NF-DM-08 | component | Print is light in dark theme |
| T-FE-009 | NF-FE-05 | component | Input types and tokens |
| T-FE-010 | NF-FE-05 | component | Paste is allowed |
| T-FE-011 | NF-FE-05 | component | No silent truncation |
| T-PRICE-048 | NF-PRICE-03 | API | Price change leaves the snapshot |
| T-PRICE-049 | NF-PRICE-03 | API | Deleting a code leaves the snapshot |
| T-PRICE-050 | NF-PRICE-03 | API | The manage view shows the snapshot |
| T-ST-001 | NF-ST-01 | unit | Each piece of state has one owner |
| T-ST-002 | NF-ST-01 | component | The store reads the URL only through syncFromUrl |
