# Part 4: Pricing, discounts and currency, design

Format: FRAMEWORK.md section 2.3. This design refers to SPEC.md for contracts (endpoints 5.2, error codes and check order 5.3, throttle scopes 5.4, input rules 5.5, money 5.6, time and studio facts 5.7, headers 5.9, storage 5.10, routes 5.11, state ownership 6). It never redefines one. Decisions are in DECISIONS.md.

## 1. Purpose and boundaries

Builds the price history written by the admin save, the quote endpoint, the Decimal and rounding rules, DiscountCode with an atomic use count, ExchangeRate with the rates endpoint, E_PRICE_CHANGED and E_DISCOUNT_INVALID, and the price breakdown table, the "Have a code?" field and the currency selector.

- Owns: PriceHistory, DiscountCode, ExchangeRate models and admin, quote and apply-code services, rates endpoint, price components, CurrencyService.
- Never does: take a payment, call a rate service, create a booking (Part 5). The client never calculates a price on its own.
- When the backend is unreachable (SPEC.md 4.5): the price area shows an error with Retry and no figure. The demo build computes the quote in `DemoBookingApi` with the same rules.
- Booking creation does not exist before Part 5. Where a requirement or T row below speaks of a booking being created or submitted (T-PRICE-032, T-PRICE-046, T-PRICE-047), this Part tests the shared quote and rounding code and the Booking snapshot columns that already exist (`converted_total`, `rate`, `total`); the create path itself is tested in batch 5.2 (D-54).

## 2. Endpoints

| Method | Path | Caller roles | Request schema | Response schema | Errors | F-IDs |
|---|---|---|---|---|---|---|
| POST | /api/v1/quotes/ | visitor (anonymous) | quotes.ok.request, quotes.discount.request | quotes.ok.response, quotes.price-changed.response | E_VALIDATION, E_NOT_FOUND, E_DISCOUNT_INVALID, E_PRICE_CHANGED | F-PRICE-02, F-PRICE-07 |
| POST | /api/v1/discounts/apply/ | visitor (anonymous) | discounts.apply-ok.request | discounts.apply-ok.response, discounts.apply-invalid.response | E_VALIDATION, E_NOT_FOUND, E_DISCOUNT_INVALID | F-PRICE-05 |
| GET | /api/v1/exchange-rates/ | visitor (anonymous) | none | exchange-rates.list.response | none | F-PRICE-06 |

A quote is a POST because it takes a body; it has no side effect (D-13).

## 3. Errors

| Code | HTTP | When | Safe message |
|---|---|---|---|
| E_VALIDATION | 400 | a field breaks a rule of SPEC.md 5.5 | Some details need fixing. |
| E_NOT_FOUND | 404 | unknown route, slug, session or booking (wrong e-mail looks the same) | We could not find that. |
| E_DISCOUNT_INVALID | 400 | a code can not be used (one answer for every reason) | This code can not be used. |
| E_PRICE_CHANGED | 409 | shown_total differs; new quote in the body | The price changed. Please check the new price. |
| E_INTERNAL | 500 | unexpected error | Something went wrong on our side. Nothing was booked. |

## 4. Trust boundaries

- Anonymous callers. The code, class and participants are validated by SPEC.md 5.5 before any lookup.
- Staff edit prices, codes and rates only in the admin; every price change writes a history row from the admin save.
- The client sends shown_total as what it was shown; the server compares and never trusts it as a price.
- All unusable codes give one answer so codes cannot be guessed one by one.

## 5. Data

- New tables: PriceHistory, DiscountCode, ExchangeRate (docs/DATA-MODEL.md). Money is DecimalField with 2 places; amounts in JSON are strings (SPEC.md 5.6).
- Rates are sample data labelled SAMPLE RATES with an as-of date; the demo reads contracts/rates.sample.json (created in K-4.2.5; it holds the same rates as the seed command).
- Migration 0003 adds the three tables and the `Booking.discount` foreign key (null, SET_NULL) that docs/DATA-MODEL.md 2.3 lists and the Part 1 model lacks.
- The throttle scopes `quote` and `discount_apply` of SPEC.md 5.4 are declared in Part 7 (batch 7.2); this Part builds no throttle.

## 6. F table

Every requirement of this Part (F- and NF-IDs). Requirement text is in requirements.md.

| F-ID | Requirement | Scenario file | Part |
|---|---|---|---|
| F-PRICE-01 | Price change history written by the admin save | features/pricing.feature | 4 |
| F-PRICE-02 | Quote endpoint with server breakdown and timestamp | features/pricing.feature | 4 |
| F-PRICE-03 | Decimal arithmetic and the rounding rule | features/pricing.feature | 4 |
| F-PRICE-04 | DiscountCode model and discount rules | features/pricing.feature | 4 |
| F-PRICE-05 | Apply code with one uniform E_DISCOUNT_INVALID | features/pricing.feature | 4 |
| F-PRICE-06 | ExchangeRate table and rates endpoint (sample, display only) | features/pricing.feature | 4 |
| F-PRICE-07 | Stale quote answers E_PRICE_CHANGED with the new breakdown | features/pricing.feature | 4 |
| F-PRICE-08 | Currency selector, Intl formatting, minor units, estimate wording | features/pricing.feature | 4 |
| F-PRICE-09 | "Have a code?" field and breakdown table | features/pricing.feature | 4 |
| NF-PRICE-01 | No float in money code (check script) | features/pricing.feature | 4 |
| NF-PRICE-02 | Converted amounts never feed a stored value | features/pricing.feature | 4 |

## 7. T table

Each T-ID covers exactly one F-ID or NF-ID. A test name carries its T-ID (FRAMEWORK.md 1.1). Levels: unit, API, component, e2e. "unit" for a script means a node --test test; "e2e" tests run in GitHub Actions only.

| T-ID | F-ID | Level | Description |
|---|---|---|---|
| T-PRICE-001 | F-PRICE-01 | API | A price change is recorded |
| T-PRICE-002 | F-PRICE-01 | API | No history when the price is unchanged |
| T-PRICE-003 | F-PRICE-01 | API | History is read-only |
| T-PRICE-004 | F-PRICE-01 | API | Existing bookings keep their price |
| T-PRICE-005 | F-PRICE-02 | API | A quote for two people |
| T-PRICE-006 | F-PRICE-02 | API | The quote has a timestamp |
| T-PRICE-007 | F-PRICE-02 | API | Participants are validated |
| T-PRICE-008 | F-PRICE-02 | API | A quote writes nothing |
| T-PRICE-009 | F-PRICE-02 | unit | Contract: HttpBookingApi and DemoBookingApi both pass the examples of contracts/ for this requirement |
| T-PRICE-010 | F-PRICE-03 | API | Half rounds up |
| T-PRICE-011 | F-PRICE-03 | API | The order of steps is fixed |
| T-PRICE-012 | F-PRICE-03 | API | JPY has no decimals |
| T-PRICE-013 | F-PRICE-03 | API | Float is not used |
| T-PRICE-014 | F-PRICE-04 | API | Codes are stored upper case |
| T-PRICE-015 | F-PRICE-04 | API | A percentage discount |
| T-PRICE-016 | F-PRICE-04 | API | A fixed discount is capped |
| T-PRICE-017 | F-PRICE-04 | API | The group code needs 3 participants |
| T-PRICE-018 | F-PRICE-04 | API | An expired code is not applicable |
| T-PRICE-019 | F-PRICE-04 | API | A duplicate code is refused |
| T-PRICE-020 | F-PRICE-05 | API | A valid code |
| T-PRICE-021 | F-PRICE-05 | API | Every failure looks the same |
| T-PRICE-022 | F-PRICE-05 | API | A hostile code is refused the same way |
| T-PRICE-023 | F-PRICE-05 | API | A long code is refused the same way |
| T-PRICE-024 | F-PRICE-05 | unit | Contract: HttpBookingApi and DemoBookingApi both pass the examples of contracts/ for this requirement |
| T-PRICE-025 | F-PRICE-06 | API | Rates are listed with dates |
| T-PRICE-026 | F-PRICE-06 | API | Seed rates are labelled |
| T-PRICE-027 | F-PRICE-06 | API | Only supported currencies |
| T-PRICE-028 | F-PRICE-06 | unit | Contract: HttpBookingApi and DemoBookingApi both pass the examples of contracts/ for this requirement |
| T-PRICE-029 | F-PRICE-07 | API | A matching total proceeds |
| T-PRICE-030 | F-PRICE-07 | API | A changed price is reported |
| T-PRICE-031 | F-PRICE-07 | API | An expired code is reported |
| T-PRICE-032 | F-PRICE-07 | API | The race between review and submit |
| T-PRICE-033 | F-PRICE-07 | unit | Contract: HttpBookingApi and DemoBookingApi both pass the examples of contracts/ for this requirement |
| T-PRICE-034 | F-PRICE-08 | component | Converted estimate with rate and date |
| T-PRICE-035 | F-PRICE-08 | component | JPY has no decimals |
| T-PRICE-036 | F-PRICE-08 | component | The choice is saved |
| T-PRICE-037 | F-PRICE-08 | component | A tampered value is ignored |
| T-PRICE-038 | F-PRICE-08 | component | Conversion is not used for stored values |
| T-PRICE-039 | F-PRICE-09 | component | The breakdown is a table |
| T-PRICE-040 | F-PRICE-09 | component | Apply a code |
| T-PRICE-041 | F-PRICE-09 | component | Remove a code |
| T-PRICE-042 | F-PRICE-09 | component | Invalid code message |
| T-PRICE-043 | F-PRICE-09 | component | The section is collapsible with a keyboard |
| T-PRICE-044 | NF-PRICE-01 | unit | A float in money code fails |
| T-PRICE-045 | NF-PRICE-01 | unit | Decimal code passes |
| T-PRICE-046 | NF-PRICE-02 | API | Round trip changes nothing |
| T-PRICE-047 | NF-PRICE-02 | API | The snapshot holds the converted amount only as shown |
