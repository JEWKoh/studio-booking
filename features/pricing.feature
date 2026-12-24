@area-pricing
Feature: Pricing, discounts and currency

  # F-PRICE-01: Price change history written by the admin save (Part 4, batch 4.2)

  @F-PRICE-01 @part4
  Scenario: A price change is recorded
    Given the class "wheel-throwing-basics" at 85.00
    When a staff user saves it with price 90.00
    Then one history row holds the user, the time, "85.00" and "90.00"

  @F-PRICE-01 @part4
  Scenario: No history when the price is unchanged
    Given a class saved with the same price
    When the admin saves it
    Then no history row is added

  @F-PRICE-01 @part4
  Scenario: History is read-only
    Given the class change page
    When the history section is read
    Then it has no editable field

  @F-PRICE-01 @part4
  Scenario: Existing bookings keep their price
    Given a booking with total 170.00
    When the class price is changed to 90.00
    Then the booking total is still 170.00

  # F-PRICE-02: Quote endpoint with server breakdown and timestamp (Part 4, batch 4.2)

  @F-PRICE-02 @part4
  Scenario: A quote for two people
    Given the class "wheel-throwing-basics" at 85.00
    When the client posts a quote for 2 participants
    Then subtotal is "170.00", discount "0.00", total "170.00" and currency "SGD"

  @F-PRICE-02 @part4
  Scenario: The quote has a timestamp
    Given a quote
    When the response is read
    Then quoted_at is an ISO 8601 UTC instant

  @F-PRICE-02 @part4
  Scenario: Participants are validated
    Given participants 5
    When the quote is requested
    Then the status is 400 and the code is "E_VALIDATION" naming "participants"

  @F-PRICE-02 @part4
  Scenario: A quote writes nothing
    Given a database snapshot
    When a quote is requested
    Then the snapshot is unchanged

  # F-PRICE-03: Decimal arithmetic and the rounding rule (Part 4, batch 4.2)

  @F-PRICE-03 @part4
  Scenario: Half rounds up
    Given a discount that is exactly 2.745 before rounding
    When it is rounded to the minor unit
    Then it is 2.75

  @F-PRICE-03 @part4
  Scenario: The order of steps is fixed
    Given a subtotal, a percentage discount and a conversion rate
    When the quote is calculated
    Then the discount is rounded before the total and the conversion is rounded last

  @F-PRICE-03 @part4
  Scenario: JPY has no decimals
    Given a converted amount of 1234.5 JPY
    When it is rounded
    Then it is 1235

  @F-PRICE-03 @part4
  Scenario: Float is not used
    Given the price code
    When the PRICE check script scans it
    Then it finds no float

  # F-PRICE-04: DiscountCode model and discount rules (Part 4, batch 4.2)

  @F-PRICE-04 @part4
  Scenario: Codes are stored upper case
    Given a code entered as "sample10"
    When it is saved
    Then it is stored as "SAMPLE10"

  @F-PRICE-04 @part4
  Scenario: A percentage discount
    Given SAMPLE10 and a subtotal of 170.00
    When the quote is calculated
    Then the discount is "17.00" and the total is "153.00"

  @F-PRICE-04 @part4
  Scenario: A fixed discount is capped
    Given a fixed code of 500.00 and a subtotal of 85.00
    When the quote is calculated
    Then the discount is "85.00" and the total is "0.00"

  @F-PRICE-04 @part4
  Scenario: The group code needs 3 participants
    Given SAMPLEGROUP and 2 participants
    When the quote is calculated
    Then the code is not applicable

  @F-PRICE-04 @part4
  Scenario: An expired code is not applicable
    Given a code whose valid until date has passed
    When the quote is calculated
    Then the code is not applicable

  @F-PRICE-04 @part4
  Scenario: A duplicate code is refused
    Given the code "SAMPLE10" exists
    When "sample10" is created again
    Then the database refuses it

  # F-PRICE-05: Apply code with one uniform E_DISCOUNT_INVALID (Part 4, batch 4.2)

  @F-PRICE-05 @part4
  Scenario: A valid code
    Given SAMPLE10
    When the client applies "  sample10 " for 2 participants of "wheel-throwing-basics"
    Then the status is 200 and the discount is "17.00"

  @F-PRICE-05 @part4
  Scenario: Every failure looks the same
    Given an unknown code, an expired code and a used-up code
    When each is applied
    Then the three answers have the same status, code and message

  @F-PRICE-05 @part4
  Scenario: A hostile code is refused the same way
    Given the code "<script>alert(1)</script>"
    When it is applied
    Then the answer is 400 "E_DISCOUNT_INVALID" and does not echo the code

  @F-PRICE-05 @part4
  Scenario: A long code is refused the same way
    Given a code of 500 characters
    When it is applied
    Then the answer is 400 "E_DISCOUNT_INVALID"

  # F-PRICE-06: ExchangeRate table and rates endpoint (sample, display only; the API keeps its label, the UI does not print it, F-UX-08) (Part 4, batch 4.2)

  @F-PRICE-06 @part4
  Scenario: Rates are listed with dates
    Given the seeded sample rates
    When the client requests "/api/v1/exchange-rates/"
    Then each rate has currency, rate, as_of and is_sample true

  @F-PRICE-06 @part4
  Scenario: Seed rates are labelled
    Given the seeded rates
    When the response is read
    Then the label says SAMPLE RATES

  @F-PRICE-06 @part4
  Scenario: Only supported currencies
    Given the table
    When the rates are listed
    Then the currencies are SGD, USD, EUR, GBP and JPY only

  # F-PRICE-07: Stale quote answers E_PRICE_CHANGED with the new breakdown (Part 4, batch 4.2)

  @F-PRICE-07 @part4
  Scenario: A matching total proceeds
    Given a quote of "170.00"
    When the client sends shown_total "170.00"
    Then the status is 200

  @F-PRICE-07 @part4
  Scenario: A changed price is reported
    Given the class price changed from 85.00 to 90.00 after the review
    When the client sends shown_total "170.00" for 2 participants
    Then the status is 409, the code is "E_PRICE_CHANGED" and quote.total is "180.00"

  @F-PRICE-07 @part4
  Scenario: An expired code is reported
    Given a code that expired after the review
    When the client sends the old shown_total
    Then the status is 409 and the code is "E_PRICE_CHANGED"

  @F-PRICE-07 @part4
  Scenario: The race between review and submit
    Given a quote reviewed at 85.00 and an admin price change to 90.00
    When the booking is submitted with the old total
    Then no booking is created

  # F-PRICE-08: Currency selector, Intl formatting, minor units, estimate wording (Part 4, batch 4.3)

  @F-PRICE-08 @part4
  Scenario: Converted estimate with rate and date
    Given the display currency "USD" and a total of 170.00 SGD
    When the price area renders
    Then it shows the estimate, the rate, its as-of date and the word "estimate"

  @F-PRICE-08 @part4
  Scenario: JPY has no decimals
    Given the display currency "JPY"
    When an amount is formatted
    Then it has no decimal digits

  @F-PRICE-08 @part4
  Scenario: The choice is saved
    Given the visitor picks "EUR"
    When localStorage is read
    Then kc.currency is "EUR"

  @F-PRICE-08 @part4
  Scenario: A tampered value is ignored
    Given kc.currency is "XXX"
    When the app starts
    Then the currency is SGD

  @F-PRICE-08 @part4
  Scenario: Conversion is not used for stored values
    Given a total shown in USD
    When the booking is built
    Then the amount sent to the API is the SGD total

  # F-PRICE-09: "Have a code?" field and breakdown table (Part 4, batch 4.3)

  @F-PRICE-09 @part4
  Scenario: The breakdown is a table
    Given the price area
    When it is read
    Then it is a table with column or row headers for each line

  @F-PRICE-09 @part4
  Scenario: Apply a code
    Given the "Have a code?" section is open
    When the visitor enters "SAMPLE10" and activates "Apply"
    Then the discount row shows "-17.00" and the live region announces the new total

  @F-PRICE-09 @part4
  Scenario: Remove a code
    Given a code is applied
    When the visitor activates "Remove code"
    Then the discount row is "0.00" and the live region announces it

  @F-PRICE-09 @part4
  Scenario: Invalid code message
    Given an unknown code
    When the visitor applies it
    Then one message "This code can not be used" is shown linked to the field

  @F-PRICE-09 @part4
  Scenario: The section is collapsible with a keyboard
    Given the "Have a code?" button
    When it is activated with Enter
    Then the field appears and aria-expanded is "true"

  # NF-PRICE-01: No float in money code (check script) (Part 4, batch 4.2)

  @NF-PRICE-01 @part4
  Scenario: A float in money code fails
    Given a Python file in the pricing module with "float(price)"
    When the money check runs
    Then it exits with a non-zero code

  @NF-PRICE-01 @part4
  Scenario: Decimal code passes
    Given a pricing file that uses only Decimal
    When the money check runs
    Then it exits with code 0

  # NF-PRICE-02: Converted amounts never feed a stored value (Part 4, batch 4.2)

  @NF-PRICE-02 @part4
  Scenario: Round trip changes nothing
    Given a total of 170.00 SGD converted to USD and back
    When a booking is created
    Then the stored total is "170.00" and no stored value comes from the converted amount

  @NF-PRICE-02 @part4
  Scenario: The snapshot holds the converted amount only as shown
    Given a display currency was shown
    When the booking is created
    Then converted_total is stored separately and total stays in SGD

  # NF-PRICE-03: Snapshot unchanged after class price change or code deletion (Part 5, batch 5.2)

  @NF-PRICE-03 @part5
  Scenario: Price change leaves the snapshot
    Given a booking with total "153.00"
    When the class price changes and the booking is read
    Then the total is "153.00" and the snapshot fields are unchanged

  @NF-PRICE-03 @part5
  Scenario: Deleting a code leaves the snapshot
    Given a booking made with SAMPLE10
    When the code is deleted
    Then the booking still shows discount code "SAMPLE10" and discount "17.00"

  @NF-PRICE-03 @part5
  Scenario: The manage view shows the snapshot
    Given a changed class price
    When the booking is read by reference
    Then the price in the response is the frozen price
