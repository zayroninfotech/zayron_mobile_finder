from .base import *  # noqa: F403

DEBUG = True
SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False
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