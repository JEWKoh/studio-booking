"""NF-SEC-05, NF-SEC-06, NF-SEC-07, NF-SEC-20 (features/security.feature). DEBUG is off in every test."""
import json
import os
import secrets
import subprocess
import sys
from pathlib import Path

import pytest
from django.test import override_settings

from conftest import https_client

BACKEND = Path(__file__).resolve().parents[1]
# Random sentinel values: the tests look for them in the output, so they must be unique to this run.
SECRET = "k" + secrets.token_urlsafe(48)
PASSWORD = "p" + secrets.token_urlsafe(24)

PROBE = (
    "import json, studio.settings as s;"
    "print(json.dumps({k: getattr(s, k, None) for k in ["
    "'DEBUG', 'SECURE_HSTS_SECONDS', 'SECURE_SSL_REDIRECT', 'SESSION_COOKIE_SECURE', 'CSRF_COOKIE_SECURE', "
    "'SECURE_HSTS_INCLUDE_SUBDOMAINS', 'SECURE_HSTS_PRELOAD', 'ALLOWED_HOSTS']}))"
)


def load_settings(**env):
    base = {
        "PATH": os.environ.get("PATH", ""),
        "DJANGO_SETTINGS_MODULE": "studio.settings",
        "DJANGO_DEBUG": "0",
        "DJANGO_SECRET_KEY": SECRET,
        "DJANGO_ALLOWED_HOSTS": "127.0.0.1,localhost",
        "DJANGO_ADMIN_PASSWORD": PASSWORD,
    }
    for key, value in env.items():
        if value is None:
            base.pop(key, None)
        else:
            base[key] = value
    return subprocess.run([sys.executable, "-c", PROBE], cwd=BACKEND, env=base, capture_output=True, text=True, timeout=60)


def test_T_SEC_016_missing_secret_stops_the_start():
    result = load_settings(DJANGO_SECRET_KEY=None)
    assert result.returncode != 0
    assert "DJANGO_SECRET_KEY" in result.stderr


@pytest.mark.parametrize("name", ["DJANGO_ALLOWED_HOSTS", "DJANGO_ADMIN_PASSWORD"])
def test_T_SEC_016_every_required_variable_is_checked(name):
    result = load_settings(**{name: None})
    assert result.returncode != 0
    assert name in result.stderr


def test_T_SEC_017_no_secret_is_printed():
    for missing in ["DJANGO_SECRET_KEY", "DJANGO_ADMIN_PASSWORD", "DJANGO_ALLOWED_HOSTS"]:
        result = load_settings(**{missing: None})
        output = result.stdout + result.stderr
        assert SECRET not in output
        assert PASSWORD not in output


def test_T_SEC_018_host_not_in_allowed_hosts_is_refused(settings):
    settings.ALLOWED_HOSTS = ["127.0.0.1"]
    assert https_client(raise_request_exception=False).get("/", HTTP_HOST="evil.example").status_code == 400


def test_T_SEC_019_security_headers_are_present(db):
    response = https_client(raise_request_exception=False).get("/admin/login/")
    assert response["X-Content-Type-Options"] == "nosniff"
    assert response["Referrer-Policy"] == "same-origin"
    assert response["Cross-Origin-Opener-Policy"] == "same-origin"


def test_T_SEC_019_headers_are_on_an_error_page_too(db):
    response = https_client(raise_request_exception=False).get("/no-such-file.js")
    assert response.status_code == 404
    assert response["X-Content-Type-Options"] == "nosniff"
    assert response["Cross-Origin-Opener-Policy"] == "same-origin"


def test_T_SEC_020_clickjacking_is_blocked(db):
    response = https_client(raise_request_exception=False).get("/admin/login/")
    assert response["X-Frame-Options"] == "DENY"
    assert "frame-ancestors 'none'" in response["Content-Security-Policy-Report-Only"]
    assert "frame-ancestors 'none'" in https_client(raise_request_exception=False).get("/no-such-file.js")["Content-Security-Policy-Report-Only"]


def test_T_SEC_021_hsts_is_on_for_https_runs():
    settings = json.loads(load_settings().stdout)
    assert settings["DEBUG"] is False
    assert settings["SECURE_HSTS_SECONDS"] >= 31536000
    assert settings["SECURE_HSTS_INCLUDE_SUBDOMAINS"] is True
    assert settings["SECURE_HSTS_PRELOAD"] is True
    assert settings["SECURE_SSL_REDIRECT"] is True
    assert settings["SESSION_COOKIE_SECURE"] is True
    assert settings["CSRF_COOKIE_SECURE"] is True


def test_T_SEC_021_hsts_is_off_for_a_local_http_run():
    result = load_settings(DJANGO_LOCAL_HTTP="1")
    assert result.returncode == 0, result.stderr
    settings = json.loads(result.stdout)
    assert settings["SECURE_HSTS_SECONDS"] == 0
    assert settings["SECURE_SSL_REDIRECT"] is False
    assert settings["SESSION_COOKIE_SECURE"] is False
    assert settings["CSRF_COOKIE_SECURE"] is False


def test_T_SEC_021_django_deploy_check_passes_with_the_ci_values():
    env = {
        "PATH": os.environ.get("PATH", ""),
        "DJANGO_DEBUG": "0",
        "DJANGO_ALLOWED_HOSTS": "127.0.0.1,localhost",
        "DJANGO_SECRET_KEY": "abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ",
        "DJANGO_ADMIN_PASSWORD": PASSWORD,
    }
    result = subprocess.run(
        [sys.executable, "manage.py", "check", "--deploy", "--fail-level", "WARNING"],
        cwd=BACKEND, env=env, capture_output=True, text=True, timeout=120,
    )
    assert result.returncode == 0, result.stdout + result.stderr


@override_settings(ROOT_URLCONF="urls_boom")
def test_T_SEC_022_no_stack_trace_in_a_500(db, settings):
    assert settings.DEBUG is False
    response = https_client(raise_request_exception=False).get("/boom/")
    assert response.status_code == 500
    body = response.content.decode()
    for leaked in ["Traceback", "SECRET_KEY", "DJANGO_", "SELECT ", "secret-detail-marker", "boom_view"]:
        assert leaked not in body


def test_T_SEC_023_report_only_header_on_a_response(db):
    response = https_client(raise_request_exception=False).get("/api/v1/health/")
    assert "Content-Security-Policy-Report-Only" in response
    assert "Content-Security-Policy" not in response


def test_T_SEC_024_header_has_no_inline_allowance(db):
    for path in ["/api/v1/health/", "/admin/login/"]:
        policy = https_client(raise_request_exception=False).get(path)["Content-Security-Policy-Report-Only"]
        script = [d for d in policy.split(";") if d.strip().startswith("script-src")]
        assert script, policy
        assert "unsafe-inline" not in script[0]
        assert "unsafe-eval" not in script[0]


def test_T_SEC_053_no_cors_headers(db):
    response = https_client(raise_request_exception=False).get("/api/v1/classes/", HTTP_ORIGIN="https://evil.example")
    assert not [h for h in response.headers if h.lower().startswith("access-control-")]
    preflight = https_client(raise_request_exception=False).options("/api/v1/classes/", HTTP_ORIGIN="https://evil.example", HTTP_ACCESS_CONTROL_REQUEST_METHOD="GET")
    assert not [h for h in preflight.headers if h.lower().startswith("access-control-")]


def test_T_SEC_054_no_cookie_from_the_api(db):
    response = https_client(raise_request_exception=False).get("/api/v1/classes/")
    assert "Set-Cookie" not in response.headers
    assert not response.cookies
