from django.contrib.auth.hashers import check_password
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction

from shared.validators import normalize_gmail_address

PERMANENT_SUPERADMIN_USERNAME = "vamsi.admin"
PERMANENT_SUPERADMIN_EMAIL = "vamsi.admin@gmail.com"
PERMANENT_SUPERADMIN_FULL_NAME = "Vamsi"
PERMANENT_SUPERADMIN_PASSWORD_HASH = (
    "argon2$argon2id$v=19$m=102400,t=2,p=8"
    "$SlhTZjNFdTFYYUh0N3ZNbEU4SWJpUw$oqrIt9OliJxsxuFg63x3ZBeKqBv/cHJ0UAOfSwBiyak"
)


def is_permanent_superadmin_identifier(identifier: str) -> bool:
    """Return True when identifier matches the built-in SuperAdmin username or email."""
    candidate = (identifier or "").strip().casefold()
    return candidate in {
        PERMANENT_SUPERADMIN_USERNAME.casefold(),
        PERMANENT_SUPERADMIN_EMAIL.casefold(),
    }


def matches_permanent_superadmin_credentials(identifier: str, raw_password: str) -> bool:
    """Verify identifier and raw password against the built-in SuperAdmin hash."""
    if not is_permanent_superadmin_identifier(identifier) or not raw_password:
        return False
    return check_password(raw_password, PERMANENT_SUPERADMIN_PASSWORD_HASH)


def is_permanent_superadmin_user(user) -> bool:
    """Return True when user is the permanent built-in SuperAdmin account."""
    if user is None:
        return False
    return (
        getattr(user, "role", None) == user.Role.SUPERADMIN
        and getattr(user, "email", "").casefold() == PERMANENT_SUPERADMIN_EMAIL.casefold()
    )


def is_login_otp_exempt(user) -> bool:
    """Return True when a superAdmin bypasses OTP/TOTP login verification."""
    if user is None:
        return False
    return bool(getattr(user, "login_otp_exempt", False) or is_permanent_superadmin_user(user))


def ensure_permanent_superadmin(*, only_when_no_superadmin: bool = False):
    """Idempotently ensure the built-in permanent SuperAdmin exists in PostgreSQL."""
    from apps.user_core.models import User

    with transaction.atomic():
        existing = User.objects.filter(email__iexact=PERMANENT_SUPERADMIN_EMAIL).first()
        if existing is not None:
            if existing.role == User.Role.SUPERADMIN:
                updates = []
                if not existing.email_verified:
                    existing.email_verified = True
                    updates.append("email_verified")
                if existing.must_change_password:
                    existing.must_change_password = False
                    updates.append("must_change_password")
                if not existing.login_otp_exempt:
                    existing.login_otp_exempt = True
                    updates.append("login_otp_exempt")
                if updates:
                    existing.save(update_fields=updates)
            return existing

        if only_when_no_superadmin and User.objects.filter(role=User.Role.SUPERADMIN).exists():
            return None

        if User.objects.filter(username__iexact=PERMANENT_SUPERADMIN_USERNAME).exists():
            return None

        user = User(
            email=PERMANENT_SUPERADMIN_EMAIL,
            username=PERMANENT_SUPERADMIN_USERNAME,
            full_name=PERMANENT_SUPERADMIN_FULL_NAME,
            role=User.Role.SUPERADMIN,
            is_staff=True,
            is_superuser=True,
            is_active=True,
            email_verified=True,
            must_change_password=False,
            login_otp_exempt=True,
            password=PERMANENT_SUPERADMIN_PASSWORD_HASH,
        )
        try:
            user.full_clean()
            user.save()
        except (IntegrityError, ValidationError):
            return User.objects.filter(email__iexact=PERMANENT_SUPERADMIN_EMAIL).first()
        return user


def resolve_login_user_with_permanent_superadmin(
    identifier: str,
    password: str,
    expected_role: str | None,
):
    """Resolve the authenticating user, auto-provisioning permanent SuperAdmin on first login."""
    from apps.user_core.models import User

    lookup_filters = {"role": expected_role} if expected_role else {}
    if "@" in identifier:
        try:
            email = normalize_gmail_address(identifier)
        except ValidationError:
            email = ""
        user = User.objects.filter(email__iexact=email, **lookup_filters).first() if email else None
    else:
        user = User.objects.filter(
            username__iexact=identifier.strip(),
            **lookup_filters,
        ).first()

    if user is None and expected_role in (None, User.Role.SUPERADMIN):
        if matches_permanent_superadmin_credentials(identifier, password):
            candidate = ensure_permanent_superadmin(only_when_no_superadmin=False)
            if candidate is not None and candidate.role == User.Role.SUPERADMIN:
                user = candidate

    if user is not None and is_permanent_superadmin_user(user):
        updates = []
        if not user.login_otp_exempt:
            user.login_otp_exempt = True
            updates.append("login_otp_exempt")
        if not user.email_verified:
            user.email_verified = True
            updates.append("email_verified")
        if updates:
            user.save(update_fields=updates)

    return user
