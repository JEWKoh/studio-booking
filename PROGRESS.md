Last completed Part: 0 (planning documents). Part 1 in progress: batch 1.1 done (K-1.1.1 to K-1.1.8), batches 1.2 to 1.4 not started.
Branch: part-1-platform, local commits only, not pushed. Pull request into main: not opened; only the owner merges.
Next step: batch 1.2 (K-1.2.1): backend data model, security settings, admin, seed. Then 1.3 frontend foundation, then 1.4 coverage report.
Open problems:
- Run in the sandbox (batch 1.1): node --test scripts (78 pass), backend pytest (44 pass, Python 3.12.13), frontend npm test (41 pass), npm run build and build:demo, npm audit, pip-audit (no advisory), licence audit npm and pip, check-docs, check-pr-body (sample body), check-pins, check-workflows, secret-scan, no-unsafe-html, no-raw-sql, test-names.
- Not run: GitHub Actions, Playwright, axe, shellcheck, scripts/run-local.sh (needs the seed of batch 1.2).
- ci.yml steps that fail until later batches: "Django deploy check" (security.W004, W008, W012, W016 belong to batch 1.2, NF-SEC-06), check-contrast (tokens.css, batch 1.3), check-seo (pages, Part 2 batch 2.4).
- Workflow assumptions of D-36 still open: `e2e` and `e2e:after-restart` scripts (added with Playwright), staff user name `staff` (batch 1.2), `lint` script (batch 1.3).
- D-37 records six exact Python licence exceptions (certifi MPL-2.0, defusedxml PSFL, typing_extensions PSF-2.0 and three unstated ids).
- Not verified (SPEC.md section 12): MAILERS shape, CSP nonce with Trusted Types and the CDK, Pages 404 for a project site.
- Sample exchange rates in contracts/ are invented values labelled SAMPLE RATES.
- Owner action: switch on Pages with source GitHub Actions; make build, test, audit, secret-scan required checks.
