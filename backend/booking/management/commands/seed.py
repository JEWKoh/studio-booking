"""manage.py seed [--anchor YYYY-MM-DD] (F-DATA-03, docs/DATA-MODEL.md section 9, SPEC.md 5.7).

Repeatable: every row is looked up by a natural key first. All personal data is fake (example.com).
The staff password is read from DJANGO_ADMIN_PASSWORD and is never printed.
"""
import json
import os
import uuid
from datetime import date, datetime, time, timedelta
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from booking import clock
from booking.models import Booking, ClassType, DiscountCode, ExchangeRate, Session
from booking.studio import STUDIO_ZONE

SLOTS = [time(10, 0), time(14, 0), time(18, 30)]
STAFF_USERNAME = "staff"
KEY_NAMESPACE = uuid.UUID("5d3c8a0e-6f1f-4a4e-9a52-0b8b1d6f7a10")
REFERENCE_ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789"

# The six classes live in contracts/seed.json, which DemoBookingApi reads too (SPEC.md 5.1, D-23).
SEED_FILE = Path(__file__).resolve().parents[4] / "contracts" / "seed.json"
_SEED = json.loads(SEED_FILE.read_text(encoding="utf-8"))
CLASSES = _SEED["classes"]
DISCOUNT_CODES = _SEED["discount_codes"]
# The sample rates are in contracts/rates.sample.json, which DemoBookingApi reads too (SPEC.md 5.1, D-30).
RATES = json.loads((SEED_FILE.parent / "rates.sample.json").read_text(encoding="utf-8"))["results"]


def studio_today():
    return datetime.now(STUDIO_ZONE).date()


def parse_anchor(text):
    try:
        return date.fromisoformat(text)
    except ValueError as error:
        raise CommandError("--anchor must be a date like 2027-01-04.") from error


def fake_reference(n):
    # Fixed, valid, fake references (SPEC.md 5.5 alphabet): KC-SEEDxxxx.
    return "KC-SEED" + REFERENCE_ALPHABET[n // 30] + REFERENCE_ALPHABET[n % 30]


class Command(BaseCommand):
    help = "Create the six classes, 14 days of sessions, fake bookings, the sample codes and rates and (with a password) the staff user."

    def add_arguments(self, parser):
        parser.add_argument("--anchor", help="first day, YYYY-MM-DD (default: today in the studio zone)")

    def handle(self, *args, **options):
        password = os.environ.get("DJANGO_ADMIN_PASSWORD", "")
        if not password and not settings.DEBUG:
            raise CommandError("The environment variable DJANGO_ADMIN_PASSWORD is required when DEBUG is off.")
        anchor = parse_anchor(options["anchor"]) if options.get("anchor") else studio_today()

        with transaction.atomic():
            classes = [self.class_row(row) for row in CLASSES]
            sessions = self.sessions(classes, anchor)
            self.bookings(sessions)
            self.pricing()
            if password:
                self.staff(password)
        self.stdout.write(f"Seeded {len(classes)} classes and {len(sessions)} sessions from {anchor.isoformat()}.")

    def class_row(self, row):
        fields = {k: v for k, v in row.items() if k not in {"slug", "seats_per_session"}}
        fields["price_per_person"] = Decimal(fields["price_per_person"])
        obj, _ = ClassType.objects.get_or_create(slug=row["slug"], defaults=fields)
        return obj

    def sessions(self, classes, anchor):
        made = []
        for offset in range(14):
            day = anchor + timedelta(days=offset)
            if day.weekday() == 0:  # the studio is closed on Mondays
                continue
            for index, class_type in enumerate(classes):
                slot = SLOTS[(index + day.toordinal()) % len(SLOTS)]
                starts_at = datetime.combine(day, slot, tzinfo=STUDIO_ZONE)
                seats = CLASSES[index]["seats_per_session"]
                session, _ = Session.objects.get_or_create(
                    class_type=class_type, starts_at=starts_at, defaults={"capacity": seats}
                )
                made.append(session)
        return made

    def bookings(self, sessions):
        # First upcoming session of the first class: sold out (4 + 2 of 6). Second one: nearly full (4 + 1 of 6).
        # Only upcoming sessions count: the API lists no others, so a late-day seed must not use sessions that have started (D-78).
        now = clock.now()
        first_class = [s for s in sessions if s.class_type.slug == CLASSES[0]["slug"] and s.starts_at > now]
        plans = [(first_class[0], [4, 2]), (first_class[1], [4, 1])] if len(first_class) >= 2 else []
        n = 0
        for session, group_sizes in plans:
            for participants in group_sizes:
                n += 1
                self.booking(n, session, participants)

    def booking(self, n, session, participants):
        reference = fake_reference(n)
        unit = session.class_type.price_per_person
        Booking.objects.get_or_create(
            reference=reference,
            defaults={
                "name": f"Seed Guest {n}",
                "email": f"seed.guest{n}@example.com",
                "participants": participants,
                "status": "confirmed",
                "session": session,
                "idempotency_key": uuid.uuid5(KEY_NAMESPACE, reference),
                "class_title": session.class_type.title,
                "unit_price": unit,
                "currency": session.class_type.currency,
                "subtotal": unit * participants,
                "discount_code": "",
                "discount_amount": Decimal("0.00"),
                "total": unit * participants,
            },
        )

    def pricing(self):
        for row in DISCOUNT_CODES:
            DiscountCode.objects.get_or_create(
                code=row["code"],
                defaults={
                    "kind": row["kind"],
                    "value": Decimal(row["value"]),
                    "valid_from": datetime.fromisoformat(row["valid_from"]),
                    "valid_until": datetime.fromisoformat(row["valid_until"]),
                    "max_total_uses": row["max_total_uses"],
                    "min_participants": row["min_participants"],
                    "is_sample": row["is_sample"],
                },
            )
        for row in RATES:
            ExchangeRate.objects.get_or_create(
                currency=row["currency"], as_of=date.fromisoformat(row["as_of"]), defaults={"rate": Decimal(row["rate"]), "is_sample": row["is_sample"]}
            )

    def staff(self, password):
        user, _ = get_user_model().objects.get_or_create(username=STAFF_USERNAME)
        user.is_staff = True
        user.is_superuser = True
        user.set_password(password)
        user.save()
