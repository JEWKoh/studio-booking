# Part 3: Scheduling, choose a time, design

Format: FRAMEWORK.md section 2.3. This design refers to SPEC.md for contracts (endpoints 5.2, error codes and check order 5.3, throttle scopes 5.4, input rules 5.5, money 5.6, time and studio facts 5.7, headers 5.9, storage 5.10, routes 5.11, state ownership 6). It never redefines one. Decisions are in DECISIONS.md.

## 1. Purpose and boundaries

Builds the sessions list API with seats left and filters, and step 1 of the booking flow (route, class choice, sessions grouped by day, filters, sold-out sessions kept visible, participants control, studio and visitor time).

- Owns: sessions API, BookingApi session methods (HTTP and Demo), step 1 page.
- Never does: prices (Part 4), the draft and later steps (Part 5).

## 2. Endpoints

| Method | Path | Caller roles | Request schema | Response schema | Errors | F-IDs |
|---|---|---|---|---|---|---|
| GET | /api/v1/sessions/ | visitor (anonymous) | query rules of SPEC.md 5.5; sessions.list.request | sessions.list.response | E_VALIDATION | F-SESS-01 |

Seats left are computed as in SPEC.md 5.7. Query parameters: SPEC.md 5.5 (`ordering` allows `starts_at` only; the endpoint row of 5.2 omits `ordering`, 5.5 wins, D-51). The contract examples `sessions.list.*` and `sessions.list-invalid.*` already exist in `contracts/`; K-3.2.3 checks them against the built API and changes them only where they differ. Sessions are never read with unknown or repeated query parameters accepted: both give E_VALIDATION, as for classes (D-42, D-45).

## 3. Errors

| Code | HTTP | When | Safe message |
|---|---|---|---|
| E_VALIDATION | 400 | a field breaks a rule of SPEC.md 5.5 | Some details need fixing. |
| E_NOT_FOUND | 404 | unknown route, slug, session or booking (wrong e-mail looks the same) | We could not find that. |
| E_INTERNAL | 500 | unexpected error | Something went wrong on our side. Nothing was booked. |

## 4. Trust boundaries

- Anonymous reads only. Query parameters validated by SPEC.md 5.5.
- The URL query (class, session, participants) is data from the visitor: it is validated and replaced by safe defaults, never trusted.

## 5. Data

- Reads Session and Booking (confirmed participants) to compute seats left; writes nothing.
- The chosen class, session and participants live in the URL query (SPEC.md section 6).

## 6. F table

Every requirement of this Part (F- and NF-IDs). Requirement text is in requirements.md.

| F-ID | Requirement | Scenario file | Part |
|---|---|---|---|
| F-SESS-01 | Sessions list API with seats left and filters | features/scheduling.feature | 3 |
| F-SESS-02 | Step 1 route, class choice, sessions grouped by day | features/scheduling.feature | 3 |
| F-SESS-03 | Session filters by level and day | features/scheduling.feature | 3 |
| F-SESS-04 | Sold-out sessions stay visible with reason and next available | features/scheduling.feature | 3 |
| F-SESS-05 | Participants control 1 to 4 | features/scheduling.feature | 3 |
| F-TIME-01 | Studio time with zone named plus visitor time | features/scheduling.feature | 3 |
| NF-FE-07 | Dates and money through Intl | features/quality.feature | 3 |

## 7. T table

Each T-ID covers exactly one F-ID or NF-ID. A test name carries its T-ID (FRAMEWORK.md 1.1). Levels: unit, API, component, e2e. "unit" for a script means a node --test test; "e2e" tests run in GitHub Actions only.

| T-ID | F-ID | Level | Description |
|---|---|---|---|
| T-SESS-001 | F-SESS-01 | API | Sessions with seats left |
| T-SESS-002 | F-SESS-01 | API | Cancelled bookings free seats |
| T-SESS-003 | F-SESS-01 | API | The date filter uses the studio zone |
| T-SESS-004 | F-SESS-01 | API | available_only hides sold-out sessions |
| T-SESS-005 | F-SESS-01 | API | A bad date is refused |
| T-SESS-006 | F-SESS-01 | API | Sessions are paginated |
| T-SESS-007 | F-SESS-01 | unit | Contract: HttpBookingApi and DemoBookingApi both pass the examples of contracts/ for this requirement |
| T-SESS-008 | F-SESS-02 | component | Sessions grouped by day |
| T-SESS-009 | F-SESS-02 | component | A class can be chosen from the header entry |
| T-SESS-010 | F-SESS-02 | component | Choosing a session updates the URL |
| T-SESS-011 | F-SESS-02 | component | Sessions are radio options |
| T-SESS-012 | F-SESS-02 | component | Continue explains why it is off |
| T-SESS-013 | F-SESS-03 | component | Day filter |
| T-SESS-014 | F-SESS-03 | component | Level filter when no class is chosen |
| T-SESS-015 | F-SESS-03 | component | No match |
| T-SESS-016 | F-SESS-04 | component | Sold-out session stays visible |
| T-SESS-017 | F-SESS-04 | component | Not enough seats |
| T-SESS-018 | F-SESS-04 | component | The reason is not by colour only |
| T-SESS-019 | F-SESS-05 | component | The control has limits |
| T-SESS-020 | F-SESS-05 | component | Plural text |
| T-SESS-021 | F-SESS-05 | component | A bad URL value is replaced |
| T-TIME-001 | F-TIME-01 | component | Studio time with the zone |
| T-TIME-002 | F-TIME-01 | component | Visitor time when the zone differs |
| T-TIME-003 | F-TIME-01 | component | No extra time in the studio zone |
| T-TIME-004 | F-TIME-01 | component | The day heading uses the studio day |
| T-FE-013 | NF-FE-07 | unit | The formatter uses Intl |
| T-FE-014 | NF-FE-07 | component | No hand-built format |
