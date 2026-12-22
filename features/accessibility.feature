@area-accessibility
Feature: Accessibility

  # NF-A11Y-01: Skip link, unique landmarks, one h1, ordered headings (Part 1, batch 1.3)

  @NF-A11Y-01 @part1
  Scenario: The skip link is first and works
    Given any page
    When Tab is pressed once and Enter is pressed
    Then focus is on the main landmark

  @NF-A11Y-01 @part1
  Scenario: One h1 and an ordered outline
    Given each shell page
    When the headings are listed
    Then there is one h1 and no heading level is skipped

  # NF-A11Y-02: Visible focus not hidden by a sticky header (Part 1, batch 1.3)

  @NF-A11Y-02 @part1
  Scenario: Focus is visible
    Given a button receives focus by keyboard
    When its focus style is read
    Then the outline uses the focus token at 3 pixels or more

  @NF-A11Y-02 @part1
  Scenario: The sticky header does not hide focus
    Given a long page with a sticky header
    When Tab moves focus to an element below the fold
    Then the element is not covered by the header

  # NF-A11Y-03: Targets at least 44 px (WCAG minimum recorded too) (Part 1, batch 1.3)

  @NF-A11Y-03 @part1
  Scenario: Controls meet 44 px
    Given the shell pages at 320 and 1280 px
    When every button, link in navigation and field is measured
    Then each is at least 44 by 44 CSS pixels

  # NF-A11Y-04: prefers-reduced-motion removes animation (Part 1, batch 1.3)

  @NF-A11Y-04 @part1
  Scenario: Reduced motion removes animation
    Given the browser emulates prefers-reduced-motion reduce
    When the stylesheet is read
    Then every animation and transition duration is 0.01ms or less

  # NF-A11Y-05: Layout supports zoom, reflow at 320 px and text spacing (Part 1, batch 1.3)

  @NF-A11Y-05 @part1
  Scenario: No horizontal scroll at 320 px
    Given the shell pages
    When the viewport is 320 CSS px wide
    Then the document has no horizontal scroll

  @NF-A11Y-05 @part1
  Scenario: Text spacing does not clip
    Given the shell pages
    When the text spacing overrides are injected
    Then no element overflows its container

  @NF-A11Y-05 @part1
  Scenario: Orientation is not locked
    Given the app manifest and CSS
    When they are read
    Then no orientation lock exists

  # NF-A11Y-06: axe on the shell pages in both themes (Part 1, batch 1.3)

  @NF-A11Y-06 @part1
  Scenario: axe on the shell pages in both themes
    Given the shell pages Home, 404 and the stepper page
    When axe runs in the light and in the dark theme
    Then it reports no violation

  # NF-A11Y-07: docs/ACCESSIBILITY.md criteria table and the public statement (Part 2, batch 2.4)

  @NF-A11Y-07 @part2
  Scenario: The table has every criterion
    Given docs/ACCESSIBILITY.md
    When the criteria table is parsed
    Then it has a row for each of the 55 criteria and for the six new 2.2 criteria

  @NF-A11Y-07 @part2
  Scenario: Every row has a test or a reason
    Given the criteria table
    When each row is checked
    Then each row names a test ID or says "not applicable" with a reason

  # NF-A11Y-08: Form accessibility (labels, instructions, errors linked, summary focus) (Part 5, batch 5.4)

  @NF-A11Y-08 @part5
  Scenario: Instructions come first
    Given step 2
    When the page order is read
    Then the instructions come before the first field

  @NF-A11Y-08 @part5
  Scenario: Errors are linked
    Given an invalid field
    When the field is read
    Then aria-describedby points to its error text and aria-invalid is "true"

  @NF-A11Y-08 @part5
  Scenario: Nothing is asked twice
    Given the full flow
    When every field in the flow is listed
    Then no piece of information is asked twice

  # NF-A11Y-09: No timeouts, no drag-only interaction (Part 6, batch 6.3)

  @NF-A11Y-09 @part6
  Scenario: No timer on the Undo
    Given the toast
    When the source is searched for timers on the Undo
    Then none exists

  @NF-A11Y-09 @part6
  Scenario: No drag-only interaction
    Given every page
    When pointer interactions are listed
    Then none needs dragging
