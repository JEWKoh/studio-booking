# Part 4: Pricing, discounts and currency, requirements

Format: FRAMEWORK.md section 2.1. One F-ID or NF-ID per requirement, one observable behaviour per line, every line testable, an error code named for every failure path. Contracts, error codes, numbers and rules are defined once in SPEC.md and are referred to here, not repeated. Scenarios are in `features/`, tests in the design.md T table, tasks in tasks.md. This file holds 11 requirements.

Status: draft written in the planning task. The build session of this Part reviews and corrects it once against SPEC.md, FRAMEWORK.md and `contracts/` before writing code; SPEC.md wins any conflict.

### F-PRICE-01: Price change history written by the admin save   (Part 4)

- R1. WHEN staff change the price of a class in the admin and save THE system SHALL write a price history row with who, when, old value and new value.
- R2. WHEN the admin shows a class THE system SHALL show its price history read-only.
- R3. WHEN a price changes THE system SHALL affect only bookings made after the change.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PRICE-02: Quote endpoint with server breakdown and timestamp   (Part 4)

- R1. WHEN a client sends POST /api/v1/quotes/ with class, participants and optional discount_code, display_currency and shown_total THE system SHALL return the server breakdown: unit price, participants, subtotal, discount, total, currency, quoted_at and the converted estimate when a display currency is sent.
- R2. IF a field breaks a rule of SPEC.md 5.5 THEN THE system SHALL answer 400 E_VALIDATION, and IF the class does not exist 404 E_NOT_FOUND.
- R3. WHILE the endpoint is used THE system SHALL change no data.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PRICE-03: Decimal arithmetic and the rounding rule   (Part 4)

- R1. WHEN money is calculated THE system SHALL use Decimal, round with ROUND_HALF_UP to the currency's minor unit once at the end of each step, in the order subtotal, discount, final price, then conversion.
- R2. WHEN a currency has no minor unit (JPY) THE system SHALL round to whole units.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PRICE-04: DiscountCode model and discount rules   (Part 4)

- R1. WHEN a DiscountCode is created THE system SHALL store the code upper case and unique with type, value, valid from and until, maximum total uses, optional class restriction, optional minimum participants, active flag, used count and the sample flag.
- R2. WHEN a code applies THE system SHALL apply one code per booking to the subtotal, cap a fixed discount at the subtotal, never let the total fall below 0.00 and round once.
- R3. WHEN a code is not active, outside its dates, used up, restricted to another class or below its minimum participants THE system SHALL treat it as not applicable.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PRICE-05: Apply code with one uniform E_DISCOUNT_INVALID   (Part 4)

- R1. WHEN a client sends POST /api/v1/discounts/apply/ with a class, participants and a code THE system SHALL return the quote with the discount.
- R2. IF the code is unknown, expired, used up, not applicable or malformed THEN THE system SHALL answer 400 E_DISCOUNT_INVALID with the same message and the same body for every reason.
- R3. WHEN the code is read THE system SHALL trim it, ignore case and cap its length.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PRICE-06: ExchangeRate table and rates endpoint (sample, display only)   (Part 4)

- R1. WHEN staff maintain the ExchangeRate table in the admin THE system SHALL store currency, rate to SGD, as-of date and the sample flag.
- R2. WHEN a client sends GET /api/v1/exchange-rates/ THE system SHALL return the rates with their as-of dates and the sample flag, and the response SHALL say they are estimates.
- R3. WHILE no live rate service exists THE system SHALL make no call to a third party.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PRICE-07: Stale quote answers E_PRICE_CHANGED with the new breakdown   (Part 4)

- R1. IF a client sends shown_total with a quote and it differs from the server's current total THEN THE system SHALL NOT proceed and SHALL answer 409 E_PRICE_CHANGED with the new breakdown in "quote".
- R2. WHEN an admin changes a price or a code expires between review and submit THE system SHALL answer E_PRICE_CHANGED (in Part 4 on the quote endpoint; the booking create path takes the same check in Part 5, SPEC.md 5.3 step 10).
- R3. WHEN shown_total equals the current total THE system SHALL proceed.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PRICE-08: Currency selector, Intl formatting, minor units, estimate wording   (Part 4)

- R1. WHEN the visitor chooses a display currency from SGD, USD, EUR, GBP and JPY THE system SHALL show a converted estimate with the rate and its date and the note that the studio charges SGD and the amount is an estimate.
- R2. WHEN an amount is formatted THE system SHALL use Intl.NumberFormat and the minor units of the currency (JPY none).
- R3. WHEN the choice is made THE system SHALL keep it in kc.currency, and WHEN a stored value is not one of the five codes THE system SHALL ignore it.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-PRICE-09: "Have a code?" field and breakdown table   (Part 4)

- R1. WHEN the price area is shown THE system SHALL show a table with headers for price per person, participants, subtotal, discount and total.
- R2. WHEN the visitor opens "Have a code?" THE system SHALL show a labelled field, an Apply button and, after a code is applied, a Remove button, and SHALL announce the result through the live region.
- R3. IF the code is not valid THEN THE system SHALL show one message that does not say why, with E_DISCOUNT_INVALID mapped to it.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-PRICE-01: No float in money code (check script)   (Part 4)

- R1. WHEN the check runs on the money code THE system SHALL fail on float(), a float literal in a money module, or a float type in a money field.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-PRICE-02: Converted amounts never feed a stored value   (Part 4)

- R1. WHEN an amount is converted THE system SHALL use the converted value for display only and SHALL NOT use it to calculate or store any price, discount or total (the booking that stores `converted_total` as shown is built in Part 5).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.
