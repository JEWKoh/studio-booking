"""NF-SEC-09 (features/security.feature): Django serves the built Angular app on one origin with the nonce.

The tests build a small stand-in for the Angular output in a temporary folder and point the settings at it
(WHITENOISE_ROOT, FRONTEND_DIST), so they do not need the Angular build to exist.
"""
import re

import pytest
from django.test import override_settings

from conftest import https_client

INDEX = (
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Studio booking</title><base href="/">'
    '<script src="theme-init.js"></script><link rel="stylesheet" href="styles-AAAA1111.css"></head>'
    '<body><app-root></app-root><script src="main-BBBB2222.js" type="module"></script></body></html>'
)
HEADER = "Content-Security-Policy-Report-Only"


@pytest.fixture
def built(tmp_path):
    (tmp_path / "index.html").write_text(INDEX)
    (tmp_path / "main-BBBB2222.js").write_text("console.log('hashed');")
    (tmp_path / "styles-AAAA1111.css").write_text("body{margin:0}")
    (tmp_path / "theme-init.js").write_text("// theme")
    with override_settings(WHITENOISE_ROOT=str(tmp_path), FRONTEND_DIST=str(tmp_path)):
        yield tmp_path


@pytest.fixture
def client(built):
    # The client is made inside the override, so its middleware stack reads the temporary folder.
    return https_client(raise_request_exception=False)


def directives(response):
    policy = response[HEADER]
    return {part.split()[0]: part.split()[1:] for part in policy.split(";") if part.strip()}


def nonce_in_header(response):
    found = re.findall(r"'nonce-([^']+)'", response[HEADER])
    assert len(found) == 1, response[HEADER]
    return found[0]


def nonce_in_root(response):
    found = re.findall(r'<app-root ngCspNonce="([^"]+)"', response.content.decode())
    assert len(found) == 1, response.content.decode()
    return found[0]


def test_T_SEC_029_the_nonce_in_the_header_and_in_the_root_element_is_the_same_within_one_response(client):
    response = client.get("/")
    assert response.status_code == 200
    assert nonce_in_header(response) == nonce_in_root(response)


def test_T_SEC_029_the_nonce_differs_between_responses(client):
    first, second = client.get("/"), client.get("/")
    assert nonce_in_root(first) != nonce_in_root(second)
    assert nonce_in_header(first) != nonce_in_header(second)
    assert len(nonce_in_root(first)) >= 16


def test_T_SEC_029_the_rest_of_the_page_is_served_unchanged(client):
    body = client.get("/").content.decode()
    assert body.replace(' ngCspNonce="' + nonce_in_root_text(body) + '"', "") == INDEX
    assert client.get("/", HTTP_ACCEPT="text/html")["Content-Type"].startswith("text/html")
    assert client.get("/")["Cache-Control"] == "no-cache"


def nonce_in_root_text(body):
    return re.search(r'ngCspNonce="([^"]+)"', body).group(1)


def test_T_SEC_029_a_page_address_inside_the_app_gets_index_html_so_a_reload_works(client):
    for path in ["/classes/", "/classes/wheel-throwing-basics/", "/book/time/", "/some/unknown/page/"]:
        response = client.get(path)
        assert response.status_code == 200, path
        assert nonce_in_header(response) == nonce_in_root(response)


def test_T_SEC_029_index_html_is_not_served_as_a_plain_file_without_a_nonce(client):
    response = client.get("/index.html")
    assert response.status_code == 200
    assert nonce_in_header(response) == nonce_in_root(response)


def test_T_SEC_029_api_and_admin_addresses_are_not_taken_over_by_the_app(client, db):
    assert client.get("/api/v1/no-such-endpoint/").json()["code"] == "E_NOT_FOUND"
    assert client.get("/api/v1/health/").status_code == 200
    assert client.get("/admin/login/").status_code == 200
    assert b"<app-root" not in client.get("/admin/login/").content


def test_T_SEC_029_a_missing_file_is_a_404_not_the_app(client):
    response = client.get("/missing-ZZZZ9999.js")
    assert response.status_code == 404
    assert b"<app-root" not in response.content


def test_T_SEC_029_only_get_and_head_reach_the_app(client):
    assert client.post("/").status_code == 405
    assert client.head("/").status_code == 200


def test_T_SEC_029_a_missing_build_is_a_404_that_names_no_path(tmp_path):
    with override_settings(WHITENOISE_ROOT=str(tmp_path), FRONTEND_DIST=str(tmp_path)):
        response = https_client(raise_request_exception=False).get("/")
    assert response.status_code == 404
    assert str(tmp_path) not in response.content.decode()


def test_T_SEC_030_the_policy_is_the_strict_one_in_the_report_only_header(client):
    response = client.get("/")
    assert "Content-Security-Policy" not in response  # enforced from batch 7.4 (SPEC.md 5.9)
    d = directives(response)
    assert d["script-src"] == ["'self'"]
    assert d["default-src"] == ["'self'"]
    assert d["style-src"][0] == "'self'" and d["style-src"][1].startswith("'nonce-")
    assert d["frame-ancestors"] == ["'none'"] and d["object-src"] == ["'none'"]
    assert d["require-trusted-types-for"] == ["'script'"] and d["trusted-types"] == ["angular", "angular#bundler"]


def test_T_SEC_030_no_directive_has_unsafe_inline_or_unsafe_eval(client):
    policy = client.get("/")[HEADER]
    assert "unsafe-inline" not in policy
    assert "unsafe-eval" not in policy


def test_T_SEC_031_a_hashed_script_is_served_with_200_from_the_same_origin(client):
    response = client.get("/main-BBBB2222.js")
    assert response.status_code == 200
    content = b"".join(response.streaming_content) if response.streaming else response.content
    assert b"hashed" in content
    assert "javascript" in response["Content-Type"]
    assert "Access-Control-Allow-Origin" not in response


def test_T_SEC_031_the_stylesheet_and_the_theme_script_are_served_too(client):
    assert client.get("/styles-AAAA1111.css").status_code == 200
    assert client.get("/theme-init.js").status_code == 200
