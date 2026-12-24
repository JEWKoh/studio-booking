@area-ux
Feature: UI and UX refinement

  # Part 9, requirements in .kiro/specs/part-9-ux-refine/requirements.md. Visual effect and layout shift are unverified until the next e2e run on GitHub.

  # F-UX-01 (Part 9)

  @F-UX-01 @part9
  Scenario: The pages show no demo strip
    Given the pages Home, Classes, About, Privacy and the 404 page
    When each page is opened
    Then no strip, banner, badge or notice about demo status is shown above, inside or below the header

  @F-UX-01 @part9
  Scenario: The header names the studio and has one primary action
    Given any page
    When the header is read
    Then it shows the brand "Kiln and Clay Studio" linking to Home, the navigation "Main" with Home, Classes, Book a class, Manage a booking and About, the theme control, and "Book a class" styled as the primary action

  @F-UX-01 @part9
  Scenario: The footer is the same on every page
    Given two different pages
    When the footers are compared
    Then each shows About, Accessibility, Privacy and Manage a booking and the line "Need help? Email hello@example.com" in the same place

  @F-UX-01 @part9
  Scenario: The sticky offset follows the header
    Given the stylesheet
    When --sticky-header-h is read
    Then it is derived from the header height tokens and is not the old 7rem value

  # F-UX-02 (Part 9)

  @F-UX-02 @part9
  Scenario: Home has one primary action
    Given the Home page
    When its first section is read
    Then it has one h1 with the studio name, one sentence and one primary link "Book a class"

  @F-UX-02 @part9
  Scenario: Home explains booking in three steps
    Given the Home page
    When the section "How booking works" is read
    Then it lists three ordered steps: choose a time, enter your details, review and confirm

  @F-UX-02 @part9
  Scenario: Home shows six classes and a short about
    Given the Home page
    When its sections are read
    Then it shows six class cards each with a link and one View and book action, and an about section of at most 60 words

  @F-UX-02 @part9
  Scenario: Home invents nothing
    Given the Home page
    When its text and images are read
    Then it holds no testimonial, rating, review, press logo, award, staff name, photo, street address, phone number or social account, and no external image

  # F-UX-03 (Part 9)

  @F-UX-03 @part9
  Scenario: A class card has one primary action
    Given the Classes list with six classes
    When a card is read
    Then it shows picture, title, summary, three facts, next session and one "Book" link, in that order

  @F-UX-03 @part9
  Scenario: Hover reacts only where hover exists
    Given the stylesheet
    When the card hover rules are read
    Then they are inside a hover media query and use only transform, opacity or colour

  # F-UX-04 (Part 9)

  @F-UX-04 @part9
  Scenario: The skeleton has the shape of the list
    Given the Classes list is loading
    When the skeleton is read
    Then it shows a result-count placeholder and as many skeleton cards as the page size, each with the parts and picture ratio of a real card

  @F-UX-04 @part9
  Scenario: The skeleton is replaced in place
    Given the Classes list is loading
    When the data arrives
    Then the cards replace the skeleton with no fade, no hidden wait and aria-busy false

  # F-UX-05 (Part 9)

  @F-UX-05 @part9
  Scenario: Class details puts the action in the head
    Given the class details page
    When it is read
    Then the picture is capped, the Book action is in the head block and the facts are a list

  @F-UX-05 @part9
  Scenario: A field does not move on focus or error
    Given the details form
    When a field gets focus and then an error
    Then its border width and height do not change

  @F-UX-05 @part9
  Scenario: Step 3 has one primary button
    Given step 3
    When it is read
    Then it has one primary button "Confirm booking" and the price table restacks at 320 px without horizontal scroll

  # F-UX-06 (Part 9)

  @F-UX-06 @part9
  Scenario: The reference stands out
    Given step 4
    When it is read
    Then the reference is in its own framed block and the calendar, print and Manage buttons are unchanged

  @F-UX-06 @part9
  Scenario: Manage keeps its behaviour in the new style
    Given the Manage page
    When a booking is looked up and cancelled
    Then the dialog, the toast and the Undo use the shared tokens and the motion rule, and the focus handling is unchanged

  # F-UX-07 (Part 9)

  @F-UX-07 @part9
  Scenario: No visitor-visible text says demo
    Given the route titles, meta descriptions, page templates and the calendar file text
    When they are read
    Then none contains demo, fictional, made up, SAMPLE RATES, fake, not real or test data as a disclaimer

  @F-UX-07 @part9
  Scenario: The cancellation policy text is plain
    Given a class details page
    When the cancellation policy is read
    Then it says "Cancel in the app up to the session start. No payment is taken." in the seed, the generated demo seed and the contract example

  @F-UX-07 @part9
  Scenario: About keeps its contact line
    Given the About page
    When its text is read
    Then it describes the studio, keeps the contact line it holds and shows no street address, phone number, staff name or photo

  # F-UX-08 (Part 9)

  @F-UX-08 @part9
  Scenario: Payment wording is only what is true
    Given the price area, step 3 and step 4
    When their text is read
    Then each says no payment is taken and none says the visitor pays at the studio

  @F-UX-08 @part9
  Scenario: Rates are described as guidance
    Given a converted estimate
    When it is shown
    Then it says rates are set by the studio, are for guidance only and that the studio charges SGD, and it does not print SAMPLE RATES or the API label

  @F-UX-08 @part9
  Scenario: Storage is stated only without the server
    Given the Pages build and the real build
    When the confirmation page is read
    Then the Pages build says that bookings made in this browser are kept in this browser and the real build does not

  @F-UX-08 @part9
  Scenario: The Privacy page keeps the key list
    Given the Privacy page
    When the storage list is read
    Then it lists exactly kc.theme, kc.currency, kc.draft.v1 and kc.demo.v1, and describes kc.demo.v1 as the bookings made in this browser when the site runs without the booking server

  # NF-UX-01 (Part 9)

  @NF-UX-01 @part9
  Scenario: The check finds a demo word
    Given a source file with the visible string "Demo studio"
    When scripts/check-no-demo-text.mjs runs
    Then it fails and names the file and the line

  @NF-UX-01 @part9
  Scenario: The check ignores identifiers and comments
    Given a source file with DemoBookingApi, DEMO_MODE, an import path and a comment that holds demo
    When the check runs
    Then it reports nothing

  @NF-UX-01 @part9
  Scenario: The storage key is allowed by name
    Given a string kc.demo.v1 and a string "kc.demo.v1 notice"
    When the check runs
    Then the first is accepted by its allow-list entry and the second fails

  @NF-UX-01 @part9
  Scenario: The real tree is clean
    Given the frontend sources and public files
    When the check runs
    Then it passes

  # NF-UX-02 (Part 9)

  @NF-UX-02 @part9
  Scenario: The reservation is a rule of the stylesheet
    Given the stylesheet and the Classes template
    When the skeleton and the real card are compared
    Then they share the picture ratio and the line count rules, and the layout-shift budget file is unchanged

  # NF-UX-03 (Part 9)

  @NF-UX-03 @part9
  Scenario: Motion uses the tokens and the allowed properties
    Given the stylesheet
    When every transition and animation is read
    Then each uses --dur-fast or --dur-base and --ease, animates only transform, opacity or colour, and none uses transition all

  @NF-UX-03 @part9
  Scenario: Reduced motion stops movement
    Given the stylesheet
    When prefers-reduced-motion reduce is set
    Then no transform animation and no looping animation runs

  # NF-UX-04 (Part 9)

  @NF-UX-04 @part9
  Scenario: The bundle stays within 5 percent
    Given the production build
    When scripts/bundle-size.mjs runs
    Then initialTotalBytes is at most 325130, and a budget raise has a D-nn with before and after bytes

  # NF-UX-05 (Part 9)

  @NF-UX-05 @part9
  Scenario: Contrast is unchanged
    Given tokens.css
    When scripts/check-contrast.mjs runs
    Then every pair of both themes passes and no threshold was lowered

  # NF-UX-06 (Part 9)

  @NF-UX-06 @part9
  Scenario: Reflow rules are unchanged
    Given the stylesheet
    When the reflow, target size and focus rules are read
    Then no fixed width forces horizontal scroll at 320 px, targets keep their minimum and the sticky offset keeps the focus visible

  # NF-UX-07 (Part 9)

  @NF-UX-07 @part9
  Scenario: The audit document is honest
    Given docs/UX-REFINEMENT.md
    When it is read
    Then it has at most 120 lines, at most 12 findings, no em dash, the unverified statement and the sentence that the four skills were read from outside the repository

  @NF-UX-07 @part9
  Scenario: The case study carries the attribution
    Given docs/UX-CASE-STUDY.md
    When it is read
    Then it names the four skills and their URLs, MIT, read at build time and not included in the repository
