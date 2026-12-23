"""F-PRICE-02, 03, 05, 06, 07 and NF-PRICE-01, 02: the quote, apply and rates endpoints (features/pricing.feature, T-PRICE-005..033, 046)."""
import ast
import json
import re
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

import pytest

QUOTES = "/api/v1/quotes/"
APPLY = "/api/v1/discounts/apply/"
RATES = "/api/v1/exchange-rates/"
WHEEL = "wheel-throwing-basics"
OPEN = {"valid_from": datetime(2026, 1, 1, tzinfo=timezone.utc), "valid_until": datetime(2099, 12, 31, tzinfo=timezone.utc)}
ISO_UTC = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")
INVALID_CODE_BODY = {
    "type": "/problems/discount-invalid", "title": "Code can not be used", "status": 400, "detail": "This code can not be used.", "code": "E_DISCOUNT_INVALID",
}


def post(api, path, body, **extra):
    return api.post(path, data=json.dumps(body), content_type="application/json", **extra)


def quote(api, **fields):
    return post(api, QUOTES, {"class": WHEEL, "participants": 2, **fields})


def make_code(**overrides):
    from booking.models import DiscountCode

    values = {"code": "TESTCODE", "kind": "percentage", "value": Decimal("10.00"), "max_total_uses": 10, **OPEN}
    values.update(overrides)
    return DiscountCode.objects.create(**values)


def set_price(class_type, price):
    class_type.price_per_person = Decimal(price)
    class_type.save()


@pytest.fixture
def wheel(seeded):
    from booking.models import ClassType

    return ClassType.objects.get(slug=WHEEL)


def snapshot():
    from django.apps import apps

    return {model.__name__: list(model.objects.order_by("pk").values()) for model in apps.get_app_config("booking").get_models()}


# F-PRICE-02: the quote

def test_T_PRICE_005_a_quote_for_two_people(wheel, api):
    response = quote(api)
    body = response.json()
    assert response.status_code == 200 and response["Content-Type"].startswith("application/json")
    assert (body["unit_price"], body["participants"], body["subtotal"], body["discount_amount"], body["total"], body["currency"]) == ("85.00", 2, "170.00", "0.00", "170.00", "SGD")
    assert (body["class"], body["class_title"], body["discount_code"], body["display"]) == (WHEEL, "Wheel throwing basics", None, None)
    assert set(body) == {"class", "class_title", "unit_price", "currency", "participants", "subtotal", "discount_code", "discount_amount", "total", "quoted_at", "display"}


def test_T_PRICE_006_the_quote_has_a_timestamp(wheel, api, now):
    body = quote(api).json()
    assert ISO_UTC.fullmatch(body["quoted_at"])
    assert body["quoted_at"] == "2027-01-04T02:00:00Z"


@pytest.mark.parametrize("participants", [0, 5, "2", 2.5, True, None, -1])
def test_T_PRICE_007_participants_are_validated(wheel, api, participants):
    response = quote(api, participants=participants)
    body = response.json()
    assert response.status_code == 400 and response["Content-Type"].startswith("application/problem+json")
    assert body["code"] == "E_VALIDATION" and body["errors"][0]["field"] == "participants"


@pytest.mark.parametrize(
    "fields, field",
    [
        ({"class": "Not A Slug"}, "class"),
        ({"class": 7}, "class"),
        ({"shown_total": "170"}, "shown_total"),
        ({"shown_total": "170.5"}, "shown_total"),
        ({"shown_total": 170.0}, "shown_total"),
        ({"shown_total": "1234567.00"}, "shown_total"),
        ({"shown_total": "-1.00"}, "shown_total"),
        ({"shown_total": "１７０.00"}, "shown_total"),
        ({"display_currency": "XXX"}, "display_currency"),
        ({"display_currency": "usd"}, "display_currency"),
        ({"display_currency": 5}, "display_currency"),
        ({"surprise": 1}, "surprise"),
    ],
)
def test_T_PRICE_007_other_fields_are_validated(wheel, api, fields, field):
    response = quote(api, **fields)
    assert response.status_code == 400
    assert response.json()["code"] == "E_VALIDATION"
    assert [e["field"] for e in response.json()["errors"]] == [field]


def test_T_PRICE_007_a_missing_class_or_participants_is_named(wheel, api):
    response = post(api, QUOTES, {})
    assert response.status_code == 400
    assert sorted(e["field"] for e in response.json()["errors"]) == ["class", "participants"]


def test_T_PRICE_007_an_unknown_class_is_not_found(wheel, api):
    response = quote(api, **{"class": "no-such-class"})
    assert response.status_code == 404 and response.json()["code"] == "E_NOT_FOUND"


def test_T_PRICE_007_body_and_method_rules_of_the_api_hold(wheel, api):
    assert api.get(QUOTES).status_code == 405
    assert api.get(QUOTES)["Allow"] == "POST"
    assert api.post(QUOTES, data="class=x", content_type="text/plain").status_code == 415
    assert api.post(QUOTES, data="{", content_type="application/json").status_code == 400
    assert api.post(QUOTES, data="[]", content_type="application/json").json()["code"] == "E_MALFORMED_JSON"
    assert api.post(QUOTES, data=" " * 16385, content_type="application/json").status_code == 413


def test_T_PRICE_008_a_quote_writes_nothing(wheel, api):
    make_code(code="WRITEKEEP")
    before = snapshot()
    assert quote(api, discount_code="writekeep", display_currency="USD", shown_total="153.00").status_code == 200
    assert post(api, APPLY, {"class": WHEEL, "participants": 2, "code": "writekeep"}).status_code == 200
    assert api.get(RATES).status_code == 200
    assert quote(api, participants=9).status_code == 400
    assert snapshot() == before


# F-PRICE-03: Decimal arithmetic and the rounding rule

def test_T_PRICE_010_half_rounds_up(make_class, seeded, api):
    make_class(slug="half-class", title="Half class", price_per_person=Decimal("27.45"))
    body = post(api, QUOTES, {"class": "half-class", "participants": 1, "discount_code": "SAMPLE10"}).json()
    assert body["discount_amount"] == "2.75"  # 27.45 x 10 / 100 = 2.745; HALF_EVEN would give 2.74


def test_T_PRICE_010_the_rounding_functions_use_half_up():
    from booking.pricing import round_money

    assert round_money(Decimal("2.745"), "SGD") == Decimal("2.75")
    assert round_money(Decimal("2.735"), "SGD") == Decimal("2.74")
    assert round_money(Decimal("0.005"), "USD") == Decimal("0.01")
    assert round_money(Decimal("-2.745"), "SGD") == Decimal("-2.75")


def test_T_PRICE_011_the_order_of_steps_is_fixed(make_class, seeded, api):
    make_class(slug="order-class", title="Order class", price_per_person=Decimal("27.45"))
    body = post(api, QUOTES, {"class": "order-class", "participants": 1, "discount_code": "SAMPLE10", "display_currency": "USD"}).json()
    # The discount is rounded first (2.75), so the total is 24.70, not round(27.45 - 2.745) = 24.71.
    assert (body["subtotal"], body["discount_amount"], body["total"]) == ("27.45", "2.75", "24.70")
    # The conversion is last: 24.70 x 0.7400 = 18.278.
    assert body["display"]["converted_total"] == "18.28"


def test_T_PRICE_011_a_group_discount_rounds_once_at_the_end_of_its_step(wheel, api):
    body = quote(api, participants=3, discount_code="SAMPLEGROUP").json()
    assert (body["subtotal"], body["discount_amount"], body["total"]) == ("255.00", "38.25", "216.75")  # 255.00 x 15 / 100 = 38.25 exactly
    body = quote(api, participants=3, discount_code="SAMPLEGROUP", display_currency="USD").json()
    assert body["display"]["converted_total"] == "160.40"  # 216.75 x 0.7400 = 160.395


def test_T_PRICE_012_jpy_has_no_decimals(make_class, seeded, api):
    from booking.pricing import MINOR_UNITS, round_money

    assert MINOR_UNITS == {"SGD": 2, "USD": 2, "EUR": 2, "GBP": 2, "JPY": 0}
    assert round_money(Decimal("1234.5"), "JPY") == Decimal("1235")
    assert str(round_money(Decimal("1234.5"), "JPY")) == "1235"
    make_class(slug="yen-class", title="Yen class", price_per_person=Decimal("11.25"))
    body = post(api, QUOTES, {"class": "yen-class", "participants": 1, "display_currency": "JPY"}).json()
    assert body["display"]["converted_total"] == "1238"  # 11.25 x 110.0000 = 1237.5
    assert body["display"]["rate"] == "110.0000"
    assert body["total"] == "11.25"


def test_T_PRICE_013_float_is_not_used_in_the_money_code():
    source_dir = Path(__file__).resolve().parents[1] / "booking"
    for name in ["pricing.py", "quote.py", "models.py", "serializers.py"]:
        tree = ast.parse((source_dir / name).read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            assert not (isinstance(node, ast.Name) and node.id in {"float", "FloatField"}), f"{name}:{node.lineno}"
            assert not (isinstance(node, ast.Attribute) and node.attr == "FloatField"), f"{name}:{node.lineno}"
            assert not (isinstance(node, ast.Constant) and isinstance(node.value, float)), f"{name}:{node.lineno}"


# F-PRICE-04: discount rules

def test_T_PRICE_015_a_percentage_discount(wheel, api):
    body = quote(api, discount_code="SAMPLE10").json()
    assert (body["subtotal"], body["discount_code"], body["discount_amount"], body["total"]) == ("170.00", "SAMPLE10", "17.00", "153.00")


def test_T_PRICE_016_a_fixed_discount_is_capped_at_the_subtotal(wheel, api):
    make_code(code="BIG500", kind="fixed", value=Decimal("500.00"))
    body = quote(api, participants=1, discount_code="BIG500").json()
    assert (body["subtotal"], body["discount_amount"], body["total"]) == ("85.00", "85.00", "0.00")
    assert quote(api, discount_code="SAMPLE5OFF").json()["total"] == "165.00"


def test_T_PRICE_017_the_group_code_needs_three_participants(wheel, api):
    for participants in (1, 2):
        response = quote(api, participants=participants, discount_code="SAMPLEGROUP")
        assert response.status_code == 400 and response.json()["code"] == "E_DISCOUNT_INVALID"
    assert quote(api, participants=3, discount_code="SAMPLEGROUP").json()["total"] == "216.75"


def test_T_PRICE_018_a_code_outside_its_dates_is_not_applicable(wheel, api):
    make_code(code="OLDONE", valid_from=datetime(2025, 1, 1, tzinfo=timezone.utc), valid_until=datetime(2026, 12, 31, tzinfo=timezone.utc))
    make_code(code="FUTURE", valid_from=datetime(2027, 6, 1, tzinfo=timezone.utc), valid_until=datetime(2027, 7, 1, tzinfo=timezone.utc))
    for text in ("OLDONE", "FUTURE"):
        assert quote(api, discount_code=text).json()["code"] == "E_DISCOUNT_INVALID"


def test_T_PRICE_018_inactive_used_up_and_other_class_codes_are_not_applicable(wheel, make_class, api):
    other = make_class(slug="other-class", title="Other class")
    make_code(code="OFF", active=False)
    make_code(code="USEDUP", max_total_uses=2, used_count=2)
    make_code(code="ONLYOTHER", class_type=other)
    make_code(code="LASTONE", max_total_uses=2, used_count=1)
    for text in ("OFF", "USEDUP", "ONLYOTHER"):
        assert quote(api, discount_code=text).json()["code"] == "E_DISCOUNT_INVALID", text
    assert quote(api, discount_code="LASTONE").status_code == 200
    assert post(api, QUOTES, {"class": "other-class", "participants": 1, "discount_code": "ONLYOTHER"}).status_code == 200


def test_T_PRICE_018_a_code_works_on_its_first_and_last_instant(wheel, api, now):
    make_code(code="FIRST", valid_from=now, valid_until=now + timedelta(days=1))
    make_code(code="LAST", valid_from=now - timedelta(days=1), valid_until=now)
    assert quote(api, discount_code="FIRST").status_code == 200
    assert quote(api, discount_code="LAST").status_code == 200


# F-PRICE-05: apply a code

def test_T_PRICE_020_a_valid_code(wheel, api):
    response = post(api, APPLY, {"class": WHEEL, "participants": 2, "code": "  sample10 "})
    body = response.json()
    assert response.status_code == 200
    assert (body["discount_code"], body["discount_amount"], body["total"], body["display"]) == ("SAMPLE10", "17.00", "153.00", None)
    assert set(body) == set(quote(api).json())


def test_T_PRICE_020_apply_does_not_use_up_the_code(wheel, api):
    from booking.models import DiscountCode

    post(api, APPLY, {"class": WHEEL, "participants": 2, "code": "SAMPLE10"})
    assert DiscountCode.objects.get(code="SAMPLE10").used_count == 0


def test_T_PRICE_020_apply_checks_its_fields(wheel, api):
    assert post(api, APPLY, {"class": WHEEL, "participants": 7, "code": "SAMPLE10"}).json()["errors"][0]["field"] == "participants"
    assert post(api, APPLY, {"class": WHEEL, "participants": 2}).json()["errors"][0]["field"] == "code"
    assert post(api, APPLY, {"class": WHEEL, "participants": 2, "code": "SAMPLE10", "shown_total": "1.00"}).json()["errors"][0]["field"] == "shown_total"
    assert post(api, APPLY, {"class": "nothing", "participants": 2, "code": "SAMPLE10"}).status_code == 404
    assert api.get(APPLY).status_code == 405


def test_T_PRICE_021_every_failure_looks_the_same(wheel, api):
    make_code(code="EXPIRED", valid_from=datetime(2025, 1, 1, tzinfo=timezone.utc), valid_until=datetime(2026, 12, 31, tzinfo=timezone.utc))
    make_code(code="USEDUP", max_total_uses=1, used_count=1)
    answers = []
    for text in ("NOSUCHCODE", "EXPIRED", "USEDUP", "SAMPLEGROUP", "bad code!", "", "   ", 12345, ["SAMPLE10"], {"a": 1}):
        response = post(api, APPLY, {"class": WHEEL, "participants": 2, "code": text})
        answers.append((response.status_code, response["Content-Type"], response.content))
        assert response.status_code == 400
        assert response.json() == INVALID_CODE_BODY
    assert len(set(answers)) == 1
    quoted = quote(api, discount_code="NOSUCHCODE")
    assert (quoted.status_code, quoted.json()) == (400, INVALID_CODE_BODY)


def test_T_PRICE_022_a_hostile_code_is_refused_the_same_way(wheel, api):
    hostile = "<script>alert(1)</script>"
    response = post(api, APPLY, {"class": WHEEL, "participants": 2, "code": hostile})
    assert response.status_code == 400 and response.json() == INVALID_CODE_BODY
    assert "script" not in response.content.decode() and "alert" not in response.content.decode()


CORPUS = json.loads((Path(__file__).resolve().parents[2] / "contracts" / "hostile-inputs.json").read_text(encoding="utf-8"))["entries"]


@pytest.mark.parametrize("entry", CORPUS, ids=lambda e: e["id"])
def test_T_PRICE_022_the_hostile_corpus_is_refused_the_same_way(wheel, api, entry):
    value = entry["generate"]["repeat"] * entry["generate"]["times"] if "generate" in entry else entry["value"]
    response = post(api, APPLY, {"class": WHEEL, "participants": 2, "code": value})
    if len(json.dumps({"class": WHEEL, "participants": 2, "code": value}).encode()) > 16384:
        # Check order of SPEC.md 5.3: the size (step 4) is checked before the fields and the code.
        assert response.status_code == 413 and response.json()["code"] == "E_PAYLOAD_TOO_LARGE"
    else:
        assert response.status_code == 400 and response.json() == INVALID_CODE_BODY


def test_T_PRICE_023_a_long_code_is_refused_the_same_way(wheel, api):
    for length in (33, 500, 10000):
        response = post(api, APPLY, {"class": WHEEL, "participants": 2, "code": "A" * length})
        assert response.status_code == 400 and response.json() == INVALID_CODE_BODY
    make_code(code="A" * 32)
    assert post(api, APPLY, {"class": WHEEL, "participants": 2, "code": "a" * 32}).status_code == 200


# F-PRICE-06: the rates

def test_T_PRICE_025_rates_are_listed_with_dates(seeded, api):
    response = api.get(RATES)
    body = response.json()
    assert response.status_code == 200 and response["Content-Type"].startswith("application/json")
    assert body["base"] == "SGD"
    assert [r["currency"] for r in body["results"]] == ["SGD", "USD", "EUR", "GBP", "JPY"]
    for rate in body["results"]:
        assert set(rate) == {"currency", "rate", "as_of", "is_sample"}
        assert rate["is_sample"] is True and rate["as_of"] == "2027-01-01"
        assert re.fullmatch(r"\d+\.\d{4}", rate["rate"])
    assert {r["currency"]: r["rate"] for r in body["results"]} == {"SGD": "1.0000", "USD": "0.7400", "EUR": "0.6800", "GBP": "0.5800", "JPY": "110.0000"}


def test_T_PRICE_025_only_the_latest_rate_of_a_currency_is_listed(seeded, api):
    from booking.models import ExchangeRate

    ExchangeRate.objects.create(currency="USD", rate=Decimal("0.7500"), as_of=date(2027, 2, 1), is_sample=False)
    usd = [r for r in api.get(RATES).json()["results"] if r["currency"] == "USD"]
    assert usd == [{"currency": "USD", "rate": "0.7500", "as_of": "2027-02-01", "is_sample": False}]
    assert quote(api, display_currency="USD").json()["display"]["rate"] == "0.7500"


def test_T_PRICE_026_seed_rates_are_labelled(seeded, api):
    body = api.get(RATES).json()
    assert body["label"] == "SAMPLE RATES: not real, for display only; the studio charges SGD"


def test_T_PRICE_026_real_rates_are_still_called_estimates(db, api):
    from booking.models import ExchangeRate

    ExchangeRate.objects.create(currency="USD", rate=Decimal("0.7400"), as_of=date(2027, 1, 1), is_sample=False)
    label = api.get(RATES).json()["label"]
    assert "SAMPLE" not in label and "estimate" in label.lower() and "SGD" in label


def test_T_PRICE_027_only_supported_currencies_are_listed(seeded, api):
    assert {r["currency"] for r in api.get(RATES).json()["results"]} == {"SGD", "USD", "EUR", "GBP", "JPY"}
    assert api.get(RATES, {"x": "1"}).status_code == 200  # the endpoint has no parameters; they are not read
    assert api.post(RATES, data="{}", content_type="application/json").status_code == 405


def test_T_PRICE_027_a_quote_in_every_display_currency(wheel, api):
    for currency, converted in {"SGD": "170.00", "USD": "125.80", "EUR": "115.60", "GBP": "98.60", "JPY": "18700"}.items():
        display = quote(api, display_currency=currency).json()["display"]
        assert (display["currency"], display["converted_total"], display["is_sample"], display["estimate"], display["rate_as_of"]) == (currency, converted, True, True, "2027-01-01")


def test_T_PRICE_027_a_currency_without_a_rate_gives_no_estimate(wheel, api):
    from booking.models import ExchangeRate

    ExchangeRate.objects.filter(currency="EUR").delete()
    response = quote(api, display_currency="EUR")
    assert response.status_code == 200 and response.json()["display"] is None


# F-PRICE-07: a stale total

def test_T_PRICE_029_a_matching_total_proceeds(wheel, api):
    response = quote(api, shown_total="170.00")
    assert response.status_code == 200 and response.json()["total"] == "170.00"
    assert quote(api, shown_total="153.00", discount_code="SAMPLE10").status_code == 200
    assert quote(api, shown_total="0170.00").status_code == 200  # the same number


def test_T_PRICE_030_a_changed_price_is_reported(wheel, api):
    set_price(wheel, "90.00")
    response = quote(api, shown_total="170.00")
    body = response.json()
    assert response.status_code == 409 and response["Content-Type"].startswith("application/problem+json")
    assert (body["code"], body["detail"], body["title"]) == ("E_PRICE_CHANGED", "The price changed. Please check the new price.", "Price changed")
    assert body["quote"]["total"] == "180.00" and body["quote"]["unit_price"] == "90.00" and body["quote"]["display"] is None
    assert set(body["quote"]) == set(quote(api).json())
    assert set(body) == {"type", "title", "status", "detail", "code", "quote"}


def test_T_PRICE_030_the_new_breakdown_keeps_the_display_currency(wheel, api):
    set_price(wheel, "90.00")
    body = quote(api, shown_total="170.00", display_currency="USD").json()
    assert body["quote"]["display"]["converted_total"] == "133.20"


def test_T_PRICE_031_an_expired_code_is_reported(wheel, api):
    from booking.models import DiscountCode

    assert quote(api, shown_total="153.00", discount_code="SAMPLE10").status_code == 200
    DiscountCode.objects.filter(code="SAMPLE10").update(valid_until=datetime(2026, 12, 31, tzinfo=timezone.utc))
    # Check order of SPEC.md 5.3: the code (step 8) comes before the total (step 9).
    with_code = quote(api, shown_total="153.00", discount_code="SAMPLE10")
    assert (with_code.status_code, with_code.json()) == (400, INVALID_CODE_BODY)
    without_code = quote(api, shown_total="153.00")
    assert without_code.status_code == 409 and without_code.json()["code"] == "E_PRICE_CHANGED"
    assert without_code.json()["quote"]["total"] == "170.00"


def test_T_PRICE_032_the_race_between_review_and_submit(wheel, api):
    from booking.models import Booking

    bookings_before = Booking.objects.count()
    reviewed = quote(api, shown_total="170.00")
    assert reviewed.status_code == 200
    set_price(wheel, "90.00")  # an admin saves a new price after the review
    submitted = quote(api, shown_total=reviewed.json()["total"])
    assert submitted.status_code == 409 and submitted.json()["code"] == "E_PRICE_CHANGED"
    assert Booking.objects.count() == bookings_before
    again = quote(api, shown_total=submitted.json()["quote"]["total"])
    assert again.status_code == 200 and again.json()["total"] == "180.00"


# NF-PRICE-02: a converted amount never feeds a value

def test_T_PRICE_046_the_display_currency_changes_no_amount(wheel, api):
    plain = quote(api, discount_code="SAMPLE10").json()
    for currency in ("SGD", "USD", "EUR", "GBP", "JPY"):
        shown = quote(api, discount_code="SAMPLE10", display_currency=currency).json()
        for field in ("unit_price", "subtotal", "discount_amount", "total", "currency"):
            assert shown[field] == plain[field], (currency, field)
    # A total converted and sent back as shown_total is not the SGD total: the server compares in SGD only.
    usd = quote(api, display_currency="USD").json()["display"]["converted_total"]
    assert quote(api, shown_total=usd).status_code == 409


def test_T_PRICE_046_a_round_trip_through_a_rate_does_not_change_the_stored_price(wheel, api):
    from booking.models import ClassType

    quote(api, display_currency="USD")
    quote(api, display_currency="JPY", discount_code="SAMPLE10")
    assert ClassType.objects.get(slug=WHEEL).price_per_person == Decimal("85.00")


# Contracts: the Django API answers the examples (the shape of the answer is the one of contracts/)

def test_T_PRICE_006_money_is_a_string_with_the_digits_of_its_currency(wheel, api):
    body = quote(api, display_currency="JPY").json()
    for field in ("unit_price", "subtotal", "discount_amount", "total"):
        assert isinstance(body[field], str) and re.fullmatch(r"\d+\.\d{2}", body[field])
    assert isinstance(body["display"]["rate"], str) and isinstance(body["display"]["converted_total"], str)
    assert "." not in body["display"]["converted_total"]
