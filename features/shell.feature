@area-shell
Feature: App shell

  # F-SHELL-01: App shell: header, navigation, footer help and contact, landmarks (Part 1, batch 1.3)

  @F-SHELL-01 @part1
  Scenario: No page shows a demo strip
    Given the pages Home, Classes, About and the 404 page
    When each page is opened
    Then no page shows a strip, banner or notice about demo status above the header

  @F-SHELL-01 @part1
  Scenario: Landmarks are present and unique
    Given any page
    When the landmarks are listed
    Then there is one banner, one main, one footer and each navigation has a distinct label

  @F-SHELL-01 @part1
  Scenario: Help and contact are in the same place
    Given two different pages
    When the footer is compared
    Then the help and contact links are in the same position in the page order

  # F-SHELL-02: Stepper progress indicator (Part 1, batch 1.3)

  @F-SHELL-02 @part1
  Scenario: The stepper marks the current step
    Given the route "/book/details"
    When the page is shown
    Then the stepper shows "Step 2 of 4: Your details" with aria-current="step"

  @F-SHELL-02 @part1
  Scenario: Steps use text for state
    Given the route "/book/time"
    When the stepper is read
    Then steps 2, 3 and 4 say "not reached" in text

  # F-SHELL-03: Friendly error page and 404 page with a way back (Part 1, batch 1.3)

  @F-SHELL-03 @part1
  Scenario: Unknown route shows the 404 page
    Given the route "/no-such-page"
    When it is opened
    Then the page says "We could not find that page" with links "Back to Home" and "Browse classes"

  @F-SHELL-03 @part1
  Scenario: The error page is friendly
    Given a component that throws an error
    When it renders
    Then the error page shows a plain message and no stack trace

  @F-SHELL-03 @part1
  Scenario: Error pages are noindex
    Given the 404 page
    When the meta tags are read
    Then robots is "noindex"

  # F-SHELL-04: Route announcements, focus move and scroll restoration (Part 1, batch 1.3)

  @F-SHELL-04 @part1
  Scenario: Focus moves to the heading
    Given the visitor is on Home
    When the visitor opens the Classes page
    Then focus is on the h1 "Classes"

  @F-SHELL-04 @part1
  Scenario: The title is announced once
    Given the visitor opens About
    When the route change completes
    Then the live region holds "About" once

  @F-SHELL-04 @part1
  Scenario: Scroll is restored on Back
    Given the visitor scrolled down the Classes page and opened a class
    When the visitor presses Back
    Then the Classes page is at the earlier scroll position

  # F-SHELL-05: One polite live region (Part 1, batch 1.3)

  @F-SHELL-05 @part1
  Scenario: One live region on every page
    Given any page
    When the live regions are counted
    Then there is exactly one element with aria-live="polite"

  @F-SHELL-05 @part1
  Scenario: A message is announced
    Given the live region service
    When a component announces "3 classes found"
    Then the live region text is "3 classes found"

  @F-SHELL-05 @part1
  Scenario: A repeated message is announced again
    Given the message "Saved" was announced
    When "Saved" is announced again
    Then the region was cleared and set again

  # F-SHELL-06: The focus is not moved from a control the visitor has already reached (Part 10b)

  @F-SHELL-06 @part10b
  Scenario: The heading gets the focus when nothing else has it
    Given the visitor opened a page and the focus is on the body
    When a navigation to another page ends
    Then the focus moves to the h1 of the new page

  @F-SHELL-06 @part10b
  Scenario: The heading gets the focus when the clicked link is gone
    Given the visitor clicked a link and the page changed so that the link is removed
    When the page has rendered
    Then the focus is on the h1

  @F-SHELL-06 @part10b
  Scenario: A field the visitor reached keeps the focus
    Given a navigation ended and the visitor moved the focus to an input before the page rendered
    When the page has rendered
    Then the focus is still on the input and the page title is announced

  @F-SHELL-06 @part10b
  Scenario: A button the visitor reached keeps the focus
    Given a navigation ended and the visitor moved the focus to a button before the page rendered
    When the page has rendered
    Then the focus is still on the button and the page title is announced
