@area-manage
Feature: Managing a booking

  # F-MAN-01: Look up a booking by reference and e-mail (uniform not found) (Part 6, batch 6.2)

  @F-MAN-01 @part6
  Scenario: A match returns the booking
    Given the booking "KC-7QX4M2PD" for "mei.tan@example.com"
    When the client requests it with that e-mail in any letter case
    Then the status is 200 and the body holds the snapshot and the version

  @F-MAN-01 @part6
  Scenario: Wrong e-mail and unknown reference look the same
    Given one booking
    When the client requests it with a wrong e-mail and requests an unknown reference
    Then both answers have the same status, body and headers

  @F-MAN-01 @part6
  Scenario: A missing e-mail header
    Given a request without "X-Booking-Email"
    When the client requests a booking
    Then the status is 400 and the code is "E_VALIDATION"

  @F-MAN-01 @part6
  Scenario: A malformed reference is not found
    Given the reference "kc-1"
    When the client requests it
    Then the status is 404 and the code is "E_NOT_FOUND"

  @F-MAN-01 @part6
  Scenario: The e-mail is not in the URL
    Given the lookup request
    When its URL is read
    Then it holds only the reference

  # F-MAN-02: Cancel as a status change (Part 6, batch 6.2)

  @F-MAN-02 @part6
  Scenario: Cancel keeps the row
    Given a confirmed booking
    When the client cancels it
    Then the status is 200, the booking status is "cancelled" and the row still exists

  @F-MAN-02 @part6
  Scenario: Seats are freed
    Given a cancelled booking of 2
    When the seats left of its session are read
    Then they are 2 higher

  @F-MAN-02 @part6
  Scenario: The discount use is given back
    Given a booking that used SAMPLE10
    When it is cancelled
    Then used_count of SAMPLE10 is one lower

  @F-MAN-02 @part6
  Scenario: Cancelling twice
    Given a cancelled booking
    When it is cancelled again
    Then the status is 409 and the code is "E_STATE_CONFLICT"

  @F-MAN-02 @part6
  Scenario: Cancel after the start
    Given a booking whose session has started
    When it is cancelled
    Then the status is 409 and the code is "E_SESSION_CLOSED"

  @F-MAN-02 @part6
  Scenario: DELETE does not exist
    Given a booking
    When DELETE is sent
    Then the status is 405

  # F-MAN-03: Restore a cancelled booking while seats remain (Part 6, batch 6.2)

  @F-MAN-03 @part6
  Scenario: Restore while seats remain
    Given a cancelled booking and a session with room
    When the client restores it
    Then the status is 200 and the booking is "confirmed"

  @F-MAN-03 @part6
  Scenario: No restore when full
    Given a cancelled booking whose session is now full
    When the client restores it
    Then the status is 409 and the code is "E_SESSION_FULL"

  @F-MAN-03 @part6
  Scenario: Restore of a confirmed booking
    Given a confirmed booking
    When the client sends the restore
    Then the status is 409 and the code is "E_STATE_CONFLICT"

  @F-MAN-03 @part6
  Scenario: The snapshot stays
    Given a booking cancelled and restored
    When the snapshot is read
    Then it equals the snapshot before the cancel

  @F-MAN-03 @part6
  Scenario: A used-up code blocks the restore
    Given a cancelled booking whose code has no use left
    When it is restored
    Then the status is 400 and the code is "E_DISCOUNT_INVALID"

  # F-MAN-04: Change session with If-Match version (Part 6, batch 6.2)

  @F-MAN-04 @part6
  Scenario: Change to another time of the same class
    Given a confirmed booking and another session of the same class with room
    When the client changes the session with the right If-Match
    Then the status is 200, the session is the new one and the version is raised

  @F-MAN-04 @part6
  Scenario: The price is kept
    Given a booking changed to another time
    When its snapshot is read
    Then it is unchanged

  @F-MAN-04 @part6
  Scenario: Missing If-Match
    Given a change without "If-Match"
    When it is sent
    Then the status is 428 and the code is "E_PRECONDITION_REQUIRED"

  @F-MAN-04 @part6
  Scenario: A stale version
    Given a booking at version 3
    When the client sends If-Match "2"
    Then the status is 412 and the code is "E_VERSION_CONFLICT"

  @F-MAN-04 @part6
  Scenario: Another class is refused
    Given a session of a different class
    When the booking is changed to it
    Then the status is 400 and the code is "E_VALIDATION" naming "session"

  @F-MAN-04 @part6
  Scenario: A full session
    Given a full target session
    When the booking is changed to it
    Then the status is 409 and the code is "E_SESSION_FULL"

  @F-MAN-04 @part6
  Scenario: Two edits do not overwrite each other
    Given two clients with the same version
    When both change the session
    Then one gets 200 and the other gets 412

  # F-MAN-05: Manage page lookup (Part 6, batch 6.3)

  @F-MAN-05 @part6
  Scenario: Found booking is shown
    Given a valid reference and e-mail
    When the visitor activates "Find my booking"
    Then the booking is shown with the snapshot and its status

  @F-MAN-05 @part6
  Scenario: Not found
    Given a wrong e-mail
    When the visitor looks up the booking
    Then the message says "We could not find a booking with those details" and the typed values stay

  @F-MAN-05 @part6
  Scenario: Nothing is stored
    Given a lookup
    When localStorage is read
    Then it holds no reference and no e-mail

  @F-MAN-05 @part6
  Scenario: The page is noindex
    Given /manage
    When the head is read
    Then robots is "noindex"

  # F-MAN-06: Cancel dialog and toast with Undo and no timer (Part 6, batch 6.3)

  @F-MAN-06 @part6
  Scenario: The dialog traps focus
    Given the cancel dialog is open
    When Tab is pressed past the last control
    Then focus returns to the first control inside the dialog

  @F-MAN-06 @part6
  Scenario: Focus returns after closing
    Given the dialog is closed with Escape
    When it closes
    Then focus is on "Cancel booking"

  @F-MAN-06 @part6
  Scenario: The toast has no timer
    Given a cancelled booking
    When 60 seconds pass
    Then the toast and its Undo button are still there

  @F-MAN-06 @part6
  Scenario: Undo restores
    Given the toast
    When the visitor activates "Undo"
    Then the booking is confirmed again and the live region says so

  @F-MAN-06 @part6
  Scenario: The cancel is announced
    Given the dialog is confirmed
    When the cancel succeeds
    Then the live region says the booking was cancelled

  # F-MAN-07: Restore action stays while seats remain (Part 6, batch 6.3)

  @F-MAN-07 @part6
  Scenario: Restore stays after the toast
    Given a cancelled booking and the toast dismissed
    When the manage page is read
    Then "Restore booking" is available

  @F-MAN-07 @part6
  Scenario: No room
    Given a cancelled booking whose session is full
    When the manage page is read
    Then it explains in text and links to book again

  @F-MAN-07 @part6
  Scenario: Restore works
    Given "Restore booking"
    When it is activated
    Then the booking is confirmed and announced

  # F-MAN-08: Change time on the manage page (Part 6, batch 6.3)

  @F-MAN-08 @part6
  Scenario: Change time
    Given a found booking
    When the visitor chooses another session and confirms
    Then the booking shows the new time and the same price

  @F-MAN-08 @part6
  Scenario: A conflict reloads the booking
    Given another tab changed the booking
    When the visitor confirms
    Then the page says the booking changed and shows the latest

  @F-MAN-08 @part6
  Scenario: A full session offers alternatives
    Given the chosen session became full
    When the visitor confirms
    Then alternatives are offered and the booking is unchanged
