# studio-booking

A booking site for a fictional pottery studio, "Kiln and Clay Studio". Angular frontend, Django backend, SQLite database. It is a portfolio project about UI/UX craft: a booking flow that is easy to finish and easy to recover from, accessible by design, and backed by a real API.

**Status: Parts 1 to 8 are built on branches and the owner merges them. No proof has run yet: no GitHub Actions run of `e2e.yml` exists, so there are no screenshots, no `proof-report.json` and no layout-shift or Lighthouse numbers.**

## What this is, and what it is not

- A demo. The studio is made up. No payment is taken and none will be added. All data is fake: classes, sessions, bookings, discount codes and exchange rates (SAMPLE RATES).
- The Django backend is not hosted anywhere. GitHub Pages serves static files only.
- The Pages site is the demo build (`DemoBookingApi`, which keeps bookings in your browser). It is less protected than the real build and cannot show the server's limits (throttles, concurrency, Content-Security-Policy as a header).
- The real build runs on your machine with `scripts/run-local.sh`, and is meant to run in GitHub Actions for the proof.
- The site address would be `https://jewkoh.github.io/studio-booking/`. No deploy run has been read, so it may not work yet.

## Run it

- You need Python 3.12 or later, Node 24 and npm. The Django backend does not run on Python 3.11.
- `scripts/run-local.sh` builds the app, creates a database with fake data and serves the site and the API on one address. `scripts/run-local.sh down` stops it. This script has not been run end to end by the author of this README.
- Checks: `node --test scripts/*.test.mjs` in the repository root, `pytest` in `backend/`, `npx ng test --no-watch` in `frontend/`.

## What was verified (run in the build sandbox, not on GitHub)

- Backend: pytest, 831 tests at the start of Part 8 (Python 3.12, Django 6.1). Includes real-server concurrency tests on a copy of the SQLite file.
- Frontend: `ng test`, 1294 tests under two time zones, and `ng build`. Angular unit tests use the demo API and stand-in pages.
- Scripts: `node --test scripts/*.test.mjs`, which also checks the Playwright helper logic, the workflow files and this README (`scripts/check-readme.mjs`).
- Checks: contrast of every colour pair in both themes, no float money, no raw SQL, no unsafe HTML, no rate-limit bypass, pinned packages, secret scan.
- The UX case study, [docs/UX-CASE-STUDY.md](docs/UX-CASE-STUDY.md), names the test behind each decision. It is a design rationale, not research.

## What was not tested

- Playwright, a real browser, axe in a browser, Lighthouse and the end-to-end restart test have not run. Their files and workflow steps exist and were only checked as text.
- The workflows (`ci.yml`, `e2e.yml`, `pages.yml`) have not run on GitHub as far as this README knows. The four checks build, test, audit and secret-scan are not seen.
- No usability test with real people, no screen reader test. Accessibility target: WCAG 2.2 AA, with no conformance claim.
- The layout-shift budget is not set, because nothing has measured it.

## The proof run

- Sinks whose calls use a limit of 30 per minute or less (discount code, booking write, manage look-up, quote) run the first entry of each category of the hostile corpus (16 of 75 for a field, fewer for stored names and e-mails). The other sinks run every entry. `proof-report.json` records which, and the limits of SPEC.md 5.4 are not raised and not bypassed. See D-79 and the time table in [docs/SECURITY.md](docs/SECURITY.md).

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
- [docs/UX-CASE-STUDY.md](docs/UX-CASE-STUDY.md): nine UX decisions with problem, alternative, heuristic and test.
- [docs/BUILD-PROMPT.md](docs/BUILD-PROMPT.md): the prompt the owner pastes to build the next Part.
- `.kiro/specs/part-<N>-<name>/`: requirements, design and tasks for each Part.

## Licence

MIT, see [LICENSE](LICENSE).
