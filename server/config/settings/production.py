from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F403

DEBUG = False

if EMAIL_USE_TLS and EMAIL_USE_SSL:  # noqa: F405
    raise ImproperlyConfigured("EMAIL_USE_TLS and EMAIL_USE_SSL cannot both be enabled.")
if not (EMAIL_USE_TLS or EMAIL_USE_SSL):  # noqa: F405
    raise ImproperlyConfigured(
        "Production SMTP requires EMAIL_USE_TLS=True (port 587) or EMAIL_USE_SSL=True (port 465)."
    )
if EMAIL_USE_TLS and EMAIL_PORT != 587:  # noqa: F405
    raise ImproperlyConfigured("Production TLS SMTP must use port 587.")
if EMAIL_USE_SSL and EMAIL_PORT != 465:  # noqa: F405
    raise ImproperlyConfigured("Production SSL SMTP must use port 465.")
