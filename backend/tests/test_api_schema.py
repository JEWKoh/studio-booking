"""NF-API-01, NF-API-04: the OpenAPI schema, the contract examples and the example check (features/quality.feature)."""
import json
import shutil
from pathlib import Path

import pytest
from django.core.management import CommandError, call_command

from booking.contract_check import check_example, load_schema

CONTRACTS = Path(__file__).resolve().parents[2] / "contracts"
SCHEMA_FILE = CONTRACTS / "openapi.json"
LATER_PARTS = ("/api/v1/bookings", "/api/v1/quotes", "/api/v1/discounts", "/api/v1/exchange-rates")


def pairs():
    return sorted((p, p.with_name(p.name.replace(".request.", ".response."))) for p in CONTRACTS.glob("*.request.json"))


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def test_T_API_019_the_schema_is_up_to_date(tmp_path):
    fresh = tmp_path / "openapi.json"
    call_command("spectacular", "--format", "openapi-json", "--file", str(fresh), verbosity=0)
    assert SCHEMA_FILE.exists(), "contracts/openapi.json is missing; run: python manage.py spectacular --format openapi-json --file ../contracts/openapi.json"
    assert fresh.read_text(encoding="utf-8") == SCHEMA_FILE.read_text(encoding="utf-8")


def test_T_API_014_paths_follow_the_convention():
    paths = read(SCHEMA_FILE)["paths"]
    assert paths
    resources = {"classes", "sessions", "bookings", "quotes", "discounts", "exchange-rates", "health"}
    for path in paths:
        parts = path.strip("/").split("/")
        assert parts[:2] == ["api", "v1"], path
        assert parts[2] in resources, path
        assert path.endswith("/"), path


def test_T_API_014_only_the_listed_verbs_are_offered():
    # Reads offer GET only; the quote, apply-code and booking-create paths offer POST only; a booking by reference offers GET and PATCH (SPEC.md 5.2, Part 6). No PUT or DELETE anywhere.
    post_only = {"/api/v1/quotes/", "/api/v1/discounts/apply/", "/api/v1/bookings/"}
    for path, item in read(SCHEMA_FILE)["paths"].items():
        allowed = {"post"} if path in post_only else {"get", "patch"} if path == "/api/v1/bookings/{reference}/" else {"get"}
        assert set(item) <= allowed | {"parameters"}, path


def test_T_API_020_examples_match_the_schema():
    schema = load_schema(SCHEMA_FILE)
    checked = []
    for request_file, response_file in pairs():
        request, response = read(request_file), read(response_file)
        if check_example(schema, request, response) is not None:
            checked.append(request_file.name)
    assert "classes.list.request.json" in checked and "classes.detail.request.json" in checked and "health.ok.request.json" in checked
    assert "errors.method-not-allowed.request.json" in checked
    assert "sessions.list.request.json" in checked and "sessions.list-invalid.request.json" in checked


def test_T_API_020_every_unchecked_example_belongs_to_a_later_part():
    schema = load_schema(SCHEMA_FILE)
    for request_file, response_file in pairs():
        request = read(request_file)
        if check_example(schema, request, read(response_file)) is None:
            assert request["path"].startswith(LATER_PARTS), request_file.name


def test_T_API_020_the_check_command_passes_on_the_real_contracts():
    call_command("check_contracts", verbosity=0)


def drifted_copy(tmp_path, mutate):
    folder = tmp_path / "contracts"
    folder.mkdir()
    shutil.copy(SCHEMA_FILE, folder / "openapi.json")
    request = read(CONTRACTS / "classes.list.request.json")
    response = read(CONTRACTS / "classes.list.response.json")
    mutate(response)
    (folder / "classes.list.request.json").write_text(json.dumps(request), encoding="utf-8")
    (folder / "classes.list.response.json").write_text(json.dumps(response), encoding="utf-8")
    return folder


def test_T_API_022_an_extra_field_is_caught(tmp_path):
    folder = drifted_copy(tmp_path, lambda r: r["body"]["results"][0].update({"surprise": 1}))
    with pytest.raises(CommandError):
        call_command("check_contracts", "--contracts", str(folder), verbosity=0)


def test_T_API_022_a_missing_field_a_wrong_type_and_a_wrong_status_are_caught(tmp_path):
    def missing(r):
        del r["body"]["results"][0]["price_per_person"]

    def wrong_type(r):
        r["body"]["results"][0]["price_per_person"] = 85

    def wrong_status(r):
        r["status"] = 201

    for n, mutate in enumerate([missing, wrong_type, wrong_status]):
        sub = tmp_path / str(n)
        sub.mkdir()
        folder = drifted_copy(sub, mutate)
        with pytest.raises(CommandError):
            call_command("check_contracts", "--contracts", str(folder), verbosity=0)


def test_T_API_022_an_unchanged_copy_passes(tmp_path):
    folder = drifted_copy(tmp_path, lambda r: None)
    call_command("check_contracts", "--contracts", str(folder), verbosity=0)
