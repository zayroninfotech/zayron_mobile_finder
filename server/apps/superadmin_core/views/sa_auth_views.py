# Authentication views for SuperAdmin panel

from django.db import transaction
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from shared.authentication import SuperAdminCookieJWTAuthentication
from shared.permissions import SuperAdminRolePermission
from shared.tokens import (
    SUPERADMIN_COOKIE_NAMES,
    clear_auth_cookies,
    issue_auth_tokens,
    revoke_all_user_refresh_tokens,
    set_auth_cookies,
)

from apps.superadmin_core.audit import record_audit_event
from apps.user_core.models import User
from apps.user_core.views import (
    CookieLoginView,
    CookieLogoutView,
    CookieRefreshView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    account_payload,
    LocationConsentView,
    UserLocationUpdatesView,
)
from apps.user_core.serializers import (
    ProfilePasswordSerializer,
    UserProfileUpdateSerializer,
)


class SuperAdminLoginView(CookieLoginView):
    expected_role = User.Role.SUPERADMIN
    cookie_names = SUPERADMIN_COOKIE_NAMES
    audience = "superadmin"


class SuperAdminRefreshView(CookieRefreshView):
    cookie_names = SUPERADMIN_COOKIE_NAMES
    audience = "superadmin"
    expected_role = User.Role.SUPERADMIN


class SuperAdminLogoutView(CookieLogoutView):
    authentication_classes = [SuperAdminCookieJWTAuthentication]
    cookie_names = SUPERADMIN_COOKIE_NAMES


class SuperAdminPasswordResetRequestView(PasswordResetRequestView):
    expected_role = User.Role.SUPERADMIN
    accept_role = False


class SuperAdminPasswordResetConfirmView(PasswordResetConfirmView):
    expected_role = User.Role.SUPERADMIN
    accept_role = False


class SuperAdminProfileSettingsView(APIView):
    authentication_classes = [SuperAdminCookieJWTAuthentication]
    permission_classes = [IsAuthenticated, SuperAdminRolePermission]

    def get(self, request):
        return Response(
            {
                "success": True,
                "data": {
                    "account": account_payload(request.user),
                    "session": {
                        "ip_address": request.META.get("REMOTE_ADDR") or "Unknown",
                        "user_agent": request.META.get("HTTP_USER_AGENT") or "Browser Session",
                        "last_login": request.user.last_login,
                        "login_count": request.user.login_count,
                    },
                },
            }
        )

    def patch(self, request):
        if "new_password" in request.data:
            serializer = ProfilePasswordSerializer(
                data=request.data,
                context={"request": request},
            )
            serializer.is_valid(raise_exception=True)
            with transaction.atomic():
                request.user.set_password(serializer.validated_data["new_password"])
                request.user.must_change_password = False
                request.user.auth_version += 1
                request.user.save(
                    update_fields=["password", "must_change_password", "auth_version"]
                )
                revoke_all_user_refresh_tokens(request.user)
                record_audit_event(
                    request=request,
                    action="superadmin.password.changed",
                    username=request.user,
                    target_type="user",
                    target_id=request.user.pk,
                )
            response = Response({"success": True, "data": {"password_changed": True}})
            clear_auth_cookies(response, SUPERADMIN_COOKIE_NAMES)
            return response

        if request.data.get("action") == "revoke_other_sessions":
            with transaction.atomic():
                user = User.objects.select_for_update().get(pk=request.user.pk)
                user.auth_version += 1
                user.save(update_fields=["auth_version"])
                revoke_all_user_refresh_tokens(user)
                access, refresh = issue_auth_tokens(user, SUPERADMIN_COOKIE_NAMES.audience)
                record_audit_event(
                    request=request,
                    action="superadmin.sessions.revoked_others",
                    username=user,
                    target_type="user",
                    target_id=user.pk,
                )
            response = Response({"success": True, "data": {"sessions_revoked": True}})
            set_auth_cookies(response, SUPERADMIN_COOKIE_NAMES, access, refresh)
            return response

        serializer = UserProfileUpdateSerializer(
            request.user,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        record_audit_event(
            request=request,
            action="superadmin.profile.updated",
            username=user,
            target_type="user",
            target_id=user.pk,
        )
        return Response({"success": True, "data": {"account": account_payload(user)}})
