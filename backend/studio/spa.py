"""Serving the built Angular app from Django on one origin (NF-SEC-09, DECISIONS.md D-24).

WhiteNoise serves the hashed files. `index.html` is never served as a plain file: the view below adds a per-response
nonce to the root element (the same nonce the Content Security Policy middleware puts into the header), so
`style-src 'self' 'nonce-<n>'` lets Angular add its component styles without 'unsafe-inline'.
"""
import re
from pathlib import Path

from django.conf import settings
from django.http import Http404, HttpResponse
from django.middleware.csp import get_nonce
from django.views.decorators.http import require_safe
from whitenoise.middleware import WhiteNoiseMiddleware

ROOT_ELEMENT = re.compile(r"<app-root(?=[\s>])")


class AppFilesMiddleware(WhiteNoiseMiddleware):
    """WhiteNoise for the Angular build folder, except index.html, which only the view serves."""

    def add_file_to_dictionary(self, url, path, stat_cache=None):
        if url == "/index.html":
            return
        super().add_file_to_dictionary(url, path, stat_cache)


@require_safe
def index(request, path=""):
    # A missing build is a plain 404: the response names no path.
    try:
        html = (Path(settings.FRONTEND_DIST) / "index.html").read_text(encoding="utf-8")
    except OSError as error:
        raise Http404("The frontend has not been built.") from error
    nonce = get_nonce(request)
    attribute = f' ngCspNonce="{nonce}"'
    response = HttpResponse(ROOT_ELEMENT.sub(lambda match: match.group(0) + attribute, html, count=1), content_type="text/html; charset=utf-8")
    response["Cache-Control"] = "no-cache"
    return response
