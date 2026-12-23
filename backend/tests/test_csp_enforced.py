"""NF-SEC-08 (features/security.feature): the policy is enforced and Trusted Types are required (SECURITY.md section 5)."""
import pytest
from django.conf import settings as django_settings
from django.test import override_settings

from conftest import https_client
from test_spa_serving import INDEX, directives, nonce_in_header, nonce_in_root

ENFORCED = "Content-Security-Policy"
REPORT_ONLY = "Content-Security-Policy-Report-Only"
PATHS = ["/", "/classes/", "/api/v1/health/", "/api/v1/classes/", "/admin/login/", "/no-such-file.js"]


@pytest.fixture
def built(tmp_path):
    (tmp_path / "index.html").write_text(INDEX)
    with override_settings(WHITENOISE_ROOT=str(tmp_path), FRONTEND_DIST=str(tmp_path)):
        yield tmp_path


@pytest.mark.parametrize("path", PATHS)
def test_T_SEC_026_the_header_is_enforced_on_every_kind_of_response(db, built, path):
    response = https_client(raise_request_exception=False).get(path)
    assert ENFORCED in response, path
    assert REPORT_ONLY not in response, path


def test_T_SEC_026_the_setting_is_the_enforced_one():
    assert django_settings.SECURE_CSP
    assert not django_settings.SECURE_CSP_REPORT_ONLY


def test_T_SEC_027_trusted_types_are_required_for_scripts(db, built):
    d = directives(https_client(raise_request_exception=False).get("/"))
    assert d["require-trusted-types-for"] == ["'script'"]
    assert d["trusted-types"] == ["angular", "angular#bundler"]


def test_T_SEC_027_the_admin_is_the_only_page_without_trusted_types(db, built):
    admin = https_client(raise_request_exception=False).get("/admin/login/")[ENFORCED]
    assert "require-trusted-types-for" not in admin
    assert "trusted-types" not in admin
    assert "script-src 'self'" in admin


def test_T_SEC_028_the_page_carries_what_the_app_needs_to_run_under_the_policy(db, built):
    response = https_client(raise_request_exception=False).get("/")
    d = directives(response)
    assert nonce_in_header(response) == nonce_in_root(response)
    assert d["script-src"] == ["'self'"]
    assert d["connect-src"] == ["'self'"]
    assert d["style-src"][0] == "'self'"
    assert "unsafe-inline" not in response[ENFORCED]
    assert "unsafe-eval" not in response[ENFORCED]
    assert 'src="theme-init.js"' in response.content.decode()
