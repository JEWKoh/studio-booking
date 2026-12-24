# Tests

| Kind | Command | Where it runs |
|---|---|---|
| Script and check tests | `node --test "scripts/*.test.mjs"` in the repository root | `ci.yml`, job `test` |
| Backend tests (pytest, includes real-server concurrency tests on a copy of the SQLite file) | `python -m pytest` in `backend/` (Python 3.12) | `ci.yml`, job `test` |
| Frontend unit tests (Vitest through Angular) | `npm test` (`ng test --no-watch`) in `frontend/`, run with `TZ=Asia/Singapore` and with `TZ=America/New_York` | `ci.yml`, job `test` |
| Builds | `npm run build`, `npm run build:demo` in `frontend/` | `ci.yml` job `build`, and `pages.yml` for the demo |
| Dependency audits | `npm audit --audit-level=high`, `pip-audit`, `node scripts/licence-audit.mjs` | `ci.yml`, job `audit` |
| Secret scan | `node scripts/secret-scan.mjs` | `ci.yml`, job `secret-scan` |
| End-to-end and axe tests | `npm run e2e` and `npm run e2e:after-restart` in `frontend/` against `scripts/run-local.sh` | `e2e.yml` only, started by hand (Playwright in Chromium) |

## Counts

From the latest run of `ci.yml` on the code of `main` (run 51604209105, pull request #24, the same code as `a3f96e6`: the run is on head `31b9436` and `git diff 31b9436 a3f96e6` is empty; counts read from the log of the run on 2026-12-24; Python 3.12, Node 24):

- pytest: 832 passed.
- `ng test`: 1551 passed in 70 files under `TZ=Asia/Singapore`, and 1551 passed in 70 files under `TZ=America/New_York`.
- `node --test scripts`: 389 pass, 0 fail.

These are the numbers of that CI run, not of a run on your machine. The end-to-end run of the same code (51606230117) passed 23 tests; see [PROOF.md](PROOF.md).

## Checks

`ci.yml` runs these scripts on every pull request (job `test`, except where named), and each one has a test in `scripts/`:

- `check-contrast.mjs`: contrast of every colour pair of the tokens, in both themes;
- `check-no-float.mjs` (no float in money code), `check-no-raw-sql.mjs`, `check-no-unsafe-html.mjs`, `check-no-bypass.mjs` (no throttle bypass);
- `check-pins.mjs` (exact versions, no ranges) and `check-workflows.mjs` (actions pinned by SHA, permissions set), in job `audit`;
- `check-test-names.mjs` (every test carries a T-ID), `check-docs.mjs PROGRESS.md` (25 lines or fewer), `check-pr-body.mjs`;
- `bundle-size.mjs` (budget of the real build) and `check-seo.mjs` (demo build), in job `build`; `licence-audit.mjs` in job `audit`; `secret-scan.mjs` in job `secret-scan`.

Also in the repository: `check-readme.mjs` (the README), `check-case-study.mjs`, `check-a11y-doc.mjs`, `check-no-demo-text.mjs` and `check-no-hardcoded-colour.mjs`. They are run by the node tests (`node --test "scripts/*.test.mjs"`) or by hand; `ci.yml` does not run them as steps.

## Notes

- Angular unit tests use the demo API and stand-in pages, not a server.
- The UX case study, [UX-CASE-STUDY.md](UX-CASE-STUDY.md), names the test behind each decision. It is a design rationale, not research.
- Python 3.12 is needed for the backend tests; Python 3.11 cannot run Django 6.1.
- Not tested: Lighthouse, Firefox, WebKit, a screen reader, people. See [LIMITATIONS.md](LIMITATIONS.md).
