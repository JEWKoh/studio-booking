# studio-booking

A booking site for a fictional pottery studio, "Kiln and Clay Studio". Angular frontend, Django backend, SQLite database. It is a portfolio project about UI/UX craft: a booking flow that is easy to finish and easy to recover from, accessible by design, and backed by a real API.

**Status: planning stage. Nothing is built. There is no frontend, no backend and no database in this repository yet. No proof has run yet.**

## What this is, and what it is not

- A demo. The studio is made up. Prices are design values. No payment is taken anywhere and no real payment will be added.
- All data is fake: seeded classes, sessions, bookings, discount codes and exchange rates (labelled SAMPLE RATES). No real personal data is stored.
- The Django backend is not hosted anywhere. GitHub Pages serves static files only.
- The Pages site will be the demo build (`DemoBookingApi`, which keeps bookings in your browser). It is less protected than the real build and cannot show the server's limits.
- The real build runs on your machine with `scripts/run-local.sh`, and in GitHub Actions, where the end-to-end run is planned to produce screenshots and a report.
- Per GitHub's documentation, a project site URL has the form `https://<owner>.github.io/<repository>`, so this site would be `https://jewkoh.github.io/studio-booking/`. GitHub's Pages settings for this repository list that address (checked with the GitHub API) and publish from a workflow, but no deploy run exists yet, so the address may not work yet.

## What was tested

Only the helper scripts in `scripts/`. Run in the planning sandbox (Node 24.24.0): 76 unit tests with `node --test "scripts/*.test.mjs"`, all passing. The scripts also ran on this repository: `check-docs` on PROGRESS.md, `check-contrast` on the UIUX.md colour tokens (62 pairs, both themes), `secret-scan`, `check-workflows`, and `check-no-unsafe-html` on an empty folder.

## What was not tested

- The three workflows (`ci.yml`, `e2e.yml`, `pages.yml`) are written for the planned layout. Only their YAML syntax and `check-workflows` were checked. They have never run in GitHub Actions.
- `scripts/run-local.sh` got `bash -n` only. shellcheck was not available.
- Django 6.1 needs Python 3.12 or later and the sandbox has 3.11, so no backend code or test could run. Playwright and axe could not run either.
- No Lighthouse score, no accessibility audit and no usability test exist. Accessibility target: WCAG 2.2 AA, with no conformance claim. No real screen reader and no disabled user was involved.

## Plan in one paragraph

Eight Parts, each a vertical slice built in its own session and pull request: platform, catalog, scheduling, pricing, booking, manage, resilience, proof. The owner merges each one, then pastes the build prompt for the next Part. Part 8 produces the screenshots and the proof report; this README will name the workflow run only after such a run exists.

## Documents

- [SPEC.md](SPEC.md): the master spec: Parts, contracts, constants and the index of every requirement.
- [UIUX.md](UIUX.md): look and behaviour: tokens in both themes, pages, flows, states.
- [DECISIONS.md](DECISIONS.md): every choice with options, reasons, sources and measured results.
- [FRAMEWORK.md](FRAMEWORK.md): the working method, copied unchanged.
- [PROGRESS.md](PROGRESS.md): where the work stands and the next step.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): folder layout, routes, data flow, state ownership.
- [docs/API.md](docs/API.md): the REST API under `/api/v1/` and its error codes.
- [docs/DATA-MODEL.md](docs/DATA-MODEL.md): tables, constraints, how overbooking is prevented.
- [docs/PRICING.md](docs/PRICING.md): money, rounding, discounts, display-only currency conversion.
- [docs/SECURITY.md](docs/SECURITY.md): threats, controls and the hostile input corpus.
- [Trust boundaries](docs/SECURITY.md#1a-trust-boundaries): one table of who may cross each boundary and what is validated.
- [docs/SEO.md](docs/SEO.md): public and private pages, sitemap, what is not claimed.
- [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md): WCAG 2.2 A and AA criteria and how each is met or not.
- [docs/BUILD-PROMPT.md](docs/BUILD-PROMPT.md): the prompt the owner pastes to build the next Part.
- `.kiro/specs/part-<N>-<name>/`: draft requirements, design and tasks for each Part. `features/`: Gherkin scenarios. `contracts/`: example requests and responses.

## Licence

MIT, see [LICENSE](LICENSE).
