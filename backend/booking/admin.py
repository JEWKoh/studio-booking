"""Django admin for staff (F-DATA-04). Django escapes every value it shows; nothing here marks text safe (NF-SEC-14)."""
from django.contrib import admin
from django.db import transaction

from .models import SNAPSHOT_FIELDS, Booking, ClassType, DiscountCode, ExchangeRate, PriceHistory, Session


class PriceHistoryInline(admin.TabularInline):
    """The price history of a class, shown and never edited (F-PRICE-01 R2)."""

    model = PriceHistory
    extra = 0
    can_delete = False
    fields = readonly_fields = ("changed_at", "changed_by_name", "old_price", "new_price")

    def has_add_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(ClassType)
class ClassTypeAdmin(admin.ModelAdmin):
    list_display = ("title", "slug", "level", "price_per_person", "currency", "duration_minutes")
    list_filter = ("level",)
    search_fields = ("title", "slug", "tags")
    inlines = [PriceHistoryInline]

    def save_model(self, request, obj, form, change):
        """A changed price writes one history row in the same transaction; an unchanged price writes none (F-PRICE-01 R1)."""
        old_price = ClassType.objects.values_list("price_per_person", flat=True).get(pk=obj.pk) if change else None
        with transaction.atomic():
            super().save_model(request, obj, form, change)
            if old_price is not None and old_price != obj.price_per_person:
                PriceHistory.objects.create(
                    class_type=obj, changed_by=request.user, changed_by_name=request.user.get_username(), old_price=old_price, new_price=obj.price_per_person
                )


@admin.register(DiscountCode)
class DiscountCodeAdmin(admin.ModelAdmin):
    list_display = ("code", "kind", "value", "valid_from", "valid_until", "used_count", "max_total_uses", "active", "is_sample")
    list_filter = ("kind", "active", "is_sample")
    search_fields = ("code",)
    readonly_fields = ("used_count",)


@admin.register(ExchangeRate)
class ExchangeRateAdmin(admin.ModelAdmin):
    list_display = ("currency", "rate", "as_of", "is_sample")
    list_filter = ("currency", "is_sample")


@admin.register(Session)
class SessionAdmin(admin.ModelAdmin):
    list_display = ("class_type", "starts_at", "capacity")
    list_filter = ("class_type",)
    date_hierarchy = "starts_at"


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ("reference", "name", "email", "participants", "status", "session", "total")
    list_filter = ("status",)
    search_fields = ("reference", "name", "email")
    readonly_fields = ("reference", "version", "idempotency_key", "created_at", "updated_at", *SNAPSHOT_FIELDS, "rate_is_sample")

    def has_add_permission(self, request):
        # Bookings are made through the API, which writes the reference, the key and the snapshot.
        return False

    def has_change_permission(self, request, obj=None):
        # F-DATA-04 R1: staff list and read bookings. Changes go through the API, which bumps the version and checks capacity.
        return False

    def has_delete_permission(self, request, obj=None):
        return False
