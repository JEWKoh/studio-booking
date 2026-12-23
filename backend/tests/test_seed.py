"""F-DATA-03: the seed command (features/data.feature)."""
from datetime import date, datetime, timedelta, timezone

import pytest
from django.contrib.auth import get_user_model
from django.core.management import CommandError, call_command
from django.db.models import Sum

from booking.models import Booking, ClassType, Session

ANCHOR = "2027-01-04"
SGT = timezone(timedelta(hours=8))


def seats_left(session):
    taken = session.bookings.filter(status="confirmed").aggregate(n=Sum("participants"))["n"] or 0
    return session.capacity - taken


@pytest.fixture(autouse=True)
def admin_password(monkeypatch):
    monkeypatch.setenv("DJANGO_ADMIN_PASSWORD", "throwaway-test-password-1")


def test_T_DATA_009_seed_creates_six_classes_and_14_days(db):
    call_command("seed", "--anchor", ANCHOR, verbosity=0)
    assert ClassType.objects.count() == 6
    days = {s.starts_at.astimezone(SGT).date() for s in Session.objects.all()}
    expected = {date(2027, 1, d) for d in range(5, 18)} - {date(2027, 1, 11)}
    assert days == expected
    assert all(d.weekday() != 0 for d in days)
    times = {s.starts_at.astimezone(SGT).strftime("%H:%M") for s in Session.objects.all()}
    assert times <= {"10:00", "14:00", "18:30"}
    assert set(ClassType.objects.values_list("slug", flat=True)) == {
        "wheel-throwing-basics", "hand-building-bowls", "glaze-and-finish",
        "little-hands-clay", "mug-making-evening", "advanced-vase-throwing",
    }


def test_T_DATA_010_seed_is_repeatable(db):
    call_command("seed", "--anchor", ANCHOR, verbosity=0)
    counts = (ClassType.objects.count(), Session.objects.count(), Booking.objects.count(), get_user_model().objects.count())
    call_command("seed", "--anchor", ANCHOR, verbosity=0)
    assert (ClassType.objects.count(), Session.objects.count(), Booking.objects.count(), get_user_model().objects.count()) == counts


def test_T_DATA_011_seed_has_a_sold_out_and_a_nearly_full_session(db):
    call_command("seed", "--anchor", ANCHOR, verbosity=0)
    left = [seats_left(s) for s in Session.objects.all()]
    assert left.count(0) == 1
    assert left.count(1) == 1
    assert min(left) == 0


def test_T_DATA_012_all_seeded_personal_data_is_fake(db):
    call_command("seed", "--anchor", ANCHOR, verbosity=0)
    emails = list(Booking.objects.values_list("email", flat=True))
    assert emails
    assert all(e.endswith("@example.com") for e in emails)


def test_T_DATA_013_staff_user_needs_a_generated_password(db, settings, monkeypatch):
    settings.DEBUG = False
    monkeypatch.delenv("DJANGO_ADMIN_PASSWORD", raising=False)
    with pytest.raises(CommandError) as error:
        call_command("seed", "--anchor", ANCHOR, verbosity=0)
    assert "DJANGO_ADMIN_PASSWORD" in str(error.value)
    assert get_user_model().objects.count() == 0


def test_T_DATA_013_staff_user_is_created_with_the_password_from_the_environment(db, settings, capsys):
    settings.DEBUG = False
    call_command("seed", "--anchor", ANCHOR)
    user = get_user_model().objects.get(username="staff")
    assert user.is_staff
    assert user.check_password("throwaway-test-password-1")
    out = capsys.readouterr()
    assert "throwaway-test-password-1" not in out.out + out.err


def test_T_DATA_009_default_anchor_is_today_in_the_studio_zone(db):
    call_command("seed", verbosity=0)
    today = datetime.now(SGT).date()
    days = {s.starts_at.astimezone(SGT).date() for s in Session.objects.all()}
    assert min(days) >= today
    assert max(days) <= today + timedelta(days=13)


def test_T_DATA_011_late_day_seed_keeps_sold_out_and_nearly_full_among_upcoming_sessions(db, monkeypatch):
    from booking import clock

    late = datetime(2027, 1, 5, 23, 0, tzinfo=SGT)  # after the last slot (18:30) of the anchor day
    monkeypatch.setattr(clock, "now", lambda: late)
    call_command("seed", "--anchor", "2027-01-05", verbosity=0)
    upcoming = [s for s in Session.objects.order_by("starts_at") if s.starts_at > late]
    left = {s.id: seats_left(s) for s in upcoming}
    assert list(left.values()).count(0) == 1
    assert list(left.values()).count(1) == 1
    first_class = [s for s in upcoming if s.class_type.slug == "wheel-throwing-basics"]
    assert [left[first_class[0].id], left[first_class[1].id]] == [0, 1]
    started = Session.objects.filter(starts_at__lte=late)
    assert started.exists()
    assert not Booking.objects.filter(session__in=started).exists()
