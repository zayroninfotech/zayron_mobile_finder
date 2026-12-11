import logging

from django.contrib.auth import get_user_model
from django.middleware.csrf import CsrfViewMiddleware
from django.utils import timezone
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import AccessToken

from django.core.cache import cache

logger = logging.getLogger(__name__)


class CSRFCheck(CsrfViewMiddleware):
    def _reject(self, request, reason):
        return reason


def enforce_csrf(request) -> None:
    if request.method in ("GET", "HEAD", "OPTIONS", "TRACE"):
        return
    django_request = request._request
    check = CSRFCheck(lambda current_request: None)
    check.process_request(django_request)
    reason = check.process_view(django_request, None, (), {})
    if reason:
        logger.warning(
            "CSRF rejected: %s %s (%s)",
            request.method,
            django_request.path,
            reason,
        )
        raise PermissionDenied({
            "detail": "CSRF validation failed.",
            "code": "csrf_failed",
        })


class CsrfEnforcingAuthentication(BaseAuthentication):
    def authenticate(self, request):
        enforce_csrf(request)
        return None


class RoleCookieJWTAuthentication(BaseAuthentication):
    cookie_name = ""
    audience = ""
    role = ""

    def authenticate(self, request):
        raw_token = request.COOKIES.get(self.cookie_name)
        if not raw_token:
            return None

        try:
            token = AccessToken(raw_token)
        except TokenError as exc:
            raise AuthenticationFailed("Authentication token is invalid or expired.") from exc

        if token.get("zf_aud") != self.audience:
            raise AuthenticationFailed("Authentication token is for a different account surface.")

        if cache.get(f"revoked-access:{token['jti']}"):
            raise AuthenticationFailed("Authentication token has been revoked.")

        User = get_user_model()
        try:
            user = User.objects.get(
                pk=token["user_id"],
                role=self.role,
                is_active=True,
            )
        except (User.DoesNotExist, KeyError, ValueError) as exc:
            raise AuthenticationFailed("User account is unavailable.") from exc

        if token.get("auth_version") != user.auth_version:
            raise AuthenticationFailed("Authentication token has been revoked.")
        enforce_csrf(request)
        return user, token

    @classmethod
    def revoke_access_token(cls, token) -> None:
        expires_in = max(1, int(token["exp"] - timezone.now().timestamp()))
        cache.set(f"revoked-access:{token['jti']}", True, timeout=expires_in)


class UserCookieJWTAuthentication(RoleCookieJWTAuthentication):
    cookie_name = "zf_user_access"
    audience = "user"
    role = "USER"


class SuperAdminCookieJWTAuthentication(RoleCookieJWTAuthentication):
    cookie_name = "zf_admin_access"
    audience = "superadmin"
    role = "SUPERADMIN"


class MultiRoleCookieJWTAuthentication(BaseAuthentication):
    @staticmethod
    def revoke_access_token(token) -> None:
        RoleCookieJWTAuthentication.revoke_access_token(token)

    def authenticate(self, request):
        user_token = request.COOKIES.get(UserCookieJWTAuthentication.cookie_name)
        admin_token = request.COOKIES.get(SuperAdminCookieJWTAuthentication.cookie_name)
        role = (
            request.query_params.get("role")
            if request.method in ("GET", "HEAD", "OPTIONS")
            else request.data.get("role")
        )

        if role == "SUPERADMIN" or (admin_token and not user_token):
            return SuperAdminCookieJWTAuthentication().authenticate(request)
        if role == "USER" or (user_token and not admin_token):
            return UserCookieJWTAuthentication().authenticate(request)
        if user_token and admin_token:
            raise AuthenticationFailed("Specify which account role to use.")
        return None
