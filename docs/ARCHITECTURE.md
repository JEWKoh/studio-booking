# Architecture

Status: Parts 1 to 10b are built; the end-to-end proof ran green on main ([run 51606230117](https://github.com/JEWKoh/studio-booking/actions/runs/51606230117), 23 tests passed). This file explains how the parts connect. Contracts, numbers and rules are defined once in [SPEC.md](../SPEC.md) and are referred to here, not repeated. Reasons for choices are in [DECISIONS.md](../DECISIONS.md).

## 1. How the parts connect

```
  Visitor's browser
  +------------------------------------------------------------------+
  |  Angular app (frontend/): pages, BookingStore (SignalStore)      |
  |        |                                                         |
  |        v                                                         |
  |  BookingApi  (TypeScript interface, one per build configuration) |
  |        |                                   |                     |
  |        v real build                        v demo build (Pages)  |
  |  HttpBookingApi                      DemoBookingApi              |
  |        |                             (localStorage kc.demo.v1,   |
  |        |                              static seed and rates)     |
  +--------|---------------------------------------------------------+
           |  HTTP, JSON, /api/v1/, one origin
           v
  +------------------------------------------------------------------+
  |  Django (backend/): security middleware, CSP, WhiteNoise         |
  |    DRF views + serializers  (validation, throttles, problem body)|
  |        |                                                         |
  |        v                                                         |
  |    services (capacity, price, discount, idempotency)             |
  |        |  transaction.atomic, SQLite transaction_mode IMMEDIATE  |
  |        v                                                         |
  |    models: ClassType, Session, Booking, DiscountCode,            |
  |            ExchangeRate, PriceHistory                            |
  |        |                                                         |
  |        v                                                         |
  |    SQLite database (backend/.local/db.sqlite3, gitignored)       |
  +------------------------------------------------------------------+
  Staff: Django admin at /admin/ (classes, sessions, prices, codes, rates)
```

- The Angular app runs in the browser and cannot reach a database, so a REST API over JSON sits between them (docs/API.md). GraphQL was considered and is not used (SPEC.md section 2).
- `BookingApi` is the only way the app asks for data. `HttpBookingApi` and `DemoBookingApi` pass the same contract tests over `contracts/` (F-API-02).
- GitHub Pages serves static files only, so the Pages site is the demo build and the Django backend is not hosted (SPEC.md section 3). The backend runs on the visitor's machine through `scripts/run-local.sh` and in GitHub Actions.
- The real build is served by Django on the same origin as the API, so no CORS headers exist (D-17) and the strict Content-Security-Policy is sent by the server (D-24).

## 2. Folder layout (created by Part 1)

| Folder | Holds |
|---|---|
| `frontend/` | Angular app: `src/app/core` (api, validation, error handling, theme, live region), `src/app/features/<feature>` (catalog, class-details, booking, manage, static pages), `src/styles` (tokens.css and Tailwind entry), `e2e/` (Playwright, run in GitHub Actions only) |
| `backend/` | Django project `studio` (settings, urls, security) and app `booking` (models, admin, serializers, views, services, seed command, tests) |
| `contracts/` | example request and response JSON, `openapi.json`, `hostile-inputs.json`, demo seed and sample rates |
| `scripts/` | Node check scripts with `node --test` tests, `run-local.sh` |
| `docs/` | this file, API, DATA-MODEL, PRICING, SECURITY, SEO, ACCESSIBILITY, UX-CASE-STUDY, PROOF |
| `features/` | Gherkin feature files, one per area, every scenario tagged with one requirement and one Part |
| `.kiro/specs/part-<N>-<name>/` | requirements.md, design.md, tasks.md for each Part |
| `.github/workflows/` | `ci.yml` (build, test, audit, secret-scan), `e2e.yml` (manual proof run), `pages.yml` (demo deployment) |

## 3. Routes (SPEC.md section 5.11)

| Route | Page | Index |
|---|---|---|
| `/` | Home | public |
| `/classes` | Classes: search and filters in the query string | public |
| `/classes/:slug` | Class details | public |
| `/about`, `/accessibility`, `/privacy` | static pages | public |
| `/book/time`, `/book/details`, `/book/review`, `/book/confirmation` | booking steps 1 to 4 | private, noindex |
| `/manage` | manage a booking | private, noindex |
| `/error`, `**` | error page, 404 | private, noindex |

Each page route is lazy loaded (NF-FE-09). The step is the route; the class, session and participants are in the query string (D-22).

## 4. API overview

Ten operations under `/api/v1/` (health, classes list and detail, sessions, exchange rates, quote, apply code, create booking, read booking, change booking). The table with throttle scopes is SPEC.md section 5.2. Request and response details, examples and error bodies are in [API.md](API.md). There is no `PUT`, no `DELETE`, and no write on classes or sessions: staff use the Django admin.

## 5. Data model (text diagram, details in [DATA-MODEL.md](DATA-MODEL.md))

```
ClassType 1 ----< Session 1 ----< Booking >---- 0..1 DiscountCode
   |                                  
   +----< PriceHistory                ExchangeRate (stands alone, by currency and date)
```

- A `Session` belongs to one `ClassType` (on_delete PROTECT). A `Booking` belongs to one `Session` (PROTECT), so a class or session with bookings cannot be deleted.
- Seats left = session capacity minus the sum of `participants` of its confirmed bookings (SPEC.md 5.7). There is no counter column.
- A `Booking` carries a write-once price snapshot (SPEC.md 5.6), so a later price change or a deleted code never changes it.

## 6. State ownership

The table is SPEC.md section 6 and is not copied here. In short: the URL owns the step, the class, the session and the search; the `BookingStore` owns the draft; `localStorage` (`kc.draft.v1`) owns draft persistence; the backend (or `DemoBookingApi`) owns availability, prices and bookings; `ThemeService` and `CurrencyService` own the theme and display currency; one `LiveRegionService` owns announcements. Nothing is copied between owners except by a named action (NF-ST-01).

## 7. Request path of one booking

1. Step 1 writes class, session and participants to the URL. Step 2 fills the draft in `BookingStore`; the store saves it to `kc.draft.v1`.
2. Step 3 asks `POST /api/v1/quotes/` for a fresh server price and shows it with a quote time.
3. On submit the client sends the booking with `Idempotency-Key` and `shown_total`.
4. Django checks, in the order of SPEC.md 5.3, inside one transaction: session open, discount, price, capacity; then inserts the booking with its snapshot and takes the discount use.
5. The console mailer prints the confirmation. The response is 201 with `Location` and `ETag`.
6. A repeated request with the same key returns the same booking. A full session returns `E_SESSION_FULL` with alternatives; a stale price returns `E_PRICE_CHANGED` with the new breakdown.

## 8. Build and run

| What | How |
|---|---|
| Real build | `ng build` with the `real` configuration, served by Django with WhiteNoise and a view for `index.html` that adds the CSP nonce |
| Demo build | `ng build` with the `demo` configuration, public routes prerendered, base href `/studio-booking/`, uploaded by `pages.yml` |
| Local run | `scripts/run-local.sh` (also `down` and `reset`): virtual environment, pinned requirements, generated secrets in `.local/`, migrate, seed, serve on one origin |
| Tests | pytest-django (backend), Vitest (frontend), `node --test` (scripts), Playwright with axe in GitHub Actions only (SPEC.md section 7) |

## 9. What is not here

No customer accounts, no payment, no real e-mail, no live exchange rates, no third-party script, font or CDN, no hosted backend, no PWA. These are recorded decisions (SPEC.md section 2, D-18, D-20, D-30).
