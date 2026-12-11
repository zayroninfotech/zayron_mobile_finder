import hmac
import secrets
from datetime import timedelta, timezone as datetime_timezone

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from django.utils.crypto import salted_hmac

from shared.email import send_transactional_email

from .models import EmailOTP, User


OTP_LIFETIME = timedelta(minutes=10)
OTP_MAX_ATTEMPTS = 5


def _digest(user_id, purpose, code):
    return salted_hmac(
        "apps.user_core.email_otp",
        f"{user_id}:{purpose}:{code}",
        secret=settings.SECRET_KEY,
        algorithm="sha256",
    ).hexdigest()


def issue_email_otp(user, purpose):
    code = f"{secrets.randbelow(1_000_000):06d}"
    now = timezone.now()
    expires_at = now + OTP_LIFETIME

    with transaction.atomic():
        User.objects.select_for_update().get(pk=user.pk)
        EmailOTP.objects.filter(
            user=user,
            purpose=purpose,
            consumed_at__isnull=True,
        ).update(consumed_at=now)
        EmailOTP.objects.create(
            user=user,
            purpose=purpose,
            code_digest=_digest(user.pk, purpose, code),
            expires_at=expires_at,
        )

    if purpose == EmailOTP.Purpose.SIGNUP:
        subject = "Verify your ZayroFinder email"
        message = f"Your ZayroFinder verification code is {code}. It expires in 10 minutes."
    else:
        subject = "Your ZayroFinder password reset code"
        reset_path = (
            "/superadmin/reset-password"
            if user.role == User.Role.SUPERADMIN
            else "/account/reset-password"
        )
        message = (
            f"Your ZayroFinder password reset code is {code}. It expires in 10 minutes. "
            f"Enter it at {settings.FRONTEND_BASE_URL}{reset_path}."
        )
    send_transactional_email(
        subject=subject,
        message=message,
        recipient_list=[user.email],
    )
    return expires_at


def consume_email_otp(user, purpose, code):
    now = timezone.now()
    with transaction.atomic():
        otp = (
            EmailOTP.objects.select_for_update()
            .filter(
                user=user,
                purpose=purpose,
                consumed_at__isnull=True,
            )
            .order_by("-created_at", "-pk")
            .first()
        )
        if otp is None:
            return False

        if otp.expires_at <= now or otp.attempts >= OTP_MAX_ATTEMPTS:
            otp.consumed_at = now
            otp.save(update_fields=["consumed_at"])
            return False

        otp.attempts += 1
        valid = hmac.compare_digest(
            otp.code_digest,
            _digest(user.pk, purpose, code),
        )
        if valid or otp.attempts >= OTP_MAX_ATTEMPTS:
            otp.consumed_at = now
        update_fields = ["attempts"]
        if otp.consumed_at is not None:
            update_fields.append("consumed_at")
        otp.save(update_fields=update_fields)
        return valid


def _utc_timestamp(value):
    return value.astimezone(datetime_timezone.utc).strftime("%Y-%m-%d %H:%M UTC")


def send_signin_notification(user):
    return send_transactional_email(
        subject="Successful sign-in attempt on your ZayroFinder account",
        message=(
            "New sign-in to your ZayroFinder account\n\n"
            f"A sign-in to your ZayroFinder account was completed at {_utc_timestamp(user.last_login)}. "
            "If this was not you, reset your password immediately."
        ),
        recipient_list=[user.email],
    )


def send_failed_signin_notification(user):
    timestamp = _utc_timestamp(timezone.now())
    return send_transactional_email(
        subject="Failed sign-in attempt on your ZayroFinder account",
        message=(
            "Failed sign-in attempt on your ZayroFinder account\n\n"
            f"A failed sign-in attempt to your ZayroFinder account was detected at {timestamp}.\n\n"
            "If this was you, you can safely ignore this message. If this was not you, "
            "reset your password immediately to secure your account."
        ),
        recipient_list=[user.email],
    )

