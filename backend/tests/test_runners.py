"""NF-TST-01: the backend runner is pytest-django, started from backend/ (DECISIONS.md D-19)."""
import sys

import django
import pytest
from django.conf import settings


def test_T_TST_001_pytest_django_runs_with_the_studio_settings():
    assert settings.SETTINGS_MODULE == "studio.settings"
    assert django.VERSION[:2] == (6, 1)
    assert sys.version_info >= (3, 12)


def test_T_TST_001_pytest_plugins_are_installed(pytestconfig):
    names = {p.__name__ for p in pytestconfig.pluginmanager.get_plugins() if hasattr(p, "__name__")}
    assert "pytest_django.plugin" in names
    assert "pytest_cov.plugin" in names


@pytest.mark.django_db
def test_T_TST_001_database_fixture_works():
    from django.db import connection

    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")
        assert cursor.fetchone() == (1,)
