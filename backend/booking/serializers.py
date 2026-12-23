"""Response shapes of the read API (contracts/classes.*, health.ok, SPEC.md 5.3 and 5.8).

The views render through these serializers, and drf-spectacular reads them to write contracts/openapi.json (D-15).
"""
from drf_spectacular.utils import extend_schema_serializer
from rest_framework import serializers

from .models import LEVELS


class HealthSerializer(serializers.Serializer):
    status = serializers.CharField(help_text="Always ok when the server answers.")
    database = serializers.CharField(help_text="ok when the database was read.")


class NextSessionSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    starts_at = serializers.DateTimeField()
    seats_left = serializers.IntegerField(min_value=0)


class UpcomingSessionSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    starts_at = serializers.DateTimeField()
    capacity = serializers.IntegerField(min_value=0)
    seats_left = serializers.IntegerField(min_value=0)
    sold_out = serializers.BooleanField()


class SessionClassSerializer(serializers.Serializer):
    slug = serializers.CharField()
    title = serializers.CharField()
    level = serializers.ChoiceField(choices=LEVELS)


class SessionListItemSerializer(UpcomingSessionSerializer):
    class_ = SessionClassSerializer(source="class_type")

    def get_fields(self):
        fields = super().get_fields()
        return {("class" if name == "class_" else name): field for name, field in fields.items()}


class ClassBaseSerializer(serializers.Serializer):
    slug = serializers.CharField()
    title = serializers.CharField()
    summary = serializers.CharField()
    level = serializers.ChoiceField(choices=LEVELS)
    duration_minutes = serializers.IntegerField()
    price_per_person = serializers.DecimalField(max_digits=8, decimal_places=2)
    currency = serializers.CharField()
    picture = serializers.CharField()
    tags = serializers.ListField(child=serializers.CharField(), source="tag_list")


class ClassListItemSerializer(ClassBaseSerializer):
    next_session = NextSessionSerializer(allow_null=True)


class ClassDetailSerializer(ClassBaseSerializer):
    description = serializers.CharField()
    min_age = serializers.IntegerField()
    max_group_size = serializers.IntegerField()
    included = serializers.CharField()
    what_to_bring = serializers.CharField()
    accessibility_notes = serializers.CharField()
    cancellation_policy = serializers.CharField()
    sessions = UpcomingSessionSerializer(many=True, source="sessions_upcoming")


class AppliedClassFiltersSerializer(serializers.Serializer):
    q = serializers.CharField(help_text="The normalised search text, at most 64 characters.")
    q_truncated = serializers.BooleanField()
    level = serializers.ChoiceField(choices=LEVELS, required=False)
    max_price = serializers.DecimalField(max_digits=8, decimal_places=2, required=False)
    min_duration = serializers.IntegerField(required=False)
    max_duration = serializers.IntegerField(required=False)
    day = serializers.ChoiceField(choices=["mon", "tue", "wed", "thu", "fri", "sat", "sun"], required=False)
    ordering = serializers.CharField()
    page = serializers.IntegerField()
    page_size = serializers.IntegerField()


class ClassListSerializer(serializers.Serializer):
    count = serializers.IntegerField()
    next = serializers.CharField(allow_null=True, help_text="A relative URL, or null on the last page.")
    previous = serializers.CharField(allow_null=True, help_text="A relative URL, or null on the first page.")
    results = ClassListItemSerializer(many=True)
    applied = AppliedClassFiltersSerializer()


class AppliedSessionFiltersSerializer(serializers.Serializer):
    locals().update({"class": serializers.CharField(required=False)})
    date = serializers.DateField(required=False, help_text="A studio day, YYYY-MM-DD.")
    day = serializers.ChoiceField(choices=["mon", "tue", "wed", "thu", "fri", "sat", "sun"], required=False)
    level = serializers.ChoiceField(choices=LEVELS, required=False)
    available_only = serializers.BooleanField(required=False)
    ordering = serializers.CharField()
    page = serializers.IntegerField()
    page_size = serializers.IntegerField()


class SessionListSerializer(serializers.Serializer):
    count = serializers.IntegerField()
    next = serializers.CharField(allow_null=True, help_text="A relative URL, or null on the last page.")
    previous = serializers.CharField(allow_null=True, help_text="A relative URL, or null on the first page.")
    results = SessionListItemSerializer(many=True)
    applied = AppliedSessionFiltersSerializer()


class ProblemFieldErrorSerializer(serializers.Serializer):
    field = serializers.CharField()
    code = serializers.CharField()
    message = serializers.CharField()


class ProblemSerializer(serializers.Serializer):
    """RFC 9457 problem details with the stable project code (SPEC.md 5.3, D-12). Clients branch on code only."""

    type = serializers.CharField()
    title = serializers.CharField()
    status = serializers.IntegerField()
    detail = serializers.CharField()
    code = serializers.CharField()
    errors = ProblemFieldErrorSerializer(many=True, required=False, help_text="E_VALIDATION only.")
    retry_after = serializers.IntegerField(required=False, help_text="E_RATE_LIMIT only: seconds to wait.")


# Pricing (contracts/quotes.*, discounts.*, exchange-rates.list; SPEC.md 5.6). Amounts are strings with the digits of their currency.
@extend_schema_serializer(component_name="Quote")
class QuoteRequestSerializer(serializers.Serializer):
    locals().update({"class": serializers.CharField(help_text="Class slug.")})
    participants = serializers.IntegerField(min_value=1, max_value=4)
    discount_code = serializers.CharField(required=False, help_text="Trimmed and upper-cased; an unusable code is E_DISCOUNT_INVALID.")
    display_currency = serializers.CharField(required=False, help_text="One of SGD, USD, EUR, GBP or JPY.")
    shown_total = serializers.CharField(required=False, help_text="The total the client showed, in SGD with 2 decimals, for example 170.00.")


@extend_schema_serializer(component_name="ApplyCode")
class ApplyCodeRequestSerializer(serializers.Serializer):
    locals().update({"class": serializers.CharField(help_text="Class slug.")})
    participants = serializers.IntegerField(min_value=1, max_value=4)
    code = serializers.CharField(help_text="Trimmed and upper-cased; any unusable code gives the same E_DISCOUNT_INVALID.")


class QuoteDisplaySerializer(serializers.Serializer):
    currency = serializers.ChoiceField(choices=["SGD", "USD", "EUR", "GBP", "JPY"])
    rate = serializers.CharField(help_text="Units of the display currency for 1 SGD, 4 decimals.")
    rate_as_of = serializers.DateField()
    converted_total = serializers.CharField(help_text="The total converted, an estimate for display only.")
    is_sample = serializers.BooleanField()
    estimate = serializers.BooleanField(help_text="Always true.")


class QuoteSerializer(serializers.Serializer):
    locals().update({"class": serializers.CharField()})
    class_title = serializers.CharField()
    unit_price = serializers.CharField()
    currency = serializers.CharField(help_text="Always SGD.")
    participants = serializers.IntegerField()
    subtotal = serializers.CharField()
    discount_code = serializers.CharField(allow_null=True)
    discount_amount = serializers.CharField()
    total = serializers.CharField()
    quoted_at = serializers.CharField(help_text="ISO 8601 UTC instant, for example 2027-01-04T03:10:00Z.")
    display = QuoteDisplaySerializer(allow_null=True, help_text="Present when display_currency was sent and a rate exists.")


class PriceChangedProblemSerializer(ProblemSerializer):
    quote = QuoteSerializer(help_text="The new breakdown.")


class ExchangeRateSerializer(serializers.Serializer):
    currency = serializers.ChoiceField(choices=["SGD", "USD", "EUR", "GBP", "JPY"])
    rate = serializers.CharField(help_text="Units of the currency for 1 SGD, 4 decimals.")
    as_of = serializers.DateField()
    is_sample = serializers.BooleanField()


class ExchangeRateListSerializer(serializers.Serializer):
    label = serializers.CharField(help_text="Says the rates are estimates, and SAMPLE RATES when they are sample values.")
    base = serializers.CharField(help_text="Always SGD.")
    results = ExchangeRateSerializer(many=True)


# Bookings (contracts/bookings.create*, SPEC.md 5.5, 5.6, 5.9).
@extend_schema_serializer(component_name="BookingCreate")
class BookingCreateRequestSerializer(serializers.Serializer):
    session = serializers.IntegerField(min_value=1, help_text="Session id.")
    participants = serializers.IntegerField(min_value=1, max_value=4)
    name = serializers.CharField(max_length=80, help_text="1 to 80 characters after trim; no control, bidirectional or zero-width characters.")
    email = serializers.CharField(max_length=254, help_text="One @, a dot in the domain, no spaces. Stored as typed.")
    discount_code = serializers.CharField(required=False, allow_null=True, help_text="Trimmed and upper-cased; an unusable code is E_DISCOUNT_INVALID.")
    shown_total = serializers.CharField(required=False, allow_null=True, help_text="The total the client showed, in SGD with 2 decimals, for example 153.00.")
    display_currency = serializers.CharField(required=False, allow_null=True, help_text="One of SGD, USD, EUR, GBP or JPY.")


class BookingChangeRequestSerializer(serializers.Serializer):
    """Exactly one of the two fields: status cancels or restores, session moves the booking to another time of the same class."""

    status = serializers.ChoiceField(choices=["cancelled", "confirmed"], required=False, help_text="cancelled cancels; confirmed restores a cancelled booking.")
    session = serializers.IntegerField(min_value=1, required=False, help_text="Id of another session of the same class.")


class BookingSessionSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    starts_at = serializers.DateTimeField()
    class_slug = serializers.CharField()
    class_title = serializers.CharField()


class PriceSnapshotSerializer(serializers.Serializer):
    """Write-once (SPEC.md 5.6). The display fields are null when no display currency was shown."""

    class_title = serializers.CharField()
    unit_price = serializers.CharField()
    currency = serializers.CharField(help_text="Always SGD.")
    participants = serializers.IntegerField()
    subtotal = serializers.CharField()
    discount_code = serializers.CharField(allow_null=True)
    discount_amount = serializers.CharField()
    total = serializers.CharField()
    display_currency = serializers.CharField(allow_null=True)
    rate = serializers.CharField(allow_null=True, help_text="Units of the display currency for 1 SGD, 4 decimals.")
    rate_as_of = serializers.DateField(allow_null=True)
    converted_total = serializers.CharField(allow_null=True, help_text="An estimate for display only, with the digits of the display currency.")
    rate_is_sample = serializers.BooleanField(allow_null=True)


class BookingSerializer(serializers.Serializer):
    reference = serializers.CharField(help_text="KC- and 8 characters, for example KC-7QX4M2PD.")
    status = serializers.ChoiceField(choices=["confirmed", "cancelled"])
    version = serializers.IntegerField(help_text="The ETag without quotes.")
    name = serializers.CharField()
    email = serializers.CharField()
    participants = serializers.IntegerField()
    session = BookingSessionSerializer()
    price_snapshot = PriceSnapshotSerializer()
    created_at = serializers.DateTimeField()
    updated_at = serializers.DateTimeField()


class AlternativeSessionSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    starts_at = serializers.DateTimeField()
    class_slug = serializers.CharField()
    class_title = serializers.CharField()
    seats_left = serializers.IntegerField(min_value=0)


class BookingConflictProblemSerializer(ProblemSerializer):
    """The 409 answers of POST bookings: E_SESSION_CLOSED and E_IDEMPOTENCY_CONFLICT (no extras), E_PRICE_CHANGED, E_SESSION_FULL."""

    quote = QuoteSerializer(required=False, help_text="E_PRICE_CHANGED only: the new breakdown.")
    alternatives = AlternativeSessionSerializer(
        many=True, required=False, help_text="E_SESSION_FULL only: up to 3 nearest sessions of the same class with enough seats."
    )
