# API

Status: Parts 1 to 10b are built; the end-to-end proof ran green on main ([run 51606230117](https://github.com/JEWKoh/studio-booking/actions/runs/51606230117), 23 tests passed). This file describes every endpoint of the REST API that the Django backend offers. Paths, throttle scopes, error codes, check order, input rules, money rules and headers are defined once in [SPEC.md](../SPEC.md) (sections 5.2 to 5.9); this file shows how a client uses them and points to the example files in [contracts/](../contracts/). Where this file and SPEC.md differ, SPEC.md wins.

## 1. Is an API needed, and why REST

Yes. The Angular app runs in the browser and cannot reach a database, so a JSON API sits between the browser and the database. The Pages demo build replaces the API with the in-browser `DemoBookingApi` behind the same TypeScript interface, so the interface and the examples in `contracts/` are the shared contract.

GraphQL was considered and is not used: the data is small, the resources are plain (classes, sessions, bookings), no client needs to choose fields freely, and the Django admin and Django REST Framework fit this shape with less code and fewer new attack surfaces (query depth, introspection). The cost: a few fixed response shapes instead of one flexible query.

## 2. Conventions (NF-API-01 to NF-API-04)

| Rule | What it means here |
|---|---|
| Plural nouns, version prefix | `/api/v1/classes/`, `/api/v1/sessions/`, `/api/v1/bookings/` |
| Media type | requests and responses are `application/json`; errors are `application/problem+json`; any other request content type gets 415 |
| Methods | `GET` is safe and has no side effect. `POST` creates. `PATCH` changes part of a booking. No `PUT` (no full replacement exists) and no `DELETE` (cancel is a status change; the row stays for audit). Both answer 405 with an `Allow` header |
| Status codes | 200 ok, 201 created with `Location`, 400 validation or malformed body, 404, 405, 409 state conflict (full session, changed price, idempotency conflict), 412 version mismatch, 413, 415, 428 missing `If-Match`, 429, 500, 503. No 204 is used in v1 because every answer has a body |
| Pagination | every list is paginated with the envelope of SPEC.md 5.8 and the page size and caps of 5.5 |
| Filtering, search, ordering | through query parameters, validated against an allowlist (SPEC.md 5.5). The search code is the project's own because the length cap and normalisation rules are not provided by DRF's `SearchFilter` (D-11). `django-filter` is not used (D-14) |
| Instants | ISO 8601 in UTC with `Z` (D-21). Days and weekdays in filters are studio-zone days |
| Money | decimal strings with the currency's minor-unit digits (SPEC.md 5.6) |
| Caching | booking responses carry `Cache-Control: no-store` |
| Cookies and CORS | the API sets no cookie and no CORS header (NF-SEC-20) |

## 3. Error body

Format: RFC 9457 problem details with the stable project code as an extension member (D-12).

```json
{
  "type": "/problems/session-full",
  "title": "Session full",
  "status": 409,
  "detail": "That time is full. Here are the nearest times with room.",
  "code": "E_SESSION_FULL",
  "alternatives": [ { "id": 104, "starts_at": "2027-01-08T02:00:00Z", "class_slug": "wheel-throwing-basics", "class_title": "Wheel throwing basics", "seats_left": 6 } ]
}
```

Clients branch on `code` only, never on `detail`. The body never echoes raw input and is never HTML. Codes, HTTP statuses, extra members and the check order are SPEC.md 5.3. The safe message of each code, as the server sends it in `detail`:

| Code | Safe message |
|---|---|
| E_VALIDATION | Some details need fixing. (list in `errors`: field, code, message) |
| E_MALFORMED_JSON | The request could not be read. |
| E_DISCOUNT_INVALID | This code can not be used. |
| E_NOT_FOUND | We could not find that. |
| E_METHOD_NOT_ALLOWED | That action is not available here. |
| E_SESSION_FULL | That time is full. Here are the nearest times with room. |
| E_PRICE_CHANGED | The price changed. Please check the new price. |
| E_IDEMPOTENCY_CONFLICT | This request was already used for a different booking. |
| E_STATE_CONFLICT | This booking can not do that in its current state. |
| E_SESSION_CLOSED | That session has already started. |
| E_VERSION_CONFLICT | This booking changed. Please load the latest and try again. |
| E_PAYLOAD_TOO_LARGE | The request is too large. |
| E_UNSUPPORTED_MEDIA_TYPE | Only JSON is accepted. |
| E_PRECONDITION_REQUIRED | The booking version is required. |
| E_RATE_LIMIT | Too many requests. Please wait and try again. (`retry_after` seconds and the `Retry-After` header) |
| E_INTERNAL | Something went wrong on our side. Nothing was booked. |
| E_BUSY | The studio system is busy. Please try again. (`Retry-After` header) |

Why 412 for a version mismatch and 409 for state conflicts: `If-Match` with 412 is the HTTP mechanism for lost-update protection (RFC 9110 conditional requests); 409 stays for conflicts with the current state such as a full session. The 412 and 428 texts of RFC 9110 and RFC 6585 were not readable from the planning sandbox and are re-read in batch 6.2 (D-13).

## 4. Endpoints

Throttle scope names are in SPEC.md 5.2; the numbers are in 5.4 and are not repeated here.

### 4.1 GET /api/v1/health/

Liveness and database reachability. No scope. Answer 200 `{"status": "ok", "database": "ok"}`, or 503 `E_BUSY` when the database cannot be reached. Example: `health.ok`.

### 4.2 GET /api/v1/classes/ (scope catalog_read)

Query: `q`, `level`, `max_price`, `min_duration`, `max_duration`, `day`, `ordering` (`title`, `price`, `next_session`, each with an optional `-`), `page`, `page_size`. Rules and caps: SPEC.md 5.5. A `q` longer than the cap is cut and `applied.q_truncated` is true. The search matches title, summary, tags and description with ORM parameters only; `%` and `_` match literally.

Result item: `slug`, `title`, `summary`, `level`, `duration_minutes`, `price_per_person`, `currency`, `picture`, `tags`, `next_session` (`id`, `starts_at`, `seats_left`, or null).

Errors: `E_VALIDATION` (parameter named in `errors`). Examples: `classes.list`, `classes.list-empty`, `classes.list-truncated`, `classes.list-invalid`, `classes.list-ordered`.

### 4.3 GET /api/v1/classes/{slug}/ (scope catalog_read)

The class with all fields (`description`, `min_age`, `max_group_size`, `included`, `what_to_bring`, `accessibility_notes`, `cancellation_policy`) and `sessions`, the upcoming sessions with `capacity`, `seats_left` and `sold_out`. Started sessions are not listed. Errors: `E_NOT_FOUND` for an unknown or malformed slug (same body). Examples: `classes.detail`, `classes.detail-not-found`.

### 4.4 GET /api/v1/sessions/ (scope catalog_read)

Query: `class` (slug), `date` (`YYYY-MM-DD`, studio day), `day`, `level`, `available_only`, `ordering` (`starts_at`), `page`, `page_size`. Result item: `id`, `starts_at`, `capacity`, `seats_left`, `sold_out`, `class` (`slug`, `title`, `level`). Errors: `E_VALIDATION`. Examples: `sessions.list`, `sessions.list-invalid`.

### 4.5 GET /api/v1/exchange-rates/ (scope catalog_read)

The sample rates with `as_of` date and `is_sample`, and a `label` that says they are sample rates for display only. No live rate service exists (D-30). Example: `exchange-rates.list`.

### 4.6 POST /api/v1/quotes/ (scope quote)

Body: `class` (slug), `participants`, optional `discount_code`, `display_currency`, `shown_total`. Answer 200 with the server breakdown: `unit_price`, `participants`, `subtotal`, `discount_code`, `discount_amount`, `total`, `currency`, `quoted_at`, and `display` (currency, rate, rate date, converted estimate, `is_sample`, `estimate`) when a display currency is sent. No data is written. When `shown_total` is sent and differs from the current total: 409 `E_PRICE_CHANGED` with the new breakdown in `quote`. Errors: `E_VALIDATION`, `E_NOT_FOUND`, `E_DISCOUNT_INVALID`, `E_PRICE_CHANGED`. Examples: `quotes.ok`, `quotes.discount`, `quotes.invalid`, `quotes.price-changed`. A quote is a `POST` because it takes a body, not because it changes anything (D-13).

### 4.7 POST /api/v1/discounts/apply/ (scope discount_apply)

Body: `class`, `participants`, `code`. The code is trimmed, upper-cased and checked against the pattern of SPEC.md 5.5. Answer 200 with the quote including the discount. Every failure (unknown, expired, used up, not applicable, malformed, hostile) answers the same 400 `E_DISCOUNT_INVALID` with the same message, so codes cannot be guessed one by one. Examples: `discounts.apply-ok`, `discounts.apply-invalid`.

### 4.8 POST /api/v1/bookings/ (scope booking_create)

Headers: `Content-Type: application/json`, `Idempotency-Key` (UUID v4, required). Body: `session`, `participants`, `name`, `email`, optional `discount_code`, `shown_total`, `display_currency`. Unknown fields are refused. The server runs the check order of SPEC.md 5.3 inside one transaction.

- 201 with `Location: /api/v1/bookings/{reference}/`, `ETag` (the quoted version) and `Cache-Control: no-store`. Body: `reference`, `status`, `version`, `name`, `email`, `participants`, `session` (`id`, `starts_at`, `class_slug`, `class_title`), `price_snapshot`, `created_at`, `updated_at`.
- 200 with `Idempotency-Replayed: true` and the original booking when the same key and body are sent again. A double click or a retry never books twice.
- Errors: `E_VALIDATION`, `E_MALFORMED_JSON`, `E_NOT_FOUND`, `E_SESSION_CLOSED`, `E_DISCOUNT_INVALID`, `E_PRICE_CHANGED` (with `quote`), `E_SESSION_FULL` (with `alternatives`), `E_IDEMPOTENCY_CONFLICT`, `E_PAYLOAD_TOO_LARGE`, `E_UNSUPPORTED_MEDIA_TYPE`, `E_BUSY` (header `Retry-After: 1`). `E_RATE_LIMIT` (scope `booking_create`, SPEC.md 5.4).
- Every answer of this endpoint, an error too, carries `Cache-Control: no-store`.
- A missing or malformed `Idempotency-Key` (lower case UUID v4, canonical form) is `E_VALIDATION` with the field name `Idempotency-Key`. Two bodies are the same when their fields are equal, whatever the order of the keys. A retry is answered before the session is checked (check order 7), so it still returns the original booking after the session has started or filled up.
- `E_SESSION_FULL` lists up to 3 sessions of the same class that have not started and have at least as many seats as `participants`, the nearest in time to the full session, in start order. The list is empty when there are none.
- The discount use is taken at the end of the same transaction by one conditional update, so two bookings can not both take the last use.

`price_snapshot` holds `class_title`, `unit_price`, `currency`, `participants`, `subtotal`, `discount_code`, `discount_amount`, `total`, and when a display currency was shown `display_currency`, `rate`, `rate_as_of`, `converted_total`, `rate_is_sample`. It is write-once (docs/PRICING.md). A confirmation message is printed by the console mailer; nothing is sent anywhere.

Examples: `bookings.create`, `bookings.create-replay`, `bookings.create-full`, `bookings.create-invalid`, `bookings.create-idempotency-conflict`, `bookings.create-price-changed`, `bookings.create-closed`.

### 4.9 GET /api/v1/bookings/{reference}/ (scope booking_lookup)

Header `X-Booking-Email` carries the e-mail proof (it is not in the URL, so it stays out of access logs and history; D-13). A match answers 200 with the booking and its `ETag`. A wrong e-mail, an unknown reference and a malformed reference all answer the same 404 `E_NOT_FOUND` with the same body and headers, so references cannot be guessed. A missing or malformed e-mail header answers 400 `E_VALIDATION`. The e-mail is compared without regard to case. The answers, an error too, carry `Cache-Control: no-store`. Examples: `bookings.get`, `bookings.get-not-found`.

### 4.10 PATCH /api/v1/bookings/{reference}/ (scope booking_change)

Headers: `X-Booking-Email`, `If-Match` (the booking's `ETag`, for example `"3"`), `Content-Type: application/json`. Body is exactly one of:

| Body | Action | Rules |
|---|---|---|
| `{"status": "cancelled"}` | cancel | status change only, the row stays; gives the discount use back; refused when already cancelled (`E_STATE_CONFLICT`) or when the session has started (`E_SESSION_CLOSED`) |
| `{"status": "confirmed"}` | restore | only from cancelled, while the session has room and has not started (`E_SESSION_FULL`, `E_SESSION_CLOSED`); takes the discount use again (`E_DISCOUNT_INVALID` if none is left); no timer |
| `{"session": <id>}` | change time | another session of the same class with room; keeps the frozen price; another class is `E_VALIDATION` on `session`; full is `E_SESSION_FULL` with alternatives |

Every change raises `version` and returns the new `ETag`. A missing `If-Match` is 428 `E_PRECONDITION_REQUIRED`; a stale one is 412 `E_VERSION_CONFLICT`, so two edits cannot overwrite each other. An `If-Match` that is not a quoted whole number never matches (412). The body must hold exactly one of `status` and `session`; anything else is `E_VALIDATION`. A session id that does not exist is 404 `E_NOT_FOUND`, and the booking's own session is `E_VALIDATION` on `session`. A change needs a confirmed booking, and both the booking's session and the new one must not have started (`E_SESSION_CLOSED`). The e-mail header failing its rule is `E_VALIDATION` on the field `X-Booking-Email`. The two throttle scopes are `booking_lookup` (GET) and `booking_change` (PATCH), SPEC.md 5.4. Examples: `bookings.cancel`, `bookings.restore`, `bookings.change`, `bookings.change-version-conflict`, `bookings.change-precondition-required`, `bookings.change-state-conflict`.

## 5. Rate limiting (F-RATE-01 to F-RATE-04)

DRF `ScopedRateThrottle` with the named scopes and numbers of SPEC.md 5.4. A request over the limit answers 429 with `Retry-After` and `E_RATE_LIMIT` (`retry_after` in the body). The client address is `REMOTE_ADDR` only (`NUM_PROXIES = 0`, D-16). Counters are per process (known limit, SPEC.md section 12). No setting or environment variable changes a limit. The Angular app reads `Retry-After`, tells the visitor how long to wait, disables the repeated action and never retries blindly. Examples: `errors.rate-limit`, `errors.busy`.

## 6. Generic error examples

`errors.method-not-allowed`, `errors.unsupported-media-type`, `errors.malformed-json`, `errors.payload-too-large`, `errors.internal`.

## 7. OpenAPI and the contract check (NF-API-04)

`contracts/openapi.json` is generated by drf-spectacular from the code and committed (`python manage.py spectacular --format openapi-json --file ../contracts/openapi.json`, run from `backend/`). The backend test T-API-019 regenerates it and fails when the committed file differs, so CI catches drift through `pytest`. `python manage.py check_contracts` validates every request and response example in `contracts/` against the schema (T-API-020): objects with declared properties are closed, so an extra, missing or mistyped field fails, and an error body is checked against the `Problem` schema. Examples of endpoints that arrive in later Parts have no path in the schema yet; the test lists them and accepts only those prefixes.

The TypeScript types in `frontend/src/app/core/api/generated.ts` and the demo data in `frontend/src/app/core/api/demo-seed.ts` are generated by `node scripts/gen-client-files.mjs --write` from `contracts/openapi.json` and `contracts/seed.json`. Without `--write` the script compares and fails when a committed file is stale (T-API-021, run in the script unit tests). openapi-typescript is not used because it needs TypeScript 5 (D-47). The example files are plain JSON: each `*.request.json` holds `method`, `path`, optional `headers`, `query`, `body`; each `*.response.json` holds `status`, `headers`, `body`. Both the backend contract tests and the frontend contract tests (for `HttpBookingApi` and `DemoBookingApi`) read them.

Details fixed in Part 2 (D-42, D-45):

- An unknown or repeated query parameter on `GET /api/v1/classes/` is refused with `E_VALIDATION`. A parameter name is shown in `errors` only when it is a plain identifier, otherwise the field is `_unknown`.
- `next` and `previous` are relative references such as `/api/v1/classes/?page=2`, built from the parameters as sent (`q` as normalised), so no Host header value is repeated in a response.
- `next_session` of a class is its earliest upcoming session with seats left, or `null`. A page after the last answers 200 with an empty `results`.
- Body checks (content type 415, size 413, JSON 400) are in `booking/api_base.py` (`read_json_object`) and are tested over HTTP through a test-only URL configuration, because Part 2 has no endpoint that takes a body.

## 8. Worked sequence: create, then change

1. `POST /api/v1/bookings/` with a fresh `Idempotency-Key` returns 201, `ETag: "1"`.
2. `GET /api/v1/bookings/KC-7QX4M2PD/` with `X-Booking-Email` returns the booking at version 1.
3. `PATCH` with `If-Match: "1"` and `{"session": 104}` returns 200, version 2, `ETag: "2"`, the same `price_snapshot`.
4. A second `PATCH` that still sends `If-Match: "1"` returns 412 `E_VERSION_CONFLICT`.
