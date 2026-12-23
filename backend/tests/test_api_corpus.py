"""NF-SEC-15: the hostile corpus on the search API and the corpus file itself (contracts/hostile-inputs.json)."""
import json
from pathlib import Path

import pytest

CORPUS_FILE = Path(__file__).resolve().parents[2] / "contracts" / "hostile-inputs.json"
CORPUS = json.loads(CORPUS_FILE.read_text(encoding="utf-8"))
REQUIRED_CATEGORIES = {
    "script-tag", "event-handler", "javascript-url", "svg", "template", "bidi", "zero-width", "long-string", "nul",
    "crlf", "sql", "ics-injection", "markup-other", "unicode", "path", "email-shaped",
}


def value_of(entry):
    if "generate" in entry:
        return entry["generate"]["repeat"] * entry["generate"]["times"]
    return entry["value"]


def test_T_SEC_045_corpus_file_is_valid():
    entries = CORPUS["entries"]
    assert {e["category"] for e in entries} >= REQUIRED_CATEGORIES
    ids = [e["id"] for e in entries]
    assert len(ids) == len(set(ids))
    for entry in entries:
        assert entry["id"] and entry["category"] and entry["label"]
        assert ("value" in entry) != ("generate" in entry), entry["id"]
        assert set(entry["expect"]) >= {"name", "email", "discount_code", "search_q"}, entry["id"]
        assert entry["expect"]["search_q"]["status"] == 200


@pytest.mark.parametrize("entry", CORPUS["entries"], ids=lambda e: e["id"])
def test_T_SEC_044_corpus_values_on_search(seeded, api, entry):
    value = value_of(entry)
    response = api.get("/api/v1/classes/", {"q": value})
    expected = entry["expect"]["search_q"]
    assert response.status_code == expected["status"] == 200
    assert response["Content-Type"].startswith("application/json")
    body = response.json()
    assert body["applied"]["q_truncated"] is expected["q_truncated"]
    assert len(body["applied"]["q"]) <= 64
    forbidden = entry.get("never_expect_in_output")
    if forbidden:
        assert forbidden not in json.dumps(body["applied"])
    assert body["count"] == len(body["results"]) or body["count"] > 12
