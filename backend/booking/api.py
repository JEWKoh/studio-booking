"""Endpoints: health, class list, class by slug, sessions list, exchange rates, quotes, discount apply and booking create (SPEC.md 5.2)."""
import logging

from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework.response import Response

from . import clock
from .api_base import ApiView, read_json_object
from .catalog import (
    DAYS, DEFAULT_ORDERING, DEFAULT_PAGE_SIZE, DEFAULT_SESSION_PAGE_SIZE, MAX_PAGE_SIZE, MAX_SESSION_PAGE_SIZE, attach_next_sessions, attach_sessions, filtered_classes,
    filtered_sessions, ordered_classes, page_link, parse_class_query, parse_session_query, session_page_link,
)
from .bookings import booking_data, create_booking, parse_booking, send_confirmation
from .errors import ApiError
from .models import LEVELS, SLUG_VALIDATOR, ClassType
from .quote import APPLY_FIELDS, QUOTE_FIELDS, make_quote, parse_request, rates_answer
from .serializers import (
    ApplyCodeRequestSerializer, BookingConflictProblemSerializer, BookingCreateRequestSerializer, BookingSerializer, ClassDetailSerializer, ClassListItemSerializer,
    ClassListSerializer, ExchangeRateListSerializer, HealthSerializer, PriceChangedProblemSerializer, ProblemSerializer, QuoteRequestSerializer, QuoteSerializer,
    SessionListItemSerializer, SessionListSerializer,
)

PROBLEM_MEDIA_TYPE = "application/problem+json"
logger = logging.getLogger("booking.api")


def problem(*statuses):
    """Declare the given error statuses with the problem body (SPEC.md 5.3)."""
    return {(status, PROBLEM_MEDIA_TYPE): ProblemSerializer for status in statuses}


# 429 is part of the contract of every catalog_read endpoint (SPEC.md 5.4); the throttle itself is built in Part 7.
PROBLEM_RESPONSES = problem(405, 500)


def database_is_reachable():
    """One cheap read through the ORM. A lock or connection error is turned into E_BUSY by ApiView."""
    ClassType.objects.exists()
    return True


class HealthView(ApiView):
    @extend_schema(
        operation_id="health_retrieve",
        summary="Liveness and database state",
        description="200 when the database can be read; 503 E_BUSY when it cannot. No secret is shown.",
        responses={200: HealthSerializer, **problem(503, 405, 500)},
    )
    def get(self, request):
        database_is_reachable()
        return Response({"status": "ok", "database": "ok"})


class ClassListView(ApiView):
    @extend_schema(
        operation_id="classes_list",
        summary="List classes with search, filters, ordering and pages",
        description="Unknown and repeated query parameters are refused with E_VALIDATION. The envelope is the one of SPEC.md 5.8.",
        parameters=[
            OpenApiParameter("q", str, description="Search title, summary, tags and description. NFC, trimmed, at most 64 characters (longer text is cut, applied.q_truncated is true). % and _ match literally."),
            OpenApiParameter("level", str, enum=[v for v, _ in LEVELS]),
            OpenApiParameter("max_price", str, description="Decimal string with at most 2 digits after the point."),
            OpenApiParameter("min_duration", int, description="Minutes, 1 to 1440."),
            OpenApiParameter("max_duration", int, description="Minutes, 1 to 1440."),
            OpenApiParameter("day", str, enum=list(DAYS), description="Weekday of an upcoming session in the studio zone."),
            OpenApiParameter("ordering", str, description=f"title, price or next_session, each with an optional minus. Default {DEFAULT_ORDERING}."),
            OpenApiParameter("page", int, description="From 1."),
            OpenApiParameter("page_size", int, description=f"1 to {MAX_PAGE_SIZE}. Default {DEFAULT_PAGE_SIZE}."),
        ],
        responses={200: ClassListSerializer, **problem(400, 429), **PROBLEM_RESPONSES},
    )
    def get(self, request):
        query = parse_class_query(request.query_params)
        now = clock.now()
        classes = ordered_classes(filtered_classes(query, now), query.ordering, now)
        count = classes.count()
        start = (query.page - 1) * query.page_size
        items = attach_next_sessions(list(classes[start:start + query.page_size]), now)
        last_page = max(1, -(-count // query.page_size))
        return Response({
            "count": count,
            "next": page_link(request.query_params, query.q, query.page + 1) if query.page * query.page_size < count else None,
            "previous": page_link(request.query_params, query.q, min(query.page - 1, last_page)) if query.page > 1 else None,
            "results": ClassListItemSerializer(items, many=True).data,
            "applied": query.applied(),
        })


class ClassDetailView(ApiView):
    @extend_schema(
        operation_id="classes_retrieve",
        summary="One class with its upcoming sessions and seats left",
        description="A slug that is unknown or breaks the slug format answers the same 404 E_NOT_FOUND.",
        responses={200: ClassDetailSerializer, **problem(404, 429), **PROBLEM_RESPONSES},
    )
    def get(self, request, slug):
        # A slug that breaks the format answers exactly like an unknown slug (F-CAT-02 R2).
        class_type = None
        if len(slug) <= 60 and SLUG_VALIDATOR.regex.fullmatch(slug):
            class_type = ClassType.objects.filter(slug=slug).first()
        if class_type is None:
            raise ApiError("E_NOT_FOUND")
        attach_sessions(class_type, clock.now())
        return Response(ClassDetailSerializer(class_type).data)


class SessionListView(ApiView):
    @extend_schema(
        operation_id="sessions_list",
        summary="List upcoming sessions with seats left, filters and pages",
        description="Started sessions are not listed. date and day use the studio zone. Unknown and repeated query parameters are refused with E_VALIDATION.",
        parameters=[
            OpenApiParameter("class", str, description="Class slug."),
            OpenApiParameter("date", str, description="A studio day, YYYY-MM-DD."),
            OpenApiParameter("day", str, enum=list(DAYS), description="Weekday in the studio zone."),
            OpenApiParameter("level", str, enum=[v for v, _ in LEVELS]),
            OpenApiParameter("available_only", str, enum=["true", "false"], description="true hides sold-out sessions."),
            OpenApiParameter("ordering", str, enum=["starts_at"], description="Only starts_at, which is also the default."),
            OpenApiParameter("page", int, description="From 1."),
            OpenApiParameter("page_size", int, description=f"1 to {MAX_SESSION_PAGE_SIZE}. Default {DEFAULT_SESSION_PAGE_SIZE}."),
        ],
        responses={200: SessionListSerializer, **problem(400, 429), **PROBLEM_RESPONSES},
    )
    def get(self, request):
        query = parse_session_query(request.query_params)
        sessions = filtered_sessions(query, clock.now())
        count = sessions.count()
        start = (query.page - 1) * query.page_size
        items = list(sessions[start:start + query.page_size])
        for item in items:
            item.sold_out = item.seats_left == 0
        last_page = max(1, -(-count // query.page_size))
        return Response({
            "count": count,
            "next": session_page_link(request.query_params, query.page + 1) if query.page * query.page_size < count else None,
            "previous": session_page_link(request.query_params, min(query.page - 1, last_page)) if query.page > 1 else None,
            "results": SessionListItemSerializer(items, many=True).data,
            "applied": query.applied(),
        })


class ExchangeRateListView(ApiView):
    @extend_schema(
        operation_id="exchange_rates_list",
        summary="Sample exchange rates with their dates",
        description="The newest rate of each display currency, for display only. No live rate service exists; the label says so. The studio charges SGD.",
        responses={200: ExchangeRateListSerializer, **problem(429), **PROBLEM_RESPONSES},
    )
    def get(self, request):
        return Response(rates_answer())


class QuoteView(ApiView):
    http_method_names = ["post"]

    @extend_schema(
        operation_id="quotes_create",
        summary="The server's price breakdown for a class and a number of people",
        description=(
            "A POST because it takes a body, not because it changes anything: no data is written (D-13). "
            "With discount_code the code is applied; with display_currency a converted estimate is added; "
            "with shown_total a total that differs from the server's current total answers 409 E_PRICE_CHANGED with the new breakdown."
        ),
        request={"application/json": QuoteRequestSerializer},
        responses={200: QuoteSerializer, **problem(400, 404, 413, 415, 429), (409, PROBLEM_MEDIA_TYPE): PriceChangedProblemSerializer, **PROBLEM_RESPONSES},
    )
    def post(self, request):
        parsed = parse_request(read_json_object(request), QUOTE_FIELDS)
        return Response(make_quote(parsed, clock.now()))


class ApplyDiscountView(ApiView):
    http_method_names = ["post"]

    @extend_schema(
        operation_id="discounts_apply",
        summary="The quote with a discount code applied",
        description="Every unusable code (unknown, expired, used up, not applicable, malformed or hostile) answers the same 400 E_DISCOUNT_INVALID. Applying a code does not use it up.",
        request={"application/json": ApplyCodeRequestSerializer},
        responses={200: QuoteSerializer, **problem(400, 404, 413, 415, 429), **PROBLEM_RESPONSES},
    )
    def post(self, request):
        parsed = parse_request(read_json_object(request), APPLY_FIELDS)
        return Response(make_quote(parsed, clock.now()))


class BookingCreateView(ApiView):
    http_method_names = ["post"]

    def finalize_response(self, request, response, *args, **kwargs):
        # Every booking answer, an error too, may hold personal data and must not be cached (NF-SEC-21).
        response = super().finalize_response(request, response, *args, **kwargs)
        response["Cache-Control"] = "no-store"
        return response

    @extend_schema(
        operation_id="bookings_create",
        summary="Create a booking",
        description=(
            "Header Idempotency-Key (a UUID version 4 in lower case) is required. The checks run in the order of SPEC.md 5.3 inside one transaction: "
            "an earlier answer for the same key (200 with Idempotency-Replayed: true, or 409 E_IDEMPOTENCY_CONFLICT for a different body), "
            "the session (404, 409 E_SESSION_CLOSED), the code (400 E_DISCOUNT_INVALID), the price (409 E_PRICE_CHANGED), the seats (409 E_SESSION_FULL with alternatives). "
            "The price is calculated on the server and frozen in price_snapshot. A confirmation message is printed by the console mailer and nothing is sent anywhere."
        ),
        parameters=[OpenApiParameter("Idempotency-Key", str, OpenApiParameter.HEADER, required=True, description="UUID version 4, lower case, canonical form.")],
        request={"application/json": BookingCreateRequestSerializer},
        responses={
            201: OpenApiResponse(BookingSerializer, description="Created. Headers Location, ETag and Cache-Control: no-store."),
            200: OpenApiResponse(BookingSerializer, description="The same key and body again: the original booking, header Idempotency-Replayed: true."),
            **problem(400, 404, 413, 415, 503),
            (409, PROBLEM_MEDIA_TYPE): BookingConflictProblemSerializer,
            **PROBLEM_RESPONSES,
        },
    )
    def post(self, request):
        body = read_json_object(request)
        parsed = parse_booking(body, request.META.get("HTTP_IDEMPOTENCY_KEY"))
        booking, replayed = create_booking(parsed, clock.now())
        if replayed:
            logger.info("booking replayed: %s", booking.reference)
        else:
            logger.info("booking created: %s session %s participants %s", booking.reference, booking.session_id, booking.participants)
            send_confirmation(booking)
        response = Response(BookingSerializer(booking_data(booking)).data, status=200 if replayed else 201)
        response["ETag"] = f'"{booking.version}"'
        if replayed:
            response["Idempotency-Replayed"] = "true"
        else:
            response["Location"] = f"/api/v1/bookings/{booking.reference}/"
        return response
