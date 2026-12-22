# Part 8: Proof, requirements

Format: FRAMEWORK.md section 2.1. One F-ID or NF-ID per requirement, one observable behaviour per line, every line testable, an error code named for every failure path. Contracts, error codes, numbers and rules are defined once in SPEC.md and are referred to here, not repeated. Scenarios are in `features/`, tests in the design.md T table, tasks in tasks.md. This file holds 17 requirements.

Status: draft written in the planning task. The build session of this Part reviews and corrects it once against SPEC.md, FRAMEWORK.md and `contracts/` before writing code; SPEC.md wins any conflict.

### F-PROOF-01: Keyboard-only end-to-end flow   (Part 8)

- R1. WHEN the Playwright keyboard-only test runs THE system SHALL complete the whole flow (find a class, choose a time, enter details, review, confirm, look the booking up, cancel, undo) with no mouse event.
- R2. IF any step needs a pointer THEN THE system SHALL fail the test and name the step.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PROOF-02: axe on every step and state at 320, 768, 1280 in both themes   (Part 8)

- R1. WHEN axe runs in Playwright THE system SHALL check every step and state (empty, loading, error, full, confirmation, manage, dialog) at 320, 768 and 1280 CSS px in the light and in the dark theme and report no violation.
- R2. IF axe reports a violation THEN THE system SHALL fail the run and attach the report.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PROOF-03: Forced colours emulation, flow still usable   (Part 8)

- R1. WHEN the browser emulates forced colours (Playwright forcedColors active) THE system SHALL keep the flow usable: text, borders and focus visible, and the flow completes.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PROOF-04: Zoom 200 and 400 percent, reflow at 320, text spacing   (Part 8)

- R1. WHEN the page is zoomed to 200 and to 400 percent and the viewport is 320 CSS px THE system SHALL show no horizontal scroll and no clipped content, and WHEN the text spacing of WCAG 1.4.12 is injected THE system SHALL show no clipped content.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PROOF-05: Hostile corpus in every place user text appears   (Part 8)

- R1. WHEN the hostile corpus is entered in the details form, shown on review, confirmation and manage, put in the .ics and listed in the Django admin in a staff session THE system SHALL show it as text only, set no window flag, produce no CSP violation and keep the text visible.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PROOF-06: Own-origin requests only, clean console, no CSP violation   (Part 8)

- R1. WHEN any end-to-end flow runs THE system SHALL make requests to its own origin only, log no console error or warning and see no CSP violation, except an explicit listed set of expected ones.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PROOF-07: First-frame theme check (no flash)   (Part 8)

- R1. WHEN the page is loaded with each saved theme THE system SHALL show the correct theme in the first frame, with no flash of the other theme.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PROOF-08: End-to-end stays inside the throttle limits by design   (Part 8)

- R1. WHEN the end-to-end suite runs from one address THE system SHALL stay inside every throttle limit by design (sequenced flows, shared set-up, waitForRetryAfter helper), with no bypass and no raised limit.
- R2. WHEN the suite is planned THE system SHALL count the calls per scope per minute in the test plan.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PROOF-09: e2e.yml with the real backend and the restart survival check   (Part 8)

- R1. WHEN e2e.yml is started by hand THE system SHALL install both sides, migrate, seed, start the real Django server, build the Angular app against it, run the Playwright flows and axe, restart the server and check that a booking survived.
- R2. IF any step fails THEN THE system SHALL fail the workflow and say which step.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PROOF-10: Screenshots and an honest proof-report.json   (Part 8)

- R1. WHEN the e2e run is done THE system SHALL upload screenshots of every step at 320, 768 and 1280 px in both themes and a proof-report.json as artifacts, and the report SHALL state what each step really showed.
- R2. WHEN a result was not measured THE system SHALL write "not run" and SHALL NOT write an expected result as a measured one.
- R3. WHEN the environment file with generated secrets exists THE system SHALL keep it out of every artifact and log.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PROOF-11: Optional proof branch job   (Part 8)

- R1. WHEN the input commit_proof is true and every check passed THE system SHALL push ONE branch proof-run-<run id> with the screenshots and the report in docs/proof/, in a separate job with only the permission it needs, never to main and never forced.
- R2. IF a check failed THEN THE system SHALL NOT push.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PROOF-12: run-local.sh tested in the e2e workflow   (Part 8)

- R1. WHEN the e2e workflow runs THE system SHALL run scripts/run-local.sh for real, including down and reset, and check that the printed address answers.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PROOF-13: UX case study   (Part 8)

- R1. WHEN docs/UX-CASE-STUDY.md is read THE system SHALL give for each important UX decision the problem, the decision, the rejected alternative, the heuristic or guideline by name and the test that proves it, and SHALL state that no usability test with real people was done.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-PERF-02: Layout shift measured   (Part 8)

- R1. WHEN the Playwright run loads the main pages THE system SHALL measure layout shift and record the number, and the proof SHALL write only the measured value.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEO-07: Lighthouse numbers recorded only if it runs free in Actions   (Part 8)

- R1. WHEN Lighthouse can run free in Actions without a new third-party Action THE system SHALL record the numbers it measured, and otherwise SHALL record "not run", and SHALL NOT write a score without a run.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-DOC-01: README at most 70 lines with proof and honest limits   (Part 8)

- R1. WHEN README.md is read THE system SHALL have at most 70 lines, say plainly which build the Pages site is, name the workflow run that produced the proof and list what is verified and what is not, with a link to each doc in docs/.
- R2. WHILE no proof run exists THE system SHALL say "no proof has run yet".

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-PRC-02: Junior review at the end   (Part 8)

- R1. WHEN the last batch runs THE system SHALL run a junior-style review of the documents and code as a newcomer, report anything that cannot be understood without help, with the labels Critical, Required, Optional and Nit, and fix Critical and Required items.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.
