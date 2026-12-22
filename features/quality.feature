@area-quality
Feature: Quality, CI, API standards and process

  # NF-CI-01: ci.yml with jobs build, test, audit, secret-scan (Part 1, batch 1.1)

  @NF-CI-01 @part1
  Scenario: ci.yml has the four named jobs
    Given the file .github/workflows/ci.yml
    When the workflow file is parsed
    Then it has the jobs "build", "test", "audit" and "secret-scan" and no other job

  @NF-CI-01 @part1
  Scenario: build and test cover both sides
    Given the file .github/workflows/ci.yml
    When the steps of the jobs "build" and "test" are listed
    Then each job has a frontend step and a backend step

  # NF-CI-02: check-docs: PROGRESS.md 25 lines and four lines (Part 1, batch 1.1)

  @NF-CI-02 @part1
  Scenario: A valid PROGRESS.md passes
    Given a PROGRESS.md of 20 lines with the four required lines
    When check-docs runs
    Then it exits with code 0

  @NF-CI-02 @part1
  Scenario: A long PROGRESS.md fails
    Given a PROGRESS.md of 26 lines
    When check-docs runs
    Then it exits with a non-zero code and names the 25 line limit

  @NF-CI-02 @part1
  Scenario: A missing line fails
    Given a PROGRESS.md without a line starting with "Next step:"
    When check-docs runs
    Then it exits with a non-zero code and names "Next step:"

  # NF-CI-03: check-pr-body: 10 lines, Noticed and Skipped (Part 1, batch 1.1)

  @NF-CI-03 @part1
  Scenario: A valid description passes
    Given a description of 8 lines with a "Noticed, not changed:" line and a "Skipped:" line
    When check-pr-body runs
    Then it exits with code 0

  @NF-CI-03 @part1
  Scenario: An 11 line description fails
    Given a description of 11 lines
    When check-pr-body runs
    Then it exits with a non-zero code and names the 10 line limit

  @NF-CI-03 @part1
  Scenario: A missing Skipped line fails
    Given a description without a line starting with "Skipped:"
    When check-pr-body runs
    Then it exits with a non-zero code and names "Skipped:"

  # NF-CI-04: Licence audit for npm and pip with the allowed ids and recorded exceptions (Part 1, batch 1.1)

  @NF-CI-04 @part1
  Scenario: An allowed licence passes
    Given a lockfile entry "left-pad" with licence "MIT"
    When the licence audit runs
    Then it exits with code 0

  @NF-CI-04 @part1
  Scenario: An unlisted licence fails
    Given a lockfile entry "some-lib" with licence "GPL-3.0-only"
    When the licence audit runs
    Then it exits with a non-zero code and prints "some-lib"

  @NF-CI-04 @part1
  Scenario: OR and AND expressions follow the rule
    Given the expressions "(MIT OR GPL-2.0-only)" and "(Apache-2.0 AND GPL-2.0-only)"
    When the licence audit evaluates them
    Then the first is accepted and the second is refused

  @NF-CI-04 @part1
  Scenario: A recorded exception passes
    Given the package "axe-core" with licence "MPL-2.0" listed as an exception
    When the licence audit runs
    Then it exits with code 0

  # NF-CI-05: npm audit, pip-audit, exact pins, lockfiles, SHA-pinned Actions, minimal permissions (Part 1, batch 1.1)

  @NF-CI-05 @part1
  Scenario: An unpinned Action fails the workflow check
    Given a workflow step "uses: actions/checkout@v7"
    When the workflow check runs
    Then it exits with a non-zero code and names the step

  @NF-CI-05 @part1
  Scenario: A version range fails
    Given a package.json dependency "^1.2.3"
    When the pin check runs
    Then it exits with a non-zero code and names the package

  @NF-CI-05 @part1
  Scenario: A workflow without permissions fails
    Given a workflow file with no permissions block
    When the workflow check runs
    Then it exits with a non-zero code

  # NF-CI-06: Secret scan (Part 1, batch 1.1)

  @NF-CI-06 @part1
  Scenario: A fake token is found
    Given a file containing a string shaped like a GitHub token
    When the secret scan runs
    Then it exits with a non-zero code and prints the file and line but not the token

  @NF-CI-06 @part1
  Scenario: A clean tree passes
    Given a tree with no secret-shaped strings
    When the secret scan runs
    Then it exits with code 0

  # NF-TST-01: Test runners and layout (pytest-django, Vitest, node --test, contracts) (Part 1, batch 1.1)

  @NF-TST-01 @part1
  Scenario: Runners are configured
    Given the repository after batch 1.1
    When the test commands of SPEC.md section 9 run on the empty projects
    Then each runner starts and reports zero failing tests

  @NF-TST-01 @part1
  Scenario: A test without a T-ID fails the name check
    Given a test file with the test name "does a thing"
    When the test-name check runs
    Then it exits with a non-zero code

  # NF-TST-02: Coverage report per Part against the targets (Part 1, batch 1.4)

  @NF-TST-02 @part1
  Scenario: The report compares to targets
    Given a coverage summary where API handlers are at 75 percent
    When the coverage report script runs
    Then it prints "below target" for API handlers

  @NF-TST-02 @part1
  Scenario: A report is printed for a Part
    Given a coverage summary at or above all targets
    When the coverage report script runs
    Then it exits with code 0 and prints each package

  # NF-DB-01: Indexes match the filters actually used (query plan test) (Part 2, batch 2.2)

  @NF-DB-01 @part2
  Scenario: The plan uses the index
    Given the seeded database
    When EXPLAIN QUERY PLAN runs for the session date filter and for the class slug lookup
    Then each plan names an index and not a full scan of the table

  @NF-DB-01 @part2
  Scenario: The plans are recorded
    Given docs/DATA-MODEL.md
    When it is read
    Then it holds the plan text of each filter that was run

  # NF-DB-02: No SQL built from strings (check script) (Part 1, batch 1.1)

  @NF-DB-02 @part1
  Scenario: A formatted cursor.execute is refused
    Given a Python file with cursor.execute(f"select {x}")
    When the SQL check runs
    Then it exits with a non-zero code and prints the line

  @NF-DB-02 @part1
  Scenario: ORM code passes
    Given a Python file that only uses QuerySet filters
    When the SQL check runs
    Then it exits with code 0

  # NF-API-01: REST conventions: plural nouns, version, methods, status codes, 405, 415 (Part 2, batch 2.2)

  @NF-API-01 @part2
  Scenario: GET changes nothing
    Given a database snapshot
    When every GET endpoint is requested
    Then the snapshot is unchanged

  @NF-API-01 @part2
  Scenario: PUT and DELETE are refused
    Given the booking endpoint
    When PUT and DELETE are sent
    Then both answer 405 with the code "E_METHOD_NOT_ALLOWED"

  @NF-API-01 @part2
  Scenario: Paths follow the convention
    Given the OpenAPI schema
    When all paths are listed
    Then each starts with "/api/v1/" and uses plural nouns

  # NF-API-02: Pagination on every list with the recorded caps (Part 2, batch 2.2)

  @NF-API-02 @part2
  Scenario: Default page size
    Given more classes than one page
    When the list is requested with no page_size
    Then the page holds the default size and has a "next" link

  @NF-API-02 @part2
  Scenario: The cap is enforced
    Given page_size above the cap
    When the list is requested
    Then the status is 400 and the code is "E_VALIDATION"

  # NF-API-03: Time stored in UTC, ISO 8601 output (Part 2, batch 2.2)

  @NF-API-03 @part2
  Scenario: Instants end with Z
    Given a session
    When the class detail is requested
    Then every starts_at matches the pattern "YYYY-MM-DDTHH:MM:SSZ"

  @NF-API-03 @part2
  Scenario: USE_TZ is on
    Given the settings
    When USE_TZ and TIME_ZONE are read
    Then USE_TZ is true and TIME_ZONE is "UTC"

  # NF-API-04: OpenAPI schema, contract examples and Angular types agree (CI check) (Part 2, batch 2.2)

  @NF-API-04 @part2
  Scenario: The schema is up to date
    Given the committed contracts/openapi.json
    When the schema is generated again
    Then the two files are equal

  @NF-API-04 @part2
  Scenario: Examples match the schema
    Given every request and response example
    When each is validated against the schema
    Then all pass

  @NF-API-04 @part2
  Scenario: Client types are up to date
    Given the committed generated.ts
    When the types are generated again
    Then the two files are equal

  @NF-API-04 @part2
  Scenario: A drifted example is caught
    Given an example response with a field that the schema does not have
    When the example check runs
    Then it exits with a non-zero code

  # NF-FE-01: Global ErrorHandler (Part 1, batch 1.3)

  @NF-FE-01 @part1
  Scenario: The error handler shows the error page
    Given a thrown error in a component
    When the global ErrorHandler handles it
    Then the error page is shown and the logged text has no newline

  # NF-FE-02: HTTP interceptor: timeout, mapped codes, safe-method retries only (Part 7, batch 7.4)

  @NF-FE-02 @part7
  Scenario: A GET is retried
    Given a GET that fails once with a network error
    When the interceptor handles it
    Then it is retried and succeeds

  @NF-FE-02 @part7
  Scenario: A POST is not retried
    Given a POST that fails with a network error
    When the interceptor handles it
    Then it is not retried automatically

  @NF-FE-02 @part7
  Scenario: A timeout is mapped
    Given a request that exceeds the timeout
    When the interceptor handles it
    Then the error code is "E_TIMEOUT"

  @NF-FE-02 @part7
  Scenario: Server codes are mapped
    Given a problem body with code "E_SESSION_FULL"
    When the interceptor handles it
    Then the error carries that code

  # NF-FE-03: In-flight requests cancelled on navigation (Part 7, batch 7.4)

  @NF-FE-03 @part7
  Scenario: In-flight requests are cancelled
    Given a pending class list request
    When the visitor navigates to another page
    Then the request is aborted

  # NF-FE-04: Double-submit protection (disabled button and idempotency key) (Part 7, batch 7.4)

  @NF-FE-04 @part7
  Scenario: Double click books once
    Given the review page
    When the visitor activates "Confirm booking" twice quickly
    Then one request is sent

  @NF-FE-04 @part7
  Scenario: The key protects the server side
    Given two identical requests with one key
    When both reach the server
    Then one booking exists

  # NF-FE-05: Input types, autocomplete tokens, inputmode, no silent truncation, paste allowed (Part 5, batch 5.4)

  @NF-FE-05 @part5
  Scenario: Input types and tokens
    Given the details form
    When the fields are read
    Then type, autocomplete and inputmode are the expected values

  @NF-FE-05 @part5
  Scenario: Paste is allowed
    Given the e-mail field
    When text is pasted
    Then the text is accepted

  @NF-FE-05 @part5
  Scenario: No silent truncation
    Given a name of 100 characters
    When it is typed
    Then the field keeps all text and shows an error that the limit is 80

  # NF-FE-06: Plurals handled (Part 2, batch 2.3)

  @NF-FE-06 @part2
  Scenario: Plurals are correct
    Given counts 0, 1 and 2 for people and classes
    When the plural function runs
    Then it returns "0 people", "1 person", "2 people", "0 classes", "1 class" and "2 classes"

  # NF-FE-07: Dates and money through Intl (Part 3, batch 3.3)

  @NF-FE-07 @part3
  Scenario: The formatter uses Intl
    Given a money value 85 in SGD
    When it is formatted
    Then the output equals Intl.NumberFormat("en-SG", currency SGD) output

  @NF-FE-07 @part3
  Scenario: No hand-built format
    Given the frontend source
    When it is scanned for toFixed on money and date string building
    Then none is found

  # NF-FE-08: browserslist from Angular's supported browsers (Part 1, batch 1.3)

  @NF-FE-08 @part1
  Scenario: Browserslist matches the Angular list
    Given the file .browserslistrc
    When it is compared with the recorded Angular list
    Then they are the same

  # NF-FE-09: Lazy-loaded routes (Part 2, batch 2.5)

  @NF-FE-09 @part2
  Scenario: Routes are lazy
    Given the route configuration
    When it is read
    Then every page route uses loadComponent

  @NF-FE-09 @part2
  Scenario: The first bundle excludes pages
    Given the production build output
    When the initial chunk names are read
    Then no page component is in the initial chunk

  # NF-PERF-01: Bundle size measured in Actions and a budget set from it (Part 2, batch 2.5)

  @NF-PERF-01 @part2
  Scenario: The size script prints sizes
    Given a build output folder
    When the size script runs
    Then it prints each initial file and the total in bytes

  @NF-PERF-01 @part2
  Scenario: The budget is enforced
    Given a budget file and a build larger than it
    When the size script runs
    Then it exits with a non-zero code

  # NF-PERF-02: Layout shift measured (Part 8, batch 8.2)

  @NF-PERF-02 @part8
  Scenario: Layout shift is measured
    Given the main pages
    When the run measures layout shift
    Then the value is recorded in proof-report.json as measured

  @NF-PERF-02 @part8
  Scenario: Content does not jump
    Given the Classes page loads from a skeleton
    When layout shift is measured
    Then the value is recorded and compared with the budget set from the first run

  # NF-PERF-03: No web font and no third-party font request (Part 1, batch 1.3)

  @NF-PERF-03 @part1
  Scenario: No font requests
    Given the built app
    When a page is loaded
    Then no request has a font content type and no request leaves the own origin

  # NF-DOC-01: README at most 70 lines with proof and honest limits (Part 8, batch 8.4)

  @NF-DOC-01 @part8
  Scenario: README length
    Given README.md
    When its lines are counted
    Then there are at most 70

  @NF-DOC-01 @part8
  Scenario: README states the Pages build and the limits
    Given README.md
    When it is read
    Then it says the Pages site is the demo build and lists what is not tested

  @NF-DOC-01 @part8
  Scenario: README names the run
    Given a completed proof run
    When README.md is read
    Then it names the workflow run

  # NF-PRC-01: Senior review batch N.1 (rollout, Parts 2 to 8) (Part 2, batch 2.1)

  @NF-PRC-01 @part2
  Scenario: A review record has labels and locations
    Given a review note with one finding labelled "Required" with a file and line
    When the review-note check runs
    Then it exits with code 0

  @NF-PRC-01 @part2
  Scenario: A finding without a label fails
    Given a review note with a finding that has no label
    When the review-note check runs
    Then it exits with a non-zero code

  # NF-PRC-02: Junior review at the end (Part 8, batch 8.5)

  @NF-PRC-02 @part8
  Scenario: The junior review is recorded
    Given PROGRESS.md after batch 8.5
    When it is read
    Then it records the junior review result and the unfixed items

  @NF-PRC-02 @part8
  Scenario: Findings carry labels
    Given the junior review note
    When its findings are listed
    Then each has a label, a file and a line
