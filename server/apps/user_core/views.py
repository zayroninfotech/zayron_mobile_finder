import logging
import re
import secrets
import smtplib
from datetime import timedelta

from django.conf import settings
from django.core.cache import cache
from django.contrib.auth.hashers import check_password
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.middleware.csrf import get_token, rotate_token
from django.utils.cache import add_never_cache_headers
from django.utils import timezone
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request as GoogleRequest
from google.oauth2 import id_token
from rest_framework import serializers, status
from rest_framework.exceptions import APIException, AuthenticationFailed, NotFound, PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError

from apps.accounts.throttles import EmailIdentifierThrottle
from shared.authentication import (
    CsrfEnforcingAuthentication,
    MultiRoleCookieJWTAuthentication,
    SuperAdminCookieJWTAuthentication,
    UserCookieJWTAuthentication,
)
from shared.tokens import (
    SUPERADMIN_COOKIE_NAMES,
    USER_COOKIE_NAMES,
    blacklist_refresh_token,
    clear_auth_cookies,
    clear_login_failures,
    issue_auth_tokens,
    login_is_locked,
    login_lockout_key,
    record_login_failure,
    revoke_all_user_refresh_tokens,
    set_auth_cookies,
)
from shared.validators import normalize_gmail_address

from .email_otp import (
    consume_email_otp, issue_email_otp, send_signin_notification,
    send_failed_signin_notification,
)
from .welcome_email import send_welcome_notification
from .models import EmailOTP, LocationUpdate, RegisteredDevice, User
from .permanent_superadmin import (
    is_login_otp_exempt,
    resolve_login_user_with_permanent_superadmin,
)
from .signup_throttle import SignupRateThrottle
from .serializers import (
    AccountSettingsSerializer,
    DeviceRegistrationSerializer,
    EmailAvailabilitySerializer,
    EmailOTPRequestSerializer,
    GoogleLoginSerializer,
    LoginSerializer,
    LocationConsentSerializer,
    LoginLocationCaptureSerializer,
    LocationUpdateInputSerializer,
    LocationUpdateSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    ProfilePasswordSerializer,
    RegisteredDeviceSerializer,
    SignupSerializer,
    SignupVerificationSerializer,
    UserProfileUpdateSerializer,
    UsernameAvailabilitySerializer,
)
from apps.superadmin_core.audit import record_audit_event
from shared.permissions import UserRolePermission


logger = logging.getLogger(__name__)


def sync_user_location_permission_state(user, now=None):
    """Automatically expire time/date location permission booleans on the server."""
    now = now or timezone.now()
    changed_fields = []

    if user.location_allow_24h and (
        user.location_allow_24h_expires_at is None
        or now >= user.location_allow_24h_expires_at
    ):
        user.location_allow_24h = False
        user.location_allow_24h_expires_at = None
        user.location_consent = False
        user.location_consent_updated_at = now
        changed_fields.extend(
            [
                "location_allow_24h",
                "location_allow_24h_expires_at",
                "location_consent",
                "location_consent_updated_at",
            ]
        )

    if user.location_allow_1w and (
        user.location_allow_1w_expires_at is None
        or now >= user.location_allow_1w_expires_at
    ):
        user.location_allow_1w = False
        user.location_allow_1w_expires_at = None
        user.location_consent = False
        user.location_consent_updated_at = now
        changed_fields.extend(
            [
                "location_allow_1w",
                "location_allow_1w_expires_at",
                "location_consent",
                "location_consent_updated_at",
            ]
        )

    if user.location_reask_after and now >= user.location_reask_after:
        user.location_reask_after = None
        changed_fields.append("location_reask_after")

    if changed_fields:
        user.save(update_fields=sorted(set(changed_fields)))
    return user


def should_prompt_location(user, now=None):
    """Return True when login should trigger the browser location prompt."""
    now = now or timezone.now()
    if user.location_admin_disabled:
        return False
    if user.location_allow_forever:
        return False
    if (
        user.location_allow_24h
        and user.location_allow_24h_expires_at is not None
        and now < user.location_allow_24h_expires_at
    ):
        return False
    if (
        user.location_allow_1w
        and user.location_allow_1w_expires_at is not None
        and now < user.location_allow_1w_expires_at
    ):
        return False
    if user.location_reask_after is not None and now < user.location_reask_after:
        return False
    return True


def serialize_location_permission(user, now=None):
    now = now or timezone.now()
    if user.location_allow_forever:
        active_mode = "forever"
    elif (
        user.location_allow_1w
        and user.location_allow_1w_expires_at is not None
        and now < user.location_allow_1w_expires_at
    ):
        active_mode = "1_week"
    elif (
        user.location_allow_24h
        and user.location_allow_24h_expires_at is not None
        and now < user.location_allow_24h_expires_at
    ):
        active_mode = "24_hours"
    elif user.location_allow_until_close:
        active_mode = "until_close"
    else:
        active_mode = None

    return {
        "allow_until_close": user.location_allow_until_close,
        "allow_24h": user.location_allow_24h,
        "allow_24h_expires_at": user.location_allow_24h_expires_at,
        "allow_1w": user.location_allow_1w,
        "allow_1w_expires_at": user.location_allow_1w_expires_at,
        "allow_forever": user.location_allow_forever,
        "reask_after": user.location_reask_after,
        "active_mode": active_mode,
        "should_prompt": should_prompt_location(user, now=now),
    }


def apply_location_permission_mode(user_id, mode, now=None):
    """Persist explicit boolean + expiry window for location consent duration."""
    now = now or timezone.now()
    with transaction.atomic():
        user = User.objects.select_for_update().get(pk=user_id)
        sync_user_location_permission_state(user, now=now)

        user.location_allow_until_close = mode == "until_close"
        user.location_allow_24h = mode == "24_hours"
        user.location_allow_24h_expires_at = (
            now + timedelta(hours=24) if mode == "24_hours" else None
        )
        user.location_allow_1w = mode == "1_week"
        user.location_allow_1w_expires_at = (
            now + timedelta(days=7) if mode == "1_week" else None
        )
        user.location_allow_forever = mode == "forever"

        if mode == "browser_disabled":
            user.location_consent = False
            user.location_consent_updated_at = now
            user.location_reask_after = now + timedelta(days=7)
            LocationUpdate.objects.filter(user=user).update(
                latitude=None,
                longitude=None,
                accuracy_meters=None,
                capture_status=LocationUpdate.CaptureStatus.REVOKED,
            )
        else:
            user.location_consent = True
            user.location_consent_updated_at = now
            user.location_reask_after = None

        user.save(
            update_fields=[
                "location_allow_until_close",
                "location_allow_24h",
                "location_allow_24h_expires_at",
                "location_allow_1w",
                "location_allow_1w_expires_at",
                "location_allow_forever",
                "location_reask_after",
                "location_consent",
                "location_consent_updated_at",
            ]
        )
    return user


def account_payload(user):
    user = sync_user_location_permission_state(user)
    return {
        "id": str(user.pk),
        "email": user.email,
        "email_verified": user.email_verified,
        "username": user.username,
        "full_name": user.full_name,
        "phone": user.phone,
        "phone_verified": bool(user.phone and user.phone_verified),
        "role": user.role,
        "is_active": user.is_active,
        "must_change_password": user.must_change_password,
        "login_otp_exempt": is_login_otp_exempt(user),
        "location_consent": user.location_consent,
        "location_consent_updated_at": user.location_consent_updated_at,
        "location_permission": serialize_location_permission(user),
        "login_count": user.login_count,
        "last_login": user.last_login,
        "acoustic_alerts_enabled": user.acoustic_alerts_enabled,
        "sms_alerts_enabled": user.sms_alerts_enabled,
        "date_joined": user.date_joined,
    }


def _serialize_user_activity(user, limit=20):
    from apps.superadmin_core.models import AuditEvent

    events = AuditEvent.objects.filter(
        Q(username_id=user.pk) | (Q(target_type="user") & Q(target_id=str(user.pk)))
    )[:limit]
    return [
        {
            "id": str(event.pk),
            "action": event.action,
            "target_type": event.target_type,
            "target_id": event.target_id or None,
            "metadata": event.metadata or {},
            "timestamp": event.created_at,
        }
        for event in events
    ]


def retain_location_history(user):
    stale_ids = list(
        LocationUpdate.objects.filter(user=user)
        .order_by("-created_at", "-pk")
        .values_list("pk", flat=True)[5:]
    )
    if stale_ids:
        LocationUpdate.objects.filter(pk__in=stale_ids).delete()


def record_successful_login(user):
    with transaction.atomic():
        user = User.objects.select_for_update().get(pk=user.pk)
        now = timezone.now()
        sync_user_location_permission_state(user, now=now)
        user.login_count += 1
        user.last_login = now
        user.save(update_fields=["login_count", "last_login"])
        LocationUpdate.objects.create(
            user=user,
            login_count=user.login_count,
            capture_status=LocationUpdate.CaptureStatus.PENDING,
            created_at=now,
        )
        retain_location_history(user)
    return user


def token_response(
    request,
    user,
    audience,
    cookie_names,
    status_code=status.HTTP_200_OK,
    account_created=False,
    clear_cookie_names=None,
):
    access, refresh = issue_auth_tokens(user, audience)
    response = Response(
        {
            "success": True,
            "data": {
                "account": account_payload(user),
                "must_change_password": user.must_change_password,
                "account_created": account_created,
            },
        },
        status=status_code,
    )
    if clear_cookie_names is not None:
        clear_auth_cookies(response, clear_cookie_names)
    set_auth_cookies(response, cookie_names, access, refresh)
    rotate_token(request._request)
    add_never_cache_headers(response)
    return response


def verify_google_credential(raw_token):
    if not settings.GOOGLE_OAUTH_CLIENT_ID:
        raise GoogleServiceUnavailable("Google sign-in is not configured.")
    try:
        claims = id_token.verify_oauth2_token(
            raw_token,
            GoogleRequest(),
            audience=settings.GOOGLE_OAUTH_CLIENT_ID,
        )
    except (ValueError, GoogleAuthError) as exc:
        raise AuthenticationFailed("Google credential is invalid or expired.") from exc

    if claims.get("email_verified") is not True:
        raise AuthenticationFailed("Google must confirm the email address.")
    email_claim = claims.get("email")
    if not isinstance(email_claim, str):
        raise AuthenticationFailed("Google credential is missing a valid email address.")
    try:
        email = normalize_gmail_address(email_claim)
    except DjangoValidationError as exc:
        raise AuthenticationFailed("Google sign-in requires a verified Gmail address.") from exc
    subject = claims.get("sub")
    if not subject:
        raise AuthenticationFailed("Google credential is missing its account identifier.")
    return claims, email, subject


class GoogleServiceUnavailable(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "Google sign-in is not configured."
    default_code = "service_unavailable"


def google_username_from_email(email):
    base_username = re.sub(r"[^A-Za-z0-9._-]", "", email.partition("@")[0]).strip("._-")
    if len(base_username) < 3:
        base_username = f"{base_username}user".strip("._-")
    base_username = base_username[:30].rstrip("._-") or "googleuser"

    for suffix in range(10_000):
        suffix_text = str(suffix) if suffix else ""
        candidate = f"{base_username[:30 - len(suffix_text)]}{suffix_text}"
        if not User.objects.filter(username__iexact=candidate).exists():
            return candidate
    raise APIException(
        detail="Unable to create a unique username for this Google account.",
        code="username_unavailable",
    )


class PublicAuthView(APIView):
    authentication_classes = [CsrfEnforcingAuthentication]
    permission_classes = [AllowAny]


class CsrfTokenView(PublicAuthView):
    def get(self, request):
        response = Response({"success": True, "data": {"csrf_token": get_token(request._request)}})
        add_never_cache_headers(response)
        return response


class UsernameAvailabilityView(PublicAuthView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "username_availability"

    def get(self, request):
        serializer = UsernameAvailabilitySerializer(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        username = serializer.validated_data["username"]
        available = not User.objects.filter(username__iexact=username).exists()
        return Response(
            {"success": True, "data": {"username": username, "available": available}},
            headers={"Cache-Control": "no-store"},
        )


class EmailAvailabilityView(PublicAuthView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "email_availability"

    def get(self, request):
        serializer = EmailAvailabilitySerializer(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        available = not User.objects.filter(email__iexact=email).exists()
        return Response(
            {"success": True, "data": {"email": email, "available": available}},
            headers={"Cache-Control": "no-store"},
        )


def signup_conflict_errors(values):
    errors = {}
    if User.objects.filter(username__iexact=values["username"]).exists():
        errors["username"] = ["This username is already in use."]
    if User.objects.filter(email__iexact=values["email"]).exists():
        errors["email"] = ["An account with this email already exists."]
    if values.get("phone") and User.objects.filter(phone=values["phone"]).exists():
        errors["phone"] = ["This phone number is already in use."]
    return errors


class SignupView(PublicAuthView):
    throttle_classes = [SignupRateThrottle]
    throttle_scope = "signup"

    def post(self, request):
        serializer = SignupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data
        try:
            with transaction.atomic():
                user = User.objects.create_user(
                    email=values["email"],
                    username=values["username"],
                    full_name=values["full_name"],
                    phone=values.get("phone"),
                    password=values["password"],
                    must_change_password=False,
                    email_verified=False,
                )
        except (IntegrityError, DjangoValidationError):
            # A concurrent signup can pass serializer checks but fail full_clean()
            # or the database unique constraint. The atomic block has rolled back.
            errors = signup_conflict_errors(values)
            if not errors:
                # Unknown database/model failures are not duplicate-account errors.
                raise
            return Response(
                {
                    "success": False,
                    "error": {"code": "account_conflict", "message": "An account already uses these details."},
                    "errors": errors,
                },
                status=status.HTTP_409_CONFLICT,
            )
        try:
            issue_email_otp(user, EmailOTP.Purpose.SIGNUP)
        except (OSError, smtplib.SMTPException):
            logger.exception("Signup verification email delivery failed for user %s.", user.pk)
            return Response(
                {
                    "success": False,
                    "error": {
                        "code": "email_delivery_failed",
                        "message": "The verification email could not be sent. Please request a new code.",
                    },
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response(
            {
                "success": True,
                "data": {
                    "email_verification_required": True,
                    "email": user.email,
                },
            },
            status=status.HTTP_202_ACCEPTED,
        )


class SignupVerificationResendView(PublicAuthView):
    throttle_classes = [ScopedRateThrottle, EmailIdentifierThrottle]
    throttle_scope = "signup"

    def post(self, request):
        serializer = EmailOTPRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(
            email__iexact=serializer.validated_data["email"],
            role=User.Role.USER,
            is_active=True,
            email_verified=False,
        ).first()
        if user:
            try:
                issue_email_otp(user, EmailOTP.Purpose.SIGNUP)
            except (OSError, smtplib.SMTPException):
                logger.exception("Signup verification email resend failed for user %s.", user.pk)
                return Response(
                    {
                        "success": False,
                        "error": {
                            "code": "email_delivery_failed",
                            "message": "The verification email could not be sent. Please try again later.",
                        },
                    },
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
        return Response(
            {
                "success": True,
                "data": {
                    "message": "If an unverified account matches that email, a new code has been sent."
                },
            },
            status=status.HTTP_202_ACCEPTED,
        )


class SignupVerificationView(PublicAuthView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "email_otp_verify"

    def post(self, request):
        serializer = SignupVerificationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(
            email__iexact=serializer.validated_data["email"],
            role=User.Role.USER,
            is_active=True,
            email_verified=False,
        ).first()
        if user is None:
            raise AuthenticationFailed("The verification code is invalid or expired.")

        with transaction.atomic():
            user = User.objects.select_for_update().get(pk=user.pk)
            valid = not user.email_verified and consume_email_otp(
                user,
                EmailOTP.Purpose.SIGNUP,
                serializer.validated_data["code"],
            )
            if valid:
                user.email_verified = True
                user.save(update_fields=["email_verified"])
                record_audit_event(
                    request=request,
                    action="auth.signup.email_verified",
                    username=user,
                )
        if not valid:
            raise AuthenticationFailed("The verification code is invalid or expired.")
        user = record_successful_login(user)
        try:
            send_welcome_notification(user)
        except (OSError, smtplib.SMTPException):
            logger.exception("Signup welcome notification delivery failed for user %s.", user.pk)
        return token_response(request, user, "user", USER_COOKIE_NAMES)


def notify_failed_signin_if_needed(user):
    """Count failed password checks by account, independently of IP and login alias."""
    if user is None or not user.is_active or not user.email_verified:
        return
    window = settings.LOGIN_LOCKOUT_SECONDS
    counter_key = f"auth:failed-signin-count:{user.pk}"
    # Redis add/incr are atomic. Retry if the key expires between the operations.
    for _ in range(2):
        if cache.add(counter_key, 1, timeout=window):
            count = 1
            break
        try:
            count = cache.incr(counter_key)
            break
        except ValueError:
            continue
    else:
        return
    # The logical counter cycles 0, 1, 2. Keep the underlying increment
    # monotonic within the window so simultaneous failures cannot lose counts.
    if count % 3 != 0:
        return
    try:
        send_failed_signin_notification(user)
    except (OSError, smtplib.SMTPException):
        logger.exception("Failed sign-in alert delivery failed for user %s.", user.pk)


class CookieLoginView(PublicAuthView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"
    expected_role = User.Role.USER
    cookie_names = USER_COOKIE_NAMES
    audience = "user"
    accept_role = False

    def requires_login_mfa(self, request, user) -> bool:
        """Return False when account is exempt from login OTP or Authenticator challenges."""
        if is_login_otp_exempt(user):
            return False
        return False

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        identifier = serializer.validated_data["identifier"]
        password = serializer.validated_data["password"]
        expected_role = (
            serializer.validated_data.get("role")
            if self.accept_role
            else self.expected_role
        )
        audit_role = expected_role or "UNIFIED"
        key = login_lockout_key(identifier, request.META.get("REMOTE_ADDR", ""))
        if login_is_locked(key):
            record_audit_event(
                request=request,
                action="auth.login.locked",
                metadata={"role": audit_role},
            )
            return Response(
                {
                    "success": False,
                    "error": {"code": "login_locked", "message": "Too many failed attempts. Try again later."},
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        user = resolve_login_user_with_permanent_superadmin(
            identifier,
            password,
            expected_role,
        )

        if not user or not user.is_active or not check_password(password, user.password):
            attempts = record_login_failure(key)
            notify_failed_signin_if_needed(user)
            record_audit_event(
                request=request,
                action="auth.login.failed",
                metadata={"role": user.role if user else audit_role},
            )
            if attempts >= settings.LOGIN_LOCKOUT_THRESHOLD:
                return Response(
                    {
                        "success": False,
                        "error": {"code": "login_locked", "message": "Too many failed attempts. Try again later."},
                    },
                    status=status.HTTP_429_TOO_MANY_REQUESTS,
                )
            return Response(
                {
                    "success": False,
                    "error": {"code": "invalid_credentials", "message": "Email/username or password is incorrect."},
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        otp_exempt = is_login_otp_exempt(user)
        if not user.email_verified and not otp_exempt:
            return Response(
                {
                    "success": False,
                    "error": {
                        "code": "email_not_verified",
                        "message": "Verify your email address before signing in.",
                    },
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        # Exempt SuperAdmin and login_otp_exempt accounts skip any OTP/TOTP login step.
        if not otp_exempt and self.requires_login_mfa(request, user):
            return Response(
                {
                    "success": False,
                    "error": {
                        "code": "login_otp_required",
                        "message": "Complete OTP verification to sign in.",
                    },
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        clear_login_failures(key)
        user = record_successful_login(user)
        resolved_role = user.role
        cookie_names = (
            SUPERADMIN_COOKIE_NAMES
            if resolved_role == User.Role.SUPERADMIN
            else USER_COOKIE_NAMES
        )
        opposite_cookies = (
            USER_COOKIE_NAMES
            if self.accept_role and expected_role is None and resolved_role == User.Role.SUPERADMIN
            else SUPERADMIN_COOKIE_NAMES
            if self.accept_role and expected_role is None
            else None
        )
        audience = cookie_names.audience
        record_audit_event(
            request=request,
            action="auth.login.succeeded",
            username=user,
        )
        try:
            send_signin_notification(user)
        except (OSError, smtplib.SMTPException):
            logger.exception("Sign-in notification delivery failed for user %s.", user.pk)
        return token_response(
            request,
            user,
            audience,
            cookie_names,
            clear_cookie_names=opposite_cookies,
        )


class LoginView(CookieLoginView):
    accept_role = True


class GoogleLoginView(PublicAuthView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "google_auth"

    def post(self, request):
        serializer = GoogleLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        claims, email, subject = verify_google_credential(serializer.validated_data["id_token"])
        account_created = False
        user = User.objects.filter(google_sub=subject).first()
        if user is None:
            user = User.objects.filter(email__iexact=email).first()
            if user is not None:
                if not user.is_active:
                    raise AuthenticationFailed("This account is unavailable.")
                if user.google_sub and user.google_sub != subject:
                    raise AuthenticationFailed("This email is linked to a different Google account.")
                if not user.google_sub:
                    try:
                        with transaction.atomic():
                            User.objects.filter(
                                pk=user.pk,
                                google_sub__isnull=True,
                            ).update(google_sub=subject)
                    except IntegrityError:
                        return Response(
                            {
                                "success": False,
                                "error": {
                                    "code": "account_conflict",
                                    "message": "This Google account is already linked.",
                                },
                            },
                            status=status.HTTP_409_CONFLICT,
                        )
                    user.refresh_from_db(fields=["google_sub"])
                    if user.google_sub != subject:
                        raise AuthenticationFailed("This email is linked to a different Google account.")
            else:
                username = google_username_from_email(email)
                display_name = claims.get("name")
                full_name = (
                    display_name.strip()[:160]
                    if isinstance(display_name, str) and display_name.strip()
                    else username
                )
                try:
                    with transaction.atomic():
                        user = User.objects.create_user(
                            email=email,
                            username=username,
                            full_name=full_name,
                            password=secrets.token_urlsafe(32),
                            google_sub=subject,
                            must_change_password=False,
                        )
                        account_created = True
                except IntegrityError:
                    return Response(
                        {
                            "success": False,
                            "error": {"code": "account_conflict", "message": "An account already uses these details."},
                        },
                        status=status.HTTP_409_CONFLICT,
                    )

        if not user.is_active:
            raise AuthenticationFailed("This account is unavailable.")
        if not user.email_verified:
            user.email_verified = True
            user.save(update_fields=["email_verified"])
        if not user.has_usable_password():
            user.set_password(secrets.token_urlsafe(32))
            user.save(update_fields=["password"])
        user = record_successful_login(user)
        try:
            if account_created:
                send_welcome_notification(user)
            else:
                send_signin_notification(user)
        except (OSError, smtplib.SMTPException):
            logger.exception("Google authentication notification delivery failed for user %s.", user.pk)
        cookie_names = (
            SUPERADMIN_COOKIE_NAMES
            if user.role == User.Role.SUPERADMIN
            else USER_COOKIE_NAMES
        )
        opposite_cookies = (
            USER_COOKIE_NAMES
            if user.role == User.Role.SUPERADMIN
            else SUPERADMIN_COOKIE_NAMES
        )
        return token_response(
            request,
            user,
            cookie_names.audience,
            cookie_names,
            account_created=account_created,
            clear_cookie_names=opposite_cookies,
        )


class CookieRefreshView(PublicAuthView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"
    cookie_names = USER_COOKIE_NAMES
    audience = "user"
    expected_role = User.Role.USER

    def post(self, request):
        from shared.tokens import rotate_refresh_token

        raw_refresh = request.COOKIES.get(self.cookie_names.refresh)
        if not raw_refresh:
            return Response(
                {"success": False, "error": {"code": "refresh_missing", "message": "Refresh token is required."}},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        try:
            user, access, refresh = rotate_refresh_token(
                raw_refresh,
                self.audience,
                self.expected_role,
            )
        except TokenError as exc:
            response = Response(
                {"success": False, "error": {"code": "refresh_invalid", "message": "Refresh token is invalid or expired."}},
                status=status.HTTP_401_UNAUTHORIZED,
            )
            clear_auth_cookies(response, self.cookie_names)
            return response

        response = Response({"success": True, "data": {"account": account_payload(user)}})
        set_auth_cookies(response, self.cookie_names, access, refresh)
        return response


class RefreshView(CookieRefreshView):
    def post(self, request):
        role = request.data.get("role", User.Role.USER)
        if role not in User.Role.values:
            raise serializers.ValidationError({"role": "Select a valid account role."})
        if role == User.Role.SUPERADMIN:
            self.expected_role = User.Role.SUPERADMIN
            self.cookie_names = SUPERADMIN_COOKIE_NAMES
            self.audience = SUPERADMIN_COOKIE_NAMES.audience
        return super().post(request)


class CookieLogoutView(APIView):
    authentication_classes = [UserCookieJWTAuthentication]
    permission_classes = [IsAuthenticated]
    cookie_names = USER_COOKIE_NAMES

    def post(self, request):
        self.request.successful_authenticator.revoke_access_token(request.auth)
        cookie_names = (
            SUPERADMIN_COOKIE_NAMES
            if request.auth.get("zf_aud") == SUPERADMIN_COOKIE_NAMES.audience
            else self.cookie_names
        )
        blacklist_refresh_token(
            request.COOKIES.get(cookie_names.refresh, ""),
            cookie_names.audience,
        )
        record_audit_event(
            request=request,
            action="auth.logout",
            username=request.user,
        )
        response = Response({"success": True, "data": {"logged_out": True}})
        clear_auth_cookies(response, cookie_names)
        return response


class LogoutView(CookieLogoutView):
    authentication_classes = [MultiRoleCookieJWTAuthentication]


class PasswordResetRequestView(PublicAuthView):
    throttle_classes = [ScopedRateThrottle, EmailIdentifierThrottle]
    throttle_scope = "password_reset"
    expected_role = User.Role.USER
    accept_role = True

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        expected_role = (
            serializer.validated_data.get("role")
            if self.accept_role
            else self.expected_role
        )
        lookup_filters = {"role": expected_role} if expected_role else {}
        user = User.objects.filter(
            email__iexact=serializer.validated_data["email"],
            is_active=True,
            email_verified=True,
            **lookup_filters,
        ).first()
        record_audit_event(
            request=request,
            action="auth.password_reset.requested",
            target_type="user" if user else "",
            target_id=user.pk if user else "",
            metadata={"role": user.role if user else (expected_role or "UNIFIED"), "account_found": user is not None},
        )
        if user:
            try:
                issue_email_otp(user, EmailOTP.Purpose.PASSWORD_RESET)
            except (OSError, smtplib.SMTPException):
                logger.exception("Password-reset email delivery failed for user %s.", user.pk)
        return Response(
            {
                "success": True,
                "data": {"message": "If an account matches that email, password reset instructions will be sent."},
            }
        )


class PasswordResetConfirmView(PublicAuthView):
    expected_role = User.Role.USER
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "email_otp_verify"
    accept_role = True

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        expected_role = (
            serializer.validated_data.get("role")
            if self.accept_role
            else self.expected_role
        )
        lookup_filters = {"role": expected_role} if expected_role else {}
        user = User.objects.filter(
            email__iexact=serializer.validated_data["email"],
            is_active=True,
            email_verified=True,
            **lookup_filters,
        ).first()
        if user is None:
            record_audit_event(
                request=request,
                action="auth.password_reset.rejected",
                metadata={"role": expected_role or "UNIFIED"},
            )
            raise AuthenticationFailed("The password reset code is invalid or expired.")

        password = serializer.validated_data["new_password"]
        if user.role == User.Role.SUPERADMIN and len(password) < 14:
            return Response(
                {"success": False, "error": {"code": "password_policy", "message": "SuperAdmin passwords must be at least 14 characters long."}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            validate_password(password, user=user)
        except DjangoValidationError as exc:
            return Response(
                {"success": False, "error": {"code": "password_policy", "message": exc.messages}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        with transaction.atomic():
            user = User.objects.select_for_update().get(pk=user.pk)
            valid = consume_email_otp(
                user,
                EmailOTP.Purpose.PASSWORD_RESET,
                serializer.validated_data["code"],
            )
            if valid:
                user.set_password(password)
                user.must_change_password = False
                user.auth_version += 1
                user.save(update_fields=["password", "must_change_password", "auth_version"])
                revoke_all_user_refresh_tokens(user)
                record_audit_event(
                    request=request,
                    action="auth.password_reset.completed",
                    username=user,
                    target_type="user",
                    target_id=user.pk,
                )
        if not valid:
            record_audit_event(
                request=request,
                action="auth.password_reset.rejected",
                username=user,
            )
            raise AuthenticationFailed("The password reset code is invalid or expired.")
        user = record_successful_login(user)
        cookie_names = (
            SUPERADMIN_COOKIE_NAMES
            if user.role == User.Role.SUPERADMIN
            else USER_COOKIE_NAMES
        )
        opposite_cookies = (
            USER_COOKIE_NAMES
            if user.role == User.Role.SUPERADMIN
            else SUPERADMIN_COOKIE_NAMES
        )
        return token_response(
            request,
            user,
            cookie_names.audience,
            cookie_names,
            clear_cookie_names=opposite_cookies,
        )


class ProfileSettingsView(APIView):
    authentication_classes = [UserCookieJWTAuthentication]
    permission_classes = [IsAuthenticated, UserRolePermission]

    def get(self, request):
        return Response({"success": True, "data": {"account": account_payload(request.user)}})

    def patch(self, request):
        serializer = ProfilePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.must_change_password = False
        request.user.auth_version += 1
        request.user.save(
            update_fields=["password", "must_change_password", "auth_version"]
        )
        revoke_all_user_refresh_tokens(request.user)
        response = Response({"success": True, "data": {"password_changed": True}})
        clear_auth_cookies(response, USER_COOKIE_NAMES)
        return response


class UserMeView(APIView):
    authentication_classes = [UserCookieJWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        recent_locations = LocationUpdate.objects.filter(user=user)[:5]
        if not user.location_consent or user.location_admin_disabled:
            recent_locations = LocationUpdate.objects.none()
        return Response(
            {
                "success": True,
                "data": {
                    "profile": account_payload(user),
                    "account": account_payload(user),
                    "summary": {
                        "device_count": user.devices.count(),
                        "location_sharing_enabled": user.location_consent
                        and not user.location_admin_disabled,
                        "recent_location_count": recent_locations.count(),
                    },
                },
            }
        )


class UserProfileView(APIView):
    authentication_classes = [UserCookieJWTAuthentication]
    permission_classes = [IsAuthenticated, UserRolePermission]

    def patch(self, request):
        if "new_password" in request.data:
            serializer = ProfilePasswordSerializer(
                data=request.data,
                context={"request": request},
            )
            serializer.is_valid(raise_exception=True)
            request.user.set_password(serializer.validated_data["new_password"])
            request.user.must_change_password = False
            request.user.auth_version += 1
            request.user.save(
                update_fields=["password", "must_change_password", "auth_version"]
            )
            revoke_all_user_refresh_tokens(request.user)
            record_audit_event(
                request=request,
                action="user.password.changed",
                username=request.user,
            )
            response = Response({"success": True, "data": {"password_changed": True}})
            clear_auth_cookies(response, USER_COOKIE_NAMES)
            return response

        serializer = UserProfileUpdateSerializer(
            request.user,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        previous_phone = request.user.phone
        user = serializer.save()
        fields_to_update = []
        if (
            "phone" in serializer.validated_data
            and user.phone != previous_phone
            and "phone_verified" not in serializer.validated_data
        ):
            user.phone_verified = False
            fields_to_update.append("phone_verified")
        if not user.phone and user.phone_verified:
            user.phone_verified = False
            if "phone_verified" not in fields_to_update:
                fields_to_update.append("phone_verified")
        if fields_to_update:
            user.save(update_fields=fields_to_update)
        record_audit_event(
            request=request,
            action="user.profile.updated",
            username=user,
        )
        return Response({"success": True, "data": {"profile": account_payload(user)}})

    def delete(self, request):
        if request.user.role != User.Role.USER:
            raise PermissionDenied("Administrator accounts cannot be deleted from the user portal.")
        confirm_email = str(request.data.get("confirm_email", "")).strip().lower()
        if confirm_email != request.user.email.lower():
            raise serializers.ValidationError(
                {"confirm_email": "Enter your account email exactly to confirm account deletion."}
            )
        user_id = request.user.pk
        with transaction.atomic():
            revoke_all_user_refresh_tokens(request.user)
            record_audit_event(
                request=request,
                action="user.account.deleted",
                username=request.user,
                target_type="user",
                target_id=user_id,
                metadata={"email": request.user.email},
            )
            request.user.delete()
        response = Response({"success": True, "data": {"deleted": True}})
        clear_auth_cookies(response, USER_COOKIE_NAMES)
        return response


def update_location_consent(user_id, consented):
    with transaction.atomic():
        user = User.objects.select_for_update().get(pk=user_id)
        now = timezone.now()
        user.location_consent = consented
        user.location_consent_updated_at = now
        update_fields = ["location_consent", "location_consent_updated_at"]
        if not consented:
            user.location_allow_until_close = False
            user.location_allow_24h = False
            user.location_allow_24h_expires_at = None
            user.location_allow_1w = False
            user.location_allow_1w_expires_at = None
            user.location_allow_forever = False
            update_fields.extend(
                [
                    "location_allow_until_close",
                    "location_allow_24h",
                    "location_allow_24h_expires_at",
                    "location_allow_1w",
                    "location_allow_1w_expires_at",
                    "location_allow_forever",
                ]
            )
        user.save(update_fields=update_fields)
        if not consented:
            LocationUpdate.objects.filter(user=user).update(
                latitude=None,
                longitude=None,
                accuracy_meters=None,
                capture_status=LocationUpdate.CaptureStatus.REVOKED,
            )
    return user


class AccountSettingsView(APIView):
    authentication_classes = [UserCookieJWTAuthentication]
    permission_classes = [IsAuthenticated, UserRolePermission]

    def patch(self, request):
        serializer = AccountSettingsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        consented = serializer.validated_data.get("location_consent")
        if consented is None:
            raise serializers.ValidationError(
                {"location_consent": "A location consent value is required."}
            )
        user = update_location_consent(request.user.pk, consented)
        record_audit_event(
            request=request,
            action="user.location_consent.changed",
            username=user,
            metadata={"consented": consented},
        )
        return Response(
            {
                "success": True,
                "data": {
                    "consented": user.location_consent,
                    "location_consent": user.location_consent,
                    "location_consent_updated_at": user.location_consent_updated_at,
                    "admin_disabled": user.location_admin_disabled,
                    "sharing_enabled": user.location_consent
                    and not user.location_admin_disabled,
                },
            }
        )


class UserDashboardView(APIView):
    authentication_classes = [UserCookieJWTAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        devices = RegisteredDevice.objects.filter(user=user)
        locations = LocationUpdate.objects.filter(user=user)
        recent_locations = locations[:5]
        last_update = locations.order_by("-created_at").values_list(
            "created_at", flat=True
        ).first()
        return Response(
            {
                "success": True,
                "data": {
                    "devices": RegisteredDeviceSerializer(devices, many=True).data,
                    "recent_locations": LocationUpdateSerializer(
                        recent_locations,
                        many=True,
                    ).data,
                    "stats": {
                        "total_devices": devices.count(),
                        "active_devices": devices.filter(is_active=True).count(),
                        "last_update": last_update,
                    },
                    "recent_events": _serialize_user_activity(user, limit=20),
                },
            }
        )


class LocationConsentView(APIView):
    authentication_classes = [MultiRoleCookieJWTAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = LocationConsentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        permission_mode = serializer.validated_data.get("permission_mode")
        browser_disabled = bool(serializer.validated_data.get("browser_disabled", False))

        if browser_disabled or permission_mode == "browser_disabled":
            user = apply_location_permission_mode(request.user.pk, "browser_disabled")
            consented = False
        elif permission_mode:
            if request.user.location_admin_disabled:
                raise PermissionDenied(
                    "Location sharing is disabled by account policy."
                )
            user = apply_location_permission_mode(request.user.pk, permission_mode)
            consented = True
        else:
            consented = bool(serializer.validated_data["consented"])
            user = update_location_consent(request.user.pk, consented)

        record_audit_event(
            request=request,
            action="user.location_consent.changed",
            username=user,
            metadata={
                "consented": consented,
                "permission_mode": permission_mode or ("browser_disabled" if browser_disabled else None),
            },
        )

        permission_payload = serialize_location_permission(user)
        return Response(
            {
                "success": True,
                "data": {
                    "consented": user.location_consent,
                    "location_consent": user.location_consent,
                    "location_consent_updated_at": user.location_consent_updated_at,
                    "admin_disabled": user.location_admin_disabled,
                    "sharing_enabled": user.location_consent
                    and not user.location_admin_disabled,
                    "should_prompt_location": permission_payload["should_prompt"],
                    "location_permission": permission_payload,
                },
            }
        )


class UserLocationUpdatesView(APIView):
    authentication_classes = [MultiRoleCookieJWTAuthentication]
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "live_location"

    def get(self, request):
        user = sync_user_location_permission_state(request.user)
        locations = LocationUpdate.objects.filter(user=user)[:5]
        permission_payload = serialize_location_permission(user)
        return Response(
            {
                "success": True,
                "data": {
                    "consented": user.location_consent,
                    "admin_disabled": user.location_admin_disabled,
                    "sharing_enabled": user.location_consent
                    and not user.location_admin_disabled,
                    "location_consent_updated_at": user.location_consent_updated_at,
                    "should_prompt_location": permission_payload["should_prompt"],
                    "location_permission": permission_payload,
                    "locations": LocationUpdateSerializer(locations, many=True).data,
                    "events": _serialize_user_activity(user, limit=20),
                },
            }
        )

    def delete(self, request):
        with transaction.atomic():
            deleted_count, _ = LocationUpdate.objects.filter(user=request.user).delete()
            record_audit_event(
                request=request,
                action="user.location_history.cleared",
                username=request.user,
                target_type="user",
                target_id=request.user.pk,
                metadata={"cleared_count": deleted_count},
            )
        return Response({"success": True, "data": {"cleared": deleted_count}})

    def post(self, request):
        serializer = LocationUpdateInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            user = User.objects.select_for_update().get(pk=request.user.pk)
            sync_user_location_permission_state(user)
            if not user.location_consent or user.location_admin_disabled:
                raise PermissionDenied(
                    "Location sharing requires user consent and must not be disabled by account policy."
                )

            location = LocationUpdate.objects.create(
                user=user,
                **serializer.validated_data,
            )
            retain_location_history(user)
            record_audit_event(
                request=request,
                action="user.location.updated",
                username=user,
                target_type="user",
                target_id=user.pk,
                metadata={
                    "latitude": str(location.latitude),
                    "longitude": str(location.longitude),
                    "accuracy_meters": (
                        str(location.accuracy_meters)
                        if location.accuracy_meters is not None
                        else None
                    ),
                },
            )

        return Response(
            {
                "success": True,
                "data": {
                    "location": LocationUpdateSerializer(location).data,
                    "retained_location_count": LocationUpdate.objects.filter(user=user).count(),
                },
            },
            status=status.HTTP_201_CREATED,
        )


class LoginLocationCaptureView(APIView):
    authentication_classes = [MultiRoleCookieJWTAuthentication]
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "live_location"

    def get(self, request):
        user = sync_user_location_permission_state(request.user)
        location = LocationUpdate.objects.filter(
            user=user,
            login_count=user.login_count,
        ).first()
        permission_payload = serialize_location_permission(user)
        return Response(
            {
                "success": True,
                "data": {
                    "consented": user.location_consent,
                    "location_consent_updated_at": user.location_consent_updated_at,
                    "admin_disabled": user.location_admin_disabled,
                    "sharing_enabled": user.location_consent
                    and not user.location_admin_disabled,
                    "should_prompt_location": permission_payload["should_prompt"],
                    "location_permission": permission_payload,
                    "current_login": (
                        LocationUpdateSerializer(location).data if location else None
                    ),
                },
            }
        )

    def post(self, request):
        serializer = LoginLocationCaptureSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        capture = serializer.validated_data
        permission_mode = capture.get("permission_mode")
        browser_disabled = bool(capture.get("browser_disabled", False))

        with transaction.atomic():
            user = User.objects.select_for_update().get(pk=request.user.pk)
            sync_user_location_permission_state(user)
            location = LocationUpdate.objects.select_for_update().filter(
                user=user,
                login_count=user.login_count,
            ).first()
            if location is None:
                raise NotFound("The current login location record is unavailable.")
            if capture["capture_status"] == LocationUpdate.CaptureStatus.RESTRICTED:
                if not user.location_admin_disabled:
                    raise serializers.ValidationError(
                        "Restricted status is valid only when sharing is disabled by policy."
                    )
            elif user.location_admin_disabled and capture["consented"]:
                raise PermissionDenied(
                    "Location sharing is disabled by account policy."
                )

            if browser_disabled or permission_mode == "browser_disabled":
                user = apply_location_permission_mode(user.pk, "browser_disabled")
                location = LocationUpdate.objects.select_for_update().get(pk=location.pk)
                location.capture_status = LocationUpdate.CaptureStatus.PENDING
                location.save(update_fields=["capture_status"])
            elif permission_mode:
                user = apply_location_permission_mode(user.pk, permission_mode)
                location = LocationUpdate.objects.select_for_update().get(pk=location.pk)
            elif user.location_consent != capture["consented"]:
                user = update_location_consent(user.pk, capture["consented"])
                location = LocationUpdate.objects.select_for_update().get(pk=location.pk)
                if capture["consented"] is False:
                    location.capture_status = LocationUpdate.CaptureStatus.PENDING
                    location.save(update_fields=["capture_status"])

            latitude = capture.get("latitude")
            longitude = capture.get("longitude")
            accuracy = capture.get("accuracy_meters")
            already_recorded = (
                location.capture_status == capture["capture_status"]
                and location.latitude == latitude
                and location.longitude == longitude
                and location.accuracy_meters == accuracy
            )
            if location.capture_status != LocationUpdate.CaptureStatus.PENDING:
                if not already_recorded:
                    raise serializers.ValidationError(
                        "A location decision has already been recorded for this login."
                    )
            else:
                location.latitude = latitude
                location.longitude = longitude
                location.accuracy_meters = accuracy if latitude is not None else None
                location.capture_status = capture["capture_status"]
                location.save(
                    update_fields=[
                        "latitude",
                        "longitude",
                        "accuracy_meters",
                        "capture_status",
                    ]
                )
                record_audit_event(
                    request=request,
                    action="user.login_location.recorded",
                    username=user,
                    target_type="user",
                    target_id=user.pk,
                    metadata={
                        "capture_status": location.capture_status,
                        "coordinates_captured": location.latitude is not None,
                        "latitude": (
                            str(location.latitude) if location.latitude is not None else None
                        ),
                        "longitude": (
                            str(location.longitude) if location.longitude is not None else None
                        ),
                        "accuracy_meters": (
                            str(location.accuracy_meters)
                            if location.accuracy_meters is not None
                            else None
                        ),
                    },
                )

        permission_payload = serialize_location_permission(user)
        return Response(
            {
                "success": True,
                "data": {
                    "consented": user.location_consent,
                    "location_consent_updated_at": user.location_consent_updated_at,
                    "admin_disabled": user.location_admin_disabled,
                    "sharing_enabled": user.location_consent
                    and not user.location_admin_disabled,
                    "should_prompt_location": permission_payload["should_prompt"],
                    "location_permission": permission_payload,
                    "current_login": LocationUpdateSerializer(location).data,
                },
            }
        )


class UserDevicesView(APIView):
    authentication_classes = [UserCookieJWTAuthentication]
    permission_classes = [IsAuthenticated, UserRolePermission]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "device_lookup"

    def get(self, request):
        devices = RegisteredDevice.objects.filter(user=request.user)
        record_audit_event(
            request=request,
            action="user.devices.viewed",
            username=request.user,
            metadata={"result_count": devices.count()},
        )
        return Response(
            {
                "success": True,
                "data": {"devices": RegisteredDeviceSerializer(devices, many=True).data},
            }
        )

    def post(self, request):
        serializer = DeviceRegistrationSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        values = serializer.validated_data

        device_email = values.get("device_email") or request.user.email
        with transaction.atomic():
            device, created = RegisteredDevice.objects.get_or_create(
                device_token=values["device_token"],
                defaults={
                    "user": request.user,
                    "name": values["name"],
                    "device_email": device_email,
                    "device_type": values["device_type"],
                    "marker_color": values["marker_color"],
                },
            )
            if device.user_id != request.user.pk:
                raise serializers.ValidationError(
                    {"device_token": "This device is already registered to another account."}
                )
            if not created:
                device.name = values["name"]
                device.device_email = device_email
                device.device_type = values["device_type"]
                device.marker_color = values["marker_color"]
                device.is_active = True
                device.save(
                    update_fields=[
                        "name",
                        "device_email",
                        "device_type",
                        "marker_color",
                        "is_active",
                        "updated_at",
                    ]
                )
            record_audit_event(
                request=request,
                action="user.device.enrolled",
                username=request.user,
                target_type="device",
                target_id=device.pk,
                metadata={
                    "device_name": device.name,
                    "device_type": device.device_type,
                    "pairing_code": device.pairing_code,
                },
            )

        return Response(
            {
                "success": True,
                "data": {"device": RegisteredDeviceSerializer(device).data},
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class UserDeviceDetailView(APIView):
    authentication_classes = [UserCookieJWTAuthentication]
    permission_classes = [IsAuthenticated, UserRolePermission]

    def delete(self, request, device_id):
        deleted, _ = RegisteredDevice.objects.filter(
            pk=device_id,
            user=request.user,
        ).delete()
        if not deleted:
            raise NotFound("Device was not found.")
        return Response({"success": True, "data": {"deleted": True}})


class UserDeviceActionView(APIView):
    authentication_classes = [UserCookieJWTAuthentication]
    permission_classes = [IsAuthenticated, UserRolePermission]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "device_action"

    def post(self, request, device_id, action):
        device = RegisteredDevice.objects.filter(
            pk=device_id,
            user=request.user,
        ).first()
        if device is None:
            raise NotFound("Device was not found.")
        record_audit_event(
            request=request,
            action=f"user.device.{action}.requested",
            username=request.user,
            target_type="device",
            target_id=device.pk,
            metadata={
                "device_name": device.name,
                "pairing_code": device.pairing_code,
                "status": "OFFLINE",
            },
        )
        return Response(
            {
                "success": False,
                "error": {
                    "code": "device_action_unavailable",
                    "message": "Device signaling is not available until a device reporting channel is implemented.",
                },
            },
            status=status.HTTP_501_NOT_IMPLEMENTED,
        )


class UserDeviceBeaconView(APIView):
    authentication_classes = [MultiRoleCookieJWTAuthentication]
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "live_location"

    def post(self, request):
        from apps.superadmin_core.models import AuditEvent

        pairing_code = str(request.data.get("pairing_code", "")).strip().upper()
        action = str(request.data.get("action", "heartbeat")).strip().lower()
        if not pairing_code:
            raise serializers.ValidationError({"pairing_code": "Enter a pairing code."})
        device = RegisteredDevice.objects.filter(
            user=request.user,
            pairing_code=pairing_code,
        ).first()
        if device is None:
            raise NotFound("No device matches this pairing code on your account.")

        now = timezone.now()
        location_data = None
        with transaction.atomic():
            user = User.objects.select_for_update().get(pk=request.user.pk)
            device.last_seen = now
            device.is_active = action != "stop"
            device.save(update_fields=["last_seen", "is_active", "updated_at"])

            if action == "location":
                if not user.location_consent or user.location_admin_disabled:
                    raise PermissionDenied(
                        "Location sharing requires explicit user consent."
                    )
                loc_serializer = LocationUpdateInputSerializer(
                    data={
                        "latitude": request.data.get("latitude"),
                        "longitude": request.data.get("longitude"),
                        "accuracy_meters": request.data.get("accuracy_meters"),
                    }
                )
                loc_serializer.is_valid(raise_exception=True)
                location = LocationUpdate.objects.create(
                    user=user,
                    **loc_serializer.validated_data,
                )
                retain_location_history(user)
                location_data = LocationUpdateSerializer(location).data
                record_audit_event(
                    request=request,
                    action="user.location.updated",
                    username=user,
                    target_type="device",
                    target_id=device.pk,
                    metadata={
                        "device_name": device.name,
                        "pairing_code": device.pairing_code,
                        "latitude": str(location.latitude),
                        "longitude": str(location.longitude),
                        "accuracy_meters": (
                            str(location.accuracy_meters)
                            if location.accuracy_meters is not None
                            else None
                        ),
                    },
                )

        latest_ring = AuditEvent.objects.filter(
            action="user.device.ring.requested",
            target_type="device",
            target_id=str(device.pk),
        ).first()
        return Response(
            {
                "success": True,
                "data": {
                    "device": RegisteredDeviceSerializer(device).data,
                    "location": location_data,
                    "last_ring_requested_at": latest_ring.created_at if latest_ring else None,
                },
            }
        )
