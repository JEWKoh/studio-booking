"""The quote: request rules of SPEC.md 5.5, the discount rules and the server breakdown (F-PRICE-02, 04, 05, 07).

A quote reads the database and writes nothing. Check order of SPEC.md 5.3 for quotes and discounts/apply:
fields (E_VALIDATION), class (E_NOT_FOUND), discount (E_DISCOUNT_INVALID), shown_total (E_PRICE_CHANGED).
"""
import re
from dataclasses import dataclass
from datetime import timezone
from decimal import Decimal

from .errors import ApiError
from .models import SLUG_VALIDATOR, ClassType, DiscountCode, ExchangeRate
from .pricing import CURRENCIES, STUDIO_CURRENCY, breakdown, convert, money_text, rate_text
from .validation import ValidationFailure, clean_participants, fail, problem, refuse_unknown_fields

QUOTE_FIELDS = ("class", "participants", "discount_code", "display_currency", "shown_total")
APPLY_FIELDS = ("class", "participants", "code")
CODE_PATTERN = re.compile(r"^[A-Z0-9_-]{1,32}$", re.ASCII)
SHOWN_TOTAL = re.compile(r"^\d{1,6}\.\d{2}$", re.ASCII)  # exactly 2 decimals, at most 8 digits in total
CODE_INPUT_CAP = 64  # a longer text is refused before it is looked at; the pattern allows 32
SAMPLE_LABEL = "SAMPLE RATES: not real, for display only; the studio charges SGD"
ESTIMATE_LABEL = "Estimates for display only; the studio charges SGD"
ABSENT = object()


@dataclass
class QuoteRequest:
    class_slug: str
    participants: int
    code: object = ABSENT  # the raw JSON value of the code; anything unusable is E_DISCOUNT_INVALID later
    display_currency: str | None = None
    shown_total: Decimal | None = None


def parse_request(body, allowed):
    """Step 6: unknown fields, then every field of the request. All problems are listed."""
    refuse_unknown_fields(body, allowed=allowed)
    errors = []
    result = QuoteRequest("", 1)

    def check(name, convert_value):
        try:
            return convert_value(body[name])
        except ValidationFailure as failure:
            errors.extend(failure.errors)
            return None

    def required(name, convert_value):
        if name not in body:
            errors.append(problem(name, "required", "This is required."))
            return None
        return check(name, convert_value)

    def slug(value):
        if not isinstance(value, str) or len(value) > 60 or not SLUG_VALIDATOR.regex.fullmatch(value):
            fail("class", "invalid_slug", "Use a class slug such as wheel-throwing-basics.")
        return value

    def currency(value):
        if value not in CURRENCIES or not isinstance(value, str):
            fail("display_currency", "invalid_choice", "Choose SGD, USD, EUR, GBP or JPY.")
        return value

    def shown(value):
        if not isinstance(value, str) or not SHOWN_TOTAL.fullmatch(value):
            fail("shown_total", "invalid_amount", "Use an amount like 170.00.")
        return Decimal(value)

    result.class_slug = required("class", slug) or ""
    result.participants = required("participants", clean_participants) or 1
    if "code" in allowed:
        if "code" not in body:
            errors.append(problem("code", "required", "This is required."))
        else:
            result.code = body["code"]
    elif "discount_code" in body and body["discount_code"] is not None:
        result.code = body["discount_code"]
    if "display_currency" in allowed and body.get("display_currency") is not None:
        result.display_currency = check("display_currency", currency)
    if "shown_total" in allowed and body.get("shown_total") is not None:
        result.shown_total = check("shown_total", shown)
    if errors:
        raise ValidationFailure(errors)
    return result


def normalise_code(raw):
    """The code text of SPEC.md 5.5: trimmed, upper-cased, pattern and length. None when it can not be a code."""
    if not isinstance(raw, str) or len(raw) > CODE_INPUT_CAP or not raw.isascii():
        return None
    text = raw.strip().upper()
    return text if CODE_PATTERN.fullmatch(text) else None


def usable_code(raw, class_type, participants, now):
    """Step 8. The one DiscountCode that applies, or E_DISCOUNT_INVALID for every reason alike (F-PRICE-05)."""
    text = normalise_code(raw)
    code = DiscountCode.objects.filter(code=text).first() if text else None
    if (
        code is None
        or not code.active
        or not code.valid_from <= now <= code.valid_until
        or code.used_count >= code.max_total_uses
        or (code.class_type_id is not None and code.class_type_id != class_type.pk)
        or (code.min_participants is not None and participants < code.min_participants)
    ):
        raise ApiError("E_DISCOUNT_INVALID")
    return code


def latest_rates():
    """The newest row of each supported currency, in the order of CURRENCIES."""
    newest = {}
    for row in ExchangeRate.objects.order_by("currency", "-as_of"):
        newest.setdefault(row.currency, row)
    return [newest[c] for c in CURRENCIES if c in newest]


def rates_answer():
    rows = latest_rates()
    label = SAMPLE_LABEL if any(r.is_sample for r in rows) else ESTIMATE_LABEL
    results = [{"currency": r.currency, "rate": rate_text(r.rate), "as_of": r.as_of.isoformat(), "is_sample": r.is_sample} for r in rows]
    return {"label": label, "base": STUDIO_CURRENCY, "results": results}


def display_for(total, currency):
    """The converted estimate of a total (display only), or None when the table has no rate for the currency."""
    if currency is None:
        return None
    rate = next((r for r in latest_rates() if r.currency == currency), None)
    if rate is None:
        return None
    return {
        "currency": currency,
        "rate": rate_text(rate.rate),
        "rate_as_of": rate.as_of.isoformat(),
        "converted_total": money_text(convert(total, rate.rate, currency), currency),
        "is_sample": rate.is_sample,
        "estimate": True,
    }


def build_quote(class_type, participants, code, display_currency, now):
    figures = breakdown(class_type.price_per_person, participants, code)
    return {
        "class": class_type.slug,
        "class_title": class_type.title,
        "unit_price": money_text(figures.unit_price, STUDIO_CURRENCY),
        "currency": STUDIO_CURRENCY,
        "participants": participants,
        "subtotal": money_text(figures.subtotal, STUDIO_CURRENCY),
        "discount_code": code.code if code else None,
        "discount_amount": money_text(figures.discount_amount, STUDIO_CURRENCY),
        "total": money_text(figures.total, STUDIO_CURRENCY),
        "quoted_at": now.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "display": display_for(figures.total, display_currency),
    }


def make_quote(request, now):
    """Steps 7 to 9 for a validated request. Raises ApiError for a missing class, a bad code or a stale total."""
    class_type = ClassType.objects.filter(slug=request.class_slug).first()
    if class_type is None:
        raise ApiError("E_NOT_FOUND")
    code = usable_code(request.code, class_type, request.participants, now) if request.code is not ABSENT else None
    quote = build_quote(class_type, request.participants, code, request.display_currency, now)
    if request.shown_total is not None and request.shown_total != Decimal(quote["total"]):
        raise ApiError("E_PRICE_CHANGED", extras={"quote": quote})
    return quote
