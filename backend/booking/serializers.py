"""Response shapes of the read API (contracts/classes.*, health.ok, SPEC.md 5.3 and 5.8).

The views render through these serializers, and drf-spectacular reads them to write contracts/openapi.json (D-15).
"""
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
