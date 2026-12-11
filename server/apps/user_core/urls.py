from django.urls import path

from .views import (
    CsrfTokenView,
    EmailAvailabilityView,
    GoogleLoginView,
    LoginView,
    LogoutView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    ProfileSettingsView,
    RefreshView,
    SignupView,
    UsernameAvailabilityView,
    SignupVerificationResendView,
    SignupVerificationView,
)

urlpatterns = [
    path("csrf", CsrfTokenView.as_view(), name="auth-csrf"),
    path("signup", SignupView.as_view(), name="user-signup"),
    path("username-availability", UsernameAvailabilityView.as_view(), name="username-availability"),
    path("email-availability", EmailAvailabilityView.as_view(), name="email-availability"),
    path("signup/verify", SignupVerificationView.as_view(), name="user-signup-verify"),
    path("signup/resend-verification", SignupVerificationResendView.as_view(), name="user-signup-resend-verification"),
    path("login", LoginView.as_view(), name="user-login"),
    path("google", GoogleLoginView.as_view(), name="user-google-login"),
    path("refresh", RefreshView.as_view(), name="user-token-refresh"),
    path("logout", LogoutView.as_view(), name="user-logout"),
    path("password-reset/request", PasswordResetRequestView.as_view(), name="user-password-reset-request"),
    path("password-reset/confirm", PasswordResetConfirmView.as_view(), name="user-password-reset-confirm"),
]

