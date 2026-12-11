import os
from datetime import timedelta
from pathlib import Path

import dj_database_url
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parents[2]
SECRET_KEY = os.environ.get(
    "DJANGO_SECRET_KEY",
    "development-only-secret-replace-in-real-environments-0123456789",
)
DEBUG = os.environ.get("DEBUG", "false").lower() == "true"
ALLOWED_HOSTS = [host.strip() for host in os.environ.get("DJANGO_ALLOWED_HOSTS", "127.0.0.1,testserver").split(",") if host.strip()]

INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.staticfiles",
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "corsheaders",
    "channels",
    "post_office",
    "apps.health",
    "apps.user_core",
    "apps.superadmin_core",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
]

ROOT_URLCONF = "config.urls"
ASGI_APPLICATION = "config.asgi.application"
WSGI_APPLICATION = "config.wsgi.application"

DATABASE_URL = os.environ.get("DATABASE_URL", "").strip()
if not DATABASE_URL:
    raise ImproperlyConfigured(
        "DATABASE_URL must be set to a persistent PostgreSQL database URL."
    )
if not DATABASE_URL.startswith(("postgres://", "postgresql://")):
    raise ImproperlyConfigured("Only PostgreSQL databases are supported.")

DATABASES = {
    "default": dj_database_url.parse(
        DATABASE_URL,
        conn_max_age=600,
        conn_health_checks=True,
    )
}

CACHES = {
    "default": {
        "BACKEND": "django_redis.cache.RedisCache",
        "LOCATION": os.environ.get("REDIS_URL", "redis://127.0.0.1:6379/0"),
        "OPTIONS": {"CLIENT_CLASS": "django_redis.client.DefaultClient"},
        "TIMEOUT": 300,
    }
}

AUTH_USER_MODEL = "user_core.User"
AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 12},
    },
    {
        "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",
    },
    {
        "NAME": "shared.validators.PasswordComplexityValidator",
    },
]
PASSWORD_RESET_TIMEOUT = 1800
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.Argon2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
]

ZAYROFINDER_DEV_SIGNUP_TEST_MODE = False

REST_FRAMEWORK = {
    "DEFAULT_PERMISSION_CLASSES": ["shared.permissions.DenyAllPermission"],
    "DEFAULT_AUTHENTICATION_CLASSES": [],
    "DEFAULT_THROTTLE_RATES": {
        "login": "5/minute",
        "signup": "5/hour",
        "username_availability": "60/minute",
        "email_availability": "60/minute",
        "password_reset": "3/hour",
        "email_identifier": "3/hour",
        "email_otp_verify": "10/hour",
        "google_auth": "10/minute",
        "device_lookup": "300/minute",
        "device_action": "5/minute",
        "live_location": "300/minute",
        "live_location_override": "5/minute",
        "map_config_read": "120/minute",
        "map_config_write": "10/minute",
    },
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=5),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=30),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "UPDATE_LAST_LOGIN": False,
}

CSRF_COOKIE_NAME = "zf_csrf"
CSRF_COOKIE_HTTPONLY = False
CSRF_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SECURE = not DEBUG
SESSION_COOKIE_SECURE = not DEBUG
CORS_ALLOW_CREDENTIALS = True

LOCAL_FRONTEND_ORIGINS = "http://127.0.0.1:3000,http://localhost:3000"


def build_origins(configured_origins, default_origins, *, include_defaults):
    configured = [origin.strip() for origin in configured_origins.split(",") if origin.strip()]
    defaults = [origin.strip() for origin in default_origins.split(",") if origin.strip()]
    origins = [*defaults, *configured] if include_defaults or not configured else configured
    return list(dict.fromkeys(origins))


CORS_ALLOWED_ORIGINS = build_origins(
    os.environ.get("DJANGO_CORS_ALLOWED_ORIGINS", ""),
    LOCAL_FRONTEND_ORIGINS,
    include_defaults=DEBUG,
)
CSRF_TRUSTED_ORIGINS = build_origins(
    os.environ.get("DJANGO_CSRF_TRUSTED_ORIGINS", ""),
    LOCAL_FRONTEND_ORIGINS,
    include_defaults=DEBUG,
)

EMAIL_BACKEND = os.environ.get("EMAIL_BACKEND", "post_office.EmailBackend")
EMAIL_HOST = os.environ.get("EMAIL_HOST", "smtp.gmail.com")
EMAIL_PORT = int(os.environ.get("EMAIL_PORT", "587"))
EMAIL_HOST_USER = os.environ.get("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.environ.get("EMAIL_HOST_PASSWORD", "")
EMAIL_USE_SSL = os.environ.get("EMAIL_USE_SSL", "false").lower() == "true"
EMAIL_USE_TLS = (
    os.environ.get("EMAIL_USE_TLS", "false" if EMAIL_USE_SSL else "true").lower() == "true"
)
EMAIL_TIMEOUT = int(os.environ.get("EMAIL_TIMEOUT", "10"))
DEFAULT_FROM_EMAIL = os.environ.get(
    "DEFAULT_FROM_EMAIL",
    EMAIL_HOST_USER or "no-reply@zayrofinder.local",
)

POST_OFFICE = {
    "BACKENDS": {
        "default": os.environ.get(
            "POST_OFFICE_SMTP_BACKEND",
            "django.core.mail.backends.smtp.EmailBackend",
        ),
    },
    "DEFAULT_PRIORITY": os.environ.get("POST_OFFICE_DEFAULT_PRIORITY", "now"),
    # Store failures only (LOG_LEVEL=1) so OTP email content is not duplicated in success logs.
    "LOG_LEVEL": 1,
    "BATCH_SIZE": 100,
    "MAX_RETRIES": 2,
    "RETRY_INTERVAL": timedelta(minutes=1),
}
FRONTEND_BASE_URL = os.environ.get("FRONTEND_BASE_URL", "http://127.0.0.1:3000").rstrip("/")
GOOGLE_OAUTH_CLIENT_ID = os.environ.get("GOOGLE_OAUTH_CLIENT_ID", "")
LOGIN_LOCKOUT_THRESHOLD = 5
LOGIN_LOCKOUT_SECONDS = 900

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True
STATIC_URL = "static/"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

CHANNEL_LAYERS = {
    "default": {
        "BACKEND": "channels_redis.core.RedisChannelLayer",
        "CONFIG": {"hosts": [os.environ.get("REDIS_URL", "redis://127.0.0.1:6379/0")]},
    },
}
