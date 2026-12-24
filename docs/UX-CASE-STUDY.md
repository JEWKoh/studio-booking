# UX case study: Kiln and Clay Studio

This is a design rationale, not research. No usability test with real people was done, no real screen reader was used and no disabled user took part. The tests named below prove that each decision is built as described. They do not prove that visitors find it easy. A decision whose test only runs in GitHub Actions says so.

Informed by the guidance of four public design skills (ui-ux-pro-max, https://github.com/nextlevelbuilder/ui-ux-pro-max-skill; hallmark, https://github.com/nutlope/hallmark; taste-skill, https://github.com/leonxlnx/taste-skill; emil, https://github.com/emilkowalski/skills; MIT licence), read at build time, not included in this repository.

Each decision has five parts: the problem, the decision, the alternative that was rejected, the heuristic or guideline by name, and the test.

### Typed details survive Back, a reload and a failed step

- Problem: a booking has four steps, and losing typed details after a mistaken Back or a reload makes people start again.
- Decision: the store keeps the details, the draft is saved in the browser with a schema version, and step 2 says "Draft restored" with a Start over button. A draft that fails validation is discarded with a plain message.
- Rejected: keep nothing and rely on the browser's form restore, which does not cover reloads of a single-page app and cannot be validated.
- Heuristic: Nielsen, "User control and freedom" and "Error prevention".
- Test: T-BOOK-031, T-BOOK-034, T-BOOK-035, T-BOOK-037

### A full session offers other times instead of a dead end

- Problem: a session fills up while the visitor is on the review step, and "sold out" alone gives no way forward.
- Decision: the server answers with the situation and up to three later sessions of the same class that have room for the whole group, and the review page lists them.
- Rejected: a generic error toast that sends the visitor back to the start of the flow.
- Heuristic: Nielsen, "Help users recognize, diagnose and recover from errors".
- Test: T-BOOK-024, T-BOOK-047

### The price is recalculated by the server and a change is explained

- Problem: a displayed price can be stale, and a silent change at the last step breaks trust.
- Decision: the client sends the total it showed. If the server's total differs, the answer is E_PRICE_CHANGED with the new breakdown, and the visitor must confirm again.
- Rejected: charging the server's number without saying so, or trusting the number the client sent.
- Heuristic: Nielsen, "Visibility of system status"; WCAG 3.3.4 Error Prevention (Legal, Financial, Data) is the nearest criterion, although no payment is taken.
- Test: T-PRICE-029

### A converted price is marked as an estimate

- Problem: a visitor from another country wants to read the price in their currency, but the exchange rates are sample values and the booking is always in SGD.
- Decision: the SGD total is the price. A converted figure is shown as "About ... (estimate)" with the line "Rates are set by the studio and are for guidance only. The studio charges SGD." (checked by T-PRICE-034 and T-UX-012).
- Rejected: showing only the converted figure, which would read as a promise.
- Heuristic: Nielsen, "Match between system and the real world", and the content rule of UIUX.md section 5 that money is stated as what it is.
- Test: T-BOOK-049, T-PRICE-036

### An out-of-range URL value is replaced and the visitor is told

- Problem: a shared link can carry a participant count that is not valid.
- Decision: the value is replaced by 1 and a note says so. The page never shows an error for a link.
- Rejected: a 404 page for a link that is nearly right, or silently using the bad value.
- Heuristic: Nielsen, "Error prevention", and OWASP input validation applied to the URL as a trust boundary.
- Test: T-SESS-021

### The Undo and every message stay until the visitor acts

- Problem: a timed Undo or toast is missed by people who read slowly or use a screen reader.
- Decision: the manage page has no timer. An Undo stays until it is dismissed.
- Rejected: an Undo that disappears after a few seconds.
- Heuristic: WCAG 2.2.1 Timing Adjustable.
- Test: T-A11Y-016

### The first thing a keyboard user reaches is a way past the header

- Problem: a keyboard user must tab through the whole header on every page.
- Decision: the skip link is the first focusable element and moves focus to the main content. The focus outline is at least 3 pixels and uses the focus token.
- Rejected: relying on the browser's default outline, which is not guaranteed to have enough contrast on both themes.
- Heuristic: WCAG 2.4.1 Bypass Blocks and 2.4.7 Focus Visible. Focus Not Obscured (2.4.11) is covered in docs/ACCESSIBILITY.md.
- Test: T-A11Y-001, T-A11Y-003

### A wrong e-mail and an unknown reference look the same

- Problem: a lookup that says which part was wrong tells an attacker which references exist.
- Decision: both cases give the same text, status and headers: "We could not find a booking with those details".
- Rejected: a helpful, separate message for each case.
- Heuristic: OWASP Authentication Cheat Sheet, generic failure messages. This costs some friendliness and the cost is accepted.
- Test: T-MAN-010, T-MAN-016

### Visitor text is shown as text in every place it appears

- Problem: names and e-mails typed by visitors are shown on several pages, in the .ics file, in the console e-mail and in the admin.
- Decision: the text is stored as typed and escaped for each output. A list of hostile strings is tried on every place the text appears.
- Rejected: stripping characters on input, which damages real names and still misses an output.
- Heuristic: OWASP XSS Prevention Cheat Sheet, output encoding by context.
- Test: T-SEC-050. The Node part passed, and so did the browser run (T-SEC-051, frontend/e2e/text-sinks.e2e.ts) in the [proof run](https://github.com/JEWKoh/studio-booking/actions/runs/51510693939) of 2026-12-24. That run shows the corpus as text in the sinks it names in `proof-report.json` (README, Proof), sampled for nine of nineteen sinks.

### The loading list reserves the size of the real cards

- Problem: the Classes skeleton was three boxes of 8rem with no count line, while the real list is six taller cards, so the page jumped (layout shift 0.1747 in the proof run of Part 8).
- Decision: one skeleton component with the same parts as a card (picture slot, title, summary, facts, next session, action), the same picture ratio, a reserved count line and six placeholders, the page size of the list. The data replaces it in place, with no fade.
- Rejected: hiding the list until it has loaded or fading it in, which hides the jump instead of removing it.
- Heuristic: layout stability (a placeholder has its final size before the data arrives); WCAG 2.2 has no layout shift criterion, so the budget in T-PERF-004 is the check.
- Test: T-UX-027, T-UX-028, T-UX-029, T-UX-030. These read the markup and the stylesheet. Whether the shift fell is unverified until the next e2e run on GitHub.

### One motion rule for the whole site

- Problem: the site had one endless 1.2 s pulse and no other feedback, and a skip link that animated on a key press.
- Decision: durations and the curve come from tokens, only transform, opacity and colour change, hover applies only where a pointer hovers, press feedback skips keyboard focus, and reduced motion stops transform and looping animation.
- Rejected: page transitions and scroll reveals, which add motion to pages visitors see once per step.
- Heuristic: WCAG success criterion 2.2.2 Pause, Stop, Hide and 2.3.3 Animation from Interactions (the latter is level AAA, used as a guide); the user preference prefers-reduced-motion.
- Test: T-UX-026, T-UX-036, T-UX-037, T-UX-038, T-UX-039

### The site states no demo status; the true lines stay

- Problem: two strips on every page said the studio was a demo, and copy said "fictional" and "SAMPLE RATES", which is noise to a visitor. The README already states the status.
- Decision: no strip, banner or disclaimer anywhere visitors read, and a script check that fails on the word in visible strings. The lines that are true stay in plain words: no payment is taken, rates are set by the studio for guidance and the studio charges SGD, and bookings made without the server are kept in this browser.
- Rejected: keeping one small notice in the footer, which would repeat what the README says on a page meant for visitors.
- Heuristic: Nielsen, "Match between system and the real world", and "Visibility of system status" for the lines that stay.
- Test: T-UX-006, T-UX-013, T-UX-015, T-UX-016

### The sticky header is one row, and its offset is one token

- Problem: the Part 9 header had two rows from 48rem and an offset of 8rem that was computed and never measured. A sticky header that is too tall wastes a screen; an offset that is too small lets it cover the focused element.
- Decision: one row at every width with a fixed height token of 4.5rem, used by `scroll-padding-top` and `scroll-margin-top`. The links fold into a menu panel below 64rem, not 48rem, because the one-row header needs about 52rem and a 768 px screen has 46rem (D-98). The scroll shadow is the opacity of a pseudo element, so scrolling changes no size.
- Rejected: two rows from 48rem again, and a menu panel at 48rem, which would wrap the links.
- Heuristic: WCAG 2.2 criterion 2.4.11 Focus Not Obscured (Minimum).
- Test: T-VIS-002, T-VIS-006, T-VIS-007, T-UX-043. The height is read from the style sheet, not measured; the e2e focus checks on GitHub are the first real measurement.

### A class card has one tab stop

- Problem: a card with a title link and a Book link gives a keyboard user two stops for one class, and a link that covers the whole card makes text hard to select.
- Decision: the title is not a link, the card has one link styled as the primary button, and the card lifts by a short transform for a hovering pointer or for focus inside it. Home sends that link to the class details; the Classes page sends it to step 1. The details page is reached from Home, from an "About this class" link on step 1 and from the sitemap (D-100).
- Rejected: a link stretched over the whole card, and a title link beside the button.
- Heuristic: one primary action in each area; WCAG 2.2 criterion 2.4.3 Focus Order.
- Test: T-VIS-014, T-VIS-015, T-VIS-016, T-SRCH-012, T-VIS-029.

### The footer waits for the first page

- Problem: the owner measured the same layout shift of 0.103 on Home, Classes and class details. Reading the code showed one shared cause: the footer is in the first paint while the lazy page has not rendered, so it sits high on the screen and drops when the page arrives.
- Decision: the footer is not shown until the first navigation has ended, data pages keep a screen of height while they load, the scrollbar gutter is stable, and the placeholders of the sessions list and of the price area have a size (the `skeleton-line` class had no rule, which loaded them at height 0) (D-99).
- Rejected: hiding or fading the content, and a fixed minimum height on the whole page.
- Heuristic: layout stability (a placeholder has its final size before the data arrives).
- Test: T-VIS-037, T-VIS-038, T-VIS-039, T-VIS-029, T-VIS-030. These read the markup and the style sheet. No number is claimed; the shift is unverified until the next e2e run on GitHub.

### The booking action is a bar at the bottom of a phone screen

- Problem: on a phone the Continue button and the price card sat far below a long list, and a list that grows pushed them further.
- Decision: below 48rem the action of the class details card and the Continue and Review buttons are a bar fixed to the bottom, with safe-area padding, extra page padding and `scroll-padding-bottom`, so a focused field is not hidden behind it. From 48rem the details card is sticky beside the text.
- Rejected: a bar on every page, which would sit over the confirmation and Manage pages that have no next step.
- Heuristic: WCAG 2.2 criterion 2.4.11 Focus Not Obscured (Minimum); one primary action in view.
- Test: T-VIS-024, T-VIS-029, T-VIS-043.

### The price table restacks on a narrow screen

- Problem: a wide price table forces sideways scrolling at 320 px.
- Decision: below 40rem each row becomes a block with a label on every cell, and long words wrap.
- Rejected: a horizontal scroll area, which hides the totals from view.
- Heuristic: WCAG 2.2 criterion 1.4.10 Reflow.
- Test: T-UX-033, T-UX-042. These test the stylesheet and markup; the look at 320 px is unverified until the next e2e run.

### A calendar chooses the day, and only that day is listed

- Problem: the time page asked for "Day of the week" in a select and then listed every session of every day in one long list. A weekday does not say which Saturday, a visitor could not see at a glance which days have a class, the booking summary was above the choice, and the list pushed the Continue button far down.
- Decision: a month calendar on the page (not a date input and not a pop-up): each day is a button named with its date and its sessions ("Saturday 26 December 2026, 3 sessions", "no classes"), a day before a cutoff date can not be chosen and looks different without colour alone, and the grid is one Tab stop with arrow keys. The list shows the sessions of the chosen day only, grouped by class for "All classes", and says "No classes on this day." when there are none. The filters and the calendar come first and the summary comes after the list. One sessions request serves the whole calendar. The Pages site uses one fixed cutoff date (D-118).
- Rejected: `<input type="date">` (it cannot mark days that have a class and it looks different in every browser), a pop-up calendar (a dialog to open before the choice), and keeping the weekday select (it names no date).
- Heuristic: Nielsen, "Recognition rather than recall" and "Visibility of system status"; WAI-ARIA Authoring Practices, date picker grid; WCAG 2.2 criteria 1.4.1 Use of Colour and 2.5.8 Target Size (Minimum).
- Test: T-CAL-009, T-CAL-010, T-CAL-013, T-CAL-014, T-CAL-021, T-CAL-028, T-CAL-030, T-CAL-033. These read the markup and the style sheet in jsdom; the look and the layout shift are unverified until the owner's check.

## Limits

- No usability test, no task success rate and no time on task exist.
- The accessibility target is WCAG 2.2 AA with no conformance claim.
- The decisions follow the principles of UIUX.md section 1. A reader who disagrees with one can change it and its test together.
