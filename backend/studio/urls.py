"""URL configuration: the API of /api/v1/ (SPEC.md 5.2), the staff admin and the Angular app. Other endpoints arrive in later Parts."""
from django.contrib import admin
from django.urls import path, re_path

from studio.spa import index
from booking.api import ApplyDiscountView, BookingCreateView, BookingDetailView, ClassDetailView, ClassListView, ExchangeRateListView, HealthView, QuoteView, SessionListView

handler404 = "booking.api_base.not_found"
handler500 = "booking.api_base.internal_error"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/health/", HealthView.as_view(), name="health"),
    path("api/v1/classes/", ClassListView.as_view(), name="class-list"),
    path("api/v1/classes/<str:slug>/", ClassDetailView.as_view(), name="class-detail"),
    path("api/v1/sessions/", SessionListView.as_view(), name="session-list"),
    path("api/v1/exchange-rates/", ExchangeRateListView.as_view(), name="exchange-rate-list"),
    path("api/v1/quotes/", QuoteView.as_view(), name="quote"),
    path("api/v1/bookings/", BookingCreateView.as_view(), name="booking-create"),
    path("api/v1/bookings/<str:reference>/", BookingDetailView.as_view(), name="booking-detail"),
    path("api/v1/discounts/apply/", ApplyDiscountView.as_view(), name="discount-apply"),
    # The app: "/" and every address the Angular router handles (no dot, so a missing file stays a 404).
    path("", index, name="app"),
    path("index.html", index, name="app-index"),
    re_path(r"^(?!api/|admin/)(?P<path>[^.]*)$", index, name="app-page"),
]
