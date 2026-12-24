# studio-booking

A booking site for a made-up pottery studio, "Kiln and Clay Studio": find a class, pick a session, book it, and look the booking up again.

Live site: https://jewkoh.github.io/studio-booking/ (static demo build, bookings stay in browser)

**Status:** The booking site, its REST API and the static demo build are built. The latest end-to-end run on main passed 23 Playwright tests in Chromium ([run 51606230117](https://github.com/JEWKoh/studio-booking/actions/runs/51606230117)).

![Home page, light theme, 1280 px.](docs/proof/screenshots/light-1280--.png)
Home page, light theme, 1280 px, from the end-to-end run.
![Choosing a day and a time on the calendar, dark theme, 320 px.](docs/proof/screenshots/dark-320--book-time-class-wheel-throwing-basics.png)
Choosing a day and a time, dark theme, 320 px.

## Contents
[About](#about) · [Features](#features) · [Tech stack](#tech-stack) · [Architecture](#architecture) · [Project structure](#project-structure) · [Getting started](#getting-started) · [Tests and proof](#tests-and-proof) · [Security](#security) · [Known limitations](#known-limitations) · [License](#license) · [Author](#author)

## About
This is a demo of a small booking system. A visitor searches classes, picks a session on a calendar, books it and can later look up, change or cancel the booking with a reference and an e-mail. An Angular app talks to a Django REST API. The GitHub Pages site is the demo build: it has no server and keeps bookings in your browser. All data is fake and no payment is taken.

## Features
- Class search with filters, and a details page for each class.
- Booking flow (time, details, review, confirmation) with a price frozen at booking, and a page to look up, change or cancel a booking.
- Discount codes that do not stack; currency conversion is display only (sample rates), the studio charges SGD.
- Month and day calendar; dark and light theme; keyboard use.

## Tech stack
- Web: Angular 22.3.4, @ngrx/signals 22.0.1, plain CSS with design tokens
- Server: Django 6.1.4, Django REST framework 3.18.3, WhiteNoise 6.12.0
- Data: SQLite through the Django ORM
- Tests: Vitest 5.1.2, pytest 9.2.0, Playwright 1.66.1 with axe-core 4.14.1, Node test runner for scripts
- CI: GitHub Actions (`ci.yml`, `e2e.yml`, `pages.yml`), Node 24, Python 3.12

## Architecture
```
+--------------------------------------------+
| Browser: Angular app -> BookingApi         |
|  real build: HttpBookingApi                |
|  demo build: DemoBookingApi (localStorage) |
+------------------|-------------------------+
                   | JSON, /api/v1/
+------------------v-------------------------+
| Django + DRF -> services -> SQLite         |
| (validation, throttles, CSP, /admin/)      |
+--------------------------------------------+
```

The two builds of the app share one `BookingApi` interface and pass the same contract tests over `contracts/`. Django serves the built app and the API on one origin. GitHub Pages serves static files only, so the backend is not hosted. More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/API.md](docs/API.md).

## Project structure
```
frontend/    Angular app
  src/app/   pages, features, API clients
  e2e/       Playwright end-to-end tests
backend/     Django
  studio/    settings, URLs, security headers
  booking/   models, API, services, admin
  tests/     pytest tests
contracts/   example requests and responses, shared by both builds
scripts/     Node check scripts with tests, run-local.sh
docs/        documents and proof (screenshots, proof-report.json)
features/    Gherkin feature files
.github/workflows/   ci.yml, e2e.yml, pages.yml
SPEC.md, DECISIONS.md, UIUX.md   requirements, decisions, page design
```

Documents: [architecture](docs/ARCHITECTURE.md), [API](docs/API.md), [data model](docs/DATA-MODEL.md), [pricing](docs/PRICING.md), [SEO](docs/SEO.md), [accessibility](docs/ACCESSIBILITY.md), [UX case study](docs/UX-CASE-STUDY.md), [UX refinement](docs/UX-REFINEMENT.md), [testing](docs/TESTING.md), [run locally](docs/RUN-LOCALLY.md), [BUILD-PROMPT.md](docs/BUILD-PROMPT.md) (build instructions).

## Getting started
You need Python 3.12 or later, Node 24 with npm, and curl, on macOS or Linux.
```bash
scripts/run-local.sh        # build, seed and serve the site and API on http://127.0.0.1:8000
scripts/run-local.sh down   # stop it (`reset` deletes .local/ and the database)
node --test "scripts/*.test.mjs"                    # script tests, from the repository root
(cd backend && python -m pytest)                    # backend tests
(cd frontend && npm ci && npm test)                 # frontend unit tests
```

### Configuration
`scripts/run-local.sh` generates the required values into `.local/run.env` ([docs/RUN-LOCALLY.md](docs/RUN-LOCALLY.md)).

| Name | Used for | Default |
|---|---|---|
| `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, `DJANGO_ADMIN_PASSWORD` | secret key, host names, `staff` admin password | required |
| `DJANGO_LOCAL_HTTP` | `1` turns the HTTPS-only settings off for a local run | off |
| `PORT` | port used by `run-local.sh` | 8000 |

## Tests and proof
| Kind | Command | What it shows |
|---|---|---|
| Scripts | `node --test "scripts/*.test.mjs"` | the check scripts, including the README check |
| Backend | `cd backend && python -m pytest` | API, data model, throttles, concurrency on a real server |
| Frontend | `cd frontend && npm test` | components and the demo API, in two time zones |
| End to end | `cd frontend && npm run e2e` | real server, Chromium, axe at 320, 768 and 1280 px |

The latest end-to-end run on main passed 23 tests ([run 51606230117](https://github.com/JEWKoh/studio-booking/actions/runs/51606230117)). Counts from [run 51604209105](https://github.com/JEWKoh/studio-booking/actions/runs/51604209105) (pull request, same code as main): pytest 832, `ng test` 1551 per time zone, scripts 389. Full list: [docs/PROOF.md](docs/PROOF.md), [docs/TESTING.md](docs/TESTING.md).

## Security
- The server validates every input, and text is stored as typed and escaped on output; the hostile input corpus is used on 19 places where visitor text appears.
- The real build sends an enforced Content-Security-Policy with Trusted Types; the end-to-end run fails on any violation.
- Throttles per endpoint, such as 60 a minute for reading classes and 10 a minute for creating a booking.
- No default secret exists: the server refuses to start without its secret key, allowed hosts and admin password.
- A booking is found only with its reference and e-mail; a wrong e-mail and an unknown reference get the same answer.
- Threats and controls: [docs/SECURITY.md](docs/SECURITY.md).

## Known limitations
- The Pages site is the demo build: less protected than the real build, and it cannot show throttles, concurrency or the CSP header.
- The Django backend is not hosted. All data is fake, rates are sample rates and no payment is taken.
- Not tested: Lighthouse, Firefox, WebKit, a screen reader, or usability with people. The accessibility target is WCAG 2.2 AA with no conformance claim.
- The end-to-end proof is one run; `e2e.yml` runs only by hand. The Pages site uses a fixed date: the calendar starts on 28 December 2026 and the first session is on 31 December 2026, so it never moves on with the real date.
- All limits, with sources: [docs/LIMITATIONS.md](docs/LIMITATIONS.md).

## License
MIT, see [LICENSE](LICENSE).

## Author
Built by [JEWKoh](https://github.com/JEWKoh).
