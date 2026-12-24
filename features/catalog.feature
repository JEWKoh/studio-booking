@area-catalog
Feature: Catalog, API base and static pages

  # F-CAT-01: Class list API with search, filters, ordering, pagination (Part 2, batch 2.2)

  @F-CAT-01 @part2
  Scenario: Search matches title
    Given the seeded classes
    When the client requests "/api/v1/classes/?q=wheel"
    Then the results hold "wheel-throwing-basics" and no class without a match

  @F-CAT-01 @part2
  Scenario: Search matches tags and description
    Given the seeded classes
    When the client requests a q that occurs only in a tag and one that occurs only in a description
    Then each request returns the class that holds the text

  @F-CAT-01 @part2
  Scenario: Filters combine
    Given the seeded classes
    When the client requests "?level=beginner&max_price=70.00"
    Then every result is beginner and costs 70.00 or less

  @F-CAT-01 @part2
  Scenario: Day filter uses the studio zone
    Given a class whose only session is on Tuesday 10:00 in Asia/Singapore
    When the client requests "?day=tue"
    Then the class is listed, and "?day=mon" does not list it

  @F-CAT-01 @part2
  Scenario: A percent sign matches literally
    Given the seeded classes
    When the client requests "?q=%25"
    Then no class is returned unless its text holds a percent sign

  @F-CAT-01 @part2
  Scenario: A bad level is refused
    Given the seeded classes
    When the client requests "?level=expert"
    Then the status is 400 and the code is "E_VALIDATION" naming "level"

  @F-CAT-01 @part2
  Scenario: A long query is cut
    Given a q of 100 characters
    When the client requests the list
    Then the status is 200 and applied.q_truncated is true

  @F-CAT-01 @part2
  Scenario: Ordering and pages
    Given the seeded classes
    When the client requests "?ordering=-price&page_size=2"
    Then the first page has the 2 most expensive classes and a "next" link

  @F-CAT-01 @part2
  Scenario: An unknown ordering is refused
    Given the seeded classes
    When the client requests "?ordering=slug"
    Then the status is 400 and the code is "E_VALIDATION"

  # F-CAT-02: Class by slug with upcoming sessions and seats left (Part 2, batch 2.2)

  @F-CAT-02 @part2
  Scenario: A class with sessions
    Given the seeded class "wheel-throwing-basics"
    When the client requests its detail
    Then the response has its fields and sessions with "seats_left"

  @F-CAT-02 @part2
  Scenario: Past sessions are hidden
    Given a session that started an hour ago
    When the client requests the class
    Then that session is not in the list

  @F-CAT-02 @part2
  Scenario: Unknown slug
    Given no class "nope"
    When the client requests "/api/v1/classes/nope/"
    Then the status is 404 and the code is "E_NOT_FOUND"

  @F-CAT-02 @part2
  Scenario: A malformed slug looks the same
    Given the slug "A%20B"
    When the client requests it
    Then the status is 404 and the body equals the unknown slug body apart from nothing user supplied

  # F-API-01: Problem error body with E_ codes and health endpoint (Part 2, batch 2.2)

  @F-API-01 @part2
  Scenario: Health is up
    Given the running server
    When the client requests "/api/v1/health/"
    Then the status is 200 and the body states the database is reachable

  @F-API-01 @part2
  Scenario: An unknown route is a problem body
    Given the running server
    When the client requests "/api/v1/nope/"
    Then the status is 404, the type is application/problem+json and the code is "E_NOT_FOUND"

  @F-API-01 @part2
  Scenario: DELETE is not allowed
    Given the running server
    When the client sends DELETE to "/api/v1/classes/wheel-throwing-basics/"
    Then the status is 405, the code is "E_METHOD_NOT_ALLOWED" and an Allow header is present

  @F-API-01 @part2
  Scenario: Wrong content type
    Given the running server
    When the client posts text/plain to a body endpoint (the shared body reader, D-45)
    Then the status is 415 and the code is "E_UNSUPPORTED_MEDIA_TYPE"

  @F-API-01 @part2
  Scenario: Body too large
    Given a body above the cap of SPEC.md 5.5
    When the client posts it to a body endpoint (the shared body reader, D-45)
    Then the status is 413 and the code is "E_PAYLOAD_TOO_LARGE"

  @F-API-01 @part2
  Scenario: Broken JSON
    Given the body "{"
    When the client posts it as application/json to a body endpoint (the shared body reader, D-45)
    Then the status is 400 and the code is "E_MALFORMED_JSON"

  @F-API-01 @part2
  Scenario: Raw input is not echoed
    Given a classes list request with a script tag as the level
    When the error body is read
    Then it does not contain the script tag

  # F-API-02: BookingApi interface, HttpBookingApi, DemoBookingApi, shared contract tests (Part 2, batch 2.2)

  @F-API-02 @part2
  Scenario: Both implementations pass the same contract
    Given the files in contracts/
    When the contract tests run for HttpBookingApi and for DemoBookingApi
    Then both pass the same cases

  @F-API-02 @part2
  Scenario: The build picks the implementation
    Given the demo and the real build configurations
    When the provider of BookingApi is read
    Then the demo build provides DemoBookingApi and the real build provides HttpBookingApi

  @F-API-02 @part2
  Scenario: A wrong shape is an error
    Given a response body with a missing field
    When HttpBookingApi parses it
    Then it fails with "E_BAD_RESPONSE"

  # F-SRCH-01: Search box, URL state, debounce, Enter, clear (Part 2, batch 2.3)

  @F-SRCH-01 @part2
  Scenario: The search has a visible label
    Given the Classes page
    When the search landmark is read
    Then the box has a visible label "Search classes" and is not labelled by a placeholder only

  @F-SRCH-01 @part2
  Scenario: Typing searches after a pause
    Given the box is empty
    When the visitor types "bowl" and pauses
    Then the URL is "/classes?q=bowl" and the results update

  @F-SRCH-01 @part2
  Scenario: Enter searches at once
    Given the visitor typed "mug"
    When the visitor presses Enter
    Then the search runs without waiting

  @F-SRCH-01 @part2
  Scenario: A shared URL restores the search
    Given the URL "/classes?q=glaze&level=intermediate"
    When it is opened
    Then the box shows "glaze", the level filter is "intermediate" and the results match

  @F-SRCH-01 @part2
  Scenario: Back restores the earlier search
    Given the visitor searched "bowl" and then "mug"
    When the visitor presses Back
    Then the box shows "bowl"

  @F-SRCH-01 @part2
  Scenario: Clear search
    Given the query "bowl"
    When the visitor activates "Clear search"
    Then the query is empty and focus is in the box

  # F-SRCH-02: Filters and sorting (Part 2, batch 2.3)

  @F-SRCH-02 @part2
  Scenario: Level filter
    Given the Classes page
    When the visitor picks level "beginner"
    Then only beginner classes show and the URL has "level=beginner"

  @F-SRCH-02 @part2
  Scenario: Price and duration filters
    Given the Classes page
    When the visitor sets maximum price 70 and maximum duration 100
    Then every card costs 70 or less and lasts 100 minutes or less

  @F-SRCH-02 @part2
  Scenario: Day filter
    Given the Classes page
    When the visitor picks "Saturday"
    Then only classes with a session on a Saturday show

  @F-SRCH-02 @part2
  Scenario: Sort by lowest price
    Given the Classes page
    When the visitor sorts by "Lowest price"
    Then the cards are in ascending price order

  @F-SRCH-02 @part2
  Scenario: Clear all filters
    Given two active filters
    When the visitor activates "Clear all filters"
    Then the chips are gone and all classes show

  # F-SRCH-03: Result cards and result count announced (Part 2, batch 2.3)

  @F-SRCH-03 @part2
  Scenario: Cards show the facts
    Given the Classes page
    When the first card is read
    Then it shows name, level, duration, price per person, next session and a "Book" button

  @F-SRCH-03 @part2
  Scenario: The count is announced
    Given a search that returns 3 classes
    When the results load
    Then the live region says "3 classes found"

  @F-SRCH-03 @part2
  Scenario: One result uses the singular
    Given a search that returns 1 class
    When the results load
    Then the live region says "1 class found"

  @F-SRCH-03 @part2
  Scenario: Book starts the flow with the class chosen
    Given a result card for "wheel-throwing-basics"
    When the visitor activates its Book button
    Then the route is "/book/time" with the query "class=wheel-throwing-basics"

  # F-SRCH-04: Loading, empty, error and too-long-query states (Part 2, batch 2.3)

  @F-SRCH-04 @part2
  Scenario: Loading skeleton
    Given a slow response
    When the Classes page loads
    Then a skeleton is shown and aria-busy is "true"

  @F-SRCH-04 @part2
  Scenario: Error with Retry
    Given the API answers with a network error
    When the page loads
    Then the error state with a "Retry" button is shown and the query stays in the URL

  @F-SRCH-04 @part2
  Scenario: Retry works
    Given the error state
    When the visitor activates "Retry" and the API now answers
    Then the results are shown

  @F-SRCH-04 @part2
  Scenario: Empty result
    Given the query "zzzz"
    When the results load
    Then the page says no classes match "zzzz", offers "Clear all filters" and lists popular classes

  @F-SRCH-04 @part2
  Scenario: Long query
    Given a query of 100 characters
    When the search runs
    Then the box holds 64 characters and the page says the search was shortened

  # F-SRCH-05: Match highlighting as text spans (Part 2, batch 2.3)

  @F-SRCH-05 @part2
  Scenario: A match is highlighted with a span
    Given the query "bowl"
    When the card "Hand-building bowls" renders
    Then the text "bowl" is inside a span and the whole title text is unchanged

  @F-SRCH-05 @part2
  Scenario: Markup in the query is text
    Given the query "<b>bowl</b>"
    When the page renders
    Then the page shows the characters "<b>bowl</b>" as text and creates no b element

  # F-CLS-01: Class details page (Part 2, batch 2.4)

  @F-CLS-01 @part2
  Scenario: The details are shown
    Given the class "wheel-throwing-basics"
    When its page is opened
    Then all listed facts and the sessions with seats left are shown

  @F-CLS-01 @part2
  Scenario: Book this class opens step 1
    Given the details page
    When the visitor activates "Book this class"
    Then the route is "/book/time?class=wheel-throwing-basics"

  @F-CLS-01 @part2
  Scenario: The page has its own metadata
    Given the details page
    When the document head is read
    Then it has a title, a description and a canonical URL for this class

  @F-CLS-01 @part2
  Scenario: The picture has alternative text
    Given the details page
    When the picture is read
    Then it has text alternative describing the drawing

  # F-CLS-02: Unknown slug shows the 404 page (Part 2, batch 2.4)

  @F-CLS-02 @part2
  Scenario: Unknown slug shows 404
    Given the route "/classes/no-such-class"
    When it is opened
    Then the 404 page is shown with a link to the Classes page

  # F-PAGE-01: Home page (Part 2, batch 2.4)

  @F-PAGE-01 @part2
  Scenario: Home has one h1 and a way to the classes
    Given the Home page
    When it is read
    Then it has one h1 and a link "Browse classes"

  # F-PAGE-02: About page (Part 2, batch 2.4)

  @F-PAGE-02 @part2
  Scenario: About describes the studio and shows no address or phone
    Given the About page
    When its text is read
    Then it describes the studio and its six classes, keeps the contact line it holds and shows no street address or phone number

  # F-PAGE-03: Accessibility statement page (Part 2, batch 2.4)

  @F-PAGE-03 @part2
  Scenario: The statement lists tested and untested
    Given the Accessibility page
    When its text is read
    Then it lists the four automated checks and the two things not tested

  @F-PAGE-03 @part2
  Scenario: No conformance claim
    Given the Accessibility page
    When its text is searched for "conforms" and "compliant"
    Then neither appears as a claim about this site

  # F-PAGE-04: Privacy page with the localStorage list and Clear my data (Part 2, batch 2.4)

  @F-PAGE-04 @part2
  Scenario: The page lists the keys
    Given the Privacy page
    When the key list is read
    Then it holds kc.theme, kc.currency, kc.draft.v1 and kc.demo.v1 and no other key

  @F-PAGE-04 @part2
  Scenario: Clear my data removes the keys
    Given localStorage holds kc.theme and kc.draft.v1
    When the visitor activates "Clear my data"
    Then no kc. key remains and the live region says the data was cleared

  @F-PAGE-04 @part2
  Scenario: The page matches storage
    Given the running app
    When all localStorage keys the code writes are collected
    Then each one is on the Privacy page
