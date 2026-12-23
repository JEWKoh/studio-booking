"""Settings for the studio project (SPEC.md section 9, DECISIONS.md D-08, D-21).

Secrets come from the environment only and there is no default secret (NF-SEC-05). Security headers, the
CSP (enforced from batch 7.4) and the HTTPS settings are defined here (NF-SEC-06, NF-SEC-07, DECISIONS.md D-38).
"""
import os
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

from .csp import REAL_BUILD_POLICY

BASE_DIR = Path(__file__).resolve().parent.parent

DEBUG = os.environ.get("DJANGO_DEBUG", "0") == "1"


def required(name):
    value = os.environ.get(name, "")
    if not value:
        # Name the variable only, never a value.
        raise ImproperlyConfigured(f"The environment variable {name} is required when DJANGO_DEBUG is not 1.")
    return value


if DEBUG:
    SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "")
    if not SECRET_KEY:
        raise ImproperlyConfigured("The environment variable DJANGO_SECRET_KEY is required.")
    ALLOWED_HOSTS = [h for h in os.environ.get("DJANGO_ALLOWED_HOSTS", "127.0.0.1,localhost").split(",") if h]
else:
    SECRET_KEY = required("DJANGO_SECRET_KEY")
    ALLOWED_HOSTS = [h.strip() for h in required("DJANGO_ALLOWED_HOSTS").split(",") if h.strip()]
    required("DJANGO_ADMIN_PASSWORD")

# HTTPS settings are the default with DEBUG off. Only a run that is plain HTTP on this machine
# (scripts/run-local.sh, the e2e workflow) sets DJANGO_LOCAL_HTTP=1 to turn them off (D-38).
LOCAL_HTTP = DEBUG or os.environ.get("DJANGO_LOCAL_HTTP", "") == "1"

INSTALLED_APPS = [
    "studio.apps.StudioAdminConfig",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "drf_spectacular",
    "booking",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "studio.spa.AppFilesMiddleware",
    "django.middleware.csp.ContentSecurityPolicyMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.template.context_processors.csp",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

# Security headers (docs/SECURITY.md section 6). Django 6.1 has no Permissions-Policy setting; the header is not set.
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "same-origin"
SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin"
X_FRAME_OPTIONS = "DENY"
SECURE_CSP = REAL_BUILD_POLICY  # enforced from batch 7.4 (NF-SEC-08)
SECURE_CSP_REPORT_ONLY = {}
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SAMESITE = "Lax"

SECURE_SSL_REDIRECT = not LOCAL_HTTP
SESSION_COOKIE_SECURE = not LOCAL_HTTP
CSRF_COOKIE_SECURE = not LOCAL_HTTP
SECURE_HSTS_SECONDS = 0 if LOCAL_HTTP else 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = not LOCAL_HTTP
SECURE_HSTS_PRELOAD = not LOCAL_HTTP

# Mail (F-BOOK-05, D-20). The mailers setting of Django 6.1 (docs, topics/email, "Configuring email"): MAILERS maps an alias to
# {"BACKEND": dotted path, "OPTIONS": {...}}, and a message sent without `using` goes through the "default" alias.
# The console backend prints each message and sends nothing anywhere: this project never sends a real e-mail.
MAILERS = {"default": {"BACKEND": "django.core.mail.backends.console.EmailBackend"}}
DEFAULT_FROM_EMAIL = "Kiln and Clay Studio <bookings@example.com>"
# check --deploy raises mail.E001 for any development-only mail backend. The console backend is chosen on purpose
# (a fictional studio that sends no real e-mail), so this one check is silenced and no other.
SILENCED_SYSTEM_CHECKS = ["mail.E001"]

ROOT_URLCONF = "studio.urls"
WSGI_APPLICATION = "studio.wsgi.application"

# SQLite creates the file but not its folder, so a fresh checkout would fail at the first migrate.
DATABASE_DIR = BASE_DIR / ".local"
DATABASE_DIR.mkdir(exist_ok=True)

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": DATABASE_DIR / "db.sqlite3",
        "OPTIONS": {"transaction_mode": "IMMEDIATE", "timeout": 20},
    }
}

# The API (SPEC.md 5.2, D-12, D-13, D-15): JSON only, no login, no cookie. Errors are problem bodies (booking/api_base.py).
REST_FRAMEWORK = {
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": [],
    "DEFAULT_AUTHENTICATION_CLASSES": [],
    "DEFAULT_PERMISSION_CLASSES": [],
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DATETIME_FORMAT": "%Y-%m-%dT%H:%M:%SZ",
    "UNAUTHENTICATED_USER": None,
    # SPEC.md 5.4. The client address is REMOTE_ADDR only (D-16). Literal numbers: no environment variable, switch or test helper
    # changes them (F-RATE-03, checked by scripts/check-no-bypass.mjs).
    "NUM_PROXIES": 0,
    "DEFAULT_THROTTLE_RATES": {
        "catalog_read": "60/min",
        "quote": "30/min",
        "discount_apply": "10/min",
        "booking_create": "10/min",
        "booking_lookup": "10/min",
        "booking_change": "10/min",
    },
}
SPECTACULAR_SETTINGS = {
    "TITLE": "Studio booking API",
    "DESCRIPTION": "Read API of a fictional pottery studio (docs/API.md). Errors are application/problem+json with a stable code.",
    "VERSION": "1.0.0",
    "OAS_VERSION": "3.1.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "SCHEMA_PATH_PREFIX": "/api/v1",
    "COMPONENT_SPLIT_REQUEST": True,
}

# The built Angular app (npm run build in frontend/), served on one origin (NF-SEC-09, studio/spa.py).
FRONTEND_DIST = os.environ.get("FRONTEND_DIST") or str(BASE_DIR.parent / "frontend" / "dist" / "studio" / "browser")
WHITENOISE_ROOT = FRONTEND_DIST
WHITENOISE_ALLOW_ALL_ORIGINS = False  # one origin: no Access-Control-Allow-Origin header on the files

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
USE_TZ = True
TIME_ZONE = "UTC"
LANGUAGE_CODE = "en"
STATIC_URL = "static/"
