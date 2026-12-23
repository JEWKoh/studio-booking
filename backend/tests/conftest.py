"""Shared fixtures for the backend tests (batch 1.2)."""
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest
from django.test import Client

ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789"  # SPEC.md 5.5 reference alphabet
SGT = timezone(timedelta(hours=8))  # Asia/Singapore, UTC+8, no daylight saving (SPEC.md 5.7, D-21)


@pytest.fixture(autouse=True)
def fresh_throttle_counters():
    """Throttle counters live in the cache of the process. Each test starts with empty counters; no rate is changed (F-RATE-03)."""
    from django.core.cache import cache

    cache.clear()
    yield
    cache.clear()


class HttpsClient(Client):
    """Test client whose requests are HTTPS, because DEBUG-off settings redirect plain HTTP (D-38)."""

    def generic(self, method, path, *args, secure=True, **kwargs):
        return super().generic(method, path, *args, secure=True, **kwargs)


def https_client(**kwargs):
    return HttpsClient(**kwargs)


@pytest.fixture
def make_class(db):
    from booking.models import ClassType

    def make(**overrides):
        values = {
            "slug": "wheel-throwing-basics",
            "title": "Wheel throwing basics",
            "summary": "Centre clay and pull a small cylinder.",
            "description": "A first session at the wheel.",
            "level": "beginner",
            "duration_minutes": 120,
            "price_per_person": Decimal("85.00"),
            "currency": "SGD",
            "min_age": 16,
            "max_group_size": 4,
            "included": "Clay, tools, apron.",
            "what_to_bring": "Closed shoes.",
            "accessibility_notes": "Step-free entrance.",
            "cancellation_policy": "Free until 24 hours before.",
            "tags": "wheel beginner",
            "picture": "wheel",
        }
        values.update(overrides)
        return ClassType.objects.create(**values)

    return make


@pytest.fixture
def make_session(make_class):
    from booking.models import ClassType, Session

    def make(class_type=None, starts_at=None, capacity=6):
        class_type = class_type or ClassType.objects.first() or make_class()
        starts_at = starts_at or datetime(2027, 1, 5, 10, 0, tzinfo=SGT)
        return Session.objects.create(class_type=class_type, starts_at=starts_at, capacity=capacity)

    return make


@pytest.fixture
def make_booking(make_session):
    from booking.models import Booking

    counter = {"n": 0}

    def make(session=None, **overrides):
        counter["n"] += 1
        session = session or make_session()
        unit = session.class_type.price_per_person
        participants = overrides.get("participants", 2)
        values = {
            "reference": "KC-AAAAAA" + ALPHABET[counter["n"] // 30] + ALPHABET[counter["n"] % 30],
            "name": "Fake Person",
            "email": "fake@example.com",
            "participants": participants,
            "status": "confirmed",
            "session": session,
            "idempotency_key": uuid.uuid4(),
            "class_title": session.class_type.title,
            "unit_price": unit,
            "currency": "SGD",
            "subtotal": unit * participants,
            "discount_code": "",
            "discount_amount": Decimal("0.00"),
            "total": unit * participants,
        }
        values.update(overrides)
        return Booking.objects.create(**values)

    return make


# Batch 2.2: read API fixtures. The clock is frozen so the fixed anchor date of SPEC.md 5.7 stays in the future.
FROZEN_NOW = datetime(2027, 1, 4, 2, 0, tzinfo=timezone.utc)


@pytest.fixture
def now(monkeypatch):
    from booking import clock

    monkeypatch.setattr(clock, "now", lambda: FROZEN_NOW)
    return FROZEN_NOW


@pytest.fixture
def seeded(db, now, monkeypatch):
    from django.core.management import call_command

    monkeypatch.setenv("DJANGO_ADMIN_PASSWORD", "throwaway-test-password-1")
    call_command("seed", "--anchor", "2027-01-04", verbosity=0)


@pytest.fixture
def api():
    return https_client(raise_request_exception=False)
