from django.urls import path

from .views import (
    SuperAdminLoginView,
    SuperAdminLogoutView,
    SuperAdminPasswordResetConfirmView,
    SuperAdminPasswordResetRequestView,
    SuperAdminRefreshView,
)

urlpatterns = [
    path("login", SuperAdminLoginView.as_view(), name="superadmin-login"),
    path("refresh", SuperAdminRefreshView.as_view(), name="superadmin-refresh"),
    path("logout", SuperAdminLogoutView.as_view(), name="superadmin-logout"),
    path(
        "password-reset/request",
        SuperAdminPasswordResetRequestView.as_view(),
        name="superadmin-password-reset-request",
    ),
    path(
        "password-reset/confirm",
        SuperAdminPasswordResetConfirmView.as_view(),
        name="superadmin-password-reset-confirm",
    ),
]
