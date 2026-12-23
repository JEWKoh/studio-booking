"""Booking creation (F-BOOK-01 to F-BOOK-05) and management (F-MAN-01 to F-MAN-04): fields of SPEC.md 5.5, the check order of SPEC.md 5.3 and the write.

Steps 6 to 12 for POST /api/v1/bookings/. The whole decision runs in one transaction, so a refused booking leaves no trace
(the discount use and the booking are written last). Steps 3 to 14 of GET and PATCH /api/v1/bookings/{reference}/ are in the
second half of this file. Logs and mail hold no name and no e-mail (NF-SEC-13).
"""
import hashlib
import hmac
import json
import logging
import re
import secrets
from dataclasses import dataclass
from datetime import date, timezone
from decimal import Decimal

from django.core.mail import EmailMessage
from django.db import transaction
from django.db.models import F

from .catalog import upcoming_sessions
from .errors import ApiError
from .models import Booking, DiscountCode, Session
from .pricing import CURRENCIES, money_text, rate_text
from .quote import SHOWN_TOTAL, build_quote, usable_code
from .studio import STUDIO_ZONE
from .validation import REFERENCE, ValidationFailure, clean_participants, clean_text, fail, problem, refuse_unknown_fields

logger = logging.getLogger("booking.api")

BOOKING_FIELDS = ("session", "participants", "name", "email", "discount_code", "shown_total", "display_currency")
REFERENCE_ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789"
REFERENCE_TRIES = 20
MAX_ALTERNATIVES = 3
MAX_ROW_ID = 2**63 - 1  # a larger id can not exist and SQLite can not take it as a parameter
KEY_PATTERN = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$", re.ASCII)
ABSENT = object()


@dataclass
class BookingRequest:
    key: str
    session_id: int
    participants: int
    name: str
    email: str
    code: object = ABSENT  # the raw JSON value; anything unusable is E_DISCOUNT_INVALID at step 9
    shown_total: Decimal | None = None
    display_currency: str | None = None

    def fingerprint(self):
        """The same booking asked twice gives the same text, whatever the order of the JSON keys."""
        canonical = json.dumps(
            {
                "session": self.session_id, "participants": self.participants, "name": self.name, "email": self.email,
                "discount_code": None if self.code is ABSENT else self.code,
                "shown_total": None if self.shown_total is None else str(self.shown_total), "display_currency": self.display_currency,
            },
            sort_keys=True, ensure_ascii=True,
        )
        return hashlib.sha256(canonical.encode("ascii")).hexdigest()


def clean_email(value):
    """SPEC.md 5.5: at most 254 characters, one @, a local part, a domain with a dot, no spaces. Stored as typed."""
    text = clean_text("email", value, min_length=1, max_length=254)
    local, at, domain = text.partition("@")
    if not at or "@" in domain or not local or "." not in domain or not domain.strip(".") or re.search(r"\s", text):
        fail("email", "invalid_email", "Enter an e-mail like name@example.com.")
    return text


def parse_booking(body, key):
    """Step 6: unknown fields, then the header and every field. All problems are listed."""
    refuse_unknown_fields(body, allowed=BOOKING_FIELDS)
    errors = []
    result = BookingRequest("", 1, 1, "", "")

    def check(name, convert_value):
        try:
            return convert_value(body[name])
        except ValidationFailure as failure:
            errors.extend(failure.errors)
            return None

    def required(name, convert_value):
        if name not in body:
            errors.append(problem(name, "required", "This is required."))
            return None
        return check(name, convert_value)

    def session_id(value):
        if isinstance(value, bool) or not isinstance(value, int) or value < 1:
            fail("session", "invalid_session", "Choose a session.")
        return value

    def idempotency_key(value):
        if not isinstance(value, str) or not KEY_PATTERN.fullmatch(value):
            fail("Idempotency-Key", "invalid_key", "Send an Idempotency-Key header with a UUID version 4 in lower case.")
        return value

    def shown(value):
        if not isinstance(value, str) or not SHOWN_TOTAL.fullmatch(value):
            fail("shown_total", "invalid_amount", "Use an amount like 170.00.")
        return Decimal(value)

    def currency(value):
        if not isinstance(value, str) or value not in CURRENCIES:
            fail("display_currency", "invalid_choice", "Choose SGD, USD, EUR, GBP or JPY.")
        return value

    if key is None:
        errors.append(problem("Idempotency-Key", "required", "Send an Idempotency-Key header."))
    else:
        try:
            result.key = idempotency_key(key)
        except ValidationFailure as failure:
            errors.extend(failure.errors)
    result.session_id = required("session", session_id) or 1
    result.participants = required("participants", clean_participants) or 1
    result.name = required("name", lambda v: clean_text("name", v, min_length=1, max_length=80)) or ""
    result.email = required("email", clean_email) or ""
    if body.get("discount_code") is not None:
        result.code = body["discount_code"]
    if body.get("shown_total") is not None:
        result.shown_total = check("shown_total", shown)
    if body.get("display_currency") is not None:
        result.display_currency = check("display_currency", currency)
    if errors:
        raise ValidationFailure(errors)
    return result


def draw_reference():
    """KC- and 8 characters of the alphabet of SPEC.md 5.5, from the operating system's random source (D-31)."""
    return "KC-" + "".join(secrets.choice(REFERENCE_ALPHABET) for _ in range(8))


def new_reference():
    for _ in range(REFERENCE_TRIES):
        reference = draw_reference()
        if not Booking.objects.filter(reference=reference).exists():
            return reference
    raise RuntimeError("no free booking reference")


def alternatives_for(session, participants, now):
    """Up to 3 sessions of the same class with enough seats, nearest in time first picked, listed by start time."""
    candidates = list(upcoming_sessions(now).filter(class_type=session.class_type_id, seats_left__gte=participants).exclude(pk=session.pk))
    nearest = sorted(candidates, key=lambda s: (abs(s.starts_at - session.starts_at), s.starts_at, s.pk))[:MAX_ALTERNATIVES]
    return [
        {
            "id": s.pk,
            "starts_at": s.starts_at.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "class_slug": session.class_type.slug,
            "class_title": session.class_type.title,
            "seats_left": s.seats_left,
        }
        for s in sorted(nearest, key=lambda s: (s.starts_at, s.pk))
    ]


def take_discount_use(code):
    """Step 12: one use, by one conditional UPDATE, so two bookings can not both take the last one (SPEC.md 5.6)."""
    taken = DiscountCode.objects.filter(pk=code.pk, used_count__lt=F("max_total_uses")).update(used_count=F("used_count") + 1)
    if not taken:
        raise ApiError("E_DISCOUNT_INVALID")


def create_booking(request, now):
    """Steps 7 to 12. Returns (booking, replayed). Raises ApiError; the transaction is then rolled back."""
    fingerprint = request.fingerprint()
    with transaction.atomic():
        original = Booking.objects.select_related("session__class_type").filter(idempotency_key=request.key).first()
        if original is not None:  # 7
            if original.request_fingerprint != fingerprint:
                raise ApiError("E_IDEMPOTENCY_CONFLICT")
            return original, True

        session = None
        if request.session_id <= MAX_ROW_ID:
            session = Session.objects.select_related("class_type").filter(pk=request.session_id).first()
        if session is None:  # 8
            raise ApiError("E_NOT_FOUND")
        if session.starts_at <= now:
            raise ApiError("E_SESSION_CLOSED")
        class_type = session.class_type
        code = usable_code(request.code, class_type, request.participants, now) if request.code is not ABSENT else None  # 9
        quote = build_quote(class_type, request.participants, code, request.display_currency, now)
        if request.shown_total is not None and request.shown_total != Decimal(quote["total"]):  # 10
            raise ApiError("E_PRICE_CHANGED", extras={"quote": quote})
        seats = upcoming_sessions(now).get(pk=session.pk).seats_left
        if seats < request.participants:  # 11
            raise ApiError("E_SESSION_FULL", extras={"alternatives": alternatives_for(session, request.participants, now)})

        display = quote["display"]
        booking = Booking.objects.create(  # 12
            reference=new_reference(),
            name=request.name,
            email=request.email,
            participants=request.participants,
            status="confirmed",
            session=session,
            idempotency_key=request.key,
            request_fingerprint=fingerprint,
            discount=code,
            class_title=class_type.title,
            unit_price=Decimal(quote["unit_price"]),
            currency=quote["currency"],
            subtotal=Decimal(quote["subtotal"]),
            discount_code=code.code if code else "",
            discount_amount=Decimal(quote["discount_amount"]),
            total=Decimal(quote["total"]),
            display_currency=display["currency"] if display else None,
            rate=Decimal(display["rate"]) if display else None,
            rate_as_of=date.fromisoformat(display["rate_as_of"]) if display else None,
            converted_total=Decimal(display["converted_total"]) if display else None,
            rate_is_sample=display["is_sample"] if display else None,
        )
        if code is not None:
            take_discount_use(code)
    return booking, False


def snapshot_of(booking):
    """The write-once snapshot as the API shows it (SPEC.md 5.6). Amounts have the digits of their currency."""
    shown = booking.display_currency is not None
    return {
        "class_title": booking.class_title,
        "unit_price": money_text(booking.unit_price, booking.currency),
        "currency": booking.currency,
        "participants": booking.participants,
        "subtotal": money_text(booking.subtotal, booking.currency),
        "discount_code": booking.discount_code or None,
        "discount_amount": money_text(booking.discount_amount, booking.currency),
        "total": money_text(booking.total, booking.currency),
        "display_currency": booking.display_currency,
        "rate": rate_text(booking.rate) if shown and booking.rate is not None else None,
        "rate_as_of": booking.rate_as_of.isoformat() if shown and booking.rate_as_of else None,
        "converted_total": money_text(booking.converted_total, booking.display_currency) if shown and booking.converted_total is not None else None,
        "rate_is_sample": booking.rate_is_sample if shown else None,
    }


def booking_data(booking):
    session = booking.session
    return {
        "reference": booking.reference,
        "status": booking.status,
        "version": booking.version,
        "name": booking.name,
        "email": booking.email,
        "participants": booking.participants,
        "session": {
            "id": session.pk,
            "starts_at": session.starts_at,
            "class_slug": session.class_type.slug,
            "class_title": session.class_type.title,
        },
        "price_snapshot": snapshot_of(booking),
        "created_at": booking.created_at,
        "updated_at": booking.updated_at,
    }


MANAGE_FIELDS = ("status", "session")
EMAIL_HEADER = "X-Booking-Email"
VERSION_HEADER = re.compile(r'^"([0-9]{1,9})"$', re.ASCII)
NEVER_MATCHES = -1


def clean_proof_email(value):
    """Step 3 (GET) or 6 (PATCH): the e-mail header is present and follows the e-mail rule of SPEC.md 5.5."""
    if value is None:
        fail(EMAIL_HEADER, "required", "Send an X-Booking-Email header.")
    try:
        return clean_email(value)
    except ValidationFailure:
        fail(EMAIL_HEADER, "invalid_email", "Enter an e-mail like name@example.com.")


def parse_manage(body):
    """Step 6 of PATCH: exactly one of status (cancelled or confirmed) and session (an id). Returns (kind, value)."""
    refuse_unknown_fields(body, allowed=MANAGE_FIELDS)
    if len(body) != 1:
        fail("status", "one_action", "Send exactly one of status and session.")
    if "status" in body:
        if body["status"] not in ("cancelled", "confirmed") or not isinstance(body["status"], str):
            fail("status", "invalid_choice", "Choose cancelled or confirmed.")
        return "status", body["status"]
    value = body["session"]
    if isinstance(value, bool) or not isinstance(value, int) or value < 1:
        fail("session", "invalid_session", "Choose a session.")
    return "session", value


def parse_if_match(raw):
    """Step 7: the header must be there (428). A value that is not a quoted version never matches (412 at step 9)."""
    if raw is None:
        raise ApiError("E_PRECONDITION_REQUIRED")
    found = VERSION_HEADER.fullmatch(raw.strip())
    return int(found.group(1)) if found else NEVER_MATCHES


def find_booking(reference, email):
    """Steps 4 and 8: a malformed or unknown reference and a wrong e-mail all fail the same way (E_NOT_FOUND)."""
    booking = None
    if REFERENCE.fullmatch(reference):
        booking = Booking.objects.select_related("session__class_type").filter(reference=reference).first()
    same = booking is not None and hmac.compare_digest(booking.email.casefold().encode(), email.casefold().encode())
    if not same:
        raise ApiError("E_NOT_FOUND")
    return booking


def give_back_discount_use(booking):
    if booking.discount_id is not None:
        DiscountCode.objects.filter(pk=booking.discount_id, used_count__gt=0).update(used_count=F("used_count") - 1)


def seats_left_of(session, now):
    return upcoming_sessions(now).get(pk=session.pk).seats_left


def manage_booking(reference, email, version, action, now):
    """Steps 8 to 14 of PATCH in one transaction (a write lock from the first read, so two edits are told apart by the version)."""
    kind, value = action
    with transaction.atomic():
        booking = find_booking(reference, email)  # 8
        if booking.version != version:  # 9
            raise ApiError("E_VERSION_CONFLICT")
        target = None
        if kind == "session":  # 10
            target = Session.objects.select_related("class_type").filter(pk=value).first() if value <= MAX_ROW_ID else None
            if target is None:
                raise ApiError("E_NOT_FOUND")
            if target.class_type_id != booking.session.class_type_id or target.pk == booking.session_id:
                fail("session", "invalid_session", "Choose another time of the same class.")
        restore = kind == "status" and value == "confirmed"
        if booking.status != ("cancelled" if restore else "confirmed"):  # 11
            raise ApiError("E_STATE_CONFLICT")
        if booking.session.starts_at <= now or (target is not None and target.starts_at <= now):  # 12
            raise ApiError("E_SESSION_CLOSED")
        if restore or kind == "session":  # 13
            seat_session = target or booking.session
            if seats_left_of(seat_session, now) < booking.participants:
                raise ApiError("E_SESSION_FULL", extras={"alternatives": alternatives_for(seat_session, booking.participants, now)})
        if restore and booking.discount_id is not None:  # 14
            take_discount_use(booking.discount)
        if kind == "session":
            booking.session = target
        else:
            booking.status = value
            if not restore:
                give_back_discount_use(booking)
        booking.version += 1
        booking.save(update_fields=["status", "session", "version", "updated_at"])
    return booking


def send_confirmation(booking):
    """One console message with the reference, class, studio time and SGD total. No name in it, no line break from the visitor.

    The e-mail address was checked for control characters (clean_text) before the booking was made. A failed mailer never
    undoes a booking, and the log holds the error type only.
    """
    starts = booking.session.starts_at.astimezone(STUDIO_ZONE)
    body = (
        f"Your booking {booking.reference} at Kiln and Clay Studio is confirmed.\n\n"
        f"Class: {booking.class_title}\n"
        f"Time: {starts:%A %d %B %Y}, {starts:%H:%M} SGT, Asia/Singapore\n"
        f"People: {booking.participants}\n"
        f"Total: {booking.currency} {money_text(booking.total, booking.currency)} (nothing is charged online)\n"
    )
    try:
        EmailMessage(subject=f"Booking {booking.reference} confirmed", body=body, to=[booking.email]).send()
    except Exception as error:  # noqa: BLE001 - the booking stands; only the type is logged
        logger.error("confirmation mail failed for %s: %s", booking.reference, type(error).__name__)
