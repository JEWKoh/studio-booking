# Pricing, discounts, currency and the frozen booking

Status: built in Part 4 for the quote, the discount codes, the sample rates and the price area (F-PRICE-01 to F-PRICE-09, NF-PRICE-01, NF-PRICE-02); the frozen booking snapshot (section 5, NF-PRICE-03), the discount use count and the booking create path are built in Part 5. The rules are defined once in [SPEC.md](../SPEC.md) section 5.6 (money, discount and conversion) and the error check order in 5.3; this file explains them with examples. Requirements: F-PRICE-01 to F-PRICE-09, NF-PRICE-01 to NF-PRICE-03 (Parts 4 and 5). Decisions: D-30, D-54 to D-57 in [DECISIONS.md](../DECISIONS.md).

No payment is taken anywhere in this project. "Price" means the amount the studio would charge. The review page, the confirmation page and the README say so in plain words.

## 1. Who owns the price

The server. The client never calculates a price and never shows a local figure as a quote. The Pages demo build runs the same rules inside `DemoBookingApi` and passes the same contract tests. The price of a class is a field of `ClassType` that staff edit in the Django admin (F-PRICE-01).

## 2. Admin price changes and history

- A price change affects only bookings made after it. Existing bookings keep the snapshot they were made with.
- Every price change is recorded in `PriceHistory` by the admin save: who, when, old value, new value. Saving a class without changing the price writes nothing. The history is shown read-only in the admin and cannot be edited through the API.

## 3. The quote (F-PRICE-02)

`POST /api/v1/quotes/` returns a breakdown calculated on the server with a `quoted_at` time. The review page asks for a fresh quote when it is shown. A quote changes no data.

Steps and rounding (SPEC.md 5.6), in this order, each rounded once at its end:

| Step | Formula | Example (2 people, class at 85.00 SGD, code SAMPLE10) |
|---|---|---|
| 1 subtotal | unit price x participants | 85.00 x 2 = 170.00 |
| 2 discount | percentage: round(subtotal x value / 100); fixed: min(value, subtotal) | 170.00 x 10 / 100 = 17.00 |
| 3 final total | subtotal - discount, never below 0.00 | 153.00 |
| 4 conversion (display only) | round(total x rate) in the display currency | USD at the sample rate 0.7400: 113.22 |

The rounding rule is `decimal.Decimal` with `ROUND_HALF_UP` to the currency's minor unit. Python's default for `Decimal.quantize` is `ROUND_HALF_EVEN`, so the mode is always passed explicitly and a test proves it: a discount of exactly 2.745 becomes 2.75, not 2.74 (F-PRICE-03). A currency with no minor unit (JPY) rounds to whole units. No `float` exists in money code; a check script fails CI on it (NF-PRICE-01).

More worked examples, all with the seeded sample codes (sample data, not real offers):

| Case | Calculation | Total |
|---|---|---|
| SAMPLE5OFF (fixed 5.00), 2 x 85.00 | 170.00 - 5.00 | 165.00 |
| SAMPLEGROUP (15 percent, at least 3 people), 3 x 85.00 | 255.00 - round(38.25) | 216.75 |
| SAMPLEGROUP with 2 people | code not applicable | E_DISCOUNT_INVALID |
| a fixed code of 500.00 on 1 x 85.00 | discount capped at the subtotal | 0.00 |

## 4. Price shown versus price charged (F-PRICE-07, F-BOOK-03)

The review page shows a quote with its time. On submit the client sends `shown_total`, the amount it was shown. The server recalculates inside the booking transaction:

- If the totals are equal, the booking goes on.
- If they differ (an admin changed the price, or a code expired, between review and submit) the server does NOT book. It answers 409 `E_PRICE_CHANGED` with the new breakdown in `quote`. The visitor sees the change explained and must confirm again.

The check sits before the capacity check in the order of SPEC.md 5.3. A test covers the race where an admin changes the price between review and submit (F-PRICE-07, batch 5.2 for the create path).

## 5. Freeze on submission (F-BOOK-03, NF-PRICE-03)

When a booking is created the server stores a write-once snapshot on the Booking row: class title, unit price, currency, participants, subtotal, discount code, discount amount, final price in SGD, and when a display currency was shown the display currency, the rate, the rate date and the converted amount.

- The API cannot change snapshot fields, the admin shows them read-only, and a guard refuses an update that changes one.
- The confirmation page, the `.ics` file and the manage page show the snapshot, never the live price.
- A test changes the class price and deletes the discount code after a booking and shows the booking unchanged.
- Changing the session of a booking to another time of the SAME class keeps the frozen price (the visitor already agreed to it). Moving to another class is not allowed through change (`E_VALIDATION` on `session`); the visitor cancels and books again.

## 6. Discounts (F-PRICE-04, F-PRICE-05)

`DiscountCode`: code (stored upper case, unique), type (percentage or fixed), value, valid from and until, maximum total uses, optional class restriction, optional minimum participants, active flag, used count, sample flag. Staff manage codes in the admin.

| Rule | Value |
|---|---|
| Stacking | none: one code per booking |
| Applied to | the subtotal |
| Fixed amount | capped at the subtotal |
| Floor | the total is never below 0.00 |
| A code applies when | active, now is inside the dates, used count below the maximum, the class matches when restricted, participants at least the minimum |
| Code text | trimmed, case-insensitive, pattern and length of SPEC.md 5.5; treated as hostile input |
| Failure answer | unknown, expired, used up, not applicable and malformed all give the same 400 `E_DISCOUNT_INVALID` with the same message, so codes cannot be guessed one by one |
| Rate limit | the apply endpoint has its own scope `discount_apply` (SPEC.md 5.4) |

Use count: the booking transaction takes a use with `UPDATE ... WHERE used_count < max_total_uses`, so two parallel bookings cannot both take the last use. A parallel-request test against the real server proves it (F-CONC-02). Cancelling a booking gives its use back; restoring takes it again, and if none is left the restore is refused with `E_DISCOUNT_INVALID` and the visitor books again (D-30). The frozen discount amount is never recalculated. Alternative recorded: never give uses back (simpler, but a cancelled booking would burn a limited code).

## 7. Currency (F-PRICE-06, F-PRICE-08, NF-PRICE-02)

- The studio currency is SGD and is authoritative. Every stored amount is SGD.
- Display currencies: SGD, USD, EUR, GBP, JPY (SPEC.md 5.6). The visitor's choice is kept in `kc.currency` and validated on read; a bad value falls back to SGD.
- Conversion is for display and comparison only. Rates come from the `ExchangeRate` table that staff maintain in the admin; the demo build reads `contracts/rates.sample.json`. There is NO live rate service, because the project uses no third party and no cloud (D-30). The alternative, a public rate API, would add a runtime dependency to a booking page and break both constraints.
- The seed rates are invented sample values, and the API labels them SAMPLE RATES with an as-of date (`is_sample`). The UI does not print that label. It shows the rate and its date and says: "Rates are set by the studio and are for guidance only. The studio charges SGD." (Part 9, D-88 and the no-demo-text rule of D-87).
- Formatting uses `Intl.NumberFormat`; the number of minor units comes from a fixed table (JPY has none) checked in a test against `Intl.NumberFormat` `resolvedOptions().maximumFractionDigits`.
- A converted amount never feeds a stored value or a calculation. The booking stores `converted_total` only as "what was shown". A test converts a total there and back and shows that no stored amount changes.

## 8. UI (F-PRICE-08, F-PRICE-09)

A table with proper headers: price per person, participants, subtotal, discount, total. A collapsible "Have a code?" with a visible label, an Apply button and, after a code is applied, a Remove button. The result of apply and remove is announced in the single polite live region. An unusable code shows one message that does not say why. The currency selector shows the estimate with rate, date and the word "estimate". Look and states: [UIUX.md](../UIUX.md) 4.7.

## 9. Tests that guard these rules

| Rule | Requirement |
|---|---|
| history written by the admin save | F-PRICE-01 |
| quote breakdown and timestamp | F-PRICE-02 |
| Decimal, ROUND_HALF_UP, order of steps, JPY | F-PRICE-03, NF-PRICE-01 |
| discount rules and floor | F-PRICE-04 |
| one answer for every bad code | F-PRICE-05 |
| sample rates only, no third party | F-PRICE-06 |
| E_PRICE_CHANGED including the admin race | F-PRICE-07 |
| snapshot unchanged after price change or code deletion | NF-PRICE-03 |
| converted amount never stored as a price | NF-PRICE-02 |
| last discount use under parallel requests | F-CONC-02 |
