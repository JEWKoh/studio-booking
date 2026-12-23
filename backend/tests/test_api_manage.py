"""F-MAN-01 to F-MAN-04: GET and PATCH /api/v1/bookings/{reference}/ (features/manage.feature, T-MAN-001..027).

Also the manage-side repeats handed over from Part 5: T-PRICE-050 (the manage view shows the snapshot, D-58) and T-BOOK-018
(snapshot fields stay write-once through the manage endpoint).
"""
import json
import uuid
from datetime import timedelta
from decimal import Decimal
from pathlib import Path

import pytest
from django.core.cache import cache

BOOKINGS = "/api/v1/bookings/"
WHEEL = "wheel-throwing-basics"
EMAIL = "mei.tan@example.com"
CONTRACTS = Path(__file__).resolve().parents[2] / "contracts"


def url(reference):
    return f"{BOOKINGS}{reference}/"


def etag(version):
    return f'"{version}"'


def create(api, session, **fields):
    body = {"session": session.pk, "participants": 2, "name": "Mei Tan", "email": EMAIL, **fields}
    response = api.post(BOOKINGS, data=json.dumps(body), content_type="application/json", headers={"Idempotency-Key": str(uuid.uuid4())})
    assert response.status_code == 201
    return response.json()


def read(api, reference, email=EMAIL):
    headers = {} if email is None else {"X-Booking-Email": email}
    return api.get(url(reference), headers=headers)


def patch(api, reference, body, version=1, email=EMAIL, **extra):
    headers = {}
    if email is not None:
        headers["X-Booking-Email"] = email
    if version is not None:
        headers["If-Match"] = etag(version)
    return api.patch(url(reference), data=json.dumps(body), content_type="application/json", headers=headers, **extra)


def code(response):
    return response.json()["code"]


def wheel_sessions(now):
    from booking.catalog import upcoming_sessions

    return list(upcoming_sessions(now).filter(class_type__slug=WHEEL).order_by("starts_at", "id"))


def seats_left(session, now):
    from booking.catalog import upcoming_sessions

    return upcoming_sessions(now).get(pk=session.pk).seats_left


@pytest.fixture
def open_session(seeded, now):
    return next(s for s in wheel_sessions(now) if s.seats_left == 6)


@pytest.fixture
def other_session(seeded, now, open_session):
    return next(s for s in wheel_sessions(now) if s.seats_left == 6 and s.pk != open_session.pk)


@pytest.fixture
def full_session(seeded, now):
    return next(s for s in wheel_sessions(now) if s.seats_left == 0)


@pytest.fixture
def booked(api, open_session):
    return create(api, open_session)


@pytest.fixture
def discounted(api, open_session):
    return create(api, open_session, discount_code="SAMPLE10")


def used_count():
    from booking.models import DiscountCode

    return DiscountCode.objects.get(code="SAMPLE10").used_count


# F-MAN-01: look up a booking

def test_T_MAN_001_a_match_returns_the_booking(api, booked):
    response = read(api, booked["reference"], email="MEI.Tan@Example.COM")
    assert response.status_code == 200
    assert response.json() == booked
    assert response["ETag"] == etag(1) and response["Cache-Control"] == "no-store"
    assert response["Content-Type"].startswith("application/json")


def test_T_MAN_002_wrong_email_and_unknown_reference_look_the_same(api, booked):
    wrong = read(api, booked["reference"], email="someone.else@example.com")
    unknown = read(api, "KC-AAAAAAAA")
    assert wrong.status_code == unknown.status_code == 404
    assert wrong.content == unknown.content and code(wrong) == "E_NOT_FOUND"
    assert dict(wrong.headers) == dict(unknown.headers)
    assert wrong["Cache-Control"] == "no-store"


def test_T_MAN_003_a_missing_email_header(api, booked):
    for email in (None, "", "not-an-email", "a@b", "x" * 260 + "@example.com"):
        response = read(api, booked["reference"], email=email)
        assert response.status_code == 400 and code(response) == "E_VALIDATION", email
        assert [e["field"] for e in response.json()["errors"]] == ["X-Booking-Email"]


def test_T_MAN_004_a_malformed_reference_is_not_found(api, booked):
    for reference in ("kc-1", "KC-7QX4M2P", "KC-7QX4M2PDD", "KC-7QX4M2PI", "xyz", "%3Cb%3E"):
        cache.clear()  # two reads per reference are more than the booking_lookup scope allows; SPEC.md 5.4 is unchanged
        response = read(api, reference)
        assert response.status_code == 404 and code(response) == "E_NOT_FOUND", reference
        assert response.content == read(api, "KC-AAAAAAAA").content


def test_T_MAN_005_the_email_is_not_in_the_url(api, booked):
    response = read(api, booked["reference"])
    assert response.status_code == 200
    assert url(booked["reference"]) == f"{BOOKINGS}{booked['reference']}/" and "@" not in url(booked["reference"])
    # An e-mail passed in the query string is no proof: the header is.
    assert api.get(url(booked["reference"]) + f"?email={EMAIL}").status_code == 400


def test_T_MAN_006_the_api_answers_the_lookup_examples(seeded, api, now, open_session):
    request, response = (json.loads((CONTRACTS / f"bookings.get.{k}.json").read_text(encoding="utf-8")) for k in ("request", "response"))
    created = create(api, open_session, discount_code="SAMPLE10", display_currency="USD")
    actual = api.get(url(created["reference"]), headers=request["headers"])
    assert actual.status_code == response["status"]
    assert actual["Cache-Control"] == "no-store" and actual["ETag"] == response["headers"]["ETag"]
    assert set(actual.json()) == set(response["body"]) and set(actual.json()["price_snapshot"]) == set(response["body"]["price_snapshot"])
    missing = json.loads((CONTRACTS / "bookings.get-not-found.response.json").read_text(encoding="utf-8"))
    refused = api.get(url(created["reference"]), headers={"X-Booking-Email": "someone.else@example.com"})
    assert refused.status_code == 404 and refused.json() == missing["body"] and refused["Cache-Control"] == "no-store"


def test_T_MAN_006_a_lookup_changes_nothing(api, booked):
    from booking.models import Booking

    before = list(Booking.objects.values())
    read(api, booked["reference"])
    read(api, booked["reference"], email="other@example.com")
    assert list(Booking.objects.values()) == before


def test_T_PRICE_050_the_manage_view_shows_the_frozen_price(api, open_session):
    from booking.models import ClassType

    created = create(api, open_session, discount_code="SAMPLE10", display_currency="USD")
    ClassType.objects.filter(slug=WHEEL).update(price_per_person=Decimal("150.00"), title="Renamed class")
    shown = read(api, created["reference"]).json()
    assert shown["price_snapshot"] == created["price_snapshot"]
    assert shown["price_snapshot"]["unit_price"] == "85.00" and shown["price_snapshot"]["class_title"] == "Wheel throwing basics"


# F-MAN-02: cancel as a status change

def test_T_MAN_007_cancel_keeps_the_row(api, booked):
    from booking.models import Booking

    response = patch(api, booked["reference"], {"status": "cancelled"})
    body = response.json()
    assert response.status_code == 200 and body["status"] == "cancelled" and body["version"] == 2
    assert response["ETag"] == etag(2) and response["Cache-Control"] == "no-store"
    assert Booking.objects.get(reference=booked["reference"]).status == "cancelled"
    assert read(api, booked["reference"]).json()["status"] == "cancelled"


def test_T_MAN_008_seats_are_freed(api, now, open_session, booked):
    assert seats_left(open_session, now) == 4
    patch(api, booked["reference"], {"status": "cancelled"})
    assert seats_left(open_session, now) == 6


def test_T_MAN_009_the_discount_use_is_given_back(api, discounted):
    assert used_count() == 1
    assert patch(api, discounted["reference"], {"status": "cancelled"}).status_code == 200
    assert used_count() == 0


def test_T_MAN_010_cancelling_twice(api, booked):
    patch(api, booked["reference"], {"status": "cancelled"})
    response = patch(api, booked["reference"], {"status": "cancelled"}, version=2)
    assert response.status_code == 409 and code(response) == "E_STATE_CONFLICT"
    assert read(api, booked["reference"]).json()["version"] == 2


def test_T_MAN_011_cancel_after_the_start(api, now, open_session, booked):
    from booking.models import Session

    Session.objects.filter(pk=open_session.pk).update(starts_at=now - timedelta(hours=1))
    response = patch(api, booked["reference"], {"status": "cancelled"})
    assert response.status_code == 409 and code(response) == "E_SESSION_CLOSED"
    assert read(api, booked["reference"]).json()["status"] == "confirmed"


def test_T_MAN_012_delete_does_not_exist(api, booked):
    for method in ("delete", "put"):
        response = getattr(api, method)(url(booked["reference"]), headers={"X-Booking-Email": EMAIL})
        assert response.status_code == 405 and code(response) == "E_METHOD_NOT_ALLOWED"
        allowed = {m.strip() for m in response["Allow"].split(",")}
        assert "GET" in allowed and "PATCH" in allowed and "DELETE" not in allowed and "PUT" not in allowed
    assert read(api, booked["reference"]).status_code == 200


def test_T_MAN_013_the_api_answers_the_cancel_examples(api, now, open_session):
    request, response = (json.loads((CONTRACTS / f"bookings.cancel.{k}.json").read_text(encoding="utf-8")) for k in ("request", "response"))
    created = create(api, open_session)
    actual = api.patch(url(created["reference"]), data=json.dumps(request["body"]), content_type="application/json", headers=request["headers"] | {"X-Booking-Email": EMAIL})
    assert actual.status_code == response["status"] and actual["ETag"] == response["headers"]["ETag"]
    assert set(actual.json()) == set(response["body"]) and actual.json()["status"] == "cancelled"


# F-MAN-03: restore while seats remain

def test_T_MAN_014_restore_while_seats_remain(api, now, open_session, discounted):
    patch(api, discounted["reference"], {"status": "cancelled"})
    response = patch(api, discounted["reference"], {"status": "confirmed"}, version=2)
    assert response.status_code == 200 and response.json()["status"] == "confirmed" and response.json()["version"] == 3
    assert response["ETag"] == etag(3)
    assert seats_left(open_session, now) == 4 and used_count() == 1


def test_T_MAN_015_no_restore_when_full(api, now, open_session, booked):
    patch(api, booked["reference"], {"status": "cancelled"})
    for _ in range(3):
        create(api, open_session, participants=2)
    assert seats_left(open_session, now) == 0
    response = patch(api, booked["reference"], {"status": "confirmed"}, version=2)
    assert response.status_code == 409 and code(response) == "E_SESSION_FULL"
    assert "alternatives" in response.json()
    assert read(api, booked["reference"]).json()["status"] == "cancelled"


def test_T_MAN_016_restore_of_a_confirmed_booking(api, booked):
    response = patch(api, booked["reference"], {"status": "confirmed"})
    assert response.status_code == 409 and code(response) == "E_STATE_CONFLICT"


def test_T_MAN_017_the_snapshot_stays(api, discounted):
    patch(api, discounted["reference"], {"status": "cancelled"})
    restored = patch(api, discounted["reference"], {"status": "confirmed"}, version=2)
    assert restored.json()["price_snapshot"] == discounted["price_snapshot"]


def test_T_MAN_017_a_restore_after_the_start_is_refused(api, now, open_session, booked):
    from booking.models import Session

    patch(api, booked["reference"], {"status": "cancelled"})
    Session.objects.filter(pk=open_session.pk).update(starts_at=now - timedelta(hours=1))
    response = patch(api, booked["reference"], {"status": "confirmed"}, version=2)
    assert response.status_code == 409 and code(response) == "E_SESSION_CLOSED"


def test_T_MAN_018_a_used_up_code_blocks_the_restore(api, discounted):
    from booking.models import DiscountCode

    patch(api, discounted["reference"], {"status": "cancelled"})
    DiscountCode.objects.filter(code="SAMPLE10").update(used_count=1000)
    response = patch(api, discounted["reference"], {"status": "confirmed"}, version=2)
    assert response.status_code == 400 and code(response) == "E_DISCOUNT_INVALID"
    assert read(api, discounted["reference"]).json()["status"] == "cancelled"
    assert DiscountCode.objects.get(code="SAMPLE10").used_count == 1000


def test_T_MAN_019_the_api_answers_the_restore_examples(api, open_session):
    request, response = (json.loads((CONTRACTS / f"bookings.restore.{k}.json").read_text(encoding="utf-8")) for k in ("request", "response"))
    created = create(api, open_session)
    patch(api, created["reference"], {"status": "cancelled"})
    actual = api.patch(url(created["reference"]), data=json.dumps(request["body"]), content_type="application/json", headers=request["headers"] | {"X-Booking-Email": EMAIL})
    assert actual.status_code == response["status"] and actual["ETag"] == response["headers"]["ETag"]
    assert set(actual.json()) == set(response["body"]) and actual.json()["status"] == "confirmed"


# F-MAN-04: change session with If-Match

def test_T_MAN_020_change_to_another_time_of_the_same_class(api, now, open_session, other_session, booked):
    response = patch(api, booked["reference"], {"session": other_session.pk})
    body = response.json()
    assert response.status_code == 200 and body["session"]["id"] == other_session.pk and body["version"] == 2
    assert response["ETag"] == etag(2) and response["Cache-Control"] == "no-store"
    assert seats_left(open_session, now) == 6 and seats_left(other_session, now) == 4


def test_T_MAN_021_the_price_is_kept(api, open_session, other_session, discounted):
    from booking.models import ClassType

    ClassType.objects.filter(slug=WHEEL).update(price_per_person=Decimal("150.00"))
    response = patch(api, discounted["reference"], {"session": other_session.pk})
    assert response.json()["price_snapshot"] == discounted["price_snapshot"]
    assert used_count() == 1


def test_T_MAN_022_missing_if_match(api, other_session, booked):
    response = patch(api, booked["reference"], {"session": other_session.pk}, version=None)
    assert response.status_code == 428 and code(response) == "E_PRECONDITION_REQUIRED"
    assert response["Cache-Control"] == "no-store"
    assert read(api, booked["reference"]).json()["version"] == 1


def test_T_MAN_022_a_missing_if_match_is_checked_before_the_lookup(api):
    response = patch(api, "KC-AAAAAAAA", {"status": "cancelled"}, version=None)
    assert response.status_code == 428


def test_T_MAN_023_a_stale_version(api, other_session, booked):
    patch(api, booked["reference"], {"status": "cancelled"})
    patch(api, booked["reference"], {"status": "confirmed"}, version=2)
    response = patch(api, booked["reference"], {"session": other_session.pk}, version=2)
    assert response.status_code == 412 and code(response) == "E_VERSION_CONFLICT"
    bad = api.patch(url(booked["reference"]), data=json.dumps({"session": other_session.pk}), content_type="application/json", headers={"X-Booking-Email": EMAIL, "If-Match": "abc"})
    assert bad.status_code == 412 and code(bad) == "E_VERSION_CONFLICT"


def test_T_MAN_023_a_wrong_email_is_not_found_before_the_version(api, other_session, booked):
    response = patch(api, booked["reference"], {"session": other_session.pk}, version=9, email="someone.else@example.com")
    assert response.status_code == 404 and code(response) == "E_NOT_FOUND"


def test_T_MAN_024_another_class_is_refused(api, seeded, booked):
    from booking.models import Session

    other = Session.objects.exclude(class_type__slug=WHEEL).first()
    response = patch(api, booked["reference"], {"session": other.pk})
    assert response.status_code == 400 and code(response) == "E_VALIDATION"
    assert [e["field"] for e in response.json()["errors"]] == ["session"]


def test_T_MAN_024_the_body_must_be_exactly_one_action(api, other_session, booked):
    for body in ({}, {"status": "pending"}, {"status": "cancelled", "session": other_session.pk}, {"session": "x"}, {"session": True}, {"session": 0}, {"total": "1.00"}, {"status": 1}):
        response = patch(api, booked["reference"], body)
        assert response.status_code == 400 and code(response) == "E_VALIDATION", body
    assert read(api, booked["reference"]).json()["version"] == 1


def test_T_MAN_024_an_unknown_session_and_the_same_session(api, open_session, booked):
    missing = patch(api, booked["reference"], {"session": 10**9})
    assert missing.status_code == 404 and code(missing) == "E_NOT_FOUND"
    huge = patch(api, booked["reference"], {"session": 2**70})
    assert huge.status_code == 404 and code(huge) == "E_NOT_FOUND"
    same = patch(api, booked["reference"], {"session": open_session.pk})
    assert same.status_code == 400 and [e["field"] for e in same.json()["errors"]] == ["session"]


def test_T_MAN_024_a_cancelled_booking_can_not_change(api, other_session, booked):
    patch(api, booked["reference"], {"status": "cancelled"})
    response = patch(api, booked["reference"], {"session": other_session.pk}, version=2)
    assert response.status_code == 409 and code(response) == "E_STATE_CONFLICT"


def test_T_MAN_024_a_started_session_can_not_change(api, now, open_session, other_session, booked):
    from booking.models import Session

    Session.objects.filter(pk=other_session.pk).update(starts_at=now - timedelta(hours=1))
    assert code(patch(api, booked["reference"], {"session": other_session.pk})) == "E_SESSION_CLOSED"
    Session.objects.filter(pk=other_session.pk).update(starts_at=now + timedelta(days=3))
    Session.objects.filter(pk=open_session.pk).update(starts_at=now - timedelta(hours=1))
    assert code(patch(api, booked["reference"], {"session": other_session.pk})) == "E_SESSION_CLOSED"


def test_T_MAN_025_a_full_session(api, now, full_session, booked):
    response = patch(api, booked["reference"], {"session": full_session.pk})
    assert response.status_code == 409 and code(response) == "E_SESSION_FULL"
    assert 1 <= len(response.json()["alternatives"]) <= 3
    assert read(api, booked["reference"]).json()["session"]["id"] == booked["session"]["id"]


def test_T_MAN_026_two_edits_do_not_overwrite_each_other(api, now, open_session, other_session, booked):
    first = patch(api, booked["reference"], {"session": other_session.pk})
    second = patch(api, booked["reference"], {"status": "cancelled"})
    assert (first.status_code, second.status_code) == (200, 412) and code(second) == "E_VERSION_CONFLICT"
    assert read(api, booked["reference"]).json()["status"] == "confirmed"


def test_T_MAN_026_the_last_seats_go_to_one_booking_only(api, now, open_session, other_session):
    """Seats are counted again inside the write: two bookings of 3 can not both move into a session with 4 seats left."""
    create(api, other_session)
    first, second = create(api, open_session, participants=3), create(api, open_session, participants=3)
    one = patch(api, first["reference"], {"session": other_session.pk})
    two = patch(api, second["reference"], {"session": other_session.pk})
    assert (one.status_code, two.status_code) == (200, 409) and code(two) == "E_SESSION_FULL"
    assert seats_left(other_session, now) == 1


def test_T_MAN_027_the_api_answers_the_change_and_error_examples(api, other_session, open_session):
    def run(name, reference, version=None, target=other_session):
        request = json.loads((CONTRACTS / f"{name}.request.json").read_text(encoding="utf-8"))
        response = json.loads((CONTRACTS / f"{name}.response.json").read_text(encoding="utf-8"))
        headers = dict(request["headers"], **{"X-Booking-Email": EMAIL})
        if version is not None:
            headers["If-Match"] = etag(version)
        body = {**request["body"], "session": target.pk} if "session" in request["body"] else request["body"]
        actual = api.patch(url(reference), data=json.dumps(body), content_type="application/json", headers=headers)
        assert actual.status_code == response["status"], name
        assert actual["Content-Type"].startswith(response["headers"]["Content-Type"]) and actual["Cache-Control"] == "no-store"
        return actual, response

    created = create(api, open_session)
    actual, response = run("bookings.change-precondition-required", created["reference"])
    assert actual.json() == response["body"]
    actual, response = run("bookings.change", created["reference"], version=1)
    assert actual["ETag"] == etag(2) and set(actual.json()) == set(response["body"])
    stale, response = run("bookings.change-version-conflict", created["reference"], version=1)
    assert stale.json() == response["body"]
    patch(api, created["reference"], {"status": "cancelled"}, version=2)
    conflict, response = run("bookings.change-state-conflict", created["reference"], version=3, target=open_session)
    assert conflict.json() == response["body"]


# Body rules of every PATCH (SPEC.md 5.3 steps 3 to 6)

def test_T_MAN_024_a_bad_body_is_refused_before_the_booking_is_read(api, booked):
    headers = {"X-Booking-Email": EMAIL, "If-Match": etag(1)}
    wrong_type = api.patch(url(booked["reference"]), data="status=cancelled", content_type="text/plain", headers=headers)
    assert wrong_type.status_code == 415
    malformed = api.patch(url(booked["reference"]), data="{", content_type="application/json", headers=headers)
    assert malformed.status_code == 400 and code(malformed) == "E_MALFORMED_JSON"
    too_big = api.patch(url(booked["reference"]), data=json.dumps({"status": "x" * 20000}), content_type="application/json", headers=headers)
    assert too_big.status_code == 413
    no_email = patch(api, booked["reference"], {"status": "cancelled"}, email=None)
    assert no_email.status_code == 400 and code(no_email) == "E_VALIDATION"


def test_T_MAN_007_every_manage_answer_is_not_cached(api, booked):
    answers = [read(api, "KC-AAAAAAAA"), read(api, booked["reference"], email=None), patch(api, booked["reference"], {"status": "cancelled"}, version=7), api.delete(url(booked["reference"]))]
    assert all(a["Cache-Control"] == "no-store" for a in answers)


# T-BOOK-018 (Part 5, repeated on the manage endpoint)

def test_T_BOOK_018_no_manage_action_changes_the_snapshot(api, open_session, other_session, discounted):
    from booking.models import Booking, SNAPSHOT_FIELDS

    stored = lambda: Booking.objects.filter(reference=discounted["reference"]).values(*SNAPSHOT_FIELDS).get()  # noqa: E731
    before = stored()
    patch(api, discounted["reference"], {"status": "cancelled"}, version=1)
    patch(api, discounted["reference"], {"status": "confirmed"}, version=2)
    patch(api, discounted["reference"], {"session": other_session.pk}, version=3)
    assert stored() == before
    refused = patch(api, discounted["reference"], {"total": "1.00"}, version=4)
    assert refused.status_code == 400 and code(refused) == "E_VALIDATION"
    assert stored() == before
