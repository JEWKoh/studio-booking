"""F-DATA-04 and NF-SEC-14: the Django admin (features/data.feature, features/security.feature)."""
import json
from pathlib import Path

import pytest
from django.core.management import call_command
from django.utils.html import escape

from conftest import https_client

CORPUS = json.loads((Path(__file__).resolve().parents[2] / "contracts" / "hostile-inputs.json").read_text(encoding="utf-8"))


@pytest.fixture
def staff_client(db, django_user_model):
    user = django_user_model.objects.create_superuser("tester", "tester@example.com", "throwaway-test-password-2")
    client = https_client()
    client.force_login(user)
    return client


def test_T_DATA_014_staff_can_manage_classes(staff_client, monkeypatch):
    monkeypatch.setenv("DJANGO_ADMIN_PASSWORD", "throwaway-test-password-1")
    call_command("seed", "--anchor", "2027-01-04", verbosity=0)
    response = staff_client.get("/admin/booking/classtype/")
    assert response.status_code == 200
    page = response.content.decode()
    for title in ["Wheel throwing basics", "Hand-building bowls", "Glaze and finish", "Little hands clay play", "Mug making evening", "Advanced vase throwing"]:
        assert title in page


def test_T_DATA_015_visitor_cannot_read_the_admin(db):
    response = https_client().get("/admin/booking/classtype/")
    assert response.status_code == 302
    assert response["Location"].startswith("/admin/login/")


def test_T_DATA_016_booking_identity_fields_are_read_only(staff_client, make_booking):
    booking = make_booking()
    response = staff_client.get(f"/admin/booking/booking/{booking.pk}/change/")
    assert response.status_code == 200
    form = response.context["adminform"]
    assert {"reference", "version", "idempotency_key"} <= set(form.readonly_fields)
    page = response.content.decode()
    assert 'name="reference"' not in page
    assert 'name="version"' not in page


def test_T_DATA_016_booking_snapshot_cannot_change_after_creation(make_booking):
    booking = make_booking()
    booking.total = booking.total + 1
    with pytest.raises(ValueError):
        booking.save()
    booking.refresh_from_db()
    assert booking.total == booking.subtotal


def test_T_SEC_043_hostile_names_are_escaped_in_the_admin_list(staff_client, make_booking, make_session):
    session = make_session()
    values = [e["value"] for e in CORPUS["entries"] if e["expect"]["name"] == "stored_as_text" and len(e["value"]) <= 80]
    assert len(values) > 20
    for value in values:
        make_booking(session=session, name=value, participants=1)
    response = staff_client.get("/admin/booking/booking/")
    assert response.status_code == 200
    page = response.content.decode()
    for value in values:
        assert escape(value) in page, value
        if value.startswith("<") and value[1:2].isalpha():
            assert value not in page, value
    assert "<script>window.__pwned" not in page


def test_T_SEC_025_admin_has_its_own_policy(db):
    response = https_client().get("/admin/login/")
    policy = response["Content-Security-Policy-Report-Only"]
    assert "frame-ancestors 'none'" in policy
    assert "require-trusted-types-for" not in policy
    assert "script-src 'self'" in policy
    other = https_client().get("/nothing-here/")["Content-Security-Policy-Report-Only"]
    assert "require-trusted-types-for 'script'" in other
    assert policy != other


def test_T_DATA_016_bookings_cannot_be_added_in_the_admin(staff_client):
    assert staff_client.get("/admin/booking/booking/add/").status_code == 403


def test_T_DATA_016_bookings_cannot_be_changed_or_deleted_in_the_admin(staff_client, make_booking):
    booking = make_booking()
    change_url = f"/admin/booking/booking/{booking.pk}/change/"
    delete_url = f"/admin/booking/booking/{booking.pk}/delete/"
    assert staff_client.post(change_url, {"name": "Changed", "status": "cancelled"}).status_code == 403
    assert staff_client.post(delete_url, {"post": "yes"}).status_code == 403
    booking.refresh_from_db()
    assert booking.name != "Changed"
    assert booking.status != "cancelled"


def test_T_DATA_016_booking_can_still_be_listed_and_read_in_the_admin(staff_client, make_booking):
    booking = make_booking()
    assert staff_client.get("/admin/booking/booking/").status_code == 200
    assert staff_client.get(f"/admin/booking/booking/{booking.pk}/change/").status_code == 200
