from django.conf import settings
from rest_framework.throttling import ScopedRateThrottle


class SignupRateThrottle(ScopedRateThrottle):
    """Only the signup endpoint may opt out, only in development settings."""

    def allow_request(self, request, view):
        if (
            settings.SETTINGS_MODULE == "config.settings.development"
            and settings.DEBUG
            and getattr(settings, "ZAYROFINDER_DEV_SIGNUP_TEST_MODE", False)
        ):
            return True
        return super().allow_request(request, view)
