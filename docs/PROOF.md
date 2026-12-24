# Proof

Proof: see [Proof screenshots](#proof-screenshots) below and the numbers of the run in `docs/proof/proof-report.json`.

The only demonstration is real output of this project's own CI: the report and the Playwright screenshots of the real app (Django serving the built Angular app on one address, started by `scripts/run-local.sh`), uploaded by `e2e.yml` and committed to `docs/proof/` unedited. There are no mock-ups. Every number on this page is in `docs/proof/proof-report.json` or in the log of the run, and a figure that the report does not hold is not given.

## The run

- Run: [51606230117](https://github.com/JEWKoh/studio-booking/actions/runs/51606230117) of `e2e.yml`, started by hand on `main`.
- Commit: `a3f96e6` (merge of pull request #24).
- Time: started 2026-12-24 14:37 UTC, 25 min 42 s, conclusion success (source: the run record from the GitHub API, `run_started_at` 14:37:05Z, `updated_at` 15:02:47Z, read 2026-12-24).
- Result: 23 Playwright tests passed (24.3 min) in Chromium against the real server of `scripts/run-local.sh`. The count is from the log of the run; the report holds no list of tests.
- Report steps (`steps` in the report): the real server started and its health address answered (passed); Playwright flows and axe at 320, 768 and 1280 px in both themes (passed); a booking made before a server restart was found after it (passed).
- axe: the flows step runs axe at those three widths in both themes and passed. The report holds no axe counts, so none are given here.
- What the tests assert (names and assertions are in `frontend/e2e/proof.e2e.ts`; the 23 passed are its 22 tests and the one of `frontend/e2e/text-sinks.e2e.ts`, none skipped, no retries). The report does not hold these results, the run's pass of each test is the source.
  - Keyboard flow: `T-PROOF-001` walks from Home to a restored booking with key presses only and sends no pointer event. `T-PROOF-002` asserts that the focus indicator (outline or box-shadow) is visible and not covered by the header at every step.
  - No script ran: `T-PROOF-011` asserts for hostile names in the admin booking list that no script or event-handler element is in the list and `window.__pwned` is unset. `T-PROOF-009` asserts the corpus record of `T-SEC-051` (`text-sinks.e2e.ts`) and that `window.__pwned` stays unset, per its title.
  - No CSP violation: `T-PROOF-012` asserts that no `securitypolicyviolation` event was seen on `/`, `/classes`, the class page, `/manage` and the time step, and none in the record of the whole suite.

## What the report shows

| Measure | Value in `proof-report.json` |
|---|---|
| Seats before the tests | 66 sessions, 407 free (55 wheel class, 352 other classes) |
| Seats after the tests | 66 sessions, 348 free (55 wheel class, 293 other classes) |
| Requests counted by scope | `catalog_read` 622, `quote` 105, `discount_apply` 16, `booking_create` 59, `booking_lookup` 27, `booking_change` 6 (835 in all) |
| Answers "too many requests" | `rate_limited` 0, in total and in every test |
| Survival | booking `KC-BX32DFYD` was found after the server restart |
| Lighthouse | not run (D-72, see below) |

The limits of SPEC.md 5.4 were kept, not raised and not bypassed. Free seats fell from 407 to 348 (59 fewer) and the report counts 59 `booking_create` requests and 6 `booking_change` requests. The report does not say how the seat change and the request counts relate, so none is claimed.

### Hostile input corpus

The corpus has 75 entries. It went through 19 places where visitor text appears (sinks). Ten sinks ran every entry (75 of 75): `details-name`, `details-email`, `class-search`, `search-chip`, `search-chip-label`, `search-empty`, `class-max-price`, `class-max-duration`, `manage-reference`, `manage-email`. Nine sinks ran a sample:

| Sink | Entries run |
|---|---|
| `price-code` | 16 of 75 |
| `review-name`, `confirmation-name`, `manage-name` | 13 of 54 each |
| `review-email`, `confirmation-email`, `manage-email-shown` | 3 of 3 each |
| `ics-content`, `admin-booking-list` | 13 of 54 each |

Why a sample (DECISIONS.md D-79): a sink whose calls use `discount_apply`, `booking_create`, `booking_lookup`, `booking_change` or `quote` (limits of 30 per minute or less, SPEC.md 5.4) runs the first entry of each category of its values. Only three categories store an e-mail, hence 3 of 3. No category is dropped on any sink. The limits of SPEC.md 5.4 are not raised and not bypassed, so the only other way to run the whole corpus on these sinks is hours of waiting. The report records `full` or `sampled (n of total)` for each sink (`corpus.modes`). The sampling stays a limit of this proof: see [LIMITATIONS.md](LIMITATIONS.md).

### Layout shift

Measured with a PerformanceObserver (`layout-shift` entries without recent input) at 1280 px, one second after load:

| Page | Layout shift in this run |
|---|---|
| `/` | 0 |
| `/classes` | 0 |
| `/classes/wheel-throwing-basics` | 0 |
| `/manage` | 0 |
| `/book/time?class=wheel-throwing-basics` | 0.0003195068359375 |

For `/classes` the report also holds the comparison with the budget in `frontend/e2e/layout-shift-budget.json`: this run measured 0, the budget is 0.17473197559780546. That budget came from an earlier run (51510693939), where `/classes` measured 0.17473197559780546. Three things about it, plainly: the budget is above the 0.1 that web.dev calls good; it was set from one measurement on one run; T-PERF-004 compares later runs with it, so a noisier run could fail it. The budget file was not changed.

### Lighthouse

Not run. The only route is `npx lighthouse`, which needs a package that DECISIONS.md does not record (D-72). The report says "not run" with that reason. No score is claimed.

## Proof screenshots

Real output of e2e run 51606230117. Nothing was edited.

A selection is shown here. All 130 files are listed in the next section.

![Home page, light theme, 1280 px.](proof/screenshots/light-1280--.png)

Home page, light theme, 1280 px.

![Home page, dark theme, 1280 px.](proof/screenshots/dark-1280--.png)

Home page, dark theme, 1280 px.

![Classes list, light theme, 768 px.](proof/screenshots/light-768--classes.png)

Classes list, light theme, 768 px.

![Classes list, dark theme, 768 px.](proof/screenshots/dark-768--classes.png)

Classes list, dark theme, 768 px.

![Class details of wheel-throwing-basics, light theme, 1280 px.](proof/screenshots/light-1280--classes-wheel-throwing-basics.png)

Class details of wheel-throwing-basics, light theme, 1280 px.

![Book, time step, dark theme, 1280 px.](proof/screenshots/dark-1280--book-time-class-wheel-throwing-basics.png)

Book, time step, dark theme, 1280 px.

![Book, review step, light theme, 1280 px.](proof/screenshots/light-1280-review.png)

Book, review step, light theme, 1280 px.

![Confirmation, light theme, 1280 px.](proof/screenshots/light-1280-confirmation.png)

Confirmation, light theme, 1280 px.

![Manage a booking, dark theme, 768 px.](proof/screenshots/dark-768--manage.png)

Manage a booking, dark theme, 768 px.

![Sold-out session state, light theme, 1280 px.](proof/screenshots/light-1280-full-state-sold-out-session.png)

Sold-out session state, light theme, 1280 px.

![Error page, light theme, 768 px.](proof/screenshots/light-768--error.png)

Error page, light theme, 768 px.

![Confirmation at 320 px, light theme.](proof/screenshots/light-320-confirmation.png)

Confirmation at 320 px, light theme.

![About page, light theme, 1280 px.](proof/screenshots/light-1280--about.png)

About page, light theme, 1280 px.

![Accessibility page, dark theme, 1280 px.](proof/screenshots/dark-1280--accessibility.png)

Accessibility page, dark theme, 1280 px.

![Privacy page, light theme, 1280 px.](proof/screenshots/light-1280--privacy.png)

Privacy page, light theme, 1280 px.

![Keyboard walk, step 4 (details).](proof/screenshots/keyboard-04-details.png)

Keyboard walk, step 4 (details).

![Forced-colours mode, step 3 (time). The file shows the calendar part of the page.](proof/screenshots/forced-colours-03-time.png)

Forced-colours mode, step 3 (time). The file shows the calendar part of the page.

## All 130 screenshots

The page and state screenshots exist at 320, 768 and 1280 px wide, in the light and the dark theme. Pages first, then the keyboard walk and the forced-colours walk.

| Page or state | 320 light | 320 dark | 768 light | 768 dark | 1280 light | 1280 dark |
|---|---|---|---|---|---|---|
| Home page | [view](proof/screenshots/light-320--.png) | [view](proof/screenshots/dark-320--.png) | [view](proof/screenshots/light-768--.png) | [view](proof/screenshots/dark-768--.png) | [view](proof/screenshots/light-1280--.png) | [view](proof/screenshots/dark-1280--.png) |
| Classes list | [view](proof/screenshots/light-320--classes.png) | [view](proof/screenshots/dark-320--classes.png) | [view](proof/screenshots/light-768--classes.png) | [view](proof/screenshots/dark-768--classes.png) | [view](proof/screenshots/light-1280--classes.png) | [view](proof/screenshots/dark-1280--classes.png) |
| Class details (wheel-throwing-basics) | [view](proof/screenshots/light-320--classes-wheel-throwing-basics.png) | [view](proof/screenshots/dark-320--classes-wheel-throwing-basics.png) | [view](proof/screenshots/light-768--classes-wheel-throwing-basics.png) | [view](proof/screenshots/dark-768--classes-wheel-throwing-basics.png) | [view](proof/screenshots/light-1280--classes-wheel-throwing-basics.png) | [view](proof/screenshots/dark-1280--classes-wheel-throwing-basics.png) |
| Book, time step (wheel-throwing-basics) | [view](proof/screenshots/light-320--book-time-class-wheel-throwing-basics.png) | [view](proof/screenshots/dark-320--book-time-class-wheel-throwing-basics.png) | [view](proof/screenshots/light-768--book-time-class-wheel-throwing-basics.png) | [view](proof/screenshots/dark-768--book-time-class-wheel-throwing-basics.png) | [view](proof/screenshots/light-1280--book-time-class-wheel-throwing-basics.png) | [view](proof/screenshots/dark-1280--book-time-class-wheel-throwing-basics.png) |
| Book, details step | [view](proof/screenshots/light-320-details.png) | [view](proof/screenshots/dark-320-details.png) | [view](proof/screenshots/light-768-details.png) | [view](proof/screenshots/dark-768-details.png) | [view](proof/screenshots/light-1280-details.png) | [view](proof/screenshots/dark-1280-details.png) |
| Book, review step | [view](proof/screenshots/light-320-review.png) | [view](proof/screenshots/dark-320-review.png) | [view](proof/screenshots/light-768-review.png) | [view](proof/screenshots/dark-768-review.png) | [view](proof/screenshots/light-1280-review.png) | [view](proof/screenshots/dark-1280-review.png) |
| Confirmation | [view](proof/screenshots/light-320-confirmation.png) | [view](proof/screenshots/dark-320-confirmation.png) | [view](proof/screenshots/light-768-confirmation.png) | [view](proof/screenshots/dark-768-confirmation.png) | [view](proof/screenshots/light-1280-confirmation.png) | [view](proof/screenshots/dark-1280-confirmation.png) |
| Manage a booking | [view](proof/screenshots/light-320--manage.png) | [view](proof/screenshots/dark-320--manage.png) | [view](proof/screenshots/light-768--manage.png) | [view](proof/screenshots/dark-768--manage.png) | [view](proof/screenshots/light-1280--manage.png) | [view](proof/screenshots/dark-1280--manage.png) |
| Manage, booking shown | [view](proof/screenshots/light-320-manage-with-a-booking.png) | [view](proof/screenshots/dark-320-manage-with-a-booking.png) | [view](proof/screenshots/light-768-manage-with-a-booking.png) | [view](proof/screenshots/dark-768-manage-with-a-booking.png) | [view](proof/screenshots/light-1280-manage-with-a-booking.png) | [view](proof/screenshots/dark-1280-manage-with-a-booking.png) |
| Manage, cancel dialog | [view](proof/screenshots/light-320-manage-cancel-dialog.png) | [view](proof/screenshots/dark-320-manage-cancel-dialog.png) | [view](proof/screenshots/light-768-manage-cancel-dialog.png) | [view](proof/screenshots/dark-768-manage-cancel-dialog.png) | [view](proof/screenshots/light-1280-manage-cancel-dialog.png) | [view](proof/screenshots/dark-1280-manage-cancel-dialog.png) |
| Sold-out session state | [view](proof/screenshots/light-320-full-state-sold-out-session.png) | [view](proof/screenshots/dark-320-full-state-sold-out-session.png) | [view](proof/screenshots/light-768-full-state-sold-out-session.png) | [view](proof/screenshots/dark-768-full-state-sold-out-session.png) | [view](proof/screenshots/light-1280-full-state-sold-out-session.png) | [view](proof/screenshots/dark-1280-full-state-sold-out-session.png) |
| Empty state, search with no result | [view](proof/screenshots/light-320-empty-state-search-with-no-result.png) | [view](proof/screenshots/dark-320-empty-state-search-with-no-result.png) | [view](proof/screenshots/light-768-empty-state-search-with-no-result.png) | [view](proof/screenshots/dark-768-empty-state-search-with-no-result.png) | [view](proof/screenshots/light-1280-empty-state-search-with-no-result.png) | [view](proof/screenshots/dark-1280-empty-state-search-with-no-result.png) |
| Loading state (skeleton) | [view](proof/screenshots/light-320-loading-state-skeleton.png) | [view](proof/screenshots/dark-320-loading-state-skeleton.png) | [view](proof/screenshots/light-768-loading-state-skeleton.png) | [view](proof/screenshots/dark-768-loading-state-skeleton.png) | [view](proof/screenshots/light-1280-loading-state-skeleton.png) | [view](proof/screenshots/dark-1280-loading-state-skeleton.png) |
| Error state, server gives no answer | [view](proof/screenshots/light-320-error-state-no-answer.png) | [view](proof/screenshots/dark-320-error-state-no-answer.png) | [view](proof/screenshots/light-768-error-state-no-answer.png) | [view](proof/screenshots/dark-768-error-state-no-answer.png) | [view](proof/screenshots/light-1280-error-state-no-answer.png) | [view](proof/screenshots/dark-1280-error-state-no-answer.png) |
| Error page (Something went wrong) | [view](proof/screenshots/light-320--error.png) | [view](proof/screenshots/dark-320--error.png) | [view](proof/screenshots/light-768--error.png) | [view](proof/screenshots/dark-768--error.png) | [view](proof/screenshots/light-1280--error.png) | [view](proof/screenshots/dark-1280--error.png) |
| Page that does not exist | [view](proof/screenshots/light-320--page-that-does-not-exist.png) | [view](proof/screenshots/dark-320--page-that-does-not-exist.png) | [view](proof/screenshots/light-768--page-that-does-not-exist.png) | [view](proof/screenshots/dark-768--page-that-does-not-exist.png) | [view](proof/screenshots/light-1280--page-that-does-not-exist.png) | [view](proof/screenshots/dark-1280--page-that-does-not-exist.png) |
| About | [view](proof/screenshots/light-320--about.png) | [view](proof/screenshots/dark-320--about.png) | [view](proof/screenshots/light-768--about.png) | [view](proof/screenshots/dark-768--about.png) | [view](proof/screenshots/light-1280--about.png) | [view](proof/screenshots/dark-1280--about.png) |
| Accessibility page | [view](proof/screenshots/light-320--accessibility.png) | [view](proof/screenshots/dark-320--accessibility.png) | [view](proof/screenshots/light-768--accessibility.png) | [view](proof/screenshots/dark-768--accessibility.png) | [view](proof/screenshots/light-1280--accessibility.png) | [view](proof/screenshots/dark-1280--accessibility.png) |
| Privacy | [view](proof/screenshots/light-320--privacy.png) | [view](proof/screenshots/dark-320--privacy.png) | [view](proof/screenshots/light-768--privacy.png) | [view](proof/screenshots/dark-768--privacy.png) | [view](proof/screenshots/light-1280--privacy.png) | [view](proof/screenshots/dark-1280--privacy.png) |

Keyboard walk (8 files): [keyboard-01-home.png](proof/screenshots/keyboard-01-home.png), [keyboard-02-classes.png](proof/screenshots/keyboard-02-classes.png), [keyboard-03-time.png](proof/screenshots/keyboard-03-time.png), [keyboard-04-details.png](proof/screenshots/keyboard-04-details.png), [keyboard-05-review.png](proof/screenshots/keyboard-05-review.png), [keyboard-06-confirmation.png](proof/screenshots/keyboard-06-confirmation.png), [keyboard-07-manage.png](proof/screenshots/keyboard-07-manage.png), [keyboard-08-restored.png](proof/screenshots/keyboard-08-restored.png)

Forced-colours walk (8 files): [forced-colours-01-home.png](proof/screenshots/forced-colours-01-home.png), [forced-colours-02-classes.png](proof/screenshots/forced-colours-02-classes.png), [forced-colours-03-time.png](proof/screenshots/forced-colours-03-time.png), [forced-colours-04-details.png](proof/screenshots/forced-colours-04-details.png), [forced-colours-05-review.png](proof/screenshots/forced-colours-05-review.png), [forced-colours-06-confirmation.png](proof/screenshots/forced-colours-06-confirmation.png), [forced-colours-07-manage.png](proof/screenshots/forced-colours-07-manage.png), [forced-colours-08-restored.png](proof/screenshots/forced-colours-08-restored.png)

A file name that starts with a theme and a width followed by two dashes is a page (`light-1280--classes.png`); with one dash it is a state of the booking flow (`light-1280-review.png`).
