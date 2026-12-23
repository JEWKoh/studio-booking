"""F-BOOK-01 to F-BOOK-05, NF-SEC-13, NF-SEC-16, NF-SEC-21, NF-PRICE-03: POST /api/v1/bookings/ (features/booking.feature, T-BOOK-001..028).

Also the create-path tests handed over from Part 4 (D-54, D-58): T-PRICE-032, T-PRICE-046, T-PRICE-047.
"""
import json
import logging
import re
import unicodedata
import uuid
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path

import pytest
from django.core import mail
from django.db import OperationalError

from conftest import ALPHABET
from booking.studio import STUDIO_ZONE

BOOKINGS = "/api/v1/bookings/"
QUOTES = "/api/v1/quotes/"
WHEEL = "wheel-throwing-basics"
REFERENCE = re.compile(r"^KC-[" + ALPHABET + r"]{8}$")
ISO_UTC = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")
CORPUS = json.loads((Path(__file__).resolve().parents[2] / "contracts" / "hostile-inputs.json").read_text(encoding="utf-8"))["entries"]
BODY_KEYS = {"reference", "status", "version", "name", "email", "participants", "session", "price_snapshot", "created_at", "updated_at"}
SNAPSHOT_KEYS = {
    "class_title", "unit_price", "currency", "participants", "subtotal", "discount_code", "discount_amount", "total",
    "display_currency", "rate", "rate_as_of", "converted_total", "rate_is_sample",
}


def new_key():
    return str(uuid.uuid4())


def payload(session, **fields):
    return {"session": session.pk, "participants": 2, "name": "Mei Tan", "email": "mei.tan@example.com", **fields}


def book(api, body, key=None, **extra):
    headers = {} if key is False else {"Idempotency-Key": key or new_key()}
    return api.post(BOOKINGS, data=json.dumps(body), content_type="application/json", headers=headers, **extra)


def error_fields(response):
    return [e["field"] for e in response.json().get("errors", [])]


def booking_count():
    from booking.models import Booking

    return Booking.objects.count()


def wheel_sessions(now):
    from booking.catalog import upcoming_sessions

    return list(upcoming_sessions(now).filter(class_type__slug=WHEEL).order_by("starts_at", "id"))


@pytest.fixture
def open_session(seeded, now):
    """A wheel session with all 6 seats free (the seeded sold-out and nearly full sessions are the first two)."""
    return next(s for s in wheel_sessions(now) if s.seats_left == 6)


@pytest.fixture
def full_session(seeded, now):
    return next(s for s in wheel_sessions(now) if s.seats_left == 0)


# F-BOOK-01: create a booking

def test_T_BOOK_001_a_booking_is_created(open_session, api):
    before = booking_count()
    response = book(api, payload(open_session, shown_total="170.00"))
    body = response.json()
    assert response.status_code == 201
    assert response["Content-Type"].startswith("application/json")
    assert set(body) == BODY_KEYS
    assert body["status"] == "confirmed" and body["version"] == 1 and body["participants"] == 2
    assert (body["name"], body["email"]) == ("Mei Tan", "mei.tan@example.com")
    assert REFERENCE.fullmatch(body["reference"])
    assert set(body["session"]) == {"id", "starts_at", "class_slug", "class_title"}
    assert body["session"]["id"] == open_session.pk and body["session"]["class_slug"] == WHEEL
    assert ISO_UTC.fullmatch(body["created_at"]) and ISO_UTC.fullmatch(body["updated_at"]) and ISO_UTC.fullmatch(body["session"]["starts_at"])
    assert booking_count() == before + 1


def test_T_BOOK_001_seats_are_taken_by_the_booking(open_session, api, now):
    book(api, payload(open_session, participants=4))
    assert next(s for s in wheel_sessions(now) if s.pk == open_session.pk).seats_left == 2


def test_T_BOOK_001_a_locked_database_answers_E_BUSY_and_creates_nothing(open_session, api, monkeypatch):
    def locked(*args, **kwargs):
        raise OperationalError("database is locked")

    monkeypatch.setattr("booking.bookings.new_reference", locked)
    before = booking_count()
    response = book(api, payload(open_session))
    assert response.status_code == 503 and response.json()["code"] == "E_BUSY" and response["Retry-After"] == "1"
    assert booking_count() == before


def test_T_BOOK_002_location_etag_and_no_store(open_session, api):
    response = book(api, payload(open_session))
    reference = response.json()["reference"]
    assert response["Location"] == f"/api/v1/bookings/{reference}/"
    assert response["ETag"] == '"1"'
    assert response["Cache-Control"] == "no-store"


@pytest.mark.parametrize("value", [0, 5, -1, "2", 2.0, True, None])
def test_T_BOOK_003_participants_outside_1_to_4_are_refused(open_session, api, value):
    before = booking_count()
    response = book(api, payload(open_session, participants=value))
    assert response.status_code == 400 and response.json()["code"] == "E_VALIDATION"
    assert "participants" in error_fields(response)
    assert response["Content-Type"].startswith("application/problem+json")
    assert booking_count() == before


def test_T_BOOK_003_every_failing_field_is_listed_and_unknown_fields_are_refused(open_session, api):
    response = book(api, payload(open_session, participants=5, email="not-an-email", name=""))
    assert response.status_code == 400
    assert set(error_fields(response)) == {"participants", "email", "name"}
    response = book(api, payload(open_session, total="1.00"))
    assert response.status_code == 400 and error_fields(response) == ["total"]
    response = book(api, {k: v for k, v in payload(open_session).items() if k != "email"})
    assert response.status_code == 400 and error_fields(response) == ["email"]


@pytest.mark.parametrize("session_value", [0, -3, "7", 1.5, True, None])
def test_T_BOOK_003_the_session_must_be_an_integer_of_at_least_1(open_session, api, session_value):
    body = payload(open_session)
    body["session"] = session_value
    response = book(api, body)
    assert response.status_code == 400 and "session" in error_fields(response)


@pytest.mark.parametrize("email", ["a@b", "a b@example.com", "@example.com", "a@", "a@@example.com", "a" * 250 + "@example.com"])
def test_T_BOOK_003_the_email_rules_of_5_5(open_session, api, email):
    response = book(api, payload(open_session, email=email))
    assert response.status_code == 400 and error_fields(response) == ["email"]


def test_T_BOOK_004_a_missing_idempotency_key_is_refused(open_session, api):
    before = booking_count()
    response = book(api, payload(open_session), key=False)
    assert response.status_code == 400 and response.json()["code"] == "E_VALIDATION"
    assert "Idempotency-Key" in error_fields(response)
    assert booking_count() == before


def test_T_BOOK_005_an_unknown_session(seeded, api):
    from booking.models import Session

    for session_id in (999999, 10**30):
        response = api.post(
            BOOKINGS, data=json.dumps({"session": session_id, "participants": 2, "name": "Mei Tan", "email": "mei@example.com"}),
            content_type="application/json", headers={"Idempotency-Key": new_key()},
        )
        assert response.status_code == 404 and response.json()["code"] == "E_NOT_FOUND"
    assert not Session.objects.filter(pk=999999).exists()


def test_T_BOOK_006_a_session_in_the_past(seeded, api, now, make_session):
    from booking.models import ClassType

    before = booking_count()
    wheel = ClassType.objects.get(slug=WHEEL)
    past = make_session(wheel, starts_at=now - timedelta(hours=1))
    at_start = make_session(wheel, starts_at=now)
    for session in (past, at_start):
        response = book(api, payload(session))
        assert response.status_code == 409 and response.json()["code"] == "E_SESSION_CLOSED"
    assert booking_count() == before


def test_T_BOOK_007_references_are_unique(open_session, api, make_session):
    from django.core.cache import cache

    from booking.models import Booking

    big = make_session(open_session.class_type, starts_at=open_session.starts_at + timedelta(days=60), capacity=1000)
    for _ in range(500):
        cache.clear()  # 500 bookings are far over the booking_create scope; this test is about references, not the window (SPEC.md 5.4 is unchanged)
        assert book(api, payload(big, participants=1)).status_code == 201
    references = list(Booking.objects.filter(session=big).values_list("reference", flat=True))
    assert len(references) == 500 and len(set(references)) == 500
    assert all(REFERENCE.fullmatch(r) for r in references)


def test_T_BOOK_007_a_colliding_reference_is_made_again(open_session, api, make_booking, monkeypatch):
    taken = make_booking(open_session).reference
    candidates = iter([taken, taken, "KC-ZZZZZZZZ"])
    monkeypatch.setattr("booking.bookings.draw_reference", lambda: next(candidates))
    assert book(api, payload(open_session)).json()["reference"] == "KC-ZZZZZZZZ"


def test_T_BOOK_007_the_reference_comes_from_a_cryptographic_source():
    import inspect

    from booking import bookings

    source = inspect.getsource(bookings.draw_reference)
    assert "secrets." in source and "random." not in source


# F-BOOK-02: idempotent create

def test_T_BOOK_009_a_retry_returns_the_same_booking(open_session, api):
    key = new_key()
    first = book(api, payload(open_session, shown_total="170.00"), key=key)
    second = book(api, payload(open_session, shown_total="170.00"), key=key)
    assert first.status_code == 201 and "Idempotency-Replayed" not in first
    assert second.status_code == 200 and second["Idempotency-Replayed"] == "true"
    assert second.json() == first.json()
    assert second["ETag"] == '"1"' and second["Cache-Control"] == "no-store"


def test_T_BOOK_009_the_same_body_in_another_key_order_is_the_same_request(open_session, api):
    key = new_key()
    first = book(api, payload(open_session), key=key)
    reordered = dict(reversed(list(payload(open_session).items())))
    second = book(api, reordered, key=key)
    assert second.status_code == 200 and second.json()["reference"] == first.json()["reference"]


def test_T_BOOK_009_a_retry_is_answered_before_the_session_is_checked(open_session, api, now):
    from booking.models import Booking

    key = new_key()
    first = book(api, payload(open_session), key=key)
    Booking.objects.update(status="confirmed")
    type(open_session).objects.filter(pk=open_session.pk).update(starts_at=now - timedelta(hours=2))
    second = book(api, payload(open_session), key=key)
    assert second.status_code == 200 and second.json()["reference"] == first.json()["reference"]


def test_T_BOOK_010_a_retry_creates_no_second_booking(open_session, api, now):
    from booking.models import Booking

    key = new_key()
    for _ in range(3):
        book(api, payload(open_session), key=key)
    assert Booking.objects.filter(idempotency_key=key).count() == 1
    assert next(s for s in wheel_sessions(now) if s.pk == open_session.pk).seats_left == 4
    assert len(mail.outbox) == 1


def test_T_BOOK_011_a_different_body_with_the_same_key(open_session, api):
    key = new_key()
    book(api, payload(open_session), key=key)
    before = booking_count()
    for changed in (payload(open_session, participants=3), payload(open_session, name="Other Name"), payload(open_session, shown_total="170.00")):
        response = book(api, changed, key=key)
        assert response.status_code == 409 and response.json()["code"] == "E_IDEMPOTENCY_CONFLICT"
        assert response["Content-Type"].startswith("application/problem+json")
    assert booking_count() == before


@pytest.mark.parametrize("key", ["not-a-uuid", "", "3F2B8C1E-5A47-4D9E-8B21-6C0D9A7E4F10", "3f2b8c1e5a474d9e8b216c0d9a7e4f10", "6ba7b810-9dad-11d1-80b4-00c04fd430c8", " " + str(uuid.uuid4())])
def test_T_BOOK_012_a_malformed_key_is_refused(open_session, api, key):
    response = book(api, payload(open_session), key=key or " ")
    assert response.status_code == 400 and response.json()["code"] == "E_VALIDATION"
    assert "Idempotency-Key" in error_fields(response)


# F-BOOK-03: write-once snapshot and price check

def test_T_BOOK_014_the_snapshot_is_stored(open_session, api):
    from booking.models import Booking

    response = book(api, payload(open_session, discount_code="sample10 ", shown_total="153.00", display_currency="USD"))
    assert response.status_code == 201
    shot = response.json()["price_snapshot"]
    assert set(shot) == SNAPSHOT_KEYS
    assert (shot["class_title"], shot["unit_price"], shot["currency"], shot["participants"]) == ("Wheel throwing basics", "85.00", "SGD", 2)
    assert (shot["subtotal"], shot["discount_code"], shot["discount_amount"], shot["total"]) == ("170.00", "SAMPLE10", "17.00", "153.00")
    assert (shot["display_currency"], shot["rate"], shot["rate_as_of"], shot["converted_total"], shot["rate_is_sample"]) == ("USD", "0.7400", "2027-01-01", "113.22", True)
    row = Booking.objects.get(reference=response.json()["reference"])
    assert (row.unit_price, row.subtotal, row.discount_amount, row.total, row.class_title) == (
        Decimal("85.00"), Decimal("170.00"), Decimal("17.00"), Decimal("153.00"), "Wheel throwing basics",
    )
    assert row.discount.code == "SAMPLE10" and row.rate == Decimal("0.7400") and row.converted_total == Decimal("113.22")


def test_T_BOOK_014_without_a_code_or_currency_the_optional_fields_are_empty(open_session, api):
    shot = book(api, payload(open_session)).json()["price_snapshot"]
    assert shot["discount_code"] is None and shot["discount_amount"] == "0.00" and shot["total"] == "170.00"
    assert (shot["display_currency"], shot["rate"], shot["rate_as_of"], shot["converted_total"], shot["rate_is_sample"]) == (None, None, None, None, None)


def test_T_BOOK_014_a_currency_without_minor_units_is_stored_as_shown(open_session, api):
    shot = book(api, payload(open_session, display_currency="JPY")).json()["price_snapshot"]
    assert shot["display_currency"] == "JPY" and re.fullmatch(r"\d+", shot["converted_total"])


def test_T_BOOK_015_a_stale_total_is_refused(open_session, api):
    from booking.models import ClassType, DiscountCode

    ClassType.objects.filter(slug=WHEEL).update(price_per_person=Decimal("90.00"))
    before = booking_count()
    response = book(api, payload(open_session, shown_total="170.00"))
    body = response.json()
    assert response.status_code == 409 and body["code"] == "E_PRICE_CHANGED"
    assert body["quote"]["total"] == "180.00" and body["quote"]["unit_price"] == "90.00" and body["quote"]["participants"] == 2
    assert booking_count() == before and len(mail.outbox) == 0
    assert DiscountCode.objects.get(code="SAMPLE10").used_count == 0


def test_T_BOOK_015_a_price_change_with_a_code_keeps_the_use_untouched(open_session, api):
    from booking.models import ClassType, DiscountCode

    ClassType.objects.filter(slug=WHEEL).update(price_per_person=Decimal("90.00"))
    response = book(api, payload(open_session, discount_code="SAMPLE10", shown_total="153.00"))
    assert response.status_code == 409 and response.json()["quote"]["total"] == "162.00"
    assert DiscountCode.objects.get(code="SAMPLE10").used_count == 0


def test_T_BOOK_016_a_discount_use_is_taken(open_session, api):
    from booking.models import DiscountCode

    code = DiscountCode.objects.get(code="SAMPLE10")
    book(api, payload(open_session, discount_code="SAMPLE10"))
    code.refresh_from_db()
    assert code.used_count == 1
    book(api, payload(open_session, participants=1))
    code.refresh_from_db()
    assert code.used_count == 1


def test_T_BOOK_016_the_last_use_is_taken_once(open_session, api):
    from booking.models import DiscountCode

    DiscountCode.objects.filter(code="SAMPLE10").update(max_total_uses=1)
    assert book(api, payload(open_session, discount_code="SAMPLE10")).status_code == 201
    response = book(api, payload(open_session, discount_code="SAMPLE10"))
    assert response.status_code == 400 and response.json()["code"] == "E_DISCOUNT_INVALID"
    assert DiscountCode.objects.get(code="SAMPLE10").used_count == 1


def test_T_BOOK_016_the_use_is_an_atomic_conditional_update(open_session, api, monkeypatch):
    """The code looked fine at step 9 but another booking took the last use before step 12: no booking, E_DISCOUNT_INVALID."""
    from booking import bookings
    from booking.models import DiscountCode

    looked_at = DiscountCode.objects.get(code="SAMPLE10")  # what step 9 saw: a code with uses left
    DiscountCode.objects.filter(pk=looked_at.pk).update(max_total_uses=1, used_count=1)  # then another booking took the last use
    monkeypatch.setattr(bookings, "usable_code", lambda raw, class_type, participants, now: looked_at)
    before = booking_count()
    response = book(api, payload(open_session, discount_code="SAMPLE10"))
    assert response.status_code == 400 and response.json()["code"] == "E_DISCOUNT_INVALID"
    assert booking_count() == before and len(mail.outbox) == 0
    assert DiscountCode.objects.get(code="SAMPLE10").used_count == 1


def test_T_BOOK_017_a_used_up_code_is_refused(open_session, api):
    from booking.models import DiscountCode

    DiscountCode.objects.filter(code="SAMPLE10").update(max_total_uses=3, used_count=3)
    before = booking_count()
    response = book(api, payload(open_session, discount_code="SAMPLE10"))
    assert response.status_code == 400 and response.json() == {
        "type": "/problems/discount-invalid", "title": "Code can not be used", "status": 400, "detail": "This code can not be used.", "code": "E_DISCOUNT_INVALID",
    }
    assert booking_count() == before


@pytest.mark.parametrize("code", ["NOSUCHCODE", "", "   ", "bad code!", 42, ["SAMPLE10"], "SAMPLEGROUP"])
def test_T_BOOK_017_every_unusable_code_gives_the_same_answer(open_session, api, code):
    before = booking_count()
    response = book(api, payload(open_session, participants=2, discount_code=code))
    assert response.status_code == 400 and response.json()["code"] == "E_DISCOUNT_INVALID"
    assert booking_count() == before


def test_T_BOOK_017_the_discount_check_comes_before_the_price_check(open_session, api):
    response = book(api, payload(open_session, discount_code="NOSUCHCODE", shown_total="1.00"))
    assert response.status_code == 400 and response.json()["code"] == "E_DISCOUNT_INVALID"


def test_T_BOOK_018_snapshot_fields_are_write_once(open_session, api, make_booking):
    from booking.admin import BookingAdmin
    from booking.models import SNAPSHOT_FIELDS

    response = book(api, payload(open_session, total="1.00"))
    assert response.status_code == 400 and response.json()["code"] == "E_VALIDATION" and error_fields(response) == ["total"]
    row = make_booking(open_session)
    row.total = row.subtotal = Decimal("1.00")
    with pytest.raises(ValueError):
        row.save()
    assert set(SNAPSHOT_FIELDS) <= set(BookingAdmin.readonly_fields)


def test_T_BOOK_018_the_admin_form_shows_the_snapshot_read_only(open_session, api, db, django_user_model):
    from conftest import https_client

    reference = book(api, payload(open_session)).json()["reference"]
    from booking.models import Booking

    pk = Booking.objects.get(reference=reference).pk
    user = django_user_model.objects.create_superuser("tester", "tester@example.com", "throwaway-test-password-2")
    staff = https_client()
    staff.force_login(user)
    response = staff.get(f"/admin/booking/booking/{pk}/change/")
    assert response.status_code == 200
    page = response.content.decode()
    for name in ("total", "subtotal", "unit_price", "discount_amount", "class_title"):
        assert f'name="{name}"' not in page


# F-BOOK-04: E_SESSION_FULL

def test_T_BOOK_020_a_full_session_gives_alternatives(full_session, api, now):
    before = booking_count()
    response = book(api, payload(full_session))
    body = response.json()
    assert response.status_code == 409 and body["code"] == "E_SESSION_FULL"
    alternatives = body["alternatives"]
    assert 1 <= len(alternatives) <= 3
    for alternative in alternatives:
        assert set(alternative) == {"id", "starts_at", "class_slug", "class_title", "seats_left"}
        assert alternative["class_slug"] == WHEEL and alternative["id"] != full_session.pk
        assert ISO_UTC.fullmatch(alternative["starts_at"])
    starts = [a["starts_at"] for a in alternatives]
    assert starts == sorted(starts)
    assert booking_count() == before


def test_T_BOOK_020_the_alternatives_are_the_three_nearest(full_session, api, now):
    later = [s for s in wheel_sessions(now) if s.seats_left >= 2 and s.pk != full_session.pk]
    nearest = sorted(later, key=lambda s: abs(s.starts_at - full_session.starts_at))[:3]
    alternatives = book(api, payload(full_session)).json()["alternatives"]
    assert {a["id"] for a in alternatives} == {s.pk for s in nearest}


def test_T_BOOK_021_alternatives_have_enough_seats(full_session, api, now):
    nearly_full = next(s for s in wheel_sessions(now) if s.seats_left == 1)
    alternatives = book(api, payload(full_session, participants=3)).json()["alternatives"]
    assert alternatives and all(a["seats_left"] >= 3 for a in alternatives)
    assert nearly_full.pk not in {a["id"] for a in alternatives}


def test_T_BOOK_021_a_group_larger_than_the_seats_left_is_full_too(seeded, api, now):
    nearly_full = next(s for s in wheel_sessions(now) if s.seats_left == 1)
    response = book(api, payload(nearly_full, participants=2))
    assert response.status_code == 409 and response.json()["code"] == "E_SESSION_FULL"
    assert book(api, payload(nearly_full, participants=1)).status_code == 201


def test_T_BOOK_022_no_alternative(db, now, api, make_class, make_session, make_booking):
    solo = make_class(slug="solo-class", title="Solo class")
    session = make_session(solo, starts_at=now + timedelta(days=2), capacity=2)
    make_booking(session, participants=2)
    other_closed = make_session(solo, starts_at=now - timedelta(days=1), capacity=6)
    assert other_closed.pk
    response = book(api, {"session": session.pk, "participants": 1, "name": "Mei Tan", "email": "mei@example.com"})
    assert response.status_code == 409 and response.json()["code"] == "E_SESSION_FULL"
    assert response.json()["alternatives"] == []


def test_T_BOOK_023_nothing_is_created(full_session, api):
    from booking.models import DiscountCode

    before = booking_count()
    response = book(api, payload(full_session, discount_code="SAMPLE10"))
    assert response.status_code == 409
    assert booking_count() == before and len(mail.outbox) == 0
    assert DiscountCode.objects.get(code="SAMPLE10").used_count == 0


def test_T_BOOK_023_a_cancelled_booking_frees_its_seats(open_session, api, make_booking):
    make_booking(open_session, participants=4, status="cancelled")
    assert book(api, payload(open_session, participants=4)).status_code == 201


def test_T_BOOK_023_the_checks_run_in_the_order_of_5_3(full_session, api, now):
    """closed (8) before discount (9) before price (10) before capacity (11)."""
    stale = payload(full_session, shown_total="1.00", discount_code="NOSUCHCODE")
    assert book(api, stale).json()["code"] == "E_DISCOUNT_INVALID"
    assert book(api, payload(full_session, shown_total="1.00")).json()["code"] == "E_PRICE_CHANGED"
    assert book(api, payload(full_session, shown_total="170.00")).json()["code"] == "E_SESSION_FULL"
    type(full_session).objects.filter(pk=full_session.pk).update(starts_at=now - timedelta(minutes=1))
    assert book(api, stale).json()["code"] == "E_SESSION_CLOSED"


def test_T_BOOK_023_the_body_rules_come_before_the_session(seeded, api):
    response = api.post(BOOKINGS, data="{", content_type="application/json", headers={"Idempotency-Key": new_key()})
    assert response.status_code == 400 and response.json()["code"] == "E_MALFORMED_JSON"
    response = api.post(BOOKINGS, data="{}", content_type="text/plain", headers={"Idempotency-Key": new_key()})
    assert response.status_code == 415 and response.json()["code"] == "E_UNSUPPORTED_MEDIA_TYPE"
    response = api.post(BOOKINGS, data=json.dumps({"name": "x" * 17000}), content_type="application/json", headers={"Idempotency-Key": new_key()})
    assert response.status_code == 413 and response.json()["code"] == "E_PAYLOAD_TOO_LARGE"
    response = api.put(BOOKINGS, data="{}", content_type="application/json")
    assert response.status_code == 405 and response.json()["code"] == "E_METHOD_NOT_ALLOWED"


# F-BOOK-05: console confirmation e-mail

def test_T_BOOK_025_a_message_is_printed(open_session, api):
    reference = book(api, payload(open_session, discount_code="SAMPLE10")).json()["reference"]
    assert len(mail.outbox) == 1
    message = mail.outbox[0]
    studio_time = open_session.starts_at.astimezone(STUDIO_ZONE).strftime("%H:%M")
    assert reference in message.subject + message.body
    assert f"{studio_time} SGT, Asia/Singapore" in message.body
    assert "Wheel throwing basics" in message.body and "SGD 153.00" in message.body
    assert message.to == ["mei.tan@example.com"]
    assert "Mei Tan" not in message.body and "\r" not in message.subject and "\n" not in message.subject


def test_T_BOOK_026_nothing_is_sent_outside():
    import studio.settings as project_settings

    assert project_settings.MAILERS["default"]["BACKEND"] == "django.core.mail.backends.console.EmailBackend"
    assert set(project_settings.MAILERS) == {"default"}
    assert not hasattr(project_settings, "EMAIL_HOST")


def test_T_BOOK_027_a_name_with_a_line_break_is_refused(open_session, api):
    before = booking_count()
    response = book(api, payload(open_session, name="Sam\nBcc: evil@example.com"))
    assert response.status_code == 400 and response.json()["code"] == "E_VALIDATION" and error_fields(response) == ["name"]
    response = book(api, payload(open_session, email="a@example.com\r\nBcc: evil@example.com"))
    assert response.status_code == 400 and error_fields(response) == ["email"]
    assert len(mail.outbox) == 0 and booking_count() == before


def test_T_BOOK_028_only_one_check_is_silenced():
    import studio.settings as project_settings

    assert list(project_settings.SILENCED_SYSTEM_CHECKS) == ["mail.E001"]


# NF-SEC-13: logs and mail

def test_T_SEC_041_logs_hold_no_personal_data(open_session, api, caplog):
    caplog.set_level(logging.DEBUG)
    key = new_key()
    first = book(api, payload(open_session, name="Zelda Quixote", email="zelda.quixote@example.com"), key=key)
    book(api, payload(open_session, name="Zelda Quixote", email="zelda.quixote@example.com"), key=key)
    book(api, payload(open_session, name="Zelda Quixote", email="zelda.quixote@example.com", participants=9), key=new_key())
    logged = caplog.text
    assert "Zelda" not in logged and "Quixote" not in logged and "zelda.quixote" not in logged
    assert first.json()["reference"] in logged  # a reference may be logged


def test_T_SEC_042_a_newline_is_not_logged(open_session, api, caplog):
    caplog.set_level(logging.DEBUG)
    response = book(api, payload(open_session, name="Sam\r\nForged: log line", email="sam@example.com\nForged2: x"))
    assert response.status_code == 400
    assert "Forged" not in caplog.text
    assert all("\r" not in r.getMessage() and "\n" not in r.getMessage() for r in caplog.records)


# NF-SEC-16: hostile corpus

def corpus_value(entry):
    if "generate" in entry:
        return entry["generate"]["repeat"] * entry["generate"]["times"]
    return entry["value"]


def stored_form(value):
    return unicodedata.normalize("NFC", value).strip()


@pytest.mark.parametrize("entry", CORPUS, ids=lambda e: e["id"])
def test_T_SEC_046_corpus_as_name_and_as_email(open_session, api, entry):
    from booking.models import Booking

    value = corpus_value(entry)
    for field, other in (("name", {"email": "mei.tan@example.com"}), ("email", {"name": "Mei Tan"})):
        response = book(api, payload(open_session, participants=1, **{field: value, **other}))
        expected = entry["expect"][field]
        assert response.status_code != 500
        if response.status_code == 413:
            assert len(json.dumps(value)) > 16000 and response.json()["code"] == "E_PAYLOAD_TOO_LARGE"
        elif expected == "E_VALIDATION":
            assert response.status_code == 400 and response.json()["code"] == "E_VALIDATION" and error_fields(response) == [field]
            assert value not in json.dumps(response.json())
        else:
            assert response.status_code == 201 and response["Content-Type"].startswith("application/json")
            stored = response.json()[field]
            assert stored == stored_form(value)
            assert Booking.objects.get(reference=response.json()["reference"]).__dict__[field] == stored_form(value)


@pytest.mark.parametrize("entry", CORPUS, ids=lambda e: e["id"])
def test_T_SEC_047_no_500_from_the_corpus_in_any_text_field(open_session, api, entry):
    value = corpus_value(entry)
    for fields in ({"discount_code": value}, {"shown_total": value}, {"display_currency": value}):
        response = book(api, payload(open_session, **fields))
        assert response.status_code in (400, 413)
        assert response["Content-Type"].startswith("application/problem+json")
        assert response.json()["code"] in {"E_VALIDATION", "E_DISCOUNT_INVALID", "E_PAYLOAD_TOO_LARGE"}
    response = api.post(
        BOOKINGS, data=json.dumps({"session": value, "participants": value, "name": "a", "email": "a@example.com"}), content_type="application/json",
        headers={"Idempotency-Key": new_key()},
    )
    assert response.status_code in (400, 413)


# NF-SEC-21: no-store

def test_T_SEC_055_no_store_on_every_booking_response(open_session, full_session, api):
    key = new_key()
    created = book(api, payload(open_session), key=key)
    replay = book(api, payload(open_session), key=key)
    conflict = book(api, payload(open_session, participants=3), key=key)
    invalid = book(api, payload(open_session, participants=9))
    missing = book(api, {**payload(open_session), "session": 999999})
    full = book(api, payload(full_session))
    changed = book(api, payload(open_session, shown_total="1.00"))
    assert [r.status_code for r in (created, replay, conflict, invalid, missing, full, changed)] == [201, 200, 409, 400, 404, 409, 409]
    for response in (created, replay, conflict, invalid, missing, full, changed):
        assert response["Cache-Control"] == "no-store"


# NF-PRICE-02 (create path, handed over from Part 4) and NF-PRICE-03

def test_T_PRICE_032_the_race_between_review_and_submit(open_session, api):
    from booking.models import Booking, ClassType

    reviewed = api.post(QUOTES, data=json.dumps({"class": WHEEL, "participants": 2}), content_type="application/json").json()
    ClassType.objects.filter(slug=WHEEL).update(price_per_person=Decimal("95.00"))
    response = book(api, payload(open_session, shown_total=reviewed["total"]))
    assert response.status_code == 409 and response.json()["code"] == "E_PRICE_CHANGED"
    assert response.json()["quote"]["total"] == "190.00"
    assert not Booking.objects.filter(session=open_session).exists()
    retry = book(api, payload(open_session, shown_total=response.json()["quote"]["total"]))
    assert retry.status_code == 201 and retry.json()["price_snapshot"]["total"] == "190.00"


def test_T_PRICE_046_round_trip_changes_nothing(open_session, api):
    from booking.models import Booking

    quote = api.post(QUOTES, data=json.dumps({"class": WHEEL, "participants": 2, "display_currency": "USD"}), content_type="application/json").json()
    assert quote["total"] == "170.00"
    response = book(api, payload(open_session, display_currency="USD", shown_total="170.00"))
    row = Booking.objects.get(reference=response.json()["reference"])
    assert row.total == Decimal("170.00") and row.subtotal == Decimal("170.00") and row.unit_price == Decimal("85.00")
    assert row.converted_total == Decimal(quote["display"]["converted_total"])
    assert row.total != row.converted_total


def test_T_PRICE_047_the_snapshot_holds_the_converted_amount_only_as_shown(open_session, api):
    from booking.models import Booking

    response = book(api, payload(open_session, display_currency="EUR"))
    row = Booking.objects.get(reference=response.json()["reference"])
    assert row.display_currency == "EUR" and row.currency == "SGD"
    assert row.converted_total == (row.total * row.rate).quantize(Decimal("0.01"), rounding="ROUND_HALF_UP")
    assert row.total == Decimal("170.00")
    assert response.json()["price_snapshot"]["total"] == "170.00"


def test_T_PRICE_048_a_price_change_leaves_the_snapshot(open_session, api):
    from booking.models import Booking, ClassType

    key = new_key()
    created = book(api, payload(open_session, discount_code="SAMPLE10", display_currency="USD"), key=key)
    ClassType.objects.filter(slug=WHEEL).update(price_per_person=Decimal("120.00"), title="Renamed class")
    row = Booking.objects.get(reference=created.json()["reference"])
    assert (row.total, row.unit_price, row.class_title) == (Decimal("153.00"), Decimal("85.00"), "Wheel throwing basics")
    replay = book(api, payload(open_session, discount_code="SAMPLE10", display_currency="USD"), key=key)
    assert replay.status_code == 200 and replay.json()["price_snapshot"] == created.json()["price_snapshot"]
    assert replay.json()["price_snapshot"]["total"] == "153.00"


def test_T_PRICE_049_deleting_a_code_leaves_the_snapshot(open_session, api):
    from booking.models import Booking, DiscountCode

    key = new_key()
    created = book(api, payload(open_session, discount_code="SAMPLE10"), key=key)
    DiscountCode.objects.get(code="SAMPLE10").delete()
    row = Booking.objects.get(reference=created.json()["reference"])
    assert row.discount is None and row.discount_code == "SAMPLE10" and row.discount_amount == Decimal("17.00")
    replay = book(api, payload(open_session, discount_code="SAMPLE10"), key=key)
    assert replay.status_code == 200
    assert replay.json()["price_snapshot"]["discount_code"] == "SAMPLE10" and replay.json()["price_snapshot"]["discount_amount"] == "17.00"


def test_T_PRICE_050_the_booking_shows_the_frozen_price(open_session, api):
    """GET /api/v1/bookings/{reference}/ is built in Part 6 (D-58); here the create and replay answers and the model are read."""
    from booking.models import Booking, ClassType

    key = new_key()
    created = book(api, payload(open_session), key=key)
    ClassType.objects.filter(slug=WHEEL).update(price_per_person=Decimal("150.00"))
    replay = book(api, payload(open_session), key=key)
    assert created.json()["price_snapshot"]["unit_price"] == replay.json()["price_snapshot"]["unit_price"] == "85.00"
    assert Booking.objects.get(reference=created.json()["reference"]).total == Decimal("170.00")


def test_T_BOOK_018_the_sample_rate_flag_is_write_once(open_session, make_booking):
    row = make_booking(open_session, display_currency="USD", rate=Decimal("0.7400"), rate_as_of=date(2027, 1, 1), converted_total=Decimal("125.80"), rate_is_sample=True)
    row.rate_is_sample = False
    with pytest.raises(ValueError):
        row.save()
