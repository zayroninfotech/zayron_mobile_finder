from dataclasses import dataclass

from django.conf import settings
from django.core.cache import cache
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken


@dataclass(frozen=True)
class AuthCookieNames:
    access: str
    refresh: str
    audience: str
    path: str


USER_COOKIE_NAMES = AuthCookieNames(
    access="zf_user_access",
    refresh="zf_user_refresh",
    audience="user",
    path="/api/v1/",
)
SUPERADMIN_COOKIE_NAMES = AuthCookieNames(
    access="zf_admin_access",
    refresh="zf_admin_refresh",
    audience="superadmin",
    path="/api/v1/",
)


def issue_auth_tokens(user, audience: str) -> tuple[str, str]:
    refresh = RefreshToken.for_user(user)
    refresh["zf_aud"] = audience
    refresh["auth_version"] = user.auth_version
    access = refresh.access_token
    access["zf_aud"] = audience
    access["auth_version"] = user.auth_version
    return str(access), str(refresh)


def set_auth_cookies(response, names: AuthCookieNames, access: str, refresh: str) -> None:
    secure = settings.SESSION_COOKIE_SECURE
    same_site = settings.SESSION_COOKIE_SAMESITE
    response.set_cookie(
        names.access,
        access,
        max_age=int(settings.SIMPLE_JWT["ACCESS_TOKEN_LIFETIME"].total_seconds()),
        httponly=True,
        secure=secure,
        samesite=same_site,
        path=names.path,
    )
    response.set_cookie(
        names.refresh,
        refresh,
        max_age=int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds()),
        httponly=True,
        secure=secure,
        samesite=same_site,
        path=names.path,
    )


def clear_auth_cookies(response, names: AuthCookieNames) -> None:
    response.delete_cookie(
        names.access,
        path=names.path,
        samesite=settings.SESSION_COOKIE_SAMESITE,
    )
    response.delete_cookie(
        names.refresh,
        path=names.path,
        samesite=settings.SESSION_COOKIE_SAMESITE,
    )


def rotate_refresh_token(raw_refresh: str, expected_audience: str, expected_role: str):
    refresh = RefreshToken(raw_refresh)
    if refresh.get("zf_aud") != expected_audience:
        raise TokenError("Refresh token belongs to a different account surface.")
    if refresh.get("user_id") is None:
        raise TokenError("Refresh token has no user identity.")

    from django.contrib.auth import get_user_model

    User = get_user_model()
    try:
        user = User.objects.get(
            pk=refresh["user_id"],
            role=expected_role,
            is_active=True,
        )
    except (User.DoesNotExist, KeyError, ValueError) as exc:
        raise TokenError("User account is unavailable.") from exc

    if refresh.get("auth_version") != user.auth_version:
        raise TokenError("Refresh token has been revoked.")
    refresh.blacklist()
    access, new_refresh = issue_auth_tokens(user, expected_audience)
    return user, access, new_refresh


def blacklist_refresh_token(raw_refresh: str, expected_audience: str) -> None:
    if not raw_refresh:
        return
    try:
        refresh = RefreshToken(raw_refresh)
    except TokenError:
        return
    if refresh.get("zf_aud") == expected_audience:
        refresh.blacklist()


def revoke_all_user_refresh_tokens(user) -> None:
    from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

    outstanding = OutstandingToken.objects.filter(user=user)
    for token in outstanding:
        BlacklistedToken.objects.get_or_create(token=token)


def login_lockout_key(identity: str, ip_address: str) -> str:
    import hashlib

    digest = hashlib.sha256(f"{ip_address}:{identity.casefold().strip()}".encode()).hexdigest()
    return f"login-lockout:{digest}"


def login_is_locked(key: str) -> bool:
    return int(cache.get(key, 0)) >= settings.LOGIN_LOCKOUT_THRESHOLD


def record_login_failure(key: str) -> int:
    cache.add(key, 0, timeout=settings.LOGIN_LOCKOUT_SECONDS)
    return cache.incr(key)


def clear_login_failures(key: str) -> None:
    cache.delete(key)
