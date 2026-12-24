@area-calendar
Feature: A calendar to choose the day

  # Part 10, requirements in .kiro/specs/part-10-calendar/requirements.md. The visual result is unverified until the owner's check; no browser ran.

  # F-CAL-01: order of the time page and the booking summary

  @F-CAL-01 @part10
  Scenario: The calendar and the filters come before the booking summary
    Given the time page with a class and sessions
    When the page is read from top to bottom
    Then the stepper, the filters, the calendar, the list of the day, the booking summary and the Continue row follow in that order

  @F-CAL-01 @part10
  Scenario: The summary is closed below the list on a phone
    Given a screen narrower than 64rem on step 1
    When the booking summary is read
    Then it is below the list and its toggle says it is closed

  @F-CAL-01 @part10
  Scenario: The summary stays above the form on the details step
    Given the details step
    When the page is read from top to bottom
    Then the booking summary comes before the form

  @F-CAL-01 @part10
  Scenario: No session is chosen at first
    Given the time page opened with a class and no session
    When Continue is read
    Then it is disabled and the text beside it says "Choose a time to continue"

  @F-CAL-01 @part10
  Scenario: A deep link chooses its session
    Given the time page opened with a session
    When the page has loaded
    Then that session is chosen on its own day and Continue is enabled

  # F-CAL-02: a month grid with limits

  @F-CAL-02 @part10
  Scenario: The month grid has six rows and Monday first
    Given the calendar of December 2026
    When the grid is read
    Then it has a title, seven weekday headers starting with Monday and six rows of seven cells

  @F-CAL-02 @part10
  Scenario: The month buttons stop at the limits
    Given the cutoff month and the last month that has a session
    When "Previous month" is pressed in the cutoff month and "Next month" in the last month
    Then the month does not change and both buttons say they are not available

  # F-CAL-03: days

  @F-CAL-03 @part10
  Scenario: A day with sessions has a name and a dot
    Given a day with 3 sessions
    When the day is read
    Then its name is "Saturday 26 December 2026, 3 sessions" and it shows a dot

  @F-CAL-03 @part10
  Scenario: A day without sessions can be chosen
    Given a day after the cutoff with no session
    When the day is read and pressed
    Then its name ends with "no classes" and it becomes the chosen day

  @F-CAL-03 @part10
  Scenario: A day before the cutoff can not be chosen
    Given a day before the cutoff date
    When the day is pressed
    Then nothing happens, it is not a Tab stop, and it looks different without colour alone

  @F-CAL-03 @part10
  Scenario: The chosen day is marked without colour alone
    Given a chosen day
    When the day is read
    Then it has aria-pressed true, a filled background and a bold number

  # F-CAL-04: keyboard

  @F-CAL-04 @part10
  Scenario: The grid is one Tab stop
    Given the calendar
    When Tab is pressed until the grid is reached
    Then one day has the focus and the next Tab leaves the grid

  @F-CAL-04 @part10
  Scenario: Arrow keys, Home, End and the page keys move the focus
    Given the focus on a day
    When the arrow keys, Home, End, PageUp and PageDown are pressed
    Then the focus moves by day, by week, to the edge of the week and by month, and the month follows the focus

  @F-CAL-04 @part10
  Scenario: Enter and Space choose the focused day
    Given the focus on a day that is open
    When Enter or Space is pressed
    Then the day is chosen and the list shows its sessions

  # F-CAL-05: the list of the day

  @F-CAL-05 @part10
  Scenario: The list shows the sessions of the chosen day
    Given a class with sessions on several days
    When a day is chosen
    Then only the sessions of that day are listed, each as a radio row with time and seats left

  @F-CAL-05 @part10
  Scenario: All classes groups the day by class
    Given "All classes" and a day with sessions of several classes
    When the list is read
    Then the sessions are grouped by class with the class name, level, duration and price per person

  @F-CAL-05 @part10
  Scenario: A day without a session says so
    Given a chosen day with no session
    When the list is read
    Then a polite live region says "No classes on this day." and the hint only when it is true

  @F-CAL-05 @part10
  Scenario: The count is announced when the day changes
    Given a class with sessions
    When another day is chosen
    Then the live region says how many sessions the day has

  @F-CAL-05 @part10
  Scenario: The first chosen day has a session
    Given the time page opened with no session
    When the page has loaded
    Then the first day that has a session is chosen and no earlier day

  @F-CAL-05 @part10
  Scenario: The weekday select is gone
    Given the time page
    When the filters are read
    Then there is no "Day of the week", and Class, Participants and Level keep their ids and labels

  # F-CAL-06: the cutoff date

  @F-CAL-06 @part10
  Scenario: The real build uses today in the studio zone
    Given the real build and a clock at 23:30 UTC
    When the cutoff date is read
    Then it is the next calendar day in Asia/Singapore

  @F-CAL-06 @part10
  Scenario: The static build uses one fixed date
    Given the Pages build
    When the cutoff date and the sessions are read at any real date
    Then the cutoff is the one constant, the first session is three days later and the visitor sees the same days

  @F-CAL-06 @part10
  Scenario: The booking rule still refuses a session in the past
    Given a session at or before the clock of the data
    When it is listed or booked
    Then it is not listed and a booking fails with E_SESSION_CLOSED

  # F-CAL-07: requests

  @F-CAL-07 @part10
  Scenario: One request per class selection
    Given the time page with a class
    When the month, the day, the participants and the level change
    Then no sessions request is sent, and choosing another class sends one

  # NF-CAL-01 to NF-CAL-04

  @NF-CAL-01 @part10
  Scenario: The calendar and the list keep their size while loading
    Given the time page while the sessions load
    When the placeholders are read
    Then the calendar has six rows of the final size and the list has a reserved height

  @NF-CAL-02 @part10
  Scenario: The calendar reflows at 320 px
    Given a screen 320 px wide and the text spacing of WCAG 1.4.12
    When the time page is shown
    Then the grid shrinks with its column, nothing is clipped and the page is not wider than the screen

  @NF-CAL-02 @part10
  Scenario: Every new colour pair passes
    Given the calendar colours in both themes
    When the contrast script runs
    Then each pair is at or above its WCAG 2.2 AA minimum

  @NF-CAL-03 @part10
  Scenario: The bundle stays under the cap
    Given the build
    When the initial bundle size is read
    Then it is at or under the budget file and the cap

  @NF-CAL-04 @part10
  Scenario: The end-to-end helpers choose the day first
    Given the helpers that pick a session
    When they run on the new page
    Then they choose the day in the calendar and then the session radio, and no selector of Part 8 is removed
