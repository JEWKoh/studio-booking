"""NF-DB-01: the indexes match the filters the API offers (docs/DATA-MODEL.md section 6)."""
import re
from pathlib import Path

import pytest

from booking.models import Booking, ClassType, Session

DOCS = Path(__file__).resolve().parents[2] / "docs" / "DATA-MODEL.md"
INDEX = re.compile(r"USING (?:COVERING )?INDEX (\w+)")


def plans(now):
    one = Session.objects.first()
    return {
        "class by slug": ClassType.objects.filter(slug="wheel-throwing-basics"),
        "sessions by start date": Session.objects.filter(starts_at__gt=now, starts_at__lt=now.replace(year=now.year + 1)),
        "sessions of a class in time order": Session.objects.filter(class_type_id=one.class_type_id, starts_at__gt=now).order_by("starts_at"),
        "seats taken of a session": Booking.objects.filter(session_id=one.id, status="confirmed"),
        "classes by level": ClassType.objects.filter(level="beginner").order_by(),
        "classes by price": ClassType.objects.filter(price_per_person__lte="70.00").order_by(),
        "classes by duration": ClassType.objects.filter(duration_minutes__gte=90, duration_minutes__lte=120).order_by(),
        "classes ordered by title": ClassType.objects.order_by("title"),
        "classes ordered by price": ClassType.objects.order_by("price_per_person"),
    }


def plan_text(queryset):
    return queryset.explain()


def test_T_DB_001_the_plan_uses_the_index(seeded, now):
    for label, queryset in plans(now).items():
        text = plan_text(queryset)
        assert INDEX.search(text), f"{label}: {text}"


def test_T_DB_001_no_plan_scans_a_whole_table_without_an_index(seeded, now):
    for label, queryset in plans(now).items():
        for line in plan_text(queryset).splitlines():
            assert not re.search(r"\bSCAN \w+\s*$", line.strip()), f"{label}: {line}"


def test_T_DB_002_the_plans_are_recorded(seeded, now):
    docs = DOCS.read_text(encoding="utf-8")
    assert "Query plans (NF-DB-01)" in docs
    for label, queryset in plans(now).items():
        row = next((line for line in docs.splitlines() if line.startswith(f"| {label} |")), None)
        assert row, f"docs/DATA-MODEL.md has no plan row for: {label}"
        index = INDEX.search(plan_text(queryset)).group(1)
        assert index in row, f"{label}: the recorded plan does not name {index}"
