"""Money rules of SPEC.md 5.6, written once (F-PRICE-03, NF-PRICE-01).

Everything here is Decimal. Rounding is ROUND_HALF_UP to the minor unit of the currency, once at the end of each step.
Python's own default for quantize is ROUND_HALF_EVEN, so the mode is always passed. No float exists in this file.
"""
from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal

STUDIO_CURRENCY = "SGD"
# Minor units of the display currencies (JPY has none).
MINOR_UNITS = {"SGD": 2, "USD": 2, "EUR": 2, "GBP": 2, "JPY": 0}
CURRENCIES = tuple(MINOR_UNITS)
ZERO = Decimal("0.00")
RATE_PLACES = Decimal("0.0001")


def round_money(value, currency):
    """Round to the minor unit of the currency, half up."""
    return value.quantize(Decimal(1).scaleb(-MINOR_UNITS[currency]), rounding=ROUND_HALF_UP)


def money_text(value, currency):
    """The JSON text of an amount: exactly the digits of the currency's minor unit ("85.00", "1235")."""
    return format(round_money(value, currency), "f")


def rate_text(rate):
    return format(rate.quantize(RATE_PLACES, rounding=ROUND_HALF_UP), "f")


def discount_for(kind, value, subtotal):
    """Step 2: a percentage of the subtotal, rounded once, or a fixed amount capped at the subtotal."""
    if kind == "percentage":
        return round_money(subtotal * value / 100, STUDIO_CURRENCY)
    return min(round_money(value, STUDIO_CURRENCY), subtotal)


@dataclass(frozen=True)
class Breakdown:
    unit_price: Decimal
    participants: int
    subtotal: Decimal
    discount_amount: Decimal
    total: Decimal


def breakdown(unit_price, participants, code=None):
    """Steps 1 to 3 in SGD: subtotal, discount, total (never below 0.00). `code` is anything with kind and value."""
    unit = round_money(unit_price, STUDIO_CURRENCY)
    subtotal = round_money(unit * participants, STUDIO_CURRENCY)
    discount = discount_for(code.kind, code.value, subtotal) if code is not None else ZERO
    total = max(round_money(subtotal - discount, STUDIO_CURRENCY), ZERO)
    return Breakdown(unit, participants, subtotal, discount, total)


def convert(total, rate, currency):
    """Step 4, for display only: the SGD total times the rate, rounded to the minor unit of the display currency.

    The result is never used to calculate or store a price, a discount or a total (NF-PRICE-02).
    """
    return round_money(total * rate, currency)
