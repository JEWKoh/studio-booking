"""F-DATA-01 and F-DATA-02: constraints, protection, UTC storage, migrations (features/data.feature)."""
import os
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

import pytest
from django.core.management import call_command
from django.db import IntegrityError, connection, transaction
from django.db.models import CharField, F, Func, ProtectedError, Value

BACKEND = Path(__file__).resolve().parents[1]


def test_T_DATA_001_negative_price_is_refused_by_the_database(make_class):
    with pytest.raises(IntegrityError), transaction.atomic():
        make_class(price_per_person=Decimal("-1.00"))


@pytest.mark.parametrize("participants", [0, 5])
def test_T_DATA_002_participants_outside_1_to_4_are_refused_by_the_database(make_booking, participants):
    with pytest.raises(IntegrityError), transaction.atomic():
        make_booking(participants=participants)


def test_T_DATA_002_participants_1_and_4_are_accepted(make_booking, make_session):
    session = make_session()
    make_booking(session=session, participants=1)
    make_booking(session=session, participants=4)


def test_T_DATA_003_duplicate_slug_is_refused(make_class):
    make_class(slug="wheel-throwing-basics")
    with pytest.raises(IntegrityError), transaction.atomic():
        make_class(slug="wheel-throwing-basics")


def test_T_DATA_004_class_with_sessions_cannot_be_deleted(make_booking):
    booking = make_booking()
    class_type = booking.session.class_type
    with pytest.raises(ProtectedError):
        class_type.delete()
    with pytest.raises(ProtectedError):
        booking.session.delete()
    booking.refresh_from_db()
    assert booking.pk is not None


def test_T_DATA_005_timestamps_are_stored_in_utc(make_session):
    from booking.models import Session

    from conftest import SGT

    session = make_session(starts_at=datetime(2027, 1, 5, 10, 0, tzinfo=SGT))
    stored = Session.objects.get(pk=session.pk).starts_at
    assert stored == datetime(2027, 1, 5, 2, 0, tzinfo=timezone.utc)
    assert stored.utcoffset().total_seconds() == 0
    # What the database holds, read as text through SQLite's own date function: 02:00 UTC.
    text = Session.objects.filter(pk=session.pk).annotate(
        raw=Func(Value("%Y-%m-%d %H:%M"), F("starts_at"), function="strftime", output_field=CharField())
    ).values_list("raw", flat=True).get()
    assert text == "2027-01-05 02:00"


@pytest.mark.django_db(transaction=True)
def test_T_DATA_006_migrations_apply_to_an_empty_database():
    call_command("migrate", "booking", "zero", verbosity=0)
    assert "booking_booking" not in connection.introspection.table_names()
    call_command("migrate", verbosity=0)
    assert "booking_booking" in connection.introspection.table_names()


@pytest.mark.django_db(transaction=True)
def test_T_DATA_007_migrations_reverse():
    call_command("migrate", "booking", "zero", verbosity=0)
    names = connection.introspection.table_names()
    assert not [n for n in names if n.startswith("booking_")]
    call_command("migrate", verbosity=0)


@pytest.mark.django_db
def test_T_DATA_008_models_and_migrations_agree():
    call_command("makemigrations", "--check", "--dry-run", verbosity=0)


def test_T_DATA_008_model_change_without_migration_is_caught(tmp_path):
    work = tmp_path / "backend"
    shutil.copytree(BACKEND, work, ignore=shutil.ignore_patterns(".local", ".pytest_cache", "__pycache__", "tests"))
    (work / ".local").mkdir()
    models = work / "booking" / "models.py"
    text = models.read_text(encoding="utf-8")
    marker = "class ClassType(models.Model):\n"
    assert marker in text
    models.write_text(text.replace(marker, marker + "    drift_probe = models.IntegerField(default=0)\n", 1), encoding="utf-8")
    result = subprocess.run(
        [sys.executable, "manage.py", "makemigrations", "--check", "--dry-run"],
        cwd=work,
        capture_output=True,
        text=True,
        timeout=120,
    )
    assert result.returncode != 0


def test_T_DATA_006_migrate_works_on_a_fresh_checkout_without_the_local_folder(tmp_path):
    work = tmp_path / "backend"
    shutil.copytree(BACKEND, work, ignore=shutil.ignore_patterns(".local", ".pytest_cache", "__pycache__", "tests"))
    assert not (work / ".local").exists()
    result = subprocess.run(
        [sys.executable, "manage.py", "migrate", "--noinput"],
        cwd=work,
        env=dict(os.environ),
        capture_output=True,
        text=True,
        timeout=120,
    )
    assert result.returncode == 0, result.stderr[-500:]
    assert (work / ".local" / "db.sqlite3").is_file()
