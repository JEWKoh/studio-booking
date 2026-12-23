"""Studio facts (SPEC.md 5.7). Asia/Singapore is UTC+8 all year, so a fixed offset is exact and needs no time zone database (D-21)."""
from datetime import timedelta, timezone

STUDIO_OFFSET = timedelta(hours=8)
STUDIO_ZONE = timezone(STUDIO_OFFSET)
