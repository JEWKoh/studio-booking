# Part 10b: The focus race after a navigation, design

Format: FRAMEWORK.md section 2.3. Contracts and tokens are in SPEC.md and UIUX.md.

## 1. Purpose and boundaries

Fixes the focus that moves from a field to the heading in the middle of typing. Owns `core/focus.ts`, `core/route-announcer.ts`, the response-driven focus calls in `manage-page.ts` and `error-page.ts`, the failure message of `proof.e2e.ts` and `proof-lib.mjs`, the tests and the documents. Never changes routes, API, backend, workflows or `layout-shift-budget.json`.

## 2. Endpoints, 3. Errors, 4. Trust boundaries

None. No request, no error code, no visitor value in a template. The text of the focused element in the e2e message is read from the page, cut to 30 characters and written to the test log only (fake data in the suite).

## 5. Design

- `focusIsFree(doc, before)` in `core/focus.ts`: true when `doc.activeElement` is null, the body, the document element, the element `before`, or not connected to the document.
- `RouteAnnouncer`: `const before = doc.activeElement` when the navigation ends (after the first-load and same-path returns); the callback is `if (focusIsFree(doc, before)) focusHeading(doc)`. The announcement is made before and is not touched.
- Checked and changed (the focus is moved after an answer or a render, not by a key or click of the visitor): `manage-page.ts` after cancel (undo button) and after a change of time (change button); `error-page.ts` (h1 of the error page).
- Checked and not changed (the move answers the visitor's own key or click, the target is the control asked for): `app.ts` skip link, menu open and close; `day-calendar.ts` arrow keys; `manage-page.ts` open and close of the dialog and its Tab trap, `closeChange`; `details-page.ts` error summary after Submit and the links of the summary; `classes-page.ts` clear search. `time-page.ts`, `review-page.ts`, `confirmation-page.ts` have no focus call.
- Failure message: `proof-lib.mjs` exports `focusNote(active)` and `withFocus(problem, active)`; `checkTyped` reads `document.activeElement` (tag, id, class, first 30 characters of text) after the fields are read, and appends the note to each problem. Nothing else in the walk changes.

## 6. F table

| F-ID | Requirement | Scenario file | Part |
|---|---|---|---|
| F-SHELL-06 | The focus is not moved from a control the visitor has already reached | features/shell.feature | 10b |

## 7. T table

| T-ID | F-ID | Level | Description |
|---|---|---|---|
| T-SHELL-015 | F-SHELL-06 | component | Focus on body after a navigation: the h1 gets the focus |
| T-SHELL-016 | F-SHELL-06 | component | The clicked link has the focus and is removed: the h1 gets the focus |
| T-SHELL-017 | F-SHELL-06 | component | An input inside main took the focus before the render callback: it keeps it and the title is announced |
| T-SHELL-018 | F-SHELL-06 | component | Same for a button inside main |
| T-SHELL-019 | F-SHELL-06 | component | The remembered element still has the focus (a header link): the h1 gets the focus |
| T-SHELL-020 | F-SHELL-06 | component | A change of the query string only moves no focus (rule kept) |
| T-SHELL-021 | F-SHELL-06 | unit | `focusIsFree`: null, body, same element, detached true; another connected element false |
| T-SHELL-022 | F-SHELL-06 | unit | Source: the manage page and the error page call `focusIsFree` before the focus in the callbacks after an answer |
| T-SHELL-023 | F-SHELL-06 | unit | T-SHELL-009 and the F-SHELL-04 focus assertions still exist and are unchanged |
| T-PROOF-035 | F-PROOF-01 | script | `focusNote` and `withFocus`: tag, id, class, 30 characters, "focus is on" |
| T-PROOF-036 | F-PROOF-01 | script | `checkTyped` reads the focus and uses `withFocus`; no wait, retry, fill, key |

Changed on purpose: none. The real check is the owner's e2e run: T-PROOF-001 and T-PROOF-002.
