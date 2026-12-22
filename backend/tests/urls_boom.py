"""Test-only URL configuration with a view that raises (T-SEC-022). Used only through override_settings."""
from django.urls import path


def boom_view(request):
    raise RuntimeError("secret-detail-marker SELECT * FROM booking_booking")


urlpatterns = [path("boom/", boom_view)]
