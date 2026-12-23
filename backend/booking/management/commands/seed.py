"""manage.py seed [--anchor YYYY-MM-DD] (F-DATA-03, docs/DATA-MODEL.md section 9, SPEC.md 5.7).

Repeatable: every row is looked up by a natural key first. All personal data is fake (example.com).
The staff password is read from DJANGO_ADMIN_PASSWORD and is never printed.
"""
import os
import uuid
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from booking.models import Booking, ClassType, Session

STUDIO_ZONE = timezone(timedelta(hours=8))  # Asia/Singapore is UTC+8 all year (SPEC.md 5.7, D-21)
SLOTS = [time(10, 0), time(14, 0), time(18, 30)]
STAFF_USERNAME = "staff"
KEY_NAMESPACE = uuid.UUID("5d3c8a0e-6f1f-4a4e-9a52-0b8b1d6f7a10")
REFERENCE_ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789"

# slug, title, level, minutes, price, min age, max group, seats, picture
CLASSES = [
    ("wheel-throwing-basics", "Wheel throwing basics", "beginner", 120, "85.00", 16, 4, 6, "wheel"),
    ("hand-building-bowls", "Hand-building bowls", "beginner", 90, "65.00", 12, 4, 8, "bowl"),
    ("glaze-and-finish", "Glaze and finish", "intermediate", 90, "55.00", 12, 4, 8, "glaze"),
    ("little-hands-clay", "Little hands clay play", "beginner", 60, "40.00", 6, 4, 6, "kids"),
    ("mug-making-evening", "Mug making evening", "intermediate", 150, "95.00", 16, 4, 6, "mug"),
    ("advanced-vase-throwing", "Advanced vase throwing", "advanced", 180, "120.00", 18, 4, 4, "vase"),
]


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
    help = "Create the six classes, 14 days of sessions, fake bookings and (with a password) the staff user."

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
            if password:
                self.staff(password)
        self.stdout.write(f"Seeded {len(classes)} classes and {len(sessions)} sessions from {anchor.isoformat()}.")

    def class_row(self, row):
        slug, title, level, minutes, price, min_age, group, _seats, picture = row
        obj, _ = ClassType.objects.get_or_create(
            slug=slug,
            defaults={
                "title": title,
                "summary": f"{title}: a small-group clay class at the studio.",
                "description": f"{title} is a fictional class of this demo studio. Original text for the project.",
                "level": level,
                "duration_minutes": minutes,
                "price_per_person": Decimal(price),
                "currency": "SGD",
                "min_age": min_age,
                "max_group_size": group,
                "included": "Clay, tools, an apron and one firing.",
                "what_to_bring": "Closed shoes and clothes that may get clay on them.",
                "accessibility_notes": "Step-free entrance and a seated work station on request.",
                "cancellation_policy": "Cancel free of charge until 24 hours before the class.",
                "tags": f"{level} clay",
                "picture": picture,
            },
        )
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
                seats = CLASSES[index][7]
                session, _ = Session.objects.get_or_create(
                    class_type=class_type, starts_at=starts_at, defaults={"capacity": seats}
                )
                made.append(session)
        return made

    def bookings(self, sessions):
        # First session of the first class: sold out (4 + 2 of 6). Second one: nearly full (4 + 1 of 6).
        first_class = [s for s in sessions if s.class_type.slug == CLASSES[0][0]]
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

    def staff(self, password):
        user, _ = get_user_model().objects.get_or_create(username=STAFF_USERNAME)
        user.is_staff = True
        user.is_superuser = True
        user.set_password(password)
        user.save()
