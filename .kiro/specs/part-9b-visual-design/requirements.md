# Part 9b: Visual design, requirements

Format: FRAMEWORK.md section 2.1. One F-ID or NF-ID per requirement, one observable behaviour per line, every line testable. Contracts, error codes, numbers and rules are defined once in SPEC.md and are referred to here, not repeated. Scenarios are in `features/visual.feature`, tests in the design.md T table (T-VIS-nnn), tasks in tasks.md. This file holds 8 functional and 7 non-functional requirements (15). Part 9b changes look, layout and the order of what is drawn only: no behaviour, API, backend, limit, seed number, message meaning or booking rule changes, and the wording rule of Part 9 (no demo wording on the site) stays.

Status: written in batch 9b.2 (K-9b.2.2). The visual result is unverified until the owner's screenshots and the next e2e run on GitHub: no browser ran when this Part was built.

## Requirement texts of earlier Parts changed on purpose (D-98, D-100)

- F-SHELL-01 and F-UX-01 R2 (header): the three-radio theme group, the plain link row and the Home link are replaced by one theme button, a menu button below 64rem and the three links Classes, About and Manage a booking; "Book a class" stays the one primary action but sits beside the navigation, not inside the list. The brand, the footer links and the contact line stay.
- F-UX-01 R4 (sticky offset): the header is sticky at every width and has one fixed height token; the 8rem value for two rows is replaced.
- F-UX-02 R3 and F-UX-03 R1 (cards): a card has one link, not a title link and a second link; the three facts are shown as a level pill and two chips; a card has no title link. The class details page is reached from the Home cards, from the time page and from the sitemap.
- F-UX-04 (skeleton): the skeleton cards keep the slots of the real card; the time page and the price area get a skeleton with a reserved size.
- T-UX-039 (hover): a card may lift by a short `translateY` on hover and focus, inside `(hover: hover)`; hover rules still never change margin, padding, size or position.

### F-VIS-01: Sticky header with brand, menu and one theme button   (Part 9b)

- R1. WHEN any page is shown THE system SHALL show a header that is sticky at every width and has one fixed height token, with the brand (a small SVG mark that is hidden from assistive technology, and the text "Kiln and Clay Studio") as a link to Home, the navigation labelled "Main" with Classes, About and Manage a booking, and the primary link "Book a class" (T-VIS-001).
- R2. WHEN the window is at least 64rem wide THE system SHALL show the navigation in the header row and SHALL NOT show the menu button; WHEN it is narrower THE system SHALL show the brand, "Book a class" and a menu button, and the navigation SHALL be a panel opened by that button (T-VIS-002).
- R3. WHEN the menu button is pressed THE system SHALL toggle `aria-expanded` and the panel; WHEN Escape is pressed, a link of the panel is followed or the focus leaves the header THE system SHALL close the panel, and after Escape the focus SHALL be on the menu button (T-VIS-003).
- R4. WHEN the theme button is pressed THE system SHALL cycle the choice System, Light, Dark, store it in `kc.theme` as before, apply `data-theme` at once and say the new choice in the live region; the button SHALL have an accessible name that states the current choice and the next one (T-VIS-004).
- R5. THE system SHALL mark the current page in the navigation with `aria-current="page"` and a pill, not with an underline (T-VIS-005).
- R6. WHEN the page is scrolled THE system SHALL show a shadow under the header without changing the height or position of any element (T-VIS-006).
- R7. THE system SHALL set `scroll-padding-top` and `scroll-margin-top` to the header height token and keep every nav link, button and the menu panel links at a 44 px target (T-VIS-007).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-VIS-02: Home as a designed landing page   (Part 9b)

- R1. WHEN Home is shown THE system SHALL show a hero band with one h1 (fluid size), one line of text, the two links "Book a class" and "See the classes", an inline SVG still life of a wheel, vase, bowls and a mug that is hidden from assistive technology, and a wave divider into the next band (T-VIS-008).
- R2. WHEN Home is shown THE system SHALL show "How booking works" as an ordered list of three numbered steps with an icon each, in a tinted band (T-VIS-009).
- R3. WHEN Home is shown THE system SHALL show the classes as a grid of the shared class card and the link "Browse classes" (T-VIS-010).
- R4. WHEN Home is shown THE system SHALL show a "Next available" strip with the next three sessions that have a seat, taken from the class list already loaded, each with a link to book that session, and a skeleton of the same size while loading (T-VIS-011).
- R5. WHEN Home is shown THE system SHALL show an About band in two columns and a footer in the deep clay band with columns for the studio, the links and help (T-VIS-012).
- R6. THE system SHALL NOT show a testimonial, review, rating, award, press logo, staff name, photo, street address, phone number or social account on Home (T-VIS-013).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-VIS-03: Tinted class card with one tab stop   (Part 9b)

- R1. WHEN a class card is shown THE system SHALL show a tint taken from the class picture name, a large drawing, the level as a pill, the duration and the price as chips, the next session with the seats left, and ONE link styled as the primary button (T-VIS-014).
- R2. THE system SHALL give each card exactly one focusable element, and the card SHALL NOT be a link as a whole (T-VIS-015).
- R3. WHEN a card is hovered (on a device with hover) or holds the focus THE system SHALL lift it by a short `translateY` that changes no layout, and SHALL NOT animate under reduced motion (T-VIS-016).
- R4. THE system SHALL lay the grid out as 1 column at 320 px, 2 columns from 40rem and 3 columns from 64rem (T-VIS-017).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-VIS-04: Classes page with search icon and filters behind a button   (Part 9b)

- R1. WHEN the Classes page is shown THE system SHALL show a short hero line and the search field `#class-search` with a leading search icon that is hidden from assistive technology (T-VIS-018).
- R2. WHILE the window is narrower than 48rem THE system SHALL hide the level, price, duration and day filters behind a button "Filters" with `aria-expanded`, `aria-controls` and a badge with the number of active filters, and SHALL keep the field ids, names and labels as they are; from 48rem the filters SHALL be shown without the button (T-VIS-019).
- R3. WHEN a filter is active THE system SHALL show a chip for it that can be removed with its own button, as before (T-VIS-020).
- R4. WHEN the results change THE system SHALL announce the result count politely as before, and the sort field `#class-sort` SHALL stay reachable outside the Filters panel (T-VIS-021).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-VIS-05: Class details with a coloured head and a booking card or bar   (Part 9b)

- R1. WHEN class details are shown THE system SHALL show a head band in the tint of the class with the drawing, the level, the duration and the price (T-VIS-022).
- R2. WHEN class details are shown THE system SHALL show a booking card with the price per person, the next sessions and the link "Book this class" (T-VIS-023).
- R3. WHILE the window is at least 48rem wide THE system SHALL keep the booking card sticky beside the description; WHILE it is narrower THE system SHALL show a bar fixed at the bottom with the price and the link, and the page SHALL reserve `scroll-padding-bottom` for it (T-VIS-024).
- R4. WHEN class details are shown THE system SHALL show the cancellation policy and the sessions as separate sections (T-VIS-025).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-VIS-06: Booking flow with a stepper and a summary   (Part 9b)

- R1. WHEN a booking step is shown THE system SHALL show the stepper with the states done, current and next, `aria-current="step"` on the current item, and the state as text as well as a shape (T-VIS-026).
- R2. WHEN step 1 or 2 is shown THE system SHALL show a summary of what the page holds, the class, the time on step 1, the people and the total when the server quoted one, sticky beside the form from 64rem and as a button that opens the same list below that width; it makes no request of its own. Step 3 is itself the list of these values (T-VIS-027).
- R3. WHEN a field has an error THE system SHALL show the message under the field with an icon and keep the border width of the field in every state (T-VIS-028).
- R4. WHEN the time page is loading THE system SHALL show a skeleton for the list of sessions and for the price area that have a reserved size, and the Continue row SHALL be a bar fixed to the bottom below 48rem so a list that grows does not move it (T-VIS-029, T-VIS-030).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-VIS-07: Confirmation with an animated check and a framed reference   (Part 9b)

- R1. WHEN the confirmation is shown THE system SHALL show an SVG check that is drawn with transform transitions only, that never moves layout, and that is shown complete under reduced motion (T-VIS-031).
- R2. WHEN the confirmation is shown THE system SHALL show the reference in a framed block with a button "Copy reference" that copies the reference and says so in text, and then the actions Add to calendar, Print this page and Manage this booking (T-VIS-031).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-VIS-08: Design tokens, type scale and link rule in both themes   (Part 9b)

- R1. THE system SHALL hold every colour of both themes as a token in tokens.css and in the table of UIUX.md 2.1, with the same values, and no component holds a colour value (T-VIS-032).
- R2. THE system SHALL use system fonts only, a serif stack for headings with fluid sizes, a body of 17 px that becomes 18 px from 48rem, a line length of at most 65 characters in prose and a 4 or 8 px spacing scale (T-VIS-033).
- R3. THE system SHALL underline a link only in running text; navigation, buttons, cards, the stepper and the footer links use weight, colour, a pill or a bar, and the current page is not shown by colour alone (T-VIS-034).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-VIS-01: Contrast of every colour pair, both themes   (Part 9b)

- R1. WHEN `scripts/check-contrast.mjs` runs on tokens.css THE system SHALL check every text pair at 4.5 to 1 and every interface part, focus ring and graphic pair at 3 to 1, in both themes, including text and parts on the sage band, the butter band, the six tints, the teal, and the clay band (T-VIS-035).
- R2. IF a pair is below its minimum THEN the script SHALL fail and name the theme, the pair and the ratio (T-VIS-036).

### NF-VIS-02: Layout shift: nothing that loads moves what is shown   (Part 9b)

- R1. WHILE the first route has not rendered THE system SHALL NOT show the footer, and when the route renders the footer SHALL be below the content (T-VIS-037).
- R2. THE system SHALL reserve the size of everything that loads: the hero drawing by its aspect ratio, the strip and the class cards by skeletons with the same slot classes, the sessions list and the price area by skeletons with rules, the summary by its own block (T-VIS-038).
- R3. THE system SHALL set `scrollbar-gutter: stable` on the root so a scrollbar that appears does not move the page (T-VIS-039).
- R4. THE system SHALL NOT claim a layout-shift number: the target is below 0.1 on the main pages and is checked by the owner's next e2e run.

### NF-VIS-03: Motion stays short, token-based and optional   (Part 9b)

- R1. THE system SHALL use only the two duration tokens and the one curve token for transitions and animations, change only transform, opacity and colour, never use `transition: all`, and give every animation a reduced-motion form (T-VIS-040).
- R2. THE system SHALL NOT hide content until a script runs and SHALL NOT animate an action started by the keyboard, such as opening the menu (T-VIS-041).

### NF-VIS-04: Bundle within 12 percent of Part 9   (Part 9b)

- R1. THE system SHALL keep `initialTotalBytes` at most 12 percent above 314244 bytes, with a D-nn that gives the before and after bytes (T-VIS-042).

### NF-VIS-05: Accessibility does not go down   (Part 9b)

- R1. THE system SHALL keep the 44 px targets for menu and primary buttons and 24 px for others, a visible focus outline that no sticky bar covers, no horizontal scroll at 320 px and at 200 and 400 percent zoom, the text-spacing rule, borders and focus in forced colours, one h1, ordered headings and the landmarks with the skip link (T-VIS-043).

### NF-VIS-06: The selectors, names and key order of the e2e specs stay   (Part 9b)

- R1. THE system SHALL keep every id, name, label, accessible name and class that frontend/e2e/*.ts, text-sinks.json and the scripts rely on, and the keyboard order that walkByKeyboard relies on (T-VIS-044).

### NF-VIS-07: Documents stay true, no external request   (Part 9b)

- R1. THE system SHALL make no request to another origin and use no web font and no raster image in templates, styles and public files, and SHALL say in the PR description and in docs/UX-REFINEMENT.md (Pass 2, at most 200 lines in the file) that the visual result is unverified until the owner's screenshots and the next e2e run (T-VIS-045).
