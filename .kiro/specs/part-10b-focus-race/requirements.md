# Part 10b: The focus race after a navigation, requirements

Format: FRAMEWORK.md section 2.1. Scenarios are in `features/shell.feature` (tag `@part10b`), tests in design.md, tasks in tasks.md. Decision: D-120. Part 10b changes no API, backend, limit, seed number, booking rule or visible wording.

Status: the owner's e2e run failed T-PROOF-001 and T-PROOF-002 at the manage step. Typed keys stopped reaching `#manage-reference` after 5 and after 1 characters. The cause is probable and not reproduced: the route announcer moves the focus to the h1 in `afterNextRender`, which on a slow machine can run after the first keys. No browser ran here.

## F-SHELL-06: The focus is not moved from a control the visitor has already reached   (Part 10b)

- R1. WHEN a navigation ends THE route announcer SHALL remember the element that has the focus.
- R2. WHEN the render after the navigation is done THE system SHALL move the focus to the h1 of the page only if the focus is still on the remembered element, is on the body, or its element is no longer in the document (T-SHELL-015, T-SHELL-016, T-SHELL-019).
- R3. IF the focus is on another element (an input, textarea, select, button, link, summary or any element with a tabindex) THEN THE system SHALL leave the focus there (T-SHELL-017, T-SHELL-018).
- R4. THE announcement of the page title SHALL not depend on where the focus is (T-SHELL-017).
- R5. THE first page load keeps the focus of the browser and a change of the query string only does not move the focus, as before (T-SHELL-020).
- R6. WHEN an answer from the server (cancel, undo, change of time on the manage page) or an error page moves the focus THE system SHALL do so only under the rule of R2 (T-SHELL-021, T-SHELL-022).
- R7. THE tests of F-SHELL-04 (T-SHELL-009, T-A11Y-001) stay as they are: with nothing else focused the focus moves to the h1 (T-SHELL-023 reads that they are not changed).

Out of scope: focus moves that answer a key or click of the visitor in the same page (menu, calendar arrow keys, dialog, error summary of the details form), the skip link.

## F-PROOF-01 (follow-up): The failure message names the element that holds the focus   (Part 10b)

- R1. WHEN a field of the manage step holds something else than what was typed THE failure message SHALL end with "focus is on <tag>#<id>", the class and the first 30 characters of the text of the element (T-PROOF-035).
- R2. THE check SHALL not wait, retry, retype or look at the focus earlier; the typing, the limits and the assertions stay as they are (T-PROOF-036).

Out of scope: any change to the typing, waits, limits or `layout-shift-budget.json`.
