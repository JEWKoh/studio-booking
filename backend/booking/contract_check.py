"""Checks one contracts/ example against contracts/openapi.json (NF-API-04 R2, D-15).

Objects with declared properties are closed here: an example with a field the schema does not know is a mismatch, so a
drifted example is caught (T-API-022). The Problem schema stays open because error bodies carry extras (SPEC.md 5.3).
"""
import copy
import json
import re
from pathlib import Path

from jsonschema import Draft202012Validator

PROBLEM_SCHEMA = "Problem"
PROBLEM_TYPE = "application/problem+json"


class ContractMismatch(Exception):
    pass


def load_schema(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def close_objects(node, skip=()):
    """A copy of a schema in which every object with properties refuses unknown properties."""
    node = copy.deepcopy(node)

    def walk(value, name=None):
        if isinstance(value, dict):
            if "properties" in value and name not in skip:
                value.setdefault("additionalProperties", False)
            for key, child in value.items():
                walk(child, key if value.get("properties") is None else None)
            for key, child in (value.get("properties") or {}).items():
                walk(child)
        elif isinstance(value, list):
            for child in value:
                walk(child)

    walk(node)
    return node


def match_operation(schema, method, path):
    for template, item in schema["paths"].items():
        pattern = "^" + re.sub(r"\\\{[^}]+\\\}", "[^/]+", re.escape(template)) + "$"
        if re.match(pattern, path) and method.lower() in item:
            return item[method.lower()]
    return None


def validate_body(schema, subschema, body, where, closed=True):
    components = schema.get("components", {})
    wrapper = {**subschema, "components": components}
    if closed:
        components_closed = {
            "schemas": {name: (value if name == PROBLEM_SCHEMA else close_objects(value)) for name, value in components.get("schemas", {}).items()}
        }
        wrapper = {**close_objects(subschema), "components": components_closed}
    errors = sorted(Draft202012Validator(wrapper).iter_errors(body), key=lambda e: list(e.absolute_path))
    if errors:
        first = errors[0]
        location = "$" + "".join(f"[{p!r}]" for p in first.absolute_path)
        raise ContractMismatch(f"{where}: {location}: {first.message[:200]}")


def media_type(headers):
    value = {k.lower(): v for k, v in (headers or {}).items()}.get("content-type", "")
    return value.split(";")[0].strip().lower()


def check_example(schema, request, response):
    """Raise ContractMismatch when the example disagrees with the schema. Return None when the schema has no such path
    and the example is not an error body (the endpoint arrives in a later Part), else a short note on what was checked."""
    status = response["status"]
    operation = match_operation(schema, request["method"], request["path"])
    if operation is None:
        if status >= 400:
            if media_type(response.get("headers")) != PROBLEM_TYPE:
                raise ContractMismatch(f"status {status} must use {PROBLEM_TYPE}")
            validate_body(schema, {"$ref": f"#/components/schemas/{PROBLEM_SCHEMA}"}, response["body"], "error body", closed=False)
            return "problem"
        return None

    declared = {p["name"] for p in operation.get("parameters", []) if p.get("in") == "query"}
    unknown = set(request.get("query", {})) - declared
    if unknown:
        raise ContractMismatch(f"query parameters the schema does not have: {sorted(unknown)}")
    if str(status) not in operation["responses"]:
        raise ContractMismatch(f"status {status} is not declared for {request['method']} {request['path']}")
    content = operation["responses"][str(status)].get("content", {})
    kind = media_type(response.get("headers"))
    if kind not in content:
        raise ContractMismatch(f"content type {kind!r} is not declared for status {status}")
    validate_body(schema, content[kind]["schema"], response["body"], f"status {status} body", closed=kind != PROBLEM_TYPE)
    return f"{request['method']} {request['path']} {status}"
