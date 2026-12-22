@area-resilience
Feature: Resilience

  # F-RATE-01: Scoped throttles trip at the exact number and reset (Part 7, batch 7.2)

  @F-RATE-01 @part7
  Scenario: Each scope trips at exactly its number
    Given each scope of SPEC.md 5.4 and a frozen clock
    When requests are sent up to the number and one more
    Then the last request answers 429 and the others do not

  @F-RATE-01 @part7
  Scenario: The counter resets after the window
    Given a tripped scope
    When the clock moves past the window
    Then the next request is accepted

  @F-RATE-01 @part7
  Scenario: A forged forwarding header does not help
    Given a tripped scope
    When requests carry changing "X-Forwarded-For" values
    Then they still answer 429

  @F-RATE-01 @part7
  Scenario: Scopes are independent
    Given the booking_create scope is tripped
    When the classes list is requested
    Then it answers 200

  # F-RATE-02: 429 shape with Retry-After and E_RATE_LIMIT (Part 7, batch 7.2)

  @F-RATE-02 @part7
  Scenario: The 429 shape
    Given a tripped scope
    When the next request is read
    Then the status is 429, "Retry-After" is a positive integer, the code is "E_RATE_LIMIT" and retry_after equals the header

  @F-RATE-02 @part7
  Scenario: The throttle comes before validation
    Given a tripped scope and an invalid body
    When the request is sent
    Then the answer is 429 and not 400

  # F-RATE-03: No throttle bypass (check script) (Part 7, batch 7.2)

  @F-RATE-03 @part7
  Scenario: An environment-driven rate fails
    Given a settings file with a rate read from os.environ
    When the no-bypass check runs
    Then it exits with a non-zero code

  @F-RATE-03 @part7
  Scenario: The rates equal the spec
    Given settings whose rates equal SPEC.md 5.4
    When the no-bypass check runs
    Then it exits with code 0

  @F-RATE-03 @part7
  Scenario: A test setting that raises a rate fails
    Given a test settings file that overrides a throttle rate
    When the no-bypass check runs
    Then it exits with a non-zero code

  # F-RATE-04: Client reads Retry-After, waits, disables the action (Part 7, batch 7.2)

  @F-RATE-04 @part7
  Scenario: The wait is shown
    Given a 429 with Retry-After 20
    When the client handles it
    Then the message says to wait 20 seconds and the button is disabled

  @F-RATE-04 @part7
  Scenario: The button is enabled after the wait
    Given the wait has passed
    When the time moves on
    Then the button is enabled again

  @F-RATE-04 @part7
  Scenario: No blind retry
    Given a 429
    When the client handles it
    Then no new request is sent until the visitor acts after the wait

  # F-CONC-01: Parallel bookings never exceed capacity (real server) (Part 7, batch 7.3)

  @F-CONC-01 @part7
  Scenario: Parallel requests against the real server
    Given a session with 4 seats and 8 parallel single-seat booking requests with different keys to a running server
    When all finish
    Then 4 answer 201, 4 answer 409 "E_SESSION_FULL" and the confirmed total is 4

  @F-CONC-01 @part7
  Scenario: The same key in parallel books once
    Given the throttle window has passed and 8 parallel requests with the same Idempotency-Key
    When all finish
    Then exactly one booking exists

  @F-CONC-01 @part7
  Scenario: A lock timeout is not a booking
    Given the database is locked longer than its timeout
    When a booking is posted
    Then the answer is 503 "E_BUSY" and no booking exists

  # F-CONC-02: Parallel bookings never exceed a code's last use (real server) (Part 7, batch 7.3)

  @F-CONC-02 @part7
  Scenario: The last use is taken once
    Given the throttle window has passed and a code with 1 use left and 6 parallel bookings that use it on a real server
    When all finish
    Then one booking has the discount and the other 5 answer 400 "E_DISCOUNT_INVALID"

  @F-CONC-02 @part7
  Scenario: The used count is exact
    Given the same run
    When used_count is read
    Then it equals the maximum total uses

  # F-REC-01: Slot taken: alternatives offered, details kept (Part 7, batch 7.4)

  @F-REC-01 @part7
  Scenario: Alternatives are offered
    Given the slot was taken
    When the visitor submits
    Then the page shows alternatives and the typed details are still in the form

  @F-REC-01 @part7
  Scenario: Picking an alternative
    Given the alternatives
    When the visitor picks one
    Then the review shows the new time and the same details

  @F-REC-01 @part7
  Scenario: No data lost
    Given the failure
    When the draft is read
    Then it still holds the details

  # F-REC-02: Failed request: clear message, Retry with the same key (Part 7, batch 7.4)

  @F-REC-02 @part7
  Scenario: A failed submit can be retried
    Given the server is unreachable on submit
    When the visitor activates "Retry" after it returns
    Then the booking is created once

  @F-REC-02 @part7
  Scenario: The same key is reused
    Given a failed submit
    When the retry is sent
    Then its Idempotency-Key equals the first

  @F-REC-02 @part7
  Scenario: The message is clear
    Given E_NETWORK
    When the page handles it
    Then it says the request did not reach the server and that nothing was booked yet

  # F-REC-03: Offline banner (Part 7, batch 7.4)

  @F-REC-03 @part7
  Scenario: The banner appears offline
    Given the browser goes offline
    When the app handles the event
    Then the banner "You are offline" is shown and announced

  @F-REC-03 @part7
  Scenario: The banner goes away
    Given the browser comes back online
    When the app handles the event
    Then the banner is removed

  # NF-TIME-01: Time display tested with a fixed time zone in CI (Part 7, batch 7.4)

  @NF-TIME-01 @part7
  Scenario: Fixed zone run
    Given the test run with TZ "Asia/Singapore"
    When the time display tests run
    Then they pass

  @NF-TIME-01 @part7
  Scenario: A different zone run
    Given the test run with TZ "America/New_York"
    When the time display tests run
    Then they pass and show the visitor time
