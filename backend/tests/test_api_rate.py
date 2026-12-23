"""F-RATE-01 and F-RATE-02: scoped throttles, the 429 shape and the check order (features/resilience.feature, T-RATE-001..006).

The numbers are those of SPEC.md 5.4, written here as plain test data. No setting is changed to reach them: the tests send as many
requests as the scope allows and one more, with a frozen clock for the window.
"""
import json
from pathlib import Path

import pytest
from rest_framework import throttling

CONTRACTS = Path(__file__).resolve().parents[2] / "contracts"
REF = "KC-AAAAAAAA"
JSON = {"content_type": "application/json"}

# scope: (limit per minute, a function that sends one request of that scope)
SCOPES = {
    "catalog_read": (60, lambda api, **h: api.get("/api/v1/classes/", headers=h)),
    "quote": (30, lambda api, **h: api.post("/api/v1/quotes/", data="{}", headers=h, **JSON)),
    "discount_apply": (10, lambda api, **h: api.post("/api/v1/discounts/apply/", data="{}", headers=h, **JSON)),
    "booking_create": (10, lambda api, **h: api.post("/api/v1/bookings/", data="{}", headers=h, **JSON)),
    "booking_lookup": (10, lambda api, **h: api.get(f"/api/v1/bookings/{REF}/", headers=h)),
    "booking_change": (10, lambda api, **h: api.patch(f"/api/v1/bookings/{REF}/", data="{}", headers=h, **JSON)),
}


@pytest.fixture
def tick(monkeypatch):
    """A frozen clock for the throttle window: tick.now is the time in seconds, tick.move(n) moves it on."""

    class Clock:
        now = 1_000_000.0

        def move(self, seconds):
            self.now += seconds

    clock = Clock()
    monkeypatch.setattr(throttling.SimpleRateThrottle, "timer", lambda self: clock.now)
    return clock


def fill(api, scope, **headers):
    limit, send = SCOPES[scope]
    for _ in range(limit):
        assert send(api, **headers).status_code != 429
    return send


@pytest.mark.parametrize("scope", sorted(SCOPES))
def test_T_RATE_001_each_scope_trips_at_exactly_its_number(db, api, tick, scope):
    send = fill(api, scope)
    response = send(api)
    assert response.status_code == 429
    assert response.json()["code"] == "E_RATE_LIMIT"


def test_T_RATE_001_health_has_no_scope_and_is_never_throttled(db, api, tick):
    assert all(api.get("/api/v1/health/").status_code == 200 for _ in range(100))


@pytest.mark.parametrize("scope", sorted(SCOPES))
def test_T_RATE_002_the_counter_resets_after_the_window(db, api, tick, scope):
    send = fill(api, scope)
    assert send(api).status_code == 429
    tick.move(30)
    assert send(api).status_code == 429
    tick.move(31)
    assert send(api).status_code != 429


@pytest.mark.parametrize("scope", sorted(SCOPES))
def test_T_RATE_003_a_forged_forwarding_header_does_not_help(db, api, tick, scope):
    send = fill(api, scope, **{"X-Forwarded-For": "10.0.0.1"})
    for n in range(2, 6):
        response = send(api, **{"X-Forwarded-For": f"10.0.0.{n}", "X-Real-IP": f"10.1.0.{n}", "Forwarded": f"for=10.2.0.{n}"})
        assert response.status_code == 429


def test_T_RATE_003_another_client_address_has_its_own_counter(db, tick):
    from tests.conftest import https_client

    first = https_client(raise_request_exception=False, REMOTE_ADDR="198.51.100.1")
    second = https_client(raise_request_exception=False, REMOTE_ADDR="198.51.100.2")
    send = fill(first, "booking_create")
    assert send(first).status_code == 429
    assert send(second).status_code != 429


def test_T_RATE_004_scopes_are_independent(db, api, tick):
    send = fill(api, "booking_create")
    assert send(api).status_code == 429
    assert api.get("/api/v1/classes/").status_code == 200
    assert SCOPES["quote"][1](api).status_code != 429
    assert api.get("/api/v1/health/").status_code == 200


def test_T_RATE_004_lookup_and_change_of_one_booking_are_separate_scopes(db, api, tick):
    send_lookup = fill(api, "booking_lookup")
    assert send_lookup(api).status_code == 429
    assert SCOPES["booking_change"][1](api).status_code != 429
    send_change = fill(api, "booking_change")
    assert send_change(api).status_code == 429


def test_T_RATE_005_the_429_shape(db, api, tick):
    send = fill(api, "booking_create")
    tick.move(15)
    response = send(api)
    contract = json.loads((CONTRACTS / "errors.rate-limit.response.json").read_text())
    assert response.status_code == contract["status"] == 429
    assert response["Content-Type"].startswith("application/problem+json")
    retry_after = response["Retry-After"]
    assert retry_after.isdigit() and int(retry_after) > 0
    body = response.json()
    assert set(body) == set(contract["body"])
    assert body["code"] == "E_RATE_LIMIT" and body["status"] == 429 and body["type"] == "/problems/rate-limit"
    assert body["detail"] == contract["body"]["detail"] and body["title"] == contract["body"]["title"]
    assert body["retry_after"] == int(retry_after)
    assert body["retry_after"] == 45  # 60 s window, 15 s gone


def test_T_RATE_005_a_booking_429_is_not_cached(db, api, tick):
    send = fill(api, "booking_lookup")
    assert send(api)["Cache-Control"] == "no-store"


def test_T_RATE_006_the_throttle_comes_before_validation(db, api, tick):
    fill(api, "booking_create")
    for kwargs in [
        {"data": "{", "content_type": "application/json"},
        {"data": "{}", "content_type": "text/plain"},
        {"data": json.dumps({"x": "y" * 20000}), "content_type": "application/json"},
        {"data": json.dumps({"session": "bad"}), "content_type": "application/json"},
    ]:
        response = api.post("/api/v1/bookings/", **kwargs)
        assert response.status_code == 429 and response.json()["code"] == "E_RATE_LIMIT"


def test_T_RATE_006_route_and_method_come_before_the_throttle(db, api, tick):
    fill(api, "catalog_read")
    assert api.get("/api/v1/nope/").status_code == 404
    response = api.delete("/api/v1/classes/")
    assert response.status_code == 405 and response.json()["code"] == "E_METHOD_NOT_ALLOWED"
    assert api.post("/api/v1/classes/", data="{}", **JSON).status_code == 405
    assert api.get("/api/v1/classes/").status_code == 429
