@area-booking
Feature: Creating a booking

  # F-BOOK-01: Create a booking with capacity check and reference (Part 5, batch 5.2)

  @F-BOOK-01 @part5
  Scenario: A booking is created
    Given a session with 6 seats left
    When the client posts a valid booking for 2 participants
    Then the status is 201, the status field is "confirmed" and the reference matches "KC-" and 8 characters

  @F-BOOK-01 @part5
  Scenario: Location and caching headers
    Given a created booking
    When the response headers are read
    Then Location is "/api/v1/bookings/{reference}/", an ETag is present and Cache-Control is "no-store"

  @F-BOOK-01 @part5
  Scenario: Participants outside 1 to 4 are refused
    Given participants 5
    When the booking is posted
    Then the status is 400 and the code is "E_VALIDATION" naming "participants"

  @F-BOOK-01 @part5
  Scenario: A missing Idempotency-Key is refused
    Given a valid body without the header
    When the booking is posted
    Then the status is 400 and the code is "E_VALIDATION" naming "Idempotency-Key"

  @F-BOOK-01 @part5
  Scenario: An unknown session
    Given the session id 999999
    When the booking is posted
    Then the status is 404 and the code is "E_NOT_FOUND"

  @F-BOOK-01 @part5
  Scenario: A session in the past
    Given a session that has started
    When the booking is posted
    Then the status is 409 and the code is "E_SESSION_CLOSED"

  @F-BOOK-01 @part5
  Scenario: References are unique
    Given 500 bookings created in a test
    When their references are collected
    Then all are different and all match the format

  # F-BOOK-02: Idempotent create (Part 5, batch 5.2)

  @F-BOOK-02 @part5
  Scenario: A retry returns the same booking
    Given a booking created with a key
    When the same key and body are posted again
    Then the status is 200, the reference is the same and "Idempotency-Replayed" is "true"

  @F-BOOK-02 @part5
  Scenario: A retry creates no second booking
    Given a booking created with a key
    When the same request is sent twice more
    Then the database holds one booking for that key

  @F-BOOK-02 @part5
  Scenario: A different body with the same key
    Given a booking created with a key
    When the same key is sent with participants changed
    Then the status is 409 and the code is "E_IDEMPOTENCY_CONFLICT"

  @F-BOOK-02 @part5
  Scenario: A malformed key is refused
    Given the key "not-a-uuid"
    When the booking is posted
    Then the status is 400 and the code is "E_VALIDATION"

  # F-BOOK-03: Write-once price snapshot and price check on submit (Part 5, batch 5.2)

  @F-BOOK-03 @part5
  Scenario: The snapshot is stored
    Given the class "wheel-throwing-basics" at 85.00 and code SAMPLE10
    When 2 participants are booked
    Then the booking holds unit price "85.00", subtotal "170.00", discount "17.00", total "153.00" and class title "Wheel throwing basics"

  @F-BOOK-03 @part5
  Scenario: A stale total is refused
    Given the price changed after the quote
    When the booking is posted with the old shown_total
    Then the status is 409, the code is "E_PRICE_CHANGED" and no booking exists

  @F-BOOK-03 @part5
  Scenario: A discount use is taken
    Given a code with 1 use left
    When a booking uses it
    Then used_count increases by 1 in the same transaction

  @F-BOOK-03 @part5
  Scenario: A used-up code is refused
    Given a code with 0 uses left
    When a booking posts it
    Then the status is 400 and the code is "E_DISCOUNT_INVALID" and no booking exists

  @F-BOOK-03 @part5
  Scenario: Snapshot fields are write-once
    Given a booking
    When the API is sent a total in the create body, the model is saved with another total and the admin form is opened
    Then the API refuses it with E_VALIDATION, the model refuses it and the admin shows the field read-only
    # PATCH of a booking is built in Part 6 (SPEC.md 4.7); batch 6.2 repeats this scenario with a total in a PATCH body.

  # F-BOOK-04: E_SESSION_FULL with nearest alternatives (Part 5, batch 5.2)

  @F-BOOK-04 @part5
  Scenario: A full session gives alternatives
    Given a sold-out session and later sessions of the same class with seats
    When a booking is posted for it
    Then the status is 409, the code is "E_SESSION_FULL" and "alternatives" lists up to 3 sessions of that class

  @F-BOOK-04 @part5
  Scenario: Alternatives have enough seats
    Given 3 participants
    When the alternatives are read
    Then each alternative has at least 3 seats left

  @F-BOOK-04 @part5
  Scenario: No alternative
    Given no other session of the class has room
    When a booking is posted for the full session
    Then "alternatives" is an empty list

  @F-BOOK-04 @part5
  Scenario: Nothing is created
    Given the full session
    When the booking is posted
    Then the number of bookings is unchanged

  # F-BOOK-05: Console confirmation e-mail (Part 5, batch 5.2)

  @F-BOOK-05 @part5
  Scenario: A message is printed
    Given a created booking
    When the mail outbox or console output is read
    Then one message holds the reference and the studio time

  @F-BOOK-05 @part5
  Scenario: Nothing is sent outside
    Given the mailer setting
    When it is read
    Then the backend is the console backend

  @F-BOOK-05 @part5
  Scenario: A name with a line break is refused
    Given the name "Sam\nBcc: evil@example.com"
    When the booking is posted
    Then the status is 400 and no message is built

  @F-BOOK-05 @part5
  Scenario: Only one check is silenced
    Given the settings
    When SILENCED_SYSTEM_CHECKS is read
    Then it holds exactly "mail.E001"

  # F-BOOK-06: BookingStore and step guard (Part 5, batch 5.3)

  @F-BOOK-06 @part5
  Scenario: The guard blocks a skipped step
    Given no session is chosen
    When the visitor opens "/book/review"
    Then the visitor is sent to "/book/time" and the live region says why

  @F-BOOK-06 @part5
  Scenario: The step comes from the URL
    Given the URL "/book/details?class=wheel-throwing-basics&session=12&participants=2"
    When it is opened
    Then the store holds that class, session and participants

  @F-BOOK-06 @part5
  Scenario: Back and Forward keep the data
    Given details were typed on step 2
    When the visitor goes Back and Forward
    Then the typed details are still in the form

  @F-BOOK-06 @part5
  Scenario: The store changes only through methods
    Given BookingStore
    When its public members are listed
    Then state is read-only signals and changes are named methods

  # F-BOOK-07: Draft persistence, Draft restored, Start over (Part 5, batch 5.3)

  @F-BOOK-07 @part5
  Scenario: The draft is saved
    Given the visitor typed a name on step 2
    When kc.draft.v1 is read
    Then it holds the name and the schema version

  @F-BOOK-07 @part5
  Scenario: The draft is restored after reload
    Given a saved draft
    When the page is reloaded
    Then the fields are filled and "Draft restored" is shown

  @F-BOOK-07 @part5
  Scenario: Start over
    Given a restored draft
    When the visitor activates "Start over"
    Then the draft is removed and the form is empty

  @F-BOOK-07 @part5
  Scenario: A tampered draft is discarded
    Given kc.draft.v1 holds a script tag as session
    When the app starts
    Then the draft is discarded and a message says so

  @F-BOOK-07 @part5
  Scenario: An old schema is discarded
    Given kc.draft.v1 has version 0
    When the app starts
    Then the draft is discarded and a message says so

  @F-BOOK-07 @part5
  Scenario: The draft is removed after booking
    Given a successful booking
    When localStorage is read
    Then kc.draft.v1 is absent

  # F-BOOK-08: Step 2 details form with inline validation and error summary (Part 5, batch 5.4)

  @F-BOOK-08 @part5
  Scenario: Inline error after leaving the field
    Given an empty name field
    When the visitor types nothing and leaves the field
    Then an error "Enter your name" is shown and linked by aria-describedby

  @F-BOOK-08 @part5
  Scenario: No error while typing the first time
    Given the e-mail field
    When the visitor types "a"
    Then no error is shown until the field is left

  @F-BOOK-08 @part5
  Scenario: The error summary takes focus
    Given an invalid form
    When the visitor activates "Review booking"
    Then focus is on the error summary and each item links to its field

  @F-BOOK-08 @part5
  Scenario: Fields have labels and tokens
    Given the form
    When the fields are read
    Then the name field has autocomplete "name" and the e-mail field has type "email" and autocomplete "email"

  @F-BOOK-08 @part5
  Scenario: A valid form continues
    Given valid details
    When the visitor activates "Review booking"
    Then the route is "/book/review"

  # F-BOOK-09: Step 3 review with edit links and no-payment notice (Part 5, batch 5.4)

  @F-BOOK-09 @part5
  Scenario: The review shows the sections
    Given a complete draft
    When step 3 opens
    Then it shows class, time, participants, name, e-mail and the price table

  @F-BOOK-09 @part5
  Scenario: Edit links go back
    Given step 3
    When the visitor activates "Edit your details"
    Then the route is "/book/details" with the data kept

  @F-BOOK-09 @part5
  Scenario: The no-payment notice
    Given step 3
    When the page is read
    Then it says no payment is taken and the price is what the studio would charge

  @F-BOOK-09 @part5
  Scenario: A price change needs a new confirmation
    Given the server answers E_PRICE_CHANGED
    When the page handles it
    Then the new breakdown is shown with an explanation and the confirm button needs a new activation

  @F-BOOK-09 @part5
  Scenario: The review does not ask again
    Given step 3
    When the page is read
    Then it shows the details as text and has no field that asks for them again

  # F-BOOK-10: Step 4 confirmation, .ics download, print stylesheet (Part 5, batch 5.4)

  @F-BOOK-10 @part5
  Scenario: The confirmation shows the reference and the snapshot
    Given a created booking
    When step 4 opens
    Then it shows the reference, the frozen class title, the participants and the total in SGD

  @F-BOOK-10 @part5
  Scenario: The calendar file downloads
    Given step 4
    When the visitor activates "Add to calendar"
    Then a file named after the reference with the extension ".ics" is downloaded

  @F-BOOK-10 @part5
  Scenario: The page uses the snapshot not the live price
    Given the class price changed after the booking
    When the confirmation is shown
    Then it shows the frozen total

  @F-BOOK-10 @part5
  Scenario: Focus and announcement
    Given the booking succeeded
    When step 4 opens
    Then focus is on its h1 and the live region holds the reference

  @F-BOOK-10 @part5
  Scenario: Print is on one page
    Given the print stylesheet
    When it is read
    Then it hides the header controls and sets light colours

  # NF-ST-01: One owner per piece of state (Part 5, batch 5.3)

  @NF-ST-01 @part5
  Scenario: Each piece of state has one owner
    Given the ownership table of SPEC.md section 6
    When the code is searched for a second writer of each key
    Then there is none

  @NF-ST-01 @part5
  Scenario: The store reads the URL only through syncFromUrl
    Given BookingStore
    When the URL changes
    Then the store changes only after "syncFromUrl" is called
