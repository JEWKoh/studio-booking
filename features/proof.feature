@area-proof
Feature: Proof

  # F-PROOF-01: Keyboard-only end-to-end flow (Part 8, batch 8.2)

  @F-PROOF-01 @part8
  Scenario: The whole flow by keyboard
    Given the real build against the real Django backend
    When a keyboard-only test walks from Home to a restored booking
    Then every step completes and no pointer event is sent

  @F-PROOF-01 @part8
  Scenario: Focus is visible at every step
    Given the keyboard walk
    When each step is reached
    Then the focused element has a visible indicator and is not covered by the header

  # F-PROOF-02: axe on every step and state at 320, 768, 1280 in both themes (Part 8, batch 8.2)

  @F-PROOF-02 @part8
  Scenario: axe on every page
    Given each page and state
    When axe runs at 320, 768 and 1280 px
    Then it reports no violation

  @F-PROOF-02 @part8
  Scenario: axe in both themes
    Given each page and state
    When axe runs in the light and in the dark theme
    Then it reports no violation

  @F-PROOF-02 @part8
  Scenario: A violation fails the run
    Given a page with a known violation in a test fixture
    When the axe helper runs
    Then the run fails and the report is attached

  # F-PROOF-03: Forced colours emulation, flow still usable (Part 8, batch 8.2)

  @F-PROOF-03 @part8
  Scenario: Forced colours flow
    Given forcedColors "active"
    When the flow is walked
    Then the flow completes and the focus indicator and borders are visible in a screenshot

  # F-PROOF-04: Zoom 200 and 400 percent, reflow at 320, text spacing (Part 8, batch 8.2)

  @F-PROOF-04 @part8
  Scenario: Zoom and reflow
    Given zoom 200 and 400 percent and a 320 px viewport
    When every page is checked
    Then there is no horizontal scroll

  @F-PROOF-04 @part8
  Scenario: Text spacing
    Given the injected text spacing
    When every page is checked
    Then no element overflows its container

  # F-PROOF-05: Hostile corpus in every place user text appears (Part 8, batch 8.2)

  @F-PROOF-05 @part8
  Scenario: Corpus in the form and pages
    Given every entry of the corpus
    When it is entered once per sink (the four search sinks in one pass) and shown on one page per sink
    Then the text is visible as text and the window flag stays unset, and the result is recorded for T-PROOF-009

  @F-PROOF-05 @part8
  Scenario: Corpus in the calendar file
    Given every entry
    When the .ics is downloaded and read
    Then it holds only the expected properties

  @F-PROOF-05 @part8
  Scenario: Corpus in the admin list
    Given a staff session and a booking with a corpus name
    When the admin list is opened
    Then the text is shown as text and no script ran

  @F-PROOF-05 @part8
  Scenario: No CSP violation
    Given the corpus run
    When violations are collected
    Then none is recorded

  # F-PROOF-06: Own-origin requests only, clean console, no CSP violation (Part 8, batch 8.2)

  @F-PROOF-06 @part8
  Scenario: Own origin only
    Given every flow
    When all network requests are collected
    Then each goes to the app's own origin

  @F-PROOF-06 @part8
  Scenario: Clean console
    Given every flow
    When console messages are collected
    Then there is no error or warning outside the expected list

  @F-PROOF-06 @part8
  Scenario: The expected list is explicit
    Given the expected list
    When it is read
    Then each entry has a reason

  # F-PROOF-07: First-frame theme check (no flash) (Part 8, batch 8.2)

  @F-PROOF-07 @part8
  Scenario: First frame is dark
    Given kc.theme is "dark"
    When the page is loaded and the first frame is captured
    Then the page background is the dark token

  @F-PROOF-07 @part8
  Scenario: First frame is light
    Given kc.theme is "light" and the system prefers dark
    When the first frame is captured
    Then the background is the light token

  # F-PROOF-08: End-to-end stays inside the throttle limits by design (Part 8, batch 8.2)

  @F-PROOF-08 @part8
  Scenario: The call count is within the limits
    Given the test plan
    When the calls per scope per minute are counted
    Then none exceeds the limits of SPEC.md 5.4

  @F-PROOF-08 @part8
  Scenario: The helper waits
    Given a 429 with Retry-After
    When the helper runs
    Then it waits that long and tries once more

  @F-PROOF-08 @part8
  Scenario: No bypass
    Given the workflow and the settings
    When the no-bypass check runs
    Then it passes

  # F-PROOF-09: e2e.yml with the real backend and the restart survival check (Part 8, batch 8.3)

  @F-PROOF-09 @part8
  Scenario: The workflow has the steps
    Given .github/workflows/e2e.yml
    When it is parsed
    Then it has workflow_dispatch, the install, migrate, seed, start, build, test, restart and survival steps

  @F-PROOF-09 @part8
  Scenario: The restart keeps the booking
    Given a booking made before the restart
    When the server is stopped, started and the booking is read
    Then it is found with the same reference

  # F-PROOF-10: Screenshots and an honest proof-report.json (Part 8, batch 8.3)

  @F-PROOF-10 @part8
  Scenario: The report records measured results
    Given a report writer with a step that did not run
    When the report is written
    Then that step says "not run"

  @F-PROOF-10 @part8
  Scenario: The report schema is checked
    Given proof-report.json
    When it is validated
    Then each step has a name, a result and the evidence file

  @F-PROOF-10 @part8
  Scenario: The secrets file is not uploaded
    Given the artifact list
    When it is read
    Then it holds no .env or .local file

  @F-PROOF-10 @part8
  Scenario: Screenshots exist for each step
    Given the run
    When the artifact is listed
    Then each step has files for 3 widths and 2 themes

  # F-PROOF-11: Optional proof branch job (Part 8, batch 8.3)

  @F-PROOF-11 @part8
  Scenario: The proof job is separate and minimal
    Given e2e.yml
    When the proof job is read
    Then it needs the test job, has contents write only and pushes to a new branch name

  @F-PROOF-11 @part8
  Scenario: No push on failure
    Given e2e.yml
    When the proof job condition is read
    Then it requires the test job to have succeeded and commit_proof to be true

  @F-PROOF-11 @part8
  Scenario: No force push
    Given e2e.yml
    When its commands are read
    Then no command uses "--force" or pushes to main

  # F-PROOF-12: run-local.sh tested in the e2e workflow (Part 8, batch 8.3)

  @F-PROOF-12 @part8
  Scenario: The local script works in Actions
    Given a clean runner
    When run-local.sh runs
    Then the health endpoint answers on the printed address

  @F-PROOF-12 @part8
  Scenario: Down and reset work
    Given the running local server
    When "run-local.sh down" and "run-local.sh reset" run
    Then the server stops and .local is removed

  # F-PROOF-13: UX case study (Part 8, batch 8.4)

  @F-PROOF-13 @part8
  Scenario: Each decision has five parts
    Given docs/UX-CASE-STUDY.md
    When the decisions are parsed
    Then each has problem, decision, alternative, guideline and test fields

  @F-PROOF-13 @part8
  Scenario: The limit is stated
    Given docs/UX-CASE-STUDY.md
    When it is read
    Then it says no usability test with real people was done and that it is a design rationale

  @F-PROOF-13 @part8
  Scenario: Test references exist
    Given the test IDs named in the case study
    When they are looked up
    Then each exists in the Part design tables
