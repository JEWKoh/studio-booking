# Part 7: Resilience, design

Format: FRAMEWORK.md section 2.3. This design refers to SPEC.md for contracts (endpoints 5.2, error codes and check order 5.3, throttle scopes 5.4, input rules 5.5, money 5.6, time and studio facts 5.7, headers 5.9, storage 5.10, routes 5.11, state ownership 6). It never redefines one. Decisions are in DECISIONS.md.

## 1. Purpose and boundaries

Builds scoped throttles with exact-limit tests, the 429 shape and the no-bypass check, client handling of Retry-After, parallel-request tests against the real server for capacity and the last discount use, recovery (slot taken, retry with the same key), the offline banner, the HTTP interceptor, the double-submit guard, the fixed-zone time test, the hostile corpus wiring and the switch of the CSP from report-only to enforced.

- Owns: throttle settings and handler, check-no-bypass script, interceptor, recovery pages, offline banner, e2e helpers, enforced CSP settings.
- Never does: raise or remove a limit for a test, add a bypass switch, add a proxy trust.

## 2. Endpoints

| Method | Path | Caller roles | Request schema | Response schema | Errors | F-IDs |
|---|---|---|---|---|---|---|
| all of the above | every /api/v1/ endpoint that has a scope in SPEC.md 5.2 (not health) | any client | as in Parts 2 to 6 | errors.rate-limit.response (429, header Retry-After) | E_RATE_LIMIT, E_BUSY | F-RATE-01, F-RATE-02 |

Scope per endpoint is the table in SPEC.md 5.2; the numbers are in SPEC.md 5.4. The throttle is check 2 of SPEC.md 5.3: after route and method, before content type, size, JSON and fields. The 429 body and header follow `contracts/errors.rate-limit.response.json`; the 503 follows `contracts/errors.busy.response.json`. Unthrottled endpoints of Parts 2 to 6 get their scope here (D-34).

## 3. Errors

| Code | HTTP | When | Safe message |
|---|---|---|---|
| E_RATE_LIMIT | 429 | a throttle scope is exceeded | Too many requests. Please wait and try again. |
| E_BUSY | 503 | database lock timeout | The studio system is busy. Please try again. |
| E_SESSION_FULL | 409 | not enough seats; alternatives in the body | That time is full. Here are the nearest times with room. |
| E_INTERNAL | 500 | unexpected error | Something went wrong on our side. Nothing was booked. |
| E_NETWORK | client only | no response (client only) | The request did not reach the server. Nothing was booked yet. |
| E_TIMEOUT | client only | client timeout (client only) | The server took too long. Nothing was booked yet. |
| E_OFFLINE | client only | browser offline (client only) | You are offline. |

E_NETWORK, E_TIMEOUT and E_OFFLINE are client-only codes (SPEC.md 5.3).

## 4. Trust boundaries

- The client address is REMOTE_ADDR only (NUM_PROXIES 0), so forged forwarding headers do not avoid a limit.
- Throttle counters are in the Django cache, per process (known limit, SPEC.md section 12).
- The parallel tests talk to the real server over HTTP, not to a mock.

## 5. Data

- Throttle counters in the Django cache; no new table.
- The enforced policy is the one of docs/SECURITY.md.

## 6. F table

Every requirement of this Part (F- and NF-IDs). Requirement text is in requirements.md.

| F-ID | Requirement | Scenario file | Part |
|---|---|---|---|
| F-RATE-01 | Scoped throttles trip at the exact number and reset | features/resilience.feature | 7 |
| F-RATE-02 | 429 shape with Retry-After and E_RATE_LIMIT | features/resilience.feature | 7 |
| F-RATE-03 | No throttle bypass (check script) | features/resilience.feature | 7 |
| F-RATE-04 | Client reads Retry-After, waits, disables the action | features/resilience.feature | 7 |
| F-CONC-01 | Parallel bookings never exceed capacity (real server) | features/resilience.feature | 7 |
| F-CONC-02 | Parallel bookings never exceed a code's last use (real server) | features/resilience.feature | 7 |
| F-REC-01 | Slot taken: alternatives offered, details kept | features/resilience.feature | 7 |
| F-REC-02 | Failed request: clear message, Retry with the same key | features/resilience.feature | 7 |
| F-REC-03 | Offline banner | features/resilience.feature | 7 |
| NF-SEC-08 | CSP switched to enforced, Trusted Types | features/security.feature | 7 |
| NF-SEC-18 | Hostile corpus wired into the Playwright helpers and a registry of text sinks | features/security.feature | 7 |
| NF-FE-02 | HTTP interceptor: timeout, mapped codes, safe-method retries only | features/quality.feature | 7 |
| NF-FE-03 | In-flight requests cancelled on navigation | features/quality.feature | 7 |
| NF-FE-04 | Double-submit protection (disabled button and idempotency key) | features/quality.feature | 7 |
| NF-TIME-01 | Time display tested with a fixed time zone in CI | features/resilience.feature | 7 |

## 7. T table

Each T-ID covers exactly one F-ID or NF-ID. A test name carries its T-ID (FRAMEWORK.md 1.1). Levels: unit, API, component, e2e. "unit" for a script means a node --test test; "e2e" tests run in GitHub Actions only.

| T-ID | F-ID | Level | Description |
|---|---|---|---|
| T-RATE-001 | F-RATE-01 | API | Each scope trips at exactly its number |
| T-RATE-002 | F-RATE-01 | API | The counter resets after the window |
| T-RATE-003 | F-RATE-01 | API | A forged forwarding header does not help |
| T-RATE-004 | F-RATE-01 | API | Scopes are independent |
| T-RATE-005 | F-RATE-02 | API | The 429 shape |
| T-RATE-006 | F-RATE-02 | API | The throttle comes before validation |
| T-RATE-007 | F-RATE-03 | unit | An environment-driven rate fails |
| T-RATE-008 | F-RATE-03 | unit | The rates equal the spec |
| T-RATE-009 | F-RATE-03 | unit | A test setting that raises a rate fails |
| T-RATE-010 | F-RATE-04 | component | The wait is shown |
| T-RATE-011 | F-RATE-04 | component | The button is enabled after the wait |
| T-RATE-012 | F-RATE-04 | component | No blind retry |
| T-CONC-001 | F-CONC-01 | API | Parallel requests against the real server |
| T-CONC-002 | F-CONC-01 | API | The same key in parallel books once |
| T-CONC-003 | F-CONC-01 | API | A lock timeout is not a booking |
| T-CONC-004 | F-CONC-02 | API | The last use is taken once |
| T-CONC-005 | F-CONC-02 | API | The used count is exact |
| T-REC-001 | F-REC-01 | component | Alternatives are offered |
| T-REC-002 | F-REC-01 | component | Picking an alternative |
| T-REC-003 | F-REC-01 | component | No data lost |
| T-REC-004 | F-REC-02 | component | A failed submit can be retried |
| T-REC-005 | F-REC-02 | component | The same key is reused |
| T-REC-006 | F-REC-02 | component | The message is clear |
| T-REC-007 | F-REC-03 | component | The banner appears offline |
| T-REC-008 | F-REC-03 | component | The banner goes away |
| T-SEC-026 | NF-SEC-08 | API | The header is enforced |
| T-SEC-027 | NF-SEC-08 | API | Trusted Types are required |
| T-SEC-028 | NF-SEC-08 | API | The app runs under the policy |
| T-SEC-050 | NF-SEC-18 | e2e | The registry is complete |
| T-SEC-051 | NF-SEC-18 | e2e | The corpus runs through every sink |
| T-FE-002 | NF-FE-02 | component | A GET is retried |
| T-FE-003 | NF-FE-02 | component | A POST is not retried |
| T-FE-004 | NF-FE-02 | component | A timeout is mapped |
| T-FE-005 | NF-FE-02 | component | Server codes are mapped |
| T-FE-006 | NF-FE-03 | component | In-flight requests are cancelled |
| T-FE-007 | NF-FE-04 | component | Double click books once |
| T-FE-008 | NF-FE-04 | component | The key protects the server side |
| T-TIME-005 | NF-TIME-01 | component | Fixed zone run |
| T-TIME-006 | NF-TIME-01 | component | A different zone run |
