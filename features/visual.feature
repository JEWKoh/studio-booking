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

  # Part 9c, requirements in .kiro/specs/part-9c-phone-fixes/requirements.md. Widths, wrapping and layout shift are calculated from the style sheet and are unverified until the owner's screenshots and the next e2e run on GitHub.

  # F-VIS-09 (Part 9c)

  @F-VIS-09 @part9c
  Scenario: The menu button has a name at every width
    Given a window of 320 px, 768 px and 1280 px
    When the menu button is read
    Then its accessible name is "Menu", aria-controls and aria-expanded are set, and axe finds no button-name violation

  @F-VIS-09 @part9c
  Scenario: Every button without visible text has a label
    Given the templates
    When each button is read
    Then it has visible text or an aria-label that says what it does

  # F-VIS-10 (Part 9c)

  @F-VIS-10 @part9c
  Scenario: The header is one row of at most 64 px
    Given a window of 320 px or 390 px
    When the header is read
    Then the brand, "Book a class" and the menu button are in one row that does not wrap and is at most 64 px high

  @F-VIS-10 @part9c
  Scenario: The brand is short on a phone and the link keeps its full name
    Given a window narrower than 40rem
    When the brand is read
    Then it shows the mark and "Kiln and Clay" on one line and the link name is "Kiln and Clay Studio"

  @F-VIS-10 @part9c
  Scenario: The buttons do not shrink or wrap
    Given the menu, theme and primary buttons of the header
    When their rules are read
    Then each has flex none, no wrapping and a target of 44 by 44 px

  @F-VIS-10 @part9c
  Scenario: The row fits at the five widths
    Given the widths 320, 360, 390, 430 and 768 px
    When the row width is calculated from the style sheet
    Then the sum of the parts is at most the width of the row at each of them

  # F-VIS-11 (Part 9c)

  @F-VIS-11 @part9c
  Scenario: The stepper is one compact row on a phone
    Given a window narrower than 40rem
    When a booking step is shown
    Then the stepper is one row of at most 56 px with four circles and the text "Step n of 4"

  @F-VIS-11 @part9c
  Scenario: A done step reads with a comma and shows a check
    Given step 2 of the booking flow
    When the first step is read
    Then it reads "Choose a time, done", shows a check icon hidden from assistive technology, and the current step has aria-current step

  # F-VIS-12 (Part 9c)

  @F-VIS-12 @part9c
  Scenario: One primary action with one label
    Given the class details page
    When the primary links are read
    Then there is exactly one, labelled "Book this class"

  @F-VIS-12 @part9c
  Scenario: The bar shows the label on one line with the price
    Given a window narrower than 48rem
    When the bar is read
    Then the link does not wrap, the price is beside it and scroll-padding-bottom is kept

  @F-VIS-12 @part9c
  Scenario: No empty gap above the drawing
    Given a window narrower than 48rem
    When the head band is read
    Then the gap between the facts and the drawing is at most 24 px

  # F-VIS-13 (Part 9c)

  @F-VIS-13 @part9c
  Scenario: Session placeholders have the size of real rows
    Given the time page while the sessions load
    When the placeholders are read
    Then they have the height, the gap and the heading of the loaded list

  @F-VIS-13 @part9c
  Scenario: The summary and the price have their final size
    Given the time page while the class and the price load
    When the placeholders are read
    Then the summary card and the quote area have the minimum height of the loaded ones

  # F-VIS-14 (Part 9c)

  @F-VIS-14 @part9c
  Scenario: The whole card is the link
    Given a class card
    When the card is read
    Then its one link covers the card by a stretched pseudo element and the card has one tab stop

  @F-VIS-14 @part9c
  Scenario: The names of the card links keep the e2e contract
    Given the Home and the Classes cards
    When the links are read
    Then Home says "View and book <title>" and Classes says "Book <title>" with class=<slug> in the href

  # F-VIS-15 (Part 9c)

  @F-VIS-15 @part9c
  Scenario: Nothing forces a horizontal scroll at 320 px
    Given the style sheet
    When the flex and grid rules are read
    Then children can shrink and long words wrap

  @F-VIS-15 @part9c
  Scenario: Short button labels stay on one line with a large enough target
    Given the style sheet
    When the button rules are read
    Then short labels do not wrap, primary buttons are 44 px high and other controls 24 px

  # NF-VIS-08 (Part 9c)

  @NF-VIS-08 @part9c
  Scenario: The bundle stays under the cap
    Given the bundle budget
    When it is compared with 351953 bytes
    Then it is at most that and a decision gives the numbers

  # NF-VIS-09 (Part 9c)

  @NF-VIS-09 @part9c
  Scenario: The e2e selectors and the wording rule stay
    Given the list of selectors and names and the wording check
    When the templates are read
    Then each selector is present, the deviation of D-110 is recorded and no demo wording is visible

  # NF-VIS-10 (Part 9c)

  @NF-VIS-10 @part9c
  Scenario: Contrast and focus do not go down
    Given the colour pair list
    When the contrast script runs
    Then it passes in both themes and every new pair is listed

  # NF-VIS-11 (Part 9c)

  @NF-VIS-11 @part9c
  Scenario: The documents say that nothing was measured in a browser
    Given the specification, the design and the decisions
    When they are read
    Then each says that widths, wrapping and layout shift are calculated and unverified until the owner's screenshots and the next e2e run

  # Part 9e: three display bugs seen on a phone (390 px). The visual result is unverified until the owner's screenshots; no browser ran.

  # F-VIS-16 (Part 9e)

  @F-VIS-16 @part9e
  Scenario: The price table caption is a full-width block on a phone
    Given a window 40rem wide or narrower
    When the price breakdown is shown
    Then the caption "Price breakdown" is a block as wide as the table and the table keeps its caption, header cells and ARIA roles

  # F-VIS-17 (Part 9e)

  @F-VIS-17 @part9e
  Scenario: Hidden text never makes the page taller
    Given any page
    When the live region and the visually hidden text are clipped to one pixel and the live region is fixed
    Then the scroll height of the page equals the bottom of the footer

  # F-VIS-18 (Part 9e)

  @F-VIS-18 @part9e
  Scenario: The Home steps are one compact row each on a phone
    Given a window narrower than 40rem
    When "How booking works" is shown
    Then each of the three steps is one row of at most 88 px with the number, the icon and the text, in the same ordered list and sage band

  # NF-VIS-12 (Part 9e)

  @NF-VIS-12 @part9e
  Scenario: Part 9e changes look only
    Given the e2e files, the workflows and the layout shift budget
    When the Part 9e diff is read
    Then none of them changed and the documents say that no browser ran

  # Part 9f: a short page fills the screen. The visual result is unverified until the owner's check; no browser ran.

  # F-VIS-19 (Part 9f)

  @F-VIS-19 @part9f
  Scenario: The footer touches the bottom edge on a short page
    Given a screen taller than the content, 768 x 1024
    When About or the not found page is shown
    Then the footer touches the bottom edge and no cream strip is below it

  @F-VIS-19 @part9f
  Scenario: The footer bottom equals the scroll height on a long page
    Given a page longer than the screen
    When it is scrolled to the end
    Then the footer bottom equals the scroll height, the header stays sticky and the fixed bars do not move

  # NF-VIS-13 (Part 9f)

  @NF-VIS-13 @part9f
  Scenario: Part 9f changes look only
    Given the e2e files, the workflows and the layout shift budget
    When the Part 9f diff is read
    Then none of them changed and the documents say that no browser ran

  # Part 9g: failures of the end-to-end run. The visual result is unverified until the owner's run; no browser ran.

  # F-VIS-OVF-1 follow-up (Part 9g)

  @F-VIS-OVF-1 @part9g
  Scenario: Hidden text does not report an overflow
    Given the live region, the stepper state words and the narrow step labels
    When a page is shown
    Then their computed overflow is visible, they are contained in their 1px box and the page is not wider than the screen

  # F-VIS-OVF-2 (Part 9g)

  @F-VIS-OVF-2 @part9g
  Scenario: Nothing is beyond the right edge at 320 px with text spacing
    Given a screen 320 px wide and the text spacing of WCAG 1.4.12
    When any page is shown
    Then no element has its right edge beyond the screen and the page is not wider than the screen

  @F-VIS-OVF-2 @part9g
  Scenario: The booking summary toggle wraps and keeps its chevron inside
    Given a screen 320 px wide and the text spacing of WCAG 1.4.12
    When the booking summary toggle is shown on the details page
    Then its label and price may wrap to a second line, the toggle is at least 48 px high and the chevron is inside the button
