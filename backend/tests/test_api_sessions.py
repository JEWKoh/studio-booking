"""F-SESS-01: the sessions list with seats left and filters (features/scheduling.feature, T-SESS-001..006)."""
from datetime import datetime, timedelta, timezone

from conftest import SGT

LIST = "/api/v1/sessions/"
WHEEL = "wheel-throwing-basics"


def ids(response):
    return [item["id"] for item in response.json()["results"]]


def test_T_SESS_001_sessions_carry_class_capacity_and_seats_left(seeded, api):
    response = api.get(LIST, {"class": WHEEL})
    body = response.json()
    assert response.status_code == 200
    assert body["count"] > 0
    for item in body["results"]:
        assert set(item) == {"id", "starts_at", "capacity", "seats_left", "sold_out", "class"}
        assert item["class"]["slug"] == WHEEL
        assert set(item["class"]) == {"slug", "title", "level"}
        assert 0 <= item["seats_left"] <= item["capacity"]
    assert body["applied"]["class"] == WHEEL
    assert body["applied"]["ordering"] == "starts_at"


def test_T_SESS_001_results_are_in_start_order_and_unknown_class_is_empty(seeded, api):
    starts = [r["starts_at"] for r in api.get(LIST).json()["results"]]
    assert starts == sorted(starts)
    assert api.get(LIST, {"class": "no-such-class"}).json()["count"] == 0


def test_T_SESS_001_started_sessions_are_not_listed(db, now, api, make_session):
    make_session(starts_at=now - timedelta(hours=1))
    future = make_session(starts_at=now + timedelta(days=1))
    assert ids(api.get(LIST)) == [future.pk]


def test_T_SESS_002_cancelled_bookings_free_seats(db, now, api, make_session, make_booking):
    session = make_session(capacity=6)
    make_booking(session, participants=2, status="confirmed")
    make_booking(session, participants=3, status="cancelled")
    item = api.get(LIST).json()["results"][0]
    assert item["seats_left"] == 4 and item["sold_out"] is False


def test_T_SESS_003_the_date_filter_uses_the_studio_zone(db, now, api, make_session):
    session = make_session(starts_at=datetime(2027, 1, 5, 2, 0, tzinfo=timezone.utc))  # 10:00 on 5 January in the studio
    assert ids(api.get(LIST, {"date": "2027-01-05"})) == [session.pk]
    assert ids(api.get(LIST, {"date": "2027-01-04"})) == []
    assert api.get(LIST, {"date": "2027-01-05"}).json()["applied"]["date"] == "2027-01-05"


def test_T_SESS_003_day_and_level_filters(db, now, api, make_class, make_session):
    beginner = make_class()
    advanced = make_class(slug="adv", title="Adv", level="advanced")
    tuesday = make_session(beginner, starts_at=datetime(2027, 1, 5, 10, 0, tzinfo=SGT))
    wednesday = make_session(advanced, starts_at=datetime(2027, 1, 6, 10, 0, tzinfo=SGT))
    assert ids(api.get(LIST, {"day": "tue"})) == [tuesday.pk]
    assert ids(api.get(LIST, {"level": "advanced"})) == [wednesday.pk]
    assert ids(api.get(LIST, {"day": "tue", "level": "advanced"})) == []


def test_T_SESS_004_available_only_hides_sold_out_sessions(db, now, api, make_session, make_booking):
    full = make_session(capacity=2)
    open_ = make_session(starts_at=datetime(2027, 1, 6, 10, 0, tzinfo=SGT))
    make_booking(full, participants=2)
    results = api.get(LIST).json()["results"]
    assert {r["id"]: r["sold_out"] for r in results} == {full.pk: True, open_.pk: False}
    assert ids(api.get(LIST, {"available_only": "true"})) == [open_.pk]
    assert len(ids(api.get(LIST, {"available_only": "false"}))) == 2


def test_T_SESS_004_seats_left_never_goes_below_zero(db, now, api, make_session, make_booking):
    session = make_session(capacity=2)
    make_booking(session, participants=4)
    item = api.get(LIST).json()["results"][0]
    assert item["seats_left"] == 0 and item["sold_out"] is True


def test_T_SESS_005_a_bad_date_is_refused(seeded, api):
    for value in ["2027-13-45", "2027-1-5", "yesterday", "٢٠٢٧-٠١-٠٥"]:
        response = api.get(LIST, {"date": value})
        assert response.status_code == 400, value
        body = response.json()
        assert body["code"] == "E_VALIDATION"
        assert [(e["field"], e["code"]) for e in body["errors"]] == [("date", "invalid_date")]


def test_T_SESS_005_a_date_outside_years_1000_to_9998_is_refused(seeded, api):
    for value in ["9999-12-31", "0050-01-01", "0999-12-31", "0001-01-01"]:
        response = api.get(LIST, {"date": value})
        assert response.status_code == 400, value
        assert [(e["field"], e["code"]) for e in response.json()["errors"]] == [("date", "invalid_date")]
    for value in ["1000-01-01", "9998-12-31"]:
        assert api.get(LIST, {"date": value}).status_code == 200, value


def test_T_SESS_005_other_bad_parameters_are_refused(seeded, api):
    cases = [
        ({"class": "Bad Slug"}, "class"), ({"level": "expert"}, "level"), ({"day": "xyz"}, "day"),
        ({"available_only": "yes"}, "available_only"), ({"ordering": "-starts_at"}, "ordering"),
        ({"page": "0"}, "page"), ({"page_size": "101"}, "page_size"), ({"nope": "1"}, "nope"),
    ]
    for query, field in cases:
        response = api.get(LIST, query)
        assert response.status_code == 400, query
        assert response.json()["errors"][0]["field"] == field


def test_T_SESS_005_ordering_starts_at_is_accepted_and_repeats_are_refused(seeded, api):
    assert api.get(LIST, {"ordering": "starts_at"}).status_code == 200
    response = api.get(LIST + "?page=1&page=2")
    assert response.status_code == 400 and response.json()["errors"][0]["code"] == "repeated"


def test_T_SESS_006_sessions_are_paginated(seeded, api):
    body = api.get(LIST).json()
    assert body["applied"]["page"] == 1 and body["applied"]["page_size"] == 20
    assert len(body["results"]) == min(20, body["count"])
    assert body["count"] > 20, "the seed makes more sessions than one page"
    assert body["previous"] is None and body["next"] == "/api/v1/sessions/?page=2"
    second = api.get(LIST, {"page": "2", "page_size": "5", "class": WHEEL}).json()
    assert second["previous"] == "/api/v1/sessions/?page_size=5&class=wheel-throwing-basics&page=1"
    assert len(second["results"]) <= 5
    assert api.get(LIST, {"page_size": "100"}).status_code == 200
