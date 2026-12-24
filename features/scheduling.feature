@area-scheduling
Feature: Scheduling, choose a time

  # F-SESS-01: Sessions list API with seats left and filters (Part 3, batch 3.2)

  @F-SESS-01 @part3
  Scenario: Sessions with seats left
    Given the seeded sessions
    When the client requests "/api/v1/sessions/?class=wheel-throwing-basics"
    Then every result has class "wheel-throwing-basics", capacity and seats_left

  @F-SESS-01 @part3
  Scenario: Cancelled bookings free seats
    Given a session with a confirmed booking of 2 and a cancelled booking of 3
    When the list is requested
    Then seats_left is capacity minus 2

  @F-SESS-01 @part3
  Scenario: The date filter uses the studio zone
    Given a session at 2027-01-05T02:00:00Z
    When the client requests "?date=2027-01-05"
    Then the session is listed, and "?date=2027-01-04" does not list it

  @F-SESS-01 @part3
  Scenario: available_only hides sold-out sessions
    Given a sold-out session
    When the client requests "?available_only=true"
    Then the sold-out session is not listed and without the filter it is listed with sold_out true

  @F-SESS-01 @part3
  Scenario: A bad date is refused
    Given the seeded sessions
    When the client requests "?date=2027-13-45"
    Then the status is 400 and the code is "E_VALIDATION" naming "date"

  @F-SESS-01 @part3
  Scenario: Sessions are paginated
    Given more sessions than one page
    When the client requests the list
    Then the response has count, next, previous and the default page size

  # F-SESS-02: Step 1 route, class choice, sessions grouped by day (Part 3, batch 3.3)

  @F-SESS-02 @part3
  Scenario: Sessions grouped by day
    Given the class "wheel-throwing-basics"
    When step 1 opens
    Then the sessions of the chosen day are listed under the heading of that day (Part 10: the other days are in the calendar)

  @F-SESS-02 @part3
  Scenario: A class can be chosen from the header entry
    Given the visitor enters the flow from the header with no class
    When step 1 opens
    Then the class choice starts at "All classes", which lists every class of the first day, and a class narrows the list (Part 10)

  @F-SESS-02 @part3
  Scenario: Choosing a session updates the URL
    Given step 1 with sessions
    When the visitor selects the 10:00 session
    Then the URL holds "session=" with its id and "Continue" is enabled

  @F-SESS-02 @part3
  Scenario: Sessions are radio options
    Given step 1
    When the session list is read
    Then each session is a radio input with a text label, the day is chosen in a calendar of buttons (Part 10) and there is no date input

  @F-SESS-02 @part3
  Scenario: Continue explains why it is off
    Given no session is chosen
    When "Continue" is read
    Then the text next to it says "Choose a time to continue"

  # F-SESS-03: Session filters by level and day (Part 3, batch 3.3)

  # Part 10: the weekday select is retired (F-CAL-05 R5, D-117). The day is chosen in the calendar (features/calendar.feature).

  @F-SESS-03 @part3
  Scenario: A day chosen in the calendar shows only that day
    Given step 1 with sessions on several days
    When the visitor picks Saturday 9 January in the calendar
    Then only the sessions of that day show and the live region says the count

  @F-SESS-03 @part3
  Scenario: Level filter when no class is chosen
    Given step 1 with no class chosen
    When the visitor picks level "advanced"
    Then only advanced classes' sessions show

  @F-SESS-03 @part3
  Scenario: No match
    Given a level filter with no session
    When the list renders
    Then the page says no sessions match and offers "Clear filters"

  # F-SESS-04: Sold-out sessions stay visible with reason and next available (Part 3, batch 3.3)

  @F-SESS-04 @part3
  Scenario: Sold-out session stays visible
    Given a sold-out session
    When step 1 renders
    Then it is shown with "Sold out", is not selectable and links to the next available session

  @F-SESS-04 @part3
  Scenario: Not enough seats
    Given a session with 2 seats left and 3 participants
    When step 1 renders
    Then it says "Only 2 seats left" and is not selectable

  @F-SESS-04 @part3
  Scenario: The reason is not by colour only
    Given a sold-out session
    When the card is read in both themes
    Then the reason is text and an icon

  # F-SESS-05: Participants control 1 to 4 (Part 3, batch 3.3)

  @F-SESS-05 @part3
  Scenario: The control has limits
    Given step 1
    When the control is used with the keyboard
    Then it offers 1, 2, 3 and 4 and not 0 or 5

  @F-SESS-05 @part3
  Scenario: Plural text
    Given participants 2
    When the control text is read
    Then it says "2 people"

  @F-SESS-05 @part3
  Scenario: A bad URL value is replaced
    Given the URL "participants=9"
    When step 1 opens
    Then participants is 1 and a note says the number was changed

  # F-TIME-01: Studio time with zone named plus visitor time (Part 3, batch 3.3)

  @F-TIME-01 @part3
  Scenario: Studio time with the zone
    Given a session at 2027-01-05T02:00:00Z
    When it is shown
    Then the text holds "10:00" and "Asia/Singapore"

  @F-TIME-01 @part3
  Scenario: Visitor time when the zone differs
    Given the browser zone is America/New_York
    When the session is shown
    Then the text also shows "21:00" on the previous day with the zone name

  @F-TIME-01 @part3
  Scenario: No extra time in the studio zone
    Given the browser zone is Asia/Singapore
    When the session is shown
    Then only the studio time is shown

  @F-TIME-01 @part3
  Scenario: The day heading uses the studio day
    Given a session at 2027-01-05T17:00:00Z
    When it is grouped
    Then it is under the studio day Wednesday 2027-01-06
