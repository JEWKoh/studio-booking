"""Problem bodies of SPEC.md 5.3 (RFC 9457 with the stable code, D-12). The body never echoes raw input and is never HTML."""
from django.http import JsonResponse

PROBLEM_CONTENT_TYPE = "application/problem+json"

# code: (HTTP status, type slug, title, safe message)
PROBLEMS = {
    "E_VALIDATION": (400, "validation", "Invalid request", "Some details need fixing."),
    "E_MALFORMED_JSON": (400, "malformed-json", "Malformed JSON", "The request could not be read."),
    "E_DISCOUNT_INVALID": (400, "discount-invalid", "Code can not be used", "This code can not be used."),
    "E_NOT_FOUND": (404, "not-found", "Not found", "We could not find that."),
    "E_METHOD_NOT_ALLOWED": (405, "method-not-allowed", "Method not allowed", "That action is not available here."),
    "E_SESSION_FULL": (409, "session-full", "Session full", "That time is full. Here are the nearest times with room."),
    "E_SESSION_CLOSED": (409, "session-closed", "Session closed", "That session has already started."),
    "E_IDEMPOTENCY_CONFLICT": (409, "idempotency-conflict", "Key already used", "This request was already used for a different booking."),
    "E_STATE_CONFLICT": (409, "state-conflict", "State conflict", "This booking can not do that in its current state."),
    "E_PRICE_CHANGED": (409, "price-changed", "Price changed", "The price changed. Please check the new price."),
    "E_VERSION_CONFLICT": (412, "version-conflict", "Booking changed", "This booking changed. Please load the latest and try again."),
    "E_PAYLOAD_TOO_LARGE": (413, "payload-too-large", "Payload too large", "The request is too large."),
    "E_UNSUPPORTED_MEDIA_TYPE": (415, "unsupported-media-type", "Unsupported media type", "Only JSON is accepted."),
    "E_PRECONDITION_REQUIRED": (428, "precondition-required", "Version required", "The booking version is required."),
    "E_RATE_LIMIT": (429, "rate-limit", "Too many requests", "Too many requests. Please wait and try again."),
    "E_INTERNAL": (500, "internal", "Internal error", "Something went wrong on our side. Nothing was booked."),
    "E_BUSY": (503, "busy", "Busy", "The studio system is busy. Please try again."),
}


class ApiError(Exception):
    """Raised by a view; the exception handler of ApiView turns it into a problem response."""

    def __init__(self, code, *, errors=None, headers=None, extras=None):
        super().__init__(code)
        self.code = code
        self.errors = errors
        self.headers = headers or {}
        self.extras = extras

    def response(self):
        return problem_response(self.code, errors=self.errors, headers=self.headers, extras=self.extras)


def problem_response(code, *, errors=None, headers=None, extras=None):
    status, slug, title, detail = PROBLEMS[code]
    body = {"type": f"/problems/{slug}", "title": title, "status": status, "detail": detail, "code": code}
    if errors is not None:
        body["errors"] = errors
    if extras:
        body.update(extras)
    response = JsonResponse(body, status=status, content_type=PROBLEM_CONTENT_TYPE)
    for name, value in (headers or {}).items():
        response[name] = value
    return response
