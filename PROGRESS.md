Last completed Part: 0 (planning documents only; no code, no Part has been built).
Branch: docs/planning-documents, not merged. Pull request into main: opened by the caller after the last commit; only the owner merges.
Next step: the owner merges the pull request. Then paste the build prompt (docs/BUILD-PROMPT.md) for Part 1 (.kiro/specs/part-1-platform/ holds its drafts; review them once, then build).
Open problems:
- No proof has run. The three workflows and scripts/run-local.sh have never run in GitHub Actions.
- Not run in the planning sandbox: Django 6.1 (needs Python 3.12), Playwright, axe, shellcheck, npm audit, pip-audit.
- Workflow assumptions the build must meet (DECISIONS.md D-36): frontend script names, demo output folder, staff user name.
- Not verified (SPEC.md section 12): MAILERS shape, CSP nonce with Trusted Types and the CDK, Pages 404 for a project site.
- Scripts not written yet: check-no-bypass (batch 7.2); the advisory exception list is read by no script (D-36).
- Sample exchange rates in contracts/ are invented values labelled SAMPLE RATES.
- Owner action: switch on Pages with source GitHub Actions; make build, test, audit, secret-scan required checks.
