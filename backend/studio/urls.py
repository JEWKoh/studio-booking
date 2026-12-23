"""URL configuration: the read API of /api/v1/ (SPEC.md 5.2) and the staff admin. Other endpoints arrive in later Parts."""
from django.contrib import admin
from django.urls import path

from booking.api import ClassDetailView, ClassListView, HealthView

handler404 = "booking.api_base.not_found"
handler500 = "booking.api_base.internal_error"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/health/", HealthView.as_view(), name="health"),
    path("api/v1/classes/", ClassListView.as_view(), name="class-list"),
    path("api/v1/classes/<str:slug>/", ClassDetailView.as_view(), name="class-detail"),
]
