"""Data model (docs/DATA-MODEL.md sections 2.1 to 2.3, 3 and 5). Discounts and rates arrive in Part 4."""
from django.core.validators import MaxValueValidator, MinValueValidator, RegexValidator
from django.db import models
from django.db.models import F, Q

SLUG_VALIDATOR = RegexValidator(r"^[a-z0-9]+(-[a-z0-9]+)*$", "Use lower case letters, digits and single hyphens.")
REFERENCE_VALIDATOR = RegexValidator(r"^KC-[ABCDEFGHJKMNPQRSTVWXYZ23456789]{8}$", "Not a booking reference.")

LEVELS = [("beginner", "beginner"), ("intermediate", "intermediate"), ("advanced", "advanced")]
PICTURES = ["wheel", "bowl", "glaze", "kids", "mug", "vase"]
STATUSES = [("confirmed", "confirmed"), ("cancelled", "cancelled")]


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
    "display_currency", "rate", "rate_as_of", "converted_total",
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
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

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
