Last completed Part: 0 (planning documents). Part 1 in progress: batches 1.1 and 1.2 done (K-1.2.3 needed no refactor), batches 1.3 and 1.4 not started.
Branch: part-1-platform, local commits only, not pushed. Pull request into main: not opened; only the owner merges.
Next step: batch 1.3 (K-1.3.1): frontend foundation. Then 1.4 coverage report.
Open problems:
- Run in the sandbox: node --test scripts (78 pass), backend pytest (85 pass, Python 3.12.13), Django deploy check with throwaway values (passes), seed and runserver by hand, pip-audit (no advisory), licence audit pip, check-pins, check-workflows, secret-scan, no-unsafe-html, no-raw-sql, test-names. Batch 1.1 also ran frontend npm test (41 pass), builds and npm audit.
- Not run: GitHub Actions, Playwright, axe, shellcheck, scripts/run-local.sh end to end (needs the frontend build and the health endpoint of 2.2).
- ci.yml steps that fail until later batches: check-contrast (tokens.css, batch 1.3), check-seo (pages, Part 2 batch 2.4).
- Workflow assumptions of D-36 still open: `e2e` and `e2e:after-restart` scripts (added with Playwright), `lint` script (batch 1.3).
- D-37 records six exact Python licence exceptions (certifi MPL-2.0, defusedxml PSFL, typing_extensions PSF-2.0 and three unstated ids).
- D-38: DJANGO_LOCAL_HTTP=1 (set by run-local.sh) turns the HTTPS-only settings off; the admin is unstyled with DEBUG off until WhiteNoise (Part 2).
- Not verified (SPEC.md section 12): MAILERS shape, CSP nonce with Trusted Types and the CDK, Pages 404 for a project site.
- Sample exchange rates in contracts/ are invented values labelled SAMPLE RATES.
- Owner action: switch on Pages with source GitHub Actions; make build, test, audit, secret-scan required checks.
