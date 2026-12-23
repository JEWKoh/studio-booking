"""Base class, shared body reader and error handlers for the API (F-API-01, NF-API-01).

Check order of SPEC.md 5.3: route and method first, then for a body the content type (415), the size (413), the JSON (400).
"""
import json
import logging
import math

from django.db import OperationalError
from django.http import Http404
from django.views.defaults import page_not_found, server_error
from rest_framework.exceptions import MethodNotAllowed, NotFound, Throttled
from rest_framework.negotiation import DefaultContentNegotiation
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .errors import ApiError, problem_response
from .validation import ValidationFailure

logger = logging.getLogger("booking.api")
MAX_BODY_BYTES = 16384
API_PREFIX = "/api/"


class AlwaysJson(DefaultContentNegotiation):
    """Every answer is JSON, whatever the Accept header says, so there is no 406 that SPEC.md 5.3 does not list."""

    def select_renderer(self, request, renderers, format_suffix=None):
        return renderers[0], renderers[0].media_type


class ApiView(APIView):
    """Read-only by default; no login, no cookie, no parser (bodies go through read_json_object)."""

    authentication_classes = []
    permission_classes = []
    parser_classes = []
    content_negotiation_class = AlwaysJson
    http_method_names = ["get", "head"]
    # Scoped throttle of SPEC.md 5.4 (the rates are in settings). None means no scope, so the health endpoint is never throttled.
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = None
    throttle_scopes = {}  # a scope per HTTP method, for a URL whose methods have different scopes

    def check_throttles(self, request):
        """Check 2 of SPEC.md 5.3: after route and method (a verb the view does not have answers 405 and is not counted), before the body."""
        method = request.method.lower()
        if method not in self.http_method_names or not hasattr(self, method):
            return
        self.throttle_scope = self.throttle_scopes.get(method, self.throttle_scope)
        super().check_throttles(request)

    def handle_exception(self, exc):
        if isinstance(exc, ApiError):
            return exc.response()
        if isinstance(exc, ValidationFailure):
            return problem_response("E_VALIDATION", errors=exc.errors)
        if isinstance(exc, Throttled):
            wait = max(1, math.ceil(exc.wait or 1))
            return problem_response("E_RATE_LIMIT", headers={"Retry-After": str(wait)}, extras={"retry_after": wait})
        if isinstance(exc, MethodNotAllowed):
            return problem_response("E_METHOD_NOT_ALLOWED", headers={"Allow": ", ".join(self.allowed_methods)})
        if isinstance(exc, (NotFound, Http404)):
            return problem_response("E_NOT_FOUND")
        if isinstance(exc, OperationalError):
            logger.error("database not available: %s", type(exc).__name__)
            return problem_response("E_BUSY", headers={"Retry-After": "1"})
        logger.error("unexpected error: %s", type(exc).__name__, exc_info=True)
        return problem_response("E_INTERNAL")


def read_json_object(request):
    """The body of a request as a dict: 415 unless application/json, 413 over 16384 bytes, 400 unless a JSON object."""
    media_type = request.content_type.split(";")[0].strip().lower() if request.content_type else ""
    if media_type != "application/json":
        raise ApiError("E_UNSUPPORTED_MEDIA_TYPE")
    declared = request.META.get("CONTENT_LENGTH", "")
    if declared.isdigit() and int(declared) > MAX_BODY_BYTES:
        raise ApiError("E_PAYLOAD_TOO_LARGE")
    raw = request.stream.read(MAX_BODY_BYTES + 1) if request.stream is not None else b""
    if len(raw) > MAX_BODY_BYTES:
        raise ApiError("E_PAYLOAD_TOO_LARGE")
    try:
        body = json.loads(raw.decode("utf-8"), parse_constant=_refuse_constant)
    except (ValueError, UnicodeDecodeError) as error:
        raise ApiError("E_MALFORMED_JSON") from error
    if not isinstance(body, dict):
        raise ApiError("E_MALFORMED_JSON")
    return body


def _refuse_constant(name):
    raise ValueError(name)  # NaN and Infinity are not JSON


def not_found(request, exception=None):
    """handler404: a problem body under /api/, Django's own page elsewhere."""
    if request.path.startswith(API_PREFIX):
        return problem_response("E_NOT_FOUND")
    return page_not_found(request, exception)


def internal_error(request):
    """handler500: a problem body under /api/, Django's own page elsewhere. Neither holds any detail."""
    if request.path.startswith(API_PREFIX):
        return problem_response("E_INTERNAL")
    return server_error(request)
