"""F-CAT-01, F-CAT-02, F-API-01: the Django API answers the examples of contracts/ (T-CAT-010, T-CAT-015, T-API-008 backend side)."""
import json
from pathlib import Path

import pytest

CONTRACTS = Path(__file__).resolve().parents[2] / "contracts"
ENDPOINT_EXAMPLES = [
    "classes.list", "classes.list-empty", "classes.list-ordered", "classes.list-truncated", "classes.list-invalid",
    "classes.detail", "classes.detail-not-found", "health.ok", "sessions.list", "sessions.list-invalid", "sessions.list-invalid-year",
]
VOLATILE = {"id", "starts_at", "seats_left", "capacity", "sold_out", "quoted_at"}  # session facts depend on the seed anchor, quoted_at on the clock


def read(name):
    return json.loads((CONTRACTS / name).read_text(encoding="utf-8"))


def same_shape(expected, actual, path="$"):
    """Same keys and JSON types everywhere; session facts are compared by type only; every other value is equal."""
    if isinstance(expected, dict):
        assert isinstance(actual, dict) and set(expected) == set(actual), f"{path}: {sorted(expected)} != {sorted(actual)}"
        for key in expected:
            if key in VOLATILE:
                assert type(expected[key]) is type(actual[key]), f"{path}.{key}"
            else:
                same_shape(expected[key], actual[key], f"{path}.{key}")
    elif isinstance(expected, list):
        assert isinstance(actual, list), path
        if expected:
            assert actual, path
            same_shape(expected[0], actual[0], f"{path}[0]")
    elif expected is None:
        assert actual is None or isinstance(actual, dict), path
    else:
        assert expected == actual, f"{path}: {expected!r} != {actual!r}"


@pytest.mark.parametrize("name", ENDPOINT_EXAMPLES)
def test_T_CAT_010_the_api_answers_the_example(seeded, api, name):
    request, response = read(f"{name}.request.json"), read(f"{name}.response.json")
    actual = api.get(request["path"], request.get("query", {}))
    assert actual.status_code == response["status"]
    assert actual["Content-Type"].startswith(response["headers"]["Content-Type"])
    same_shape(response["body"], actual.json())


def test_T_CAT_015_the_class_example_has_the_seeded_texts(seeded, api):
    expected = read("classes.detail.response.json")["body"]
    actual = api.get("/api/v1/classes/wheel-throwing-basics/").json()
    assert {k: v for k, v in actual.items() if k != "sessions"} == {k: v for k, v in expected.items() if k != "sessions"}


@pytest.mark.parametrize("name", ["errors.method-not-allowed", "errors.unsupported-media-type", "errors.malformed-json", "errors.payload-too-large"])
def test_T_API_008_error_examples_have_the_problem_shape(name):
    body = read(f"{name}.response.json")["body"]
    assert set(body) == {"type", "title", "status", "detail", "code"}


def post_example(api, name):
    request, response = read(f"{name}.request.json"), read(f"{name}.response.json")
    actual = api.post(request["path"], data=json.dumps(request["body"]), content_type="application/json")
    assert actual.status_code == response["status"]
    assert actual["Content-Type"].startswith(response["headers"]["Content-Type"])
    same_shape(response["body"], actual.json())
    return actual


@pytest.mark.parametrize("name", ["quotes.ok", "quotes.discount", "quotes.invalid"])
def test_T_PRICE_005_the_api_answers_the_quote_examples(seeded, api, name):
    post_example(api, name)


def test_T_PRICE_005_the_quote_without_a_code_has_the_example_amounts(seeded, api):
    expected = read("quotes.discount.response.json")["body"]
    request = read("quotes.discount.request.json")["body"]
    actual = api.post("/api/v1/quotes/", data=json.dumps(request), content_type="application/json").json()
    assert {k: v for k, v in actual.items() if k != "quoted_at"} == {k: v for k, v in expected.items() if k != "quoted_at"}


@pytest.mark.parametrize("name", ["discounts.apply-ok", "discounts.apply-invalid"])
def test_T_PRICE_020_the_api_answers_the_apply_examples(seeded, api, name):
    post_example(api, name)


def test_T_PRICE_025_the_api_answers_the_rates_example(seeded, api):
    request, response = read("exchange-rates.list.request.json"), read("exchange-rates.list.response.json")
    actual = api.get(request["path"])
    assert actual.status_code == response["status"]
    assert actual.json() == response["body"]


def test_T_PRICE_030_the_api_answers_the_price_changed_example(seeded, api):
    from booking.models import ClassType

    ClassType.objects.filter(slug="wheel-throwing-basics").update(price_per_person="90.00")
    actual = post_example(api, "quotes.price-changed")
    assert actual.json()["quote"]["total"] == read("quotes.price-changed.response.json")["body"]["quote"]["total"]
