@area-visual
Feature: Visual design

  # Part 9b, requirements in .kiro/specs/part-9b-visual-design/requirements.md. The visual result is unverified until the owner's screenshots and the next e2e run on GitHub.

  # F-VIS-01 (Part 9b)

  @F-VIS-01 @part9b
  Scenario: The header is sticky and has brand, navigation and one primary action
    Given Any page
    When the header is read
    Then it shows the brand with a hidden mark, the navigation "Main" with Classes, About and Manage a booking, and the link "Book a class" as the one primary action

  @F-VIS-01 @part9b
  Scenario: The menu opens and closes by keyboard
    Given a window narrower than 64rem
    When the menu button is pressed and then Escape
    Then aria-expanded follows the panel and the focus is on the menu button

  @F-VIS-01 @part9b
  Scenario: The theme button cycles the three choices
    Given the theme button
    When it is pressed three times
    Then the choice goes System, Light, Dark and back, kc.theme holds it and the live region says it

  # F-VIS-02 (Part 9b)

  @F-VIS-02 @part9b
  Scenario: Home has a hero, three steps, the classes, a strip and an about band
    Given the Home page
    When it is read
    Then it shows the hero with the still life and the wave, an ordered list of three steps, six class cards, the strip of three sessions and the about band

  @F-VIS-02 @part9b
  Scenario: Home invents no proof
    Given the Home page
    When its text is read
    Then it holds no testimonial, rating, award, logo, staff name, photo, address or phone number

  # F-VIS-03 (Part 9b)

  @F-VIS-03 @part9b
  Scenario: A class card has one tab stop
    Given a class card
    When the focusable elements are counted
    Then there is exactly one, the Book link

  @F-VIS-03 @part9b
  Scenario: A card lifts without moving the layout
    Given a card that is hovered or focused
    When the style is read
    Then only translateY changes, inside the hover media query

  # F-VIS-04 (Part 9b)

  @F-VIS-04 @part9b
  Scenario: Filters sit behind a button on a phone
    Given a window narrower than 48rem
    When the Classes page is read
    Then the filters are behind the button Filters with a count badge and the field ids are unchanged

  # F-VIS-05 (Part 9b)

  @F-VIS-05 @part9b
  Scenario: Class details have a coloured head and a booking card
    Given a class details page
    When it is read
    Then the head has the class tint, and a booking card holds the price, the sessions and the link Book this class

  # F-VIS-06 (Part 9b)

  @F-VIS-06 @part9b
  Scenario: The stepper shows done, current and next
    Given step 3 of the booking flow
    When the stepper is read
    Then step 1 and 2 are done, step 3 has aria-current step and step 4 is next, each as text and as a shape

  # F-VIS-07 (Part 9b)

  @F-VIS-07 @part9b
  Scenario: The confirmation draws a check and frames the reference
    Given a confirmed booking
    When the page is read
    Then an SVG check is complete under reduced motion, the reference is framed with a Copy reference button

  # F-VIS-08 (Part 9b)

  @F-VIS-08 @part9b
  Scenario: The tokens equal the UIUX.md tables
    Given tokens.css and UIUX.md
    When the colours are compared
    Then every token has the same value in both themes

  # NF-VIS-01 (Part 9b)

  @NF-VIS-01 @part9b
  Scenario: Every colour pair passes
    Given tokens.css
    When scripts/check-contrast.mjs runs
    Then every text pair is at least 4.5 to 1 and every part pair at least 3 to 1 in both themes

  # NF-VIS-02 (Part 9b)

  @NF-VIS-02 @part9b
  Scenario: The footer waits for the first page
    Given the first load of any page
    When the first route has not rendered
    Then the footer is not shown and nothing visible moves when the page arrives

  # NF-VIS-03 (Part 9b)

  @NF-VIS-03 @part9b
  Scenario: Motion follows the one rule
    Given the style sheet
    When the animations are read
    Then durations and curve are tokens, only transform, opacity and colour change and reduced motion removes the movement

  # NF-VIS-04 (Part 9b)

  @NF-VIS-04 @part9b
  Scenario: The bundle stays within 12 percent
    Given the bundle budget
    When it is compared with 314244 bytes
    Then it is at most 351953 bytes and a decision gives before and after

  # NF-VIS-05 (Part 9b)

  @NF-VIS-05 @part9b
  Scenario: Accessibility does not go down
    Given every page
    When targets, focus, reflow and forced colours are checked
    Then the rules of Part 9 still hold

  # NF-VIS-06 (Part 9b)

  @NF-VIS-06 @part9b
  Scenario: The selectors of the e2e specs stay
    Given the list of selectors and names
    When the templates are read
    Then each one is still present

  # NF-VIS-07 (Part 9b)

  @NF-VIS-07 @part9b
  Scenario: No external request and an honest note
    Given the sources and the documents
    When they are read
    Then no external origin, font or raster is used and the note says the visual result is unverified
