"""Class list query rules and the queries behind the read API (F-CAT-01, F-CAT-02, SPEC.md 5.5 and 5.8)."""
import re
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from decimal import Decimal
from urllib.parse import urlencode

from django.db.models import DateTimeField, Exists, ExpressionWrapper, F, IntegerField, OuterRef, Q, Subquery, Sum, Value
from django.db.models.functions import Coalesce, ExtractIsoWeekDay, Greatest

from . import clock
from .models import LEVELS, SLUG_VALIDATOR, Booking, ClassType, Session
from .studio import STUDIO_OFFSET, STUDIO_ZONE
from .validation import SAFE_FIELD_NAME, UNKNOWN_FIELD_NAME, ValidationFailure, normalise_search, problem

PARAMETERS = ("q", "level", "max_price", "min_duration", "max_duration", "day", "ordering", "page", "page_size")
DAYS = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")
ORDERINGS = {"title": "title", "price": "price_per_person"}
DEFAULT_ORDERING = "title"
DEFAULT_PAGE_SIZE = 12
MAX_PAGE_SIZE = 50
PRICE = re.compile(r"^\d{1,6}(\.\d{1,2})?$", re.ASCII)
WHOLE = re.compile(r"^\d{1,9}$", re.ASCII)


@dataclass
class ClassQuery:
    q: str = ""
    q_truncated: bool = False
    level: str | None = None
    max_price: Decimal | None = None
    min_duration: int | None = None
    max_duration: int | None = None
    day: str | None = None
    ordering: str = DEFAULT_ORDERING
    page: int = 1
    page_size: int = DEFAULT_PAGE_SIZE

    def applied(self):
        out = {"q": self.q, "q_truncated": self.q_truncated}
        if self.level:
            out["level"] = self.level
        if self.max_price is not None:
            out["max_price"] = f"{self.max_price:.2f}"
        if self.min_duration is not None:
            out["min_duration"] = self.min_duration
        if self.max_duration is not None:
            out["max_duration"] = self.max_duration
        if self.day:
            out["day"] = self.day
        out.update({"ordering": self.ordering, "page": self.page, "page_size": self.page_size})
        return out


def collect_values(query, allowed):
    """Split a query string into (errors, values): unknown and repeated parameters are refused, empty ones are dropped."""
    errors = []
    values = {}
    for name in query.keys():
        if name not in allowed:
            safe = name if SAFE_FIELD_NAME.fullmatch(name) else UNKNOWN_FIELD_NAME
            errors.append(problem(safe, "unknown_parameter", "This parameter is not accepted."))
        elif len(query.getlist(name)) > 1:
            errors.append(problem(name, "repeated", "Give this parameter once."))
        elif query.get(name) != "":
            values[name] = query.get(name)
    return errors, values


def parse_class_query(query):
    """Validate the query string of GET /api/v1/classes/. Unknown and repeated parameters are refused (D-42, D-45)."""
    errors, values = collect_values(query, PARAMETERS)

    result = ClassQuery()

    def check(name, convert):
        if name in values and not any(e["field"] == name for e in errors):
            try:
                setattr(result, name, convert(values[name]))
            except ValidationFailure as failure:
                errors.extend({**e, "field": name} for e in failure.errors)

    def refuse(code, message):
        raise ValidationFailure([problem("", code, message)])

    def level(v):
        if v not in {key for key, _ in LEVELS}:
            refuse("invalid_choice", "Choose beginner, intermediate or advanced.")
        return v

    def price(v):
        if not PRICE.fullmatch(v):
            refuse("invalid_price", "Use an amount like 70 or 70.00.")
        return Decimal(v)

    def duration(v):
        if not WHOLE.fullmatch(v) or not 1 <= int(v) <= 1440:
            refuse("out_of_range", "Use whole minutes from 1 to 1440.")
        return int(v)

    def day(v):
        if v not in DAYS:
            refuse("invalid_choice", "Choose mon, tue, wed, thu, fri, sat or sun.")
        return v

    def ordering(v):
        if v.removeprefix("-") not in {*ORDERINGS, "next_session"}:
            refuse("invalid_choice", "Choose title, price or next_session, with an optional minus.")
        return v

    def page(v):
        if not WHOLE.fullmatch(v) or int(v) < 1:
            refuse("invalid_page", "Use a whole number from 1.")
        return int(v)

    def page_size(v):
        number = page(v)
        if number > MAX_PAGE_SIZE:
            refuse("too_large", f"Use at most {MAX_PAGE_SIZE}.")
        return number

    for name, convert in [("level", level), ("max_price", price), ("min_duration", duration), ("max_duration", duration),
                          ("day", day), ("ordering", ordering), ("page", page), ("page_size", page_size)]:
        check(name, convert)
    if "q" in values and not any(e["field"] == "q" for e in errors):
        result.q, result.q_truncated = normalise_search(values["q"])
    if errors:
        raise ValidationFailure(errors)
    return result


def upcoming_sessions(now=None):
    """Sessions that have not started, with seats_left (capacity minus confirmed participants, never below 0, SPEC.md 5.7)."""
    taken = (
        Booking.objects.filter(session=OuterRef("pk"), status="confirmed")
        .order_by().values("session").annotate(n=Sum("participants")).values("n")
    )
    return (
        Session.objects.filter(starts_at__gt=now or clock.now())
        .annotate(seats_taken=Coalesce(Subquery(taken, output_field=IntegerField()), Value(0)))
        .annotate(seats_left=Greatest(F("capacity") - F("seats_taken"), Value(0)))
    )


def filtered_classes(query, now):
    classes = ClassType.objects.all()
    if query.q:
        classes = classes.filter(
            Q(title__icontains=query.q) | Q(summary__icontains=query.q) | Q(tags__icontains=query.q) | Q(description__icontains=query.q)
        )
    if query.level:
        classes = classes.filter(level=query.level)
    if query.max_price is not None:
        classes = classes.filter(price_per_person__lte=query.max_price)
    if query.min_duration is not None:
        classes = classes.filter(duration_minutes__gte=query.min_duration)
    if query.max_duration is not None:
        classes = classes.filter(duration_minutes__lte=query.max_duration)
    if query.day:
        studio_start = ExpressionWrapper(F("starts_at") + STUDIO_OFFSET, output_field=DateTimeField())
        on_day = (
            Session.objects.filter(class_type=OuterRef("pk"), starts_at__gt=now)
            .annotate(weekday=ExtractIsoWeekDay(studio_start))
            .filter(weekday=DAYS.index(query.day) + 1)
        )
        classes = classes.filter(Exists(on_day))
    return classes


def ordered_classes(classes, ordering, now):
    descending = ordering.startswith("-")
    name = ordering.removeprefix("-")
    if name == "next_session":
        first_with_room = (
            upcoming_sessions(now).filter(class_type=OuterRef("pk"), seats_left__gt=0).order_by("starts_at").values("starts_at")[:1]
        )
        classes = classes.annotate(next_start=Subquery(first_with_room))
        key = F("next_start").desc(nulls_last=True) if descending else F("next_start").asc(nulls_last=True)
    else:
        field = ORDERINGS[name]
        key = F(field).desc() if descending else F(field).asc()
    return classes.order_by(key, "title", "id")


def attach_next_sessions(classes, now):
    """Set next_session on each class: its earliest upcoming session with seats left, or None."""
    by_class = {}
    for session in upcoming_sessions(now).filter(class_type__in=[c.pk for c in classes], seats_left__gt=0).order_by("starts_at", "id"):
        by_class.setdefault(session.class_type_id, session)
    for class_type in classes:
        class_type.next_session = by_class.get(class_type.pk)
    return classes


def attach_sessions(class_type, now):
    sessions = list(upcoming_sessions(now).filter(class_type=class_type).order_by("starts_at", "id"))
    for session in sessions:
        session.sold_out = session.seats_left == 0
    class_type.sessions_upcoming = sessions
    return class_type


def page_link(request_query, applied_q, number):
    """A relative link to another page: the parameters as given (q as normalised), page last."""
    pairs = []
    for name in request_query.keys():
        if name == "page" or request_query.get(name) == "":
            continue
        pairs.append((name, applied_q if name == "q" else request_query.get(name)))
    pairs = [(n, v) for n, v in pairs if not (n == "q" and v == "")]
    pairs.append(("page", str(number)))
    return "/api/v1/classes/?" + urlencode(pairs)


SESSION_PARAMETERS = ("class", "date", "day", "level", "available_only", "ordering", "page", "page_size")
DEFAULT_SESSION_PAGE_SIZE = 20
MAX_SESSION_PAGE_SIZE = 100
# The day window adds one day, so year 9999 would overflow; years below 1000 are refused so the demo (JavaScript Date) agrees.
MIN_SESSION_YEAR = 1000
MAX_SESSION_YEAR = 9998
SESSION_ORDERING = "starts_at"
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$", re.ASCII)


@dataclass
class SessionQuery:
    class_slug: str | None = None
    on_date: date | None = None
    day: str | None = None
    level: str | None = None
    available_only: bool = False
    page: int = 1
    page_size: int = DEFAULT_SESSION_PAGE_SIZE

    def applied(self):
        out = {}
        if self.class_slug:
            out["class"] = self.class_slug
        if self.on_date:
            out["date"] = self.on_date.isoformat()
        if self.day:
            out["day"] = self.day
        if self.level:
            out["level"] = self.level
        if self.available_only:
            out["available_only"] = True
        out.update({"ordering": SESSION_ORDERING, "page": self.page, "page_size": self.page_size})
        return out


def parse_session_query(query):
    """Validate the query string of GET /api/v1/sessions/ with the rules of SPEC.md 5.5 (D-51: ordering is starts_at only)."""
    errors, values = collect_values(query, SESSION_PARAMETERS)
    result = SessionQuery()

    def refuse(code, message):
        raise ValidationFailure([problem("", code, message)])

    def slug(v):
        if len(v) > 60 or not SLUG_VALIDATOR.regex.fullmatch(v):
            refuse("invalid_slug", "Use a class slug such as wheel-throwing-basics.")
        return v

    def day_value(v):
        if v not in DAYS:
            refuse("invalid_choice", "Choose mon, tue, wed, thu, fri, sat or sun.")
        return v

    def level(v):
        if v not in {key for key, _ in LEVELS}:
            refuse("invalid_choice", "Choose beginner, intermediate or advanced.")
        return v

    def day_date(v):
        try:
            if not DATE.fullmatch(v):
                raise ValueError
            day = date.fromisoformat(v)
            if not MIN_SESSION_YEAR <= day.year <= MAX_SESSION_YEAR:
                raise ValueError
            return day
        except ValueError:
            refuse("invalid_date", "Use the form YYYY-MM-DD.")

    def flag(v):
        if v not in ("true", "false"):
            refuse("invalid_choice", "Use true or false.")
        return v == "true"

    def ordering(v):
        if v != SESSION_ORDERING:
            refuse("invalid_choice", "Choose starts_at.")
        return v

    def page(v):
        if not WHOLE.fullmatch(v) or int(v) < 1:
            refuse("invalid_page", "Use a whole number from 1.")
        return int(v)

    def page_size(v):
        number = page(v)
        if number > MAX_SESSION_PAGE_SIZE:
            refuse("too_large", f"Use at most {MAX_SESSION_PAGE_SIZE}.")
        return number

    for name, attribute, convert in [
        ("class", "class_slug", slug), ("date", "on_date", day_date), ("day", "day", day_value), ("level", "level", level),
        ("available_only", "available_only", flag), ("ordering", None, ordering), ("page", "page", page), ("page_size", "page_size", page_size),
    ]:
        if name in values and not any(e["field"] == name for e in errors):
            try:
                converted = convert(values[name])
                if attribute:
                    setattr(result, attribute, converted)
            except ValidationFailure as failure:
                errors.extend({**e, "field": name} for e in failure.errors)
    if errors:
        raise ValidationFailure(errors)
    return result


def filtered_sessions(query, now):
    sessions = upcoming_sessions(now).select_related("class_type")
    if query.class_slug:
        sessions = sessions.filter(class_type__slug=query.class_slug)
    if query.level:
        sessions = sessions.filter(class_type__level=query.level)
    if query.available_only:
        sessions = sessions.filter(seats_left__gt=0)
    if query.on_date:
        opens = datetime.combine(query.on_date, time.min, tzinfo=STUDIO_ZONE)
        sessions = sessions.filter(starts_at__gte=opens, starts_at__lt=opens + timedelta(days=1))
    if query.day:
        studio_start = ExpressionWrapper(F("starts_at") + STUDIO_OFFSET, output_field=DateTimeField())
        sessions = sessions.annotate(weekday=ExtractIsoWeekDay(studio_start)).filter(weekday=DAYS.index(query.day) + 1)
    return sessions.order_by("starts_at", "id")


def session_page_link(request_query, number):
    """A relative link to another page of the sessions list: the parameters as given, page last."""
    pairs = [(n, request_query.get(n)) for n in request_query.keys() if n != "page" and request_query.get(n) != ""]
    pairs.append(("page", str(number)))
    return "/api/v1/sessions/?" + urlencode(pairs)
