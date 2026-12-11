from django.urls import path

from .views import api_root, health, readiness

urlpatterns = [
    path("", api_root, name="api-root"),
    path("health", health, name="health"),
    path("health/", health),
    path("ready", readiness, name="readiness"),
    path("ready/", readiness),
]