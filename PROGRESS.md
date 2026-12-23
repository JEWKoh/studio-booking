Last completed Part: 1 (platform: CI, scripts, backend data model and security settings, frontend shell, coverage report). Batches 1.1 to 1.4 done.
Branch: part-1-platform. Pull request: #4 (Pull request 4; the owner merges).
Next step: Part 2 (.kiro/specs/part-2-catalog/), starting with batch 2.1, the senior review of the Part 1 pull request.
Open problems:
- Measured line coverage (NF-TST-02, scripts/coverage-report.mjs): backend/booking 98.9 percent (174 of 176, target 90), backend/studio 87.1 percent (61 of 70, target 80, counted as api because Part 1 has no handlers yet; wsgi.py is 0), frontend/src/app 96.4 percent (133 of 138, target 70). No package is below its target, so no decision was needed.
- Run in the sandbox: node --test scripts (90 pass), backend pytest (87 pass, Python 3.12.13), frontend npm test (113 pass), ng build and build:demo, npm audit, pip-audit (no advisory), npm and pip licence audits, secret-scan, check-pins, check-workflows, check-contrast, colour lint.
- Not run: Playwright, axe in a real browser (contrast, 320 px reflow, 44 px size, text spacing, focus not hidden), real arrow keys on the theme radios, shellcheck, ESLint (not added), scripts/run-local.sh end to end, e2e.
- Known gaps: /api/v1/health and the /classes endpoints do not exist yet, so T-SEC-023, T-SEC-024, T-SEC-053 and T-SEC-054 return 404. The SEO step of ci.yml is re-added in batch 2.4 (D-40).
- D-41: CI runs on pull_request only (4 checks per commit, not 8).
- D-36: the `e2e`, `e2e:after-restart` and `lint` scripts are not added yet. D-37: six exact Python licence exceptions. D-38: DJANGO_LOCAL_HTTP=1 turns HTTPS-only settings off; admin is unstyled with DEBUG off until WhiteNoise (Part 2). D-39: Tailwind, ESLint, Prettier not added yet. D-40: SEO check removed from the build job until batch 2.4.
- Not verified (SPEC.md section 12): MAILERS shape, CSP nonce with Trusted Types and the CDK, Pages 404 for a project site. Sample exchange rates in contracts/ are invented (SAMPLE RATES).
- Owner action: switch on Pages with source GitHub Actions; make build, test, audit, secret-scan required checks.
