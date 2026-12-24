# studio-booking

A booking site for a fictional pottery studio, "Kiln and Clay Studio". Angular frontend, Django backend, SQLite database. It is a portfolio project about UI/UX craft: a booking flow that is easy to finish and easy to recover from, accessible by design, and backed by a real API.

**Status: Parts 1 to 9 are built and merged into `main`. The proof ran once on GitHub and passed, see [Proof](#proof). Part 9b (visual design: sticky header, bands, tinted cards, Filters, booking bars, stepper, animated confirmation) is built on its branch and not merged; its look and the layout shift are unverified until the owner's screenshots and the next e2e run on GitHub. Lighthouse has not run.**

## What this is, and what it is not

- A demo. The studio is made up. No payment is taken and none will be added. All data is fake: classes, sessions, bookings, discount codes and exchange rates (SAMPLE RATES).
- The Django backend is not hosted anywhere. GitHub Pages serves static files only.
- The Pages site is the demo build (`DemoBookingApi`, which keeps bookings in your browser). It is less protected than the real build and cannot show the server's limits (throttles, concurrency, Content-Security-Policy as a header).
- The real build runs on your machine with `scripts/run-local.sh`, and ran in GitHub Actions for the proof.
- The site address is `https://jewkoh.github.io/studio-booking/`. The deploy job of `pages.yml` succeeded on `main`; the site itself was not opened by the author of this README.

## Run it

- You need Python 3.12 or later, Node 24 and npm. The Django backend does not run on Python 3.11.
- `scripts/run-local.sh` builds the app, creates a database with fake data and serves the site and the API on one address. `scripts/run-local.sh down` stops it. The proof run started, restarted and reset it in GitHub Actions.
- Checks: `node --test scripts/*.test.mjs` in the repository root, `pytest` in `backend/`, `npx ng test --no-watch` in `frontend/`.

## What was verified (in the build sandbox, and on GitHub where named)

- Backend: pytest, 831 tests at the start of Part 8 (Python 3.12, Django 6.1). Includes real-server concurrency tests on a copy of the SQLite file.
- Frontend: `ng test`, 1381 tests under two time zones, and `ng build`. Angular unit tests use the demo API and stand-in pages.
- Scripts: `node --test scripts/*.test.mjs`, which also checks the Playwright helper logic, the workflow files and this README (`scripts/check-readme.mjs`).
- Checks: contrast of every colour pair in both themes, no float money, no raw SQL, no unsafe HTML, no rate-limit bypass, pinned packages, secret scan.
- The UX case study, [docs/UX-CASE-STUDY.md](docs/UX-CASE-STUDY.md), names the test behind each decision. It is a design rationale, not research.

## What was not tested

- Lighthouse has not run (it needs a package that DECISIONS.md D-72 does not record). No score is claimed.
- Browser: Chromium only. No Firefox, no WebKit.
- `ci.yml` (build, test, audit, secret-scan) runs on pull requests, and `e2e.yml` only by hand. A required-check rule on `main` was not read.
- No usability test with real people, no screen reader test. Accessibility target: WCAG 2.2 AA, with no conformance claim.

## Proof

Run [51510693939](https://github.com/JEWKoh/studio-booking/actions/runs/51510693939) of `e2e.yml` on `main`, commit `e9a63ee`, 2026-12-24, 25 min 31 s. All 23 Playwright tests passed in Chromium against the real server of `scripts/run-local.sh`. The screenshots and `proof-report.json` are the run artifact `proof-out` (kept 14 days, not committed).
- Keyboard: the whole flow from Home to a restored booking with no pointer event; the focus indicator is visible and not covered by the header. axe: no violation at 320, 768 and 1280 px in both themes.
- Hostile corpus (75 entries) through 19 sinks, no script ran, no CSP violation. Full: form name and e-mail, search, chips, filters, manage reference and e-mail. Sampled: discount code 16 of 75; review, confirmation and manage name 13 of 54, e-mail 3 of 3; `.ics` and admin list 13 of 54.
- Limits of SPEC.md 5.4 kept, not raised or bypassed: 806 counted requests, no 429. A booking survived a server restart.
- Layout shift of `/classes` at 1280 px: 0.1747, now the budget in `frontend/e2e/layout-shift-budget.json`. Lighthouse: not run.

## Documents

- [SPEC.md](SPEC.md): Parts, contracts, constants and the index of every requirement.
- [UIUX.md](UIUX.md): look and behaviour: tokens, pages, flows, states.
- [DECISIONS.md](DECISIONS.md): every choice with options, reasons and measured results.
- [FRAMEWORK.md](FRAMEWORK.md): the working method. [PROGRESS.md](PROGRESS.md): where the work stands.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): folders, routes, data flow, state ownership.
- [docs/API.md](docs/API.md): the REST API under `/api/v1/` and its error codes.
- [docs/DATA-MODEL.md](docs/DATA-MODEL.md): tables, constraints, how overbooking is prevented.
- [docs/PRICING.md](docs/PRICING.md): money, rounding, discounts, display-only currency conversion.
- [docs/SECURITY.md](docs/SECURITY.md): threats, controls, the hostile input corpus and the [trust boundaries](docs/SECURITY.md#1a-trust-boundaries).
- [docs/SEO.md](docs/SEO.md): public and private pages, sitemap, what is not claimed.
- [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md): WCAG 2.2 A and AA criteria and how each is met or not.
- [docs/UX-CASE-STUDY.md](docs/UX-CASE-STUDY.md): seventeen UX decisions with problem, decision, rejected alternative, heuristic and test.
- [docs/UX-REFINEMENT.md](docs/UX-REFINEMENT.md): the Part 9 audit of the pages, the visible-copy hits and what was not done, and the Pass 2 map of the Part 9b visual design.
- [docs/BUILD-PROMPT.md](docs/BUILD-PROMPT.md): the prompt the owner pastes to build the next Part.
- `.kiro/specs/part-<N>-<name>/`: requirements, design and tasks for each Part.

## Licence

MIT, see [LICENSE](LICENSE).
