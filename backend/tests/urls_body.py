"""Test-only URL configuration with a POST view that uses the shared body reader (D-45). Used only through override_settings."""
from django.urls import path
from rest_framework.response import Response

from booking.api_base import ApiView, read_json_object


class EchoKeys(ApiView):
    http_method_names = ["post"]

    def post(self, request):
        body = read_json_object(request)
        return Response({"keys": sorted(body)})


urlpatterns = [path("api/v1/echo/", EchoKeys.as_view())]
