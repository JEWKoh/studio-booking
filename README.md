# studio-booking

A booking site for a made-up pottery studio, "Kiln and Clay Studio": find a class, pick a session, book it, and look the booking up again.

**Status:** Parts 1 to 10b are built (booking site, proof, visual design, day calendar), and the end-to-end proof ran green on GitHub ([run 51606230117](https://github.com/JEWKoh/studio-booking/actions/runs/51606230117)). Nothing is hosted except the static demo build on GitHub Pages, which `pages.yml` deploys from `main`. The author opened that site on a phone.

Live site: https://jewkoh.github.io/studio-booking/ (static build: bookings stay in your browser).

## Proof

Real screenshots from the end-to-end run, not edited. All 130 are in [docs/PROOF.md](docs/PROOF.md).

![Home page, light theme, 1280 px.](docs/proof/screenshots/light-1280--.png)
Home page, light theme, 1280 px.

![Choosing a day and a time on the calendar, light theme, 1280 px.](docs/proof/screenshots/light-1280--book-time-class-wheel-throwing-basics.png)
Choosing a day and a time on the calendar, light theme, 1280 px.

![Choosing a day and a time on the calendar, dark theme, 320 px.](docs/proof/screenshots/dark-320--book-time-class-wheel-throwing-basics.png)
Choosing a day and a time on the calendar, dark theme, 320 px.

## What it does

- Class search with filters, and a details page for each class.
- A booking flow (time, details, review, confirmation) with a price frozen at booking, and a page to look up, change or cancel a booking.
- Discount codes that do not stack. Currency conversion is display only and uses sample rates; the studio charges SGD.
- Month and day calendar for choosing a session; dark and light theme; keyboard use and accessibility checks with axe.
- Rate limits and input hardening, tried with a hostile input corpus.
- A real REST API under `/api/v1/`; the Pages demo build keeps bookings in your browser instead.

## Built with

- Web: Angular 22, @ngrx/signals, plain CSS with design tokens
- Server: Django 6.1 and Django REST framework, SQLite
- Tests: Vitest, pytest, Playwright with axe

## Quick start

```bash
scripts/run-local.sh        # build, seed and serve the site and API on http://127.0.0.1:8000
scripts/run-local.sh down   # stop it
```

You need Python 3.12 or later, Node 24 and npm, and curl; macOS and Linux. `reset` deletes `.local/` and the database. More in [docs/RUN-LOCALLY.md](docs/RUN-LOCALLY.md).

## Honest limits

- The Pages site is the demo build: less protected than the real build, and it cannot show the server's limits (throttles, concurrency, CSP as a header).
- Rates are sample rates and all data is fake. No payment is taken. No usability test with people, no screen reader test; the target is WCAG 2.2 AA with no conformance claim.
- The hostile corpus ran in full on 10 sinks and was sampled on 9. Lighthouse has not run.
- All of them, with sources: [docs/LIMITATIONS.md](docs/LIMITATIONS.md).

## More

| Link | What is in it |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/API.md](docs/API.md), [docs/DATA-MODEL.md](docs/DATA-MODEL.md) | Folders and data flow, REST API, tables and constraints |
| [docs/PRICING.md](docs/PRICING.md), [docs/SECURITY.md](docs/SECURITY.md), [docs/SEO.md](docs/SEO.md) | Money and discounts, threats and controls, public pages |
| [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md), [docs/UX-CASE-STUDY.md](docs/UX-CASE-STUDY.md), [docs/UX-REFINEMENT.md](docs/UX-REFINEMENT.md) | WCAG criteria, 17 UX decisions with tests, the Part 9 audit |
| [docs/RUN-LOCALLY.md](docs/RUN-LOCALLY.md), [docs/TESTING.md](docs/TESTING.md) | Run it on your machine, test kinds and commands |
| [docs/LIMITATIONS.md](docs/LIMITATIONS.md), [docs/PROOF.md](docs/PROOF.md) | All limits, the proof run and its screenshots |
| [SPEC.md](SPEC.md), [DECISIONS.md](DECISIONS.md), [UIUX.md](UIUX.md) | Requirements, every choice and its reason, look and behaviour |
| [FRAMEWORK.md](FRAMEWORK.md), [PROGRESS.md](PROGRESS.md), [docs/BUILD-PROMPT.md](docs/BUILD-PROMPT.md), `.kiro/specs/` | Working method, state, next-Part prompt, specs per Part |

## Licence

MIT, see [LICENSE](LICENSE).
