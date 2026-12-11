import smtplib

from django.conf import settings
from django.core.mail import send_mail


def send_transactional_email(
    *,
    subject: str,
    message: str,
    recipient_list: list[str],
) -> int:
    """Send transactional email through the configured backend (django-post_office in runtime)."""
    sent_count = send_mail(
        subject=subject,
        message=message,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=list(recipient_list),
        fail_silently=False,
    )
    backend_path = getattr(settings, "EMAIL_BACKEND", "")
    default_priority = getattr(settings, "POST_OFFICE", {}).get("DEFAULT_PRIORITY", "medium")
    if backend_path == "post_office.EmailBackend" and default_priority == "now" and sent_count < 1:
        raise smtplib.SMTPException("Immediate email delivery via django-post_office failed.")
    return sent_count
