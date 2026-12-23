"""F-API-01, NF-API-01: problem error body, health, routes, verbs and the shared body reader (features/catalog.feature)."""
import json

import pytest
from django.db import OperationalError
from django.test import override_settings

from booking.models import Booking, ClassType, Session

PROBLEM_KEYS = {"type", "title", "status", "detail", "code"}


def assert_problem(response, status, code):
    assert response.status_code == status
    assert response["Content-Type"].startswith("application/problem+json")
    body = response.json()
    assert PROBLEM_KEYS <= set(body)
    assert body["status"] == status and body["code"] == code
    assert body["type"].startswith("/problems/")
    return body


def test_T_API_001_health_is_up(db, api):
    response = api.get("/api/v1/health/")
    assert response.status_code == 200
    assert response["Content-Type"].startswith("application/json")
    assert response.json() == {"status": "ok", "database": "ok"}


def test_T_API_001_health_answers_busy_when_the_database_is_down(db, api, monkeypatch):
    def down(*args, **kwargs):
        raise OperationalError("secret-detail-marker unable to open database file")

    monkeypatch.setattr(ClassType.objects, "exists", down, raising=False)
    monkeypatch.setattr("booking.api.database_is_reachable", down, raising=False)
    response = api.get("/api/v1/health/")
    body = assert_problem(response, 503, "E_BUSY")
    assert response["Retry-After"] == "1"
    assert "secret-detail-marker" not in json.dumps(body)


def test_T_API_002_an_unknown_route_is_a_problem_body(db, api):
    for path in ["/api/v1/nope/", "/api/v1/classes/a/b/", "/api/v2/classes/", "/api/"]:
        body = assert_problem(api.get(path), 404, "E_NOT_FOUND")
        assert body["detail"] == "We could not find that."


def test_T_API_003_delete_is_not_allowed(seeded, api):
    response = api.delete("/api/v1/classes/wheel-throwing-basics/")
    body = assert_problem(response, 405, "E_METHOD_NOT_ALLOWED")
    assert body["detail"] == "That action is not available here."
    assert "GET" in response["Allow"] and "DELETE" not in response["Allow"]


@pytest.mark.parametrize("path", ["/api/v1/classes/", "/api/v1/classes/wheel-throwing-basics/", "/api/v1/health/"])
def test_T_API_013_put_and_delete_are_refused(seeded, api, path):
    for method in (api.put, api.delete, api.post, api.patch):
        response = method(path, data="{}", content_type="application/json")
        assert_problem(response, 405, "E_METHOD_NOT_ALLOWED")
        assert response["Allow"]


def test_T_API_012_get_changes_nothing(seeded, api):
    def snapshot():
        return [list(model.objects.order_by("pk").values()) for model in (ClassType, Session, Booking)]

    before = snapshot()
    for path in ["/api/v1/health/", "/api/v1/classes/", "/api/v1/classes/?q=wheel&day=tue", "/api/v1/classes/wheel-throwing-basics/", "/api/v1/classes/nope/"]:
        api.get(path)
    assert snapshot() == before


@override_settings(ROOT_URLCONF="urls_body")
def test_T_API_004_wrong_content_type(db, api):
    response = api.post("/api/v1/echo/", data="{}", content_type="text/plain")
    body = assert_problem(response, 415, "E_UNSUPPORTED_MEDIA_TYPE")
    assert body["detail"] == "Only JSON is accepted."


@override_settings(ROOT_URLCONF="urls_body")
@pytest.mark.parametrize("content_type", ["application/x-www-form-urlencoded", "multipart/form-data; boundary=x", "application/jsonx", "application/xml"])
def test_T_API_004_other_content_types_are_refused(db, api, content_type):
    assert_problem(api.post("/api/v1/echo/", data="{}", content_type=content_type), 415, "E_UNSUPPORTED_MEDIA_TYPE")


@override_settings(ROOT_URLCONF="urls_body")
def test_T_API_004_json_with_a_charset_is_accepted(db, api):
    response = api.post("/api/v1/echo/", data='{"a": 1}', content_type="application/json; charset=utf-8")
    assert response.status_code == 200 and response.json() == {"keys": ["a"]}


@override_settings(ROOT_URLCONF="urls_body")
def test_T_API_005_body_too_large(db, api):
    padding = "x" * 16384
    body = json.dumps({"a": padding})
    assert len(body.encode()) > 16384
    response = api.post("/api/v1/echo/", data=body, content_type="application/json")
    assert_problem(response, 413, "E_PAYLOAD_TOO_LARGE")


@override_settings(ROOT_URLCONF="urls_body")
def test_T_API_005_a_body_of_exactly_the_cap_is_read(db, api):
    base = json.dumps({"a": ""})
    body = json.dumps({"a": "x" * (16384 - len(base))})
    assert len(body.encode()) == 16384
    assert api.post("/api/v1/echo/", data=body, content_type="application/json").status_code == 200


@override_settings(ROOT_URLCONF="urls_body")
def test_T_API_005_size_is_checked_before_the_json(db, api):
    response = api.post("/api/v1/echo/", data="{" + "x" * 20000, content_type="application/json")
    assert_problem(response, 413, "E_PAYLOAD_TOO_LARGE")


@override_settings(ROOT_URLCONF="urls_body")
def test_T_API_005_content_type_is_checked_before_the_size(db, api):
    response = api.post("/api/v1/echo/", data="x" * 20000, content_type="text/plain")
    assert_problem(response, 415, "E_UNSUPPORTED_MEDIA_TYPE")


@override_settings(ROOT_URLCONF="urls_body")
@pytest.mark.parametrize("raw", ["{", "  ", "not json", "[1, 2]", '"text"', "null", "42", '{"a": NaN}', b"\xff\xfe{}"])
def test_T_API_006_broken_json(db, api, raw):
    response = api.post("/api/v1/echo/", data=raw, content_type="application/json")
    body = assert_problem(response, 400, "E_MALFORMED_JSON")
    assert body["detail"] == "The request could not be read."


@override_settings(ROOT_URLCONF="urls_body")
def test_T_API_004_a_post_without_a_body_has_no_content_type(db, api):
    assert_problem(api.post("/api/v1/echo/"), 415, "E_UNSUPPORTED_MEDIA_TYPE")


@override_settings(ROOT_URLCONF="urls_body")
def test_T_API_006_a_valid_object_is_read(db, api):
    response = api.post("/api/v1/echo/", data='{"b": 1, "a": 2}', content_type="application/json")
    assert response.json() == {"keys": ["a", "b"]}


def test_T_API_007_raw_input_is_not_echoed(seeded, api):
    hostile = "<script>alert(1)</script>"
    response = api.get("/api/v1/classes/", {"level": hostile})
    body = assert_problem(response, 400, "E_VALIDATION")
    text = response.content.decode()
    assert "script" not in text and "alert" not in text
    assert body["errors"][0]["field"] == "level"
    assert set(body["errors"][0]) == {"field", "code", "message"}


def test_T_API_007_an_unknown_parameter_name_is_not_echoed(seeded, api):
    response = api.get("/api/v1/classes/", {"<script>": "1"})
    assert response.status_code == 400
    assert "script" not in response.content.decode()


def test_T_API_007_a_server_error_has_no_detail(seeded, api, monkeypatch):
    def boom(*args, **kwargs):
        raise RuntimeError("secret-detail-marker SELECT * FROM booking_booking")

    monkeypatch.setattr("booking.api.parse_class_query", boom)
    response = api.get("/api/v1/classes/")
    body = assert_problem(response, 500, "E_INTERNAL")
    assert "secret-detail-marker" not in response.content.decode()
    assert body["detail"] == "Something went wrong on our side. Nothing was booked."
