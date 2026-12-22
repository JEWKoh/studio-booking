"""NF-TST-01 R2: every example in contracts/ is read by a backend contract test.

Later batches add the endpoint checks; this test keeps the files readable and paired.
"""
import json
from pathlib import Path

import pytest

CONTRACTS = Path(__file__).resolve().parents[2] / "contracts"
REQUESTS = sorted(CONTRACTS.glob("*.request.json"))
RESPONSES = sorted(CONTRACTS.glob("*.response.json"))


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def test_T_TST_001_contracts_folder_has_examples():
    assert len(REQUESTS) > 0
    assert len(REQUESTS) == len(RESPONSES)


@pytest.mark.parametrize("path", REQUESTS, ids=lambda p: p.name)
def test_T_TST_001_request_example_is_paired_and_shaped(path):
    request = load(path)
    response_path = path.with_name(path.name.replace(".request.", ".response."))
    assert response_path.exists(), f"{path.name} has no response example"
    assert request["method"] in {"GET", "POST", "PATCH", "DELETE"}
    assert request["path"].startswith("/")
    response = load(response_path)
    assert isinstance(response["status"], int)
    assert isinstance(response["body"], (dict, list, type(None), str))


def test_T_TST_001_hostile_inputs_file_is_valid_json():
    assert load(CONTRACTS / "hostile-inputs.json") is not None
