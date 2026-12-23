"""F-CAT-01, F-CAT-02, NF-API-02, NF-API-03: the class list and the class by slug (features/catalog.feature)."""
import re
from datetime import timedelta

import pytest

from booking.models import ClassType, Session

LIST = "/api/v1/classes/"
ISO_Z = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")
WHEEL = "wheel-throwing-basics"


def slugs(response):
    return [item["slug"] for item in response.json()["results"]]


def test_T_CAT_001_search_matches_title(seeded, api):
    response = api.get(LIST, {"q": "wheel"})
    assert response.status_code == 200
    assert slugs(response) == [WHEEL]
    assert response.json()["count"] == 1
    assert response.json()["applied"]["q"] == "wheel"


def test_T_CAT_001_search_ignores_case(seeded, api):
    assert slugs(api.get(LIST, {"q": "WHEEL"})) == [WHEEL]


def test_T_CAT_002_search_matches_tags_and_description(db, now, api, make_class):
    make_class(slug="tag-class", title="Alpha", summary="s", description="plain", tags="zzztag")
    make_class(slug="desc-class", title="Beta", summary="s", description="holds qqqdescword inside", tags="plain")
    make_class(slug="summary-class", title="Gamma", summary="holds rrrsummaryword", description="plain", tags="plain")
    assert slugs(api.get(LIST, {"q": "zzztag"})) == ["tag-class"]
    assert slugs(api.get(LIST, {"q": "qqqdescword"})) == ["desc-class"]
    assert slugs(api.get(LIST, {"q": "rrrsummaryword"})) == ["summary-class"]


def test_T_CAT_003_filters_combine(seeded, api):
    response = api.get(LIST, {"level": "beginner", "max_price": "70.00"})
    results = response.json()["results"]
    assert response.status_code == 200
    assert {r["slug"] for r in results} == {"hand-building-bowls", "little-hands-clay"}
    assert all(r["level"] == "beginner" and float(r["price_per_person"]) <= 70 for r in results)
    applied = response.json()["applied"]
    assert applied["level"] == "beginner" and applied["max_price"] == "70.00"


def test_T_CAT_003_duration_filters(seeded, api):
    results = api.get(LIST, {"min_duration": "90", "max_duration": "120"}).json()["results"]
    assert {r["slug"] for r in results} == {WHEEL, "hand-building-bowls", "glaze-and-finish"}
    assert all(90 <= r["duration_minutes"] <= 120 for r in results)


def test_T_CAT_004_day_filter_uses_the_studio_zone(db, now, api, make_class, make_session):
    from conftest import SGT
    from datetime import datetime

    tuesday_early = datetime(2027, 1, 5, 7, 30, tzinfo=SGT)  # Monday 23:30 in UTC, Tuesday in the studio
    make_session(make_class(), starts_at=tuesday_early)
    assert slugs(api.get(LIST, {"day": "tue"})) == [WHEEL]
    assert slugs(api.get(LIST, {"day": "mon"})) == []


def test_T_CAT_004_day_filter_ignores_past_sessions(db, now, api, make_class, make_session):
    make_session(make_class(), starts_at=now - timedelta(days=6))  # a Tuesday in the past
    assert slugs(api.get(LIST, {"day": "tue"})) == []


def test_T_CAT_005_a_percent_sign_matches_literally(seeded, api, make_class):
    assert api.get(LIST, {"q": "%"}).json()["count"] == 0
    assert api.get(LIST, {"q": "_"}).json()["count"] == 0
    make_class(slug="percent", title="Clay 100% fun", tags="x")
    assert slugs(api.get(LIST, {"q": "%"})) == ["percent"]
    make_class(slug="under", title="Clay a_b", tags="x")
    assert slugs(api.get(LIST, {"q": "a_b"})) == ["under"]


def test_T_CAT_006_a_bad_level_is_refused(seeded, api):
    response = api.get(LIST, {"level": "expert"})
    assert response.status_code == 400
    assert response["Content-Type"].startswith("application/problem+json")
    body = response.json()
    assert body["code"] == "E_VALIDATION"
    assert body["errors"][0]["field"] == "level"


@pytest.mark.parametrize(
    "params",
    [
        {"max_price": "abc"}, {"max_price": "1.234"}, {"max_price": "-1"},
        {"min_duration": "0"}, {"min_duration": "1441"}, {"max_duration": "x"}, {"max_duration": "1.5"},
        {"day": "funday"}, {"page": "0"}, {"page": "x"}, {"page_size": "0"},
    ],
)
def test_T_CAT_006_other_bad_parameters_name_the_parameter(seeded, api, params):
    response = api.get(LIST, params)
    assert response.status_code == 400
    assert response.json()["errors"][0]["field"] == next(iter(params))


def test_T_CAT_006_a_repeated_parameter_is_refused(seeded, api):
    response = api.get(LIST + "?level=beginner&level=advanced")
    assert response.status_code == 400
    assert response.json()["errors"][0]["field"] == "level"


def test_T_CAT_007_a_long_query_is_cut(seeded, api):
    response = api.get(LIST, {"q": "x" * 100})
    applied = response.json()["applied"]
    assert response.status_code == 200
    assert applied["q_truncated"] is True
    assert applied["q"] == "x" * 64


def test_T_CAT_007_a_query_of_64_is_not_cut_and_spaces_collapse(seeded, api):
    applied = api.get(LIST, {"q": "y" * 64}).json()["applied"]
    assert applied["q_truncated"] is False and len(applied["q"]) == 64
    assert api.get(LIST, {"q": "  hand \t  building  "}).json()["applied"]["q"] == "hand building"


def test_T_CAT_008_ordering_and_pages(seeded, api):
    first = api.get(LIST, {"ordering": "-price", "page_size": "2"}).json()
    assert [r["slug"] for r in first["results"]] == ["advanced-vase-throwing", "mug-making-evening"]
    assert first["count"] == 6
    assert first["previous"] is None
    assert first["next"] == "/api/v1/classes/?ordering=-price&page_size=2&page=2"
    second = api.get(first["next"]).json()
    assert [r["price_per_person"] for r in second["results"]] == ["85.00", "65.00"]
    assert second["previous"] is not None
    assert second["applied"]["page"] == 2


def test_T_CAT_008_default_order_is_title_and_next_session_orders(seeded, api):
    titles = [r["title"] for r in api.get(LIST).json()["results"]]
    assert titles == sorted(titles)
    ordered = api.get(LIST, {"ordering": "next_session"}).json()["results"]
    starts = [r["next_session"]["starts_at"] for r in ordered if r["next_session"]]
    assert starts == sorted(starts)
    assert len(api.get(LIST, {"ordering": "-next_session"}).json()["results"]) == 6
    assert api.get(LIST, {"ordering": "-title"}).json()["results"][0]["title"] == titles[-1]


def test_T_CAT_008_a_page_after_the_last_is_empty(seeded, api):
    body = api.get(LIST, {"page": "9"}).json()
    assert body["results"] == [] and body["count"] == 6 and body["next"] is None


@pytest.mark.parametrize("ordering", ["slug", "-slug", "price;drop", "next-session", "--price"])
def test_T_CAT_009_an_unknown_ordering_is_refused(seeded, api, ordering):
    response = api.get(LIST, {"ordering": ordering})
    assert response.status_code == 400
    assert response.json()["errors"][0]["field"] == "ordering"


def test_T_CAT_011_a_class_with_sessions(seeded, api):
    response = api.get(f"{LIST}{WHEEL}/")
    body = response.json()
    assert response.status_code == 200
    assert response["Content-Type"].startswith("application/json")
    for field in ["slug", "title", "summary", "level", "duration_minutes", "price_per_person", "currency", "picture", "tags",
                  "description", "min_age", "max_group_size", "included", "what_to_bring", "accessibility_notes",
                  "cancellation_policy", "sessions"]:
        assert field in body
    assert body["price_per_person"] == "85.00" and body["tags"] == ["wheel", "throwing", "beginner"]
    first = body["sessions"][0]
    assert set(first) == {"id", "starts_at", "capacity", "seats_left", "sold_out"}
    assert first["seats_left"] == 0 and first["sold_out"] is True
    assert body["sessions"][1]["seats_left"] == 1
    assert [s["starts_at"] for s in body["sessions"]] == sorted(s["starts_at"] for s in body["sessions"])


def test_T_CAT_011_the_list_item_carries_the_next_session_with_seats(seeded, api):
    item = api.get(LIST, {"q": "wheel"}).json()["results"][0]
    detail = api.get(f"{LIST}{WHEEL}/").json()
    first_with_room = next(s for s in detail["sessions"] if s["seats_left"] > 0)
    assert item["next_session"] == {"id": first_with_room["id"], "starts_at": first_with_room["starts_at"], "seats_left": first_with_room["seats_left"]}


def test_T_CAT_011_a_cancelled_booking_frees_its_seats(seeded, api):
    from booking.models import Booking

    Booking.objects.filter(session__class_type__slug=WHEEL).update(status="cancelled")
    assert api.get(f"{LIST}{WHEEL}/").json()["sessions"][0]["seats_left"] == 6


def test_T_CAT_012_past_sessions_are_hidden(db, now, api, make_class, make_session):
    class_type = make_class()
    past = make_session(class_type, starts_at=now - timedelta(hours=1))
    future = make_session(class_type, starts_at=now + timedelta(hours=1))
    ids = [s["id"] for s in api.get(f"{LIST}{class_type.slug}/").json()["sessions"]]
    assert ids == [future.id] and past.id not in ids


def test_T_CAT_012_a_session_that_starts_now_is_not_upcoming(db, now, api, make_class, make_session):
    class_type = make_class()
    make_session(class_type, starts_at=now)
    assert api.get(f"{LIST}{class_type.slug}/").json()["sessions"] == []
    assert api.get(LIST).json()["results"][0]["next_session"] is None


def test_T_CAT_013_an_unknown_slug(seeded, api):
    response = api.get(f"{LIST}nope/")
    assert response.status_code == 404
    assert response["Content-Type"].startswith("application/problem+json")
    assert response.json() == {"type": "/problems/not-found", "title": "Not found", "status": 404,
                               "detail": "We could not find that.", "code": "E_NOT_FOUND"}


@pytest.mark.parametrize("slug", ["A%20B", "UPPER", "a--b", "-a", "a_b", "x" * 61, "%3Cscript%3E", "caf%C3%A9"])
def test_T_CAT_014_a_malformed_slug_looks_the_same(seeded, api, slug):
    unknown = api.get(f"{LIST}nope/")
    response = api.get(f"{LIST}{slug}/")
    assert response.status_code == 404
    assert response.content == unknown.content
    assert response["Content-Type"] == unknown["Content-Type"]


def test_T_API_015_default_page_size_is_12(seeded, api, make_class):
    for n in range(7):
        make_class(slug=f"extra-{n}", title=f"Extra {n}")
    body = api.get(LIST).json()
    assert body["count"] == 13 and len(body["results"]) == 12
    assert body["next"] == "/api/v1/classes/?page=2"
    assert body["applied"]["page_size"] == 12 and body["applied"]["page"] == 1
    assert len(api.get(body["next"]).json()["results"]) == 1


def test_T_API_016_the_page_size_cap_is_enforced(seeded, api):
    assert api.get(LIST, {"page_size": "50"}).status_code == 200
    response = api.get(LIST, {"page_size": "51"})
    assert response.status_code == 400
    assert response.json()["code"] == "E_VALIDATION"
    assert response.json()["errors"][0]["field"] == "page_size"


def test_T_API_017_instants_end_with_z(seeded, api):
    detail = api.get(f"{LIST}{WHEEL}/").json()
    assert detail["sessions"] and all(ISO_Z.match(s["starts_at"]) for s in detail["sessions"])
    assert all(ISO_Z.match(r["next_session"]["starts_at"]) for r in api.get(LIST).json()["results"] if r["next_session"])


def test_T_API_017_instants_are_stored_in_utc(seeded):
    assert all(s.starts_at.utcoffset().total_seconds() == 0 for s in Session.objects.all())


def test_T_API_018_use_tz_is_on(settings):
    assert settings.USE_TZ is True
    assert settings.TIME_ZONE == "UTC"


def test_T_SEC_007_json_output_is_json(db, now, api, make_class):
    make_class(slug="evil", title="<script>alert(1)</script>")
    response = api.get(LIST)
    assert response["Content-Type"].startswith("application/json")
    assert response["X-Content-Type-Options"] == "nosniff"
    assert response.json()["results"][0]["title"] == "<script>alert(1)</script>"


def test_T_SEC_006_the_api_returns_text_as_typed(db, now, api, make_class):
    make_class(slug="typed", title="<b>Sam</b> & co")
    assert api.get(f"{LIST}typed/").json()["title"] == "<b>Sam</b> & co"


@pytest.mark.parametrize("name,value", [
    ("page", "٢"), ("page_size", "１"), ("min_duration", "٣٠"), ("max_duration", "٣٠"), ("max_price", "٧٠"),
])
def test_T_CAT_006_regression_numbers_are_ascii_digits_only(seeded, api, name, value):
    response = api.get(LIST, {name: value})
    assert response.status_code == 400
    assert response.json()["code"] == "E_VALIDATION"
    assert response.json()["errors"][0]["field"] == name
