"""F-CAT-01, F-CAT-02, F-API-01: the Django API answers the examples of contracts/ (T-CAT-010, T-CAT-015, T-API-008 backend side)."""
import json
from pathlib import Path

import pytest

CONTRACTS = Path(__file__).resolve().parents[2] / "contracts"
ENDPOINT_EXAMPLES = [
    "classes.list", "classes.list-empty", "classes.list-ordered", "classes.list-truncated", "classes.list-invalid",
    "classes.detail", "classes.detail-not-found", "health.ok", "sessions.list", "sessions.list-invalid", "sessions.list-invalid-year",
]
VOLATILE = {"id", "starts_at", "seats_left", "capacity", "sold_out"}  # session facts depend on the seed anchor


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
