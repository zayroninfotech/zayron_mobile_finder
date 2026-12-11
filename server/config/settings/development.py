import os

from .base import *  # noqa: F403

DEBUG = True
CSRF_COOKIE_SECURE = False
SESSION_COOKIE_SECURE = False

# Explicit opt-in for local registration testing. Never read in base/production.
ZAYROFINDER_DEV_SIGNUP_TEST_MODE = (
    os.environ.get("ZAYROFINDER_DEV_SIGNUP_TEST_MODE", "false").strip().lower() == "true"
)
if ZAYROFINDER_DEV_SIGNUP_TEST_MODE:
    REST_FRAMEWORK = {
        **REST_FRAMEWORK,
        "DEFAULT_THROTTLE_RATES": {
            **REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"],
            "email_otp_verify": "120/hour",
            "username_availability": "120/minute",
            "email_availability": "120/minute",
        },
    }
CORS_ALLOWED_ORIGINS = build_origins(
    os.environ.get("DJANGO_CORS_ALLOWED_ORIGINS", ""),
    LOCAL_FRONTEND_ORIGINS,
    include_defaults=True,
)
CSRF_TRUSTED_ORIGINS = build_origins(
    os.environ.get("DJANGO_CSRF_TRUSTED_ORIGINS", ""),
    LOCAL_FRONTEND_ORIGINS,
    include_defaults=True,
)

if os.environ.get("ZAYROFINDER_USE_IN_MEMORY_SERVICES", "").lower() == "true":
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "zayrofinder-local-development",
            "TIMEOUT": 300,
        }
    }
    CHANNEL_LAYERS = {
        "default": {
            "BACKEND": "channels.layers.InMemoryChannelLayer",
        }
    }

