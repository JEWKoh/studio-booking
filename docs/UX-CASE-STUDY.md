# UX case study: Kiln and Clay Studio

This is a design rationale, not research. No usability test with real people was done, no real screen reader was used and no disabled user took part. The tests named below prove that each decision is built as described. They do not prove that visitors find it easy. A decision whose test only runs in GitHub Actions says so.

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

## Limits

- No usability test, no task success rate and no time on task exist.
- The accessibility target is WCAG 2.2 AA with no conformance claim.
- The decisions follow the principles of UIUX.md section 1. A reader who disagrees with one can change it and its test together.
