"""URL configuration. The API endpoints arrive in Part 2 (design.md section 2); only the staff admin exists in Part 1."""
from django.contrib import admin
from django.urls import path

urlpatterns = [path("admin/", admin.site.urls)]
