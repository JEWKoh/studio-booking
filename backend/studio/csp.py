"""Content Security Policy values (docs/SECURITY.md section 5, DECISIONS.md D-24, D-38).

Enforced since batch 7.4 (NF-SEC-08); it was report-only in Parts 1 to 6. No 'unsafe-inline' and no 'unsafe-eval' in script-src.
"""
from django.utils.csp import CSP

REAL_BUILD_POLICY = {
    "default-src": [CSP.SELF],
    "script-src": [CSP.SELF],
    "style-src": [CSP.SELF, CSP.NONCE],
    "img-src": [CSP.SELF, "data:"],
    "connect-src": [CSP.SELF],
    "frame-ancestors": [CSP.NONE],
    "base-uri": [CSP.SELF],
    "form-action": [CSP.SELF],
    "object-src": [CSP.NONE],
    "require-trusted-types-for": ["'script'"],
    "trusted-types": ["angular", "angular#bundler"],
}

# The admin gets the same policy without Trusted Types until it is shown to work with them.
ADMIN_POLICY = {k: v for k, v in REAL_BUILD_POLICY.items() if k not in {"require-trusted-types-for", "trusted-types"}}
