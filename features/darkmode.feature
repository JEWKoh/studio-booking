@area-darkmode
Feature: Themes and dark mode

  # NF-DM-01: Three-way theme control, labelled, keyboard operable (Part 1, batch 1.3)

  @NF-DM-01 @part1
  Scenario: Three choices with System selected
    Given a first visit
    When the theme control is read
    Then the radios "System", "Light" and "Dark" exist and "System" is checked

  @NF-DM-01 @part1
  Scenario: Choosing Dark changes the page at once
    Given the theme is System
    When the visitor selects "Dark" with the keyboard
    Then the attribute data-theme is "dark" without a reload

  @NF-DM-01 @part1
  Scenario: The group is labelled
    Given the theme control
    When its accessible name is read
    Then it is "Colour theme"

  # NF-DM-02: Choice kept in localStorage and applied before first paint (Part 1, batch 1.3)

  @NF-DM-02 @part1
  Scenario: The choice is saved
    Given the visitor selects "Dark"
    When localStorage is read
    Then kc.theme is "dark"

  @NF-DM-02 @part1
  Scenario: The saved choice is applied before paint
    Given kc.theme is "dark"
    When theme-init.js has run
    Then the html element already has data-theme "dark" and color-scheme dark

  @NF-DM-02 @part1
  Scenario: A tampered value is ignored
    Given kc.theme is "<script>"
    When the page loads
    Then the theme is System and the stored value is discarded

  @NF-DM-02 @part1
  Scenario: There is no inline script
    Given the built index.html
    When its script elements are read
    Then every script has a src and none is inline

  # NF-DM-03: Tokens only, no hardcoded colour, color-scheme set (Part 1, batch 1.3)

  @NF-DM-03 @part1
  Scenario: A hardcoded colour fails lint
    Given a component style with "#ff0000"
    When the colour lint runs
    Then it exits with a non-zero code

  @NF-DM-03 @part1
  Scenario: color-scheme follows the theme
    Given the dark theme is active
    When the computed color-scheme of the html element is read
    Then it is "dark"

  # NF-DM-04: Contrast script on all token pairs in both themes (Part 1, batch 1.3)

  @NF-DM-04 @part1
  Scenario: Every token pair passes
    Given the tokens of UIUX.md
    When the contrast script runs
    Then it exits with code 0 and prints a ratio for each pair

  @NF-DM-04 @part1
  Scenario: A failing pair is reported
    Given a token file where text on background is 3 to 1
    When the contrast script runs
    Then it exits with a non-zero code and prints the pair, the theme and the ratio

  # NF-DM-05: Focus ring visible in both themes (Part 1, batch 1.3)

  @NF-DM-05 @part1
  Scenario: Focus ring in both themes
    Given the light and the dark theme
    When a button has keyboard focus
    Then its ring colour is the focus token and the contrast script passes for it

  # NF-DM-06: Status never by colour alone in either theme (Part 1, batch 1.3)

  @NF-DM-06 @part1
  Scenario: Status has text
    Given a sold-out session card in both themes
    When the card is read
    Then it says "Sold out" in text and has an icon with a shape

  @NF-DM-06 @part1
  Scenario: Error status has text
    Given an error message in both themes
    When the message is read
    Then it starts with the word "Error" and has an icon

  # NF-DM-07: Illustrations and icons use theme colours (Part 2, batch 2.3)

  @NF-DM-07 @part2
  Scenario: Pictures hold no colour value
    Given the six picture files
    When each is read
    Then it has no hex, rgb or named colour

  @NF-DM-07 @part2
  Scenario: Pictures are readable in dark
    Given the dark theme
    When a class card picture renders
    Then its strokes use theme colours and pass the contrast script

  # NF-DM-08: Print is always light (Part 5, batch 5.4)

  @NF-DM-08 @part5
  Scenario: Print is light in dark theme
    Given the dark theme
    When the print media rules are read
    Then the colours are the light token values

  # NF-DM-09: Forced colours support in the stylesheet (Part 1, batch 1.3)

  @NF-DM-09 @part1
  Scenario: Forced colours CSS exists
    Given the stylesheet
    When it is read
    Then it has a forced-colors media block that keeps borders and a focus outline
