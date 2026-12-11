from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from shared.authentication import SuperAdminCookieJWTAuthentication
from shared.tokens import (
    SUPERADMIN_COOKIE_NAMES,
    clear_auth_cookies,
    revoke_all_user_refresh_tokens,
)

from apps.user_core.models import User
from apps.user_core.views import (
    CookieLoginView,
    CookieLogoutView,
    CookieRefreshView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    account_payload,
)
from apps.user_core.serializers import ProfilePasswordSerializer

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
    reset_path = "/superadmin/reset-password"

class SuperAdminPasswordResetConfirmView(PasswordResetConfirmView):
    expected_role = User.Role.SUPERADMIN

class SuperAdminProfileSettingsView(APIView):
    authentication_classes = [SuperAdminCookieJWTAuthentication]
    permission_classes = [IsAuthenticated]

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
        clear_auth_cookies(response, SUPERADMIN_COOKIE_NAMES)
        return response
