"""The one place that reads the current time, so tests can freeze it (SPEC.md 5.7: the anchor date 2027-01-04 must stay in the future)."""
from datetime import datetime, timezone


def now():
    return datetime.now(timezone.utc)
