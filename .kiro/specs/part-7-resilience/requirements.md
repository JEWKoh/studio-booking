# Part 7: Resilience, requirements

Format: FRAMEWORK.md section 2.1. One F-ID or NF-ID per requirement, one observable behaviour per line, every line testable, an error code named for every failure path. Contracts, error codes, numbers and rules are defined once in SPEC.md and are referred to here, not repeated. Scenarios are in `features/`, tests in the design.md T table, tasks in tasks.md. This file holds 15 requirements.

Status: draft written in the planning task. The build session of this Part reviews and corrects it once against SPEC.md, FRAMEWORK.md and `contracts/` before writing code; SPEC.md wins any conflict.

### F-RATE-01: Scoped throttles trip at the exact number and reset   (Part 7)

- R1. WHEN requests of one scope exceed the number of SPEC.md 5.4 within the window THE system SHALL answer the next request with 429 and SHALL allow requests again after the window.
- R2. WHEN the client address is read THE system SHALL use REMOTE_ADDR only (NUM_PROXIES 0), so a changing X-Forwarded-For does not avoid a limit.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-RATE-02: 429 shape with Retry-After and E_RATE_LIMIT   (Part 7)

- R1. WHEN a request is throttled THE system SHALL answer 429 with the header Retry-After in seconds, the problem body with code E_RATE_LIMIT and retry_after in seconds.
- R2. WHEN the throttle runs THE system SHALL run it after route and method checks and before content checks, as SPEC.md 5.3 says.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-RATE-03: No throttle bypass (check script)   (Part 7)

- R1. WHEN the no-bypass check runs THE system SHALL fail if a settings file reads a throttle rate from the environment, if a test-only switch changes a rate or if a rate differs from SPEC.md 5.4.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-RATE-04: Client reads Retry-After, waits, disables the action   (Part 7)

- R1. WHEN the client receives E_RATE_LIMIT THE system SHALL read Retry-After, tell the visitor how long to wait in a message, disable the repeated action until then, announce the message and re-enable the action after the time.
- R2. WHILE waiting THE system SHALL NOT retry by itself.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-CONC-01: Parallel bookings never exceed capacity (real server)   (Part 7)

- R1. WHEN many bookings are sent in parallel for the same session THE system SHALL never let the confirmed participants exceed the capacity, create exactly as many as fit and answer the rest with E_SESSION_FULL.
- R2. WHEN the database is locked THE system SHALL answer E_BUSY and create nothing.
- R3. WHILE the parallel tests run THE system SHALL keep each test within the booking_create limit of SPEC.md 5.4 by design (fewer requests than the limit, the window awaited with waitForRetryAfter between tests) and SHALL NOT change a limit.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-CONC-02: Parallel bookings never exceed a code's last use (real server)   (Part 7)

- R1. WHEN many bookings that use the last use of a code run in parallel THE system SHALL let exactly one take it and answer the others with E_DISCOUNT_INVALID.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-REC-01: Slot taken: alternatives offered, details kept   (Part 7)

- R1. WHEN the server answers E_SESSION_FULL on submit THE system SHALL keep all details, show the nearest alternatives as choices and let the visitor pick one and submit again.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-REC-02: Failed request: clear message, Retry with the same key   (Part 7)

- R1. IF a request fails (E_NETWORK, E_TIMEOUT, E_INTERNAL, E_BUSY) THEN THE system SHALL show a clear message with a Retry button, keep all data, and send the retry with the same idempotency key so nothing is booked twice.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-REC-03: Offline banner   (Part 7)

- R1. WHEN the browser is offline THE system SHALL show an offline banner with text and announce it, and WHEN it is online again THE system SHALL remove the banner and announce it.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-08: CSP switched to enforced, Trusted Types   (Part 7)

- R1. WHEN batch 7.4 is done THE system SHALL send the policy of docs/SECURITY.md as an enforced Content-Security-Policy header on the real build, with require-trusted-types-for script and the Angular policy names, and the report-only header SHALL be removed.
- R2. WHEN the end-to-end run loads every page THE system SHALL see no securitypolicyviolation event and no console error.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-18: Hostile corpus wired into the Playwright helpers and a registry of text sinks   (Part 7)

- R1. WHEN end-to-end tests are written THE system SHALL use a registry of every place visitor text appears and run the hostile corpus through each, with a check that a new sink must be added to the registry.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-FE-02: HTTP interceptor: timeout, mapped codes, safe-method retries only   (Part 7)

- R1. WHEN an HTTP call is made THE system SHALL set a timeout, map errors to the codes of SPEC.md 5.3 and the client codes, and retry only safe (idempotent) requests, a limited number of times.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-FE-03: In-flight requests cancelled on navigation   (Part 7)

- R1. WHEN the route changes THE system SHALL cancel the requests still in flight for the page that was left.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-FE-04: Double-submit protection (disabled button and idempotency key)   (Part 7)

- R1. WHEN a submit starts THE system SHALL disable the submit button until the answer arrives and send the idempotency key, so a double click or a retry books once.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-TIME-01: Time display tested with a fixed time zone in CI   (Part 7)

- R1. WHEN CI runs the time display tests THE system SHALL run them with a fixed time zone and with at least one different zone, and the results SHALL NOT depend on the machine's zone.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.
