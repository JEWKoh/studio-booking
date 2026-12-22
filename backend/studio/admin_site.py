"""Admin site whose views carry the admin's own report-only policy (NF-SEC-07, docs/SECURITY.md section 5)."""
from django.contrib import admin
from django.views.decorators.csp import csp_report_only_override

from .csp import ADMIN_POLICY

with_admin_policy = csp_report_only_override(ADMIN_POLICY)


class StudioAdminSite(admin.AdminSite):
    site_header = "Studio staff"
    site_title = "Studio staff"

    def admin_view(self, view, cacheable=False):
        return with_admin_policy(super().admin_view(view, cacheable))

    def login(self, request, extra_context=None):
        return with_admin_policy(super().login)(request, extra_context)
