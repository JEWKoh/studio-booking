"""Data model (docs/DATA-MODEL.md sections 2 to 3 and 5): classes, sessions, bookings, discount codes, rates, price history."""
from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator, RegexValidator
from django.db import models
from django.db.models import F, Q
from django.db.models.functions import Upper

from .pricing import CURRENCIES

SLUG_VALIDATOR = RegexValidator(r"^[a-z0-9]+(-[a-z0-9]+)*$", "Use lower case letters, digits and single hyphens.")
REFERENCE_VALIDATOR = RegexValidator(r"^KC-[ABCDEFGHJKMNPQRSTVWXYZ23456789]{8}$", "Not a booking reference.")

LEVELS = [("beginner", "beginner"), ("intermediate", "intermediate"), ("advanced", "advanced")]
PICTURES = ["wheel", "bowl", "glaze", "kids", "mug", "vase"]
STATUSES = [("confirmed", "confirmed"), ("cancelled", "cancelled")]
DISCOUNT_KINDS = [("percentage", "percentage"), ("fixed", "fixed")]
CODE_VALIDATOR = RegexValidator(r"^[A-Z0-9_-]{1,32}$", "Use upper case letters, digits, hyphens and underscores, 1 to 32 characters.")


class ClassType(models.Model):
    slug = models.CharField(max_length=60, unique=True, validators=[SLUG_VALIDATOR])
    title = models.CharField(max_length=80)
    summary = models.CharField(max_length=200)
    description = models.TextField()
    level = models.CharField(max_length=12, choices=LEVELS)
    duration_minutes = models.PositiveIntegerField()
    price_per_person = models.DecimalField(max_digits=8, decimal_places=2)
    currency = models.CharField(max_length=3, default="SGD")
    min_age = models.PositiveIntegerField()
    max_group_size = models.PositiveIntegerField()
    included = models.TextField()
    what_to_bring = models.TextField()
    accessibility_notes = models.TextField()
    cancellation_policy = models.TextField()
    tags = models.CharField(max_length=120, blank=True, help_text="Up to five lower case words, separated by spaces.")
    picture = models.CharField(max_length=5, choices=[(p, p) for p in PICTURES])

    class Meta:
        ordering = ["title"]
        # One index for each filter and ordering of GET /api/v1/classes/ (NF-DB-01, docs/DATA-MODEL.md section 6).
        indexes = [
            models.Index(fields=["title"], name="classtype_title_idx"),
            models.Index(fields=["level"], name="classtype_level_idx"),
            models.Index(fields=["price_per_person"], name="classtype_price_idx"),
            models.Index(fields=["duration_minutes"], name="classtype_duration_idx"),
        ]
        constraints = [
            models.CheckConstraint(condition=Q(level__in=[v for v, _ in LEVELS]), name="classtype_level_valid"),
            models.CheckConstraint(condition=Q(duration_minutes__gte=1, duration_minutes__lte=1440), name="classtype_duration_1_to_1440"),
            models.CheckConstraint(condition=Q(price_per_person__gte=0), name="classtype_price_not_negative"),
            models.CheckConstraint(condition=Q(min_age__gte=0), name="classtype_min_age_not_negative"),
            models.CheckConstraint(condition=Q(max_group_size__gte=1, max_group_size__lte=4), name="classtype_group_1_to_4"),
            models.CheckConstraint(condition=Q(picture__in=PICTURES), name="classtype_picture_valid"),
        ]

    def __str__(self):
        return self.title

    @property
    def tag_list(self):
        return self.tags.split()


class PriceHistory(models.Model):
    """One row for each change of a class price, written by the admin save (F-PRICE-01). Read-only in the admin."""

    class_type = models.ForeignKey(ClassType, on_delete=models.PROTECT, related_name="price_history")
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    changed_by_name = models.CharField(max_length=150)
    changed_at = models.DateTimeField(auto_now_add=True)
    old_price = models.DecimalField(max_digits=8, decimal_places=2)
    new_price = models.DecimalField(max_digits=8, decimal_places=2)

    class Meta:
        ordering = ["-changed_at", "-id"]
        verbose_name_plural = "price history"

    def __str__(self):
        return f"{self.class_type}: {self.old_price} to {self.new_price}"


class DiscountCode(models.Model):
    """A discount code (F-PRICE-04). The rules that decide whether it applies are in quote.py and pricing.py."""

    code = models.CharField(max_length=32, unique=True, validators=[CODE_VALIDATOR])
    kind = models.CharField(max_length=10, choices=DISCOUNT_KINDS)
    value = models.DecimalField(max_digits=8, decimal_places=2, help_text="Percent (above 0, at most 100) or an amount in SGD.")
    valid_from = models.DateTimeField()
    valid_until = models.DateTimeField()
    max_total_uses = models.PositiveIntegerField()
    used_count = models.PositiveIntegerField(default=0)
    class_type = models.ForeignKey(ClassType, null=True, blank=True, on_delete=models.PROTECT, related_name="discount_codes")
    min_participants = models.PositiveSmallIntegerField(null=True, blank=True)
    active = models.BooleanField(default=True)
    is_sample = models.BooleanField(default=False)

    class Meta:
        ordering = ["code"]
        constraints = [
            models.CheckConstraint(condition=Q(code=Upper("code")), name="discountcode_code_upper_case"),
            models.CheckConstraint(condition=Q(kind__in=[v for v, _ in DISCOUNT_KINDS]), name="discountcode_kind_valid"),
            models.CheckConstraint(condition=Q(value__gt=0), name="discountcode_value_above_zero"),
            models.CheckConstraint(condition=Q(kind="fixed") | Q(value__lte=100), name="discountcode_percentage_at_most_100"),
            models.CheckConstraint(condition=Q(valid_until__gt=F("valid_from")), name="discountcode_until_after_from"),
            models.CheckConstraint(condition=Q(max_total_uses__gte=1), name="discountcode_max_uses_at_least_1"),
            models.CheckConstraint(condition=Q(used_count__lte=F("max_total_uses")), name="discountcode_used_within_max"),
            models.CheckConstraint(condition=Q(min_participants__isnull=True) | Q(min_participants__gte=1, min_participants__lte=4), name="discountcode_min_participants_1_to_4"),
        ]

    def __str__(self):
        return self.code

    def save(self, *args, **kwargs):
        self.code = self.code.strip().upper()
        super().save(*args, **kwargs)


class ExchangeRate(models.Model):
    """Units of a display currency for 1 SGD on a date (F-PRICE-06). Sample values, used for display only."""

    currency = models.CharField(max_length=3)
    rate = models.DecimalField(max_digits=12, decimal_places=4)
    as_of = models.DateField()
    is_sample = models.BooleanField(default=False)

    class Meta:
        ordering = ["currency", "-as_of"]
        constraints = [
            models.UniqueConstraint(fields=["currency", "as_of"], name="exchangerate_currency_date_unique"),
            models.CheckConstraint(condition=Q(currency__in=list(CURRENCIES)), name="exchangerate_currency_supported"),
            models.CheckConstraint(condition=Q(rate__gt=0), name="exchangerate_rate_above_zero"),
        ]

    def __str__(self):
        return f"{self.currency} {self.rate} on {self.as_of}"


class Session(models.Model):
    class_type = models.ForeignKey(ClassType, on_delete=models.PROTECT, related_name="sessions")
    starts_at = models.DateTimeField(db_index=True)
    capacity = models.PositiveIntegerField()

    class Meta:
        ordering = ["starts_at", "class_type_id"]
        constraints = [
            models.UniqueConstraint(fields=["class_type", "starts_at"], name="session_class_start_unique"),
            models.CheckConstraint(condition=Q(capacity__gte=0), name="session_capacity_not_negative"),
        ]

    def __str__(self):
        return f"{self.class_type} at {self.starts_at:%Y-%m-%d %H:%M} UTC"


# Fields copied from the server's calculation when the booking is made (docs/DATA-MODEL.md section 3).
SNAPSHOT_FIELDS = (
    "class_title", "unit_price", "currency", "participants", "subtotal", "discount_code", "discount_amount", "total",
    "display_currency", "rate", "rate_as_of", "converted_total", "rate_is_sample",
)


class Booking(models.Model):
    reference = models.CharField(max_length=11, unique=True, validators=[REFERENCE_VALIDATOR])
    name = models.CharField(max_length=80)
    email = models.CharField(max_length=254)
    participants = models.PositiveIntegerField(validators=[MinValueValidator(1), MaxValueValidator(4)])
    status = models.CharField(max_length=9, choices=STATUSES, default="confirmed")
    session = models.ForeignKey(Session, on_delete=models.PROTECT, related_name="bookings")
    version = models.PositiveIntegerField(default=1)
    idempotency_key = models.UUIDField(unique=True)
    # SHA-256 of the canonical create body, so a retry with the same key and body is told from a different body (F-BOOK-02).
    request_fingerprint = models.CharField(max_length=64, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    discount = models.ForeignKey("DiscountCode", null=True, blank=True, on_delete=models.SET_NULL, related_name="bookings")

    class_title = models.CharField(max_length=80)
    unit_price = models.DecimalField(max_digits=8, decimal_places=2)
    currency = models.CharField(max_length=3)
    subtotal = models.DecimalField(max_digits=8, decimal_places=2)
    discount_code = models.CharField(max_length=32, blank=True, default="")
    discount_amount = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    total = models.DecimalField(max_digits=8, decimal_places=2)

    display_currency = models.CharField(max_length=3, null=True, blank=True)
    rate = models.DecimalField(max_digits=12, decimal_places=4, null=True, blank=True)
    rate_as_of = models.DateField(null=True, blank=True)
    converted_total = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    rate_is_sample = models.BooleanField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["session", "status"], name="booking_session_status_idx")]
        constraints = [
            models.CheckConstraint(condition=Q(participants__gte=1, participants__lte=4), name="booking_participants_1_to_4"),
            models.CheckConstraint(condition=Q(status__in=["confirmed", "cancelled"]), name="booking_status_valid"),
            models.CheckConstraint(condition=Q(version__gte=1), name="booking_version_at_least_1"),
            models.CheckConstraint(condition=Q(subtotal__gte=0), name="booking_subtotal_not_negative"),
            models.CheckConstraint(condition=Q(discount_amount__gte=0), name="booking_discount_not_negative"),
            models.CheckConstraint(condition=Q(discount_amount__lte=F("subtotal")), name="booking_discount_within_subtotal"),
            models.CheckConstraint(condition=Q(total=F("subtotal") - F("discount_amount")), name="booking_total_is_subtotal_minus_discount"),
        ]

    def __str__(self):
        return self.reference

    def save(self, *args, **kwargs):
        # Model-level guard of the write-once snapshot (docs/DATA-MODEL.md section 3).
        if not self._state.adding:
            stored = type(self).objects.filter(pk=self.pk).values(*SNAPSHOT_FIELDS).first()
            if stored is not None:
                changed = [f for f in SNAPSHOT_FIELDS if stored[f] != getattr(self, f)]
                if changed:
                    raise ValueError(f"The price snapshot is write-once; refused to change: {', '.join(changed)}.")
        super().save(*args, **kwargs)
