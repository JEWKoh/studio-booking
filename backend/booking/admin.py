"""Django admin for staff (F-DATA-04). Django escapes every value it shows; nothing here marks text safe (NF-SEC-14)."""
from django.contrib import admin

from .models import SNAPSHOT_FIELDS, Booking, ClassType, Session


@admin.register(ClassType)
class ClassTypeAdmin(admin.ModelAdmin):
    list_display = ("title", "slug", "level", "price_per_person", "currency", "duration_minutes")
    list_filter = ("level",)
    search_fields = ("title", "slug", "tags")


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
