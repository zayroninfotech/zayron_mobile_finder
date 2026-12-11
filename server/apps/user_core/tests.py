import json
import re
from io import StringIO
from datetime import timedelta
from unittest.mock import Mock, patch

from django.core.cache import cache
from django.core import mail
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import SimpleTestCase, TestCase, TransactionTestCase, override_settings
from django.urls import Resolver404, resolve
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from config.settings.base import LOCAL_FRONTEND_ORIGINS, build_origins
from apps.user_core.models import EmailOTP, LocationUpdate, RegisteredDevice, User


SPECIAL_CHARACTER_PASSWORD = r'''Aa9!<script>alert(9)</script>&$%^*()_+-={}[]|\\:;"'<>,.?/~`'''


AUTH_TEST_SETTINGS = {
    "CACHES": {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "zayrofinder-auth-tests",
        }
    },
    "EMAIL_BACKEND": "django.core.mail.backends.locmem.EmailBackend",
}


class RemovedPhoneAuthenticationRoutesTests(SimpleTestCase):
    def test_phone_authentication_endpoints_are_not_registered(self):
        paths = (
            "/api/v1/auth/phone/otp/start/",
            "/api/v1/auth/phone/otp/verify/",
            "/api/v1/auth/phone/register/",
            "/api/v1/me/phone-verification/request",
            "/api/v1/me/phone-verification/check",
            "/api/v1/superadmin/me/phone-verification/request",
            "/api/v1/superadmin/me/phone-verification/check",
        )
        for path in paths:
            with self.subTest(path=path):
                with self.assertRaises(Resolver404):
                    resolve(path)


@override_settings(**AUTH_TEST_SETTINGS)
class UserAuthenticationTests(TestCase):
    def setUp(self):
        cache.clear()
        mail.outbox.clear()
        self.client = APIClient(enforce_csrf_checks=True)
        self.user = User.objects.create_user(
            email="user@gmail.com",
            username="FinderUser",
            full_name="Finder User",
            phone="+15551234567",
            password="SecureUserPassword8!",
            phone_verified=True,
        )

    def csrf_post(self, path, data, *, origin=None):
        self.client.get("/api/v1/auth/csrf")
        csrf_token = self.client.cookies["zf_csrf"].value
        headers = {"HTTP_X_CSRFTOKEN": csrf_token}
        if origin:
            headers["HTTP_ORIGIN"] = origin
        return self.client.post(
            path,
            data,
            format="json",
            **headers,
        )

    def csrf_patch(self, path, data):
        self.client.get("/api/v1/auth/csrf")
        csrf_token = self.client.cookies["zf_csrf"].value
        return self.client.patch(
            path,
            data,
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

    def email_code(self):
        match = re.search(r"(?<!\d)\d{6}(?!\d)", mail.outbox[-1].body)
        self.assertIsNotNone(match)
        return match.group()

    def test_signup_requires_email_verification_before_authentication(self):
        payload = {
            "full_name": "New Finder",
            "username": "new.finder",
            "email": "new.finder@gmail.com",
            "password": SPECIAL_CHARACTER_PASSWORD,
        }
        rejected = self.client.post("/api/v1/auth/signup", payload, format="json")
        self.assertEqual(rejected.status_code, 403)

        response = self.csrf_post("/api/v1/auth/signup", payload)
        self.assertEqual(response.status_code, 202)
        self.assertTrue(response.json()["data"]["email_verification_required"])
        self.assertNotIn("zf_user_access", response.cookies)
        user = User.objects.get(email="new.finder@gmail.com")
        self.assertFalse(user.email_verified)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("new.finder@gmail.com", mail.outbox[0].to)
        self.assertTrue(user.check_password(SPECIAL_CHARACTER_PASSWORD))
        self.assertNotEqual(user.password, SPECIAL_CHARACTER_PASSWORD)

        verified = self.csrf_post(
            "/api/v1/auth/signup/verify",
            {"email": user.email, "code": self.email_code()},
        )
        self.assertEqual(verified.status_code, 200)
        self.assertTrue(verified.cookies["zf_user_access"]["httponly"])
        self.assertTrue(verified.cookies["zf_user_refresh"]["httponly"])
        user.refresh_from_db()
        self.assertTrue(user.email_verified)
        self.assertEqual(len(mail.outbox), 2)
        self.assertEqual(mail.outbox[-1].subject, "Welcome to ZayroFinder")
        self.assertEqual(mail.outbox[-1].to, [user.email])
        self.assertIn(f"Welcome {user.username}", mail.outbox[-1].body)
        self.assertIsNone(user.phone)
        self.assertFalse(user.phone_verified)
        self.assertFalse(user.must_change_password)
        self.assertEqual(user.login_count, 1)
        self.assertEqual(
            LocationUpdate.objects.get(user=user, login_count=1).capture_status,
            LocationUpdate.CaptureStatus.PENDING,
        )
        self.assertEqual(self.client.get("/api/v1/dashboard").status_code, 200)

    def test_password_login_increments_login_count_and_records_pending_location(self):
        response = self.csrf_post(
            "/api/v1/auth/login",
            {"identifier": self.user.username, "password": "SecureUserPassword8!"},
        )

        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual(self.user.login_count, 1)
        self.assertIsNotNone(self.user.last_login)
        self.assertTrue(
            LocationUpdate.objects.filter(
                user=self.user,
                login_count=1,
                capture_status=LocationUpdate.CaptureStatus.PENDING,
                latitude__isnull=True,
                longitude__isnull=True,
            ).exists()
        )

    def test_signup_verification_rejects_bad_expired_and_replayed_codes(self):
        response = self.csrf_post(
            "/api/v1/auth/signup",
            {
                "full_name": "OTP Finder",
                "username": "otp.finder",
                "email": "otp.finder@gmail.com",
                "password": SPECIAL_CHARACTER_PASSWORD,
            },
        )
        self.assertEqual(response.status_code, 202)
        user = User.objects.get(email="otp.finder@gmail.com")
        code = self.email_code()
        wrong_code = "000000" if code != "000000" else "000001"

        for _ in range(5):
            rejected = self.csrf_post(
                "/api/v1/auth/signup/verify",
                {"email": user.email, "code": wrong_code},
            )
            self.assertEqual(rejected.status_code, 403)
            self.assertEqual(rejected.json()["detail"], "The verification code is invalid or expired.")
            self.assertNotIn("zf_user_access", rejected.cookies)
        otp = EmailOTP.objects.get(user=user, purpose=EmailOTP.Purpose.SIGNUP)
        self.assertIsNotNone(otp.consumed_at)

        replay = self.csrf_post(
            "/api/v1/auth/signup/verify",
            {"email": user.email, "code": code},
        )
        self.assertEqual(replay.status_code, 403)
        self.assertEqual(replay.json()["detail"], "The verification code is invalid or expired.")
        self.assertNotIn("zf_user_access", replay.cookies)

    def test_resending_signup_code_invalidates_the_previous_code(self):
        with patch(
            "apps.user_core.email_otp.secrets.randbelow",
            side_effect=[111111, 222222],
        ):
            self.csrf_post(
                "/api/v1/auth/signup",
                {
                    "full_name": "Resend Finder",
                    "username": "resend.finder",
                    "email": "resend.finder@gmail.com",
                    "password": SPECIAL_CHARACTER_PASSWORD,
                },
            )
            previous_code = self.email_code()
            resent = self.csrf_post(
                "/api/v1/auth/signup/resend-verification",
                {"email": "resend.finder@gmail.com"},
            )
        self.assertEqual(resent.status_code, 202)
        current_code = self.email_code()
        self.assertNotEqual(previous_code, current_code)

        rejected = self.csrf_post(
            "/api/v1/auth/signup/verify",
            {"email": "resend.finder@gmail.com", "code": previous_code},
        )
        self.assertEqual(rejected.status_code, 403)
        self.assertEqual(rejected.json()["detail"], "The verification code is invalid or expired.")
        self.assertNotIn("zf_user_access", rejected.cookies)
        verified = self.csrf_post(
            "/api/v1/auth/signup/verify",
            {"email": "resend.finder@gmail.com", "code": current_code},
        )
        self.assertEqual(verified.status_code, 200)

    def test_expired_signup_code_cannot_verify_account(self):
        self.csrf_post(
            "/api/v1/auth/signup",
            {
                "full_name": "Expired Finder",
                "username": "expired.finder",
                "email": "expired.finder@gmail.com",
                "password": SPECIAL_CHARACTER_PASSWORD,
            },
        )
        user = User.objects.get(email="expired.finder@gmail.com")
        EmailOTP.objects.filter(user=user, purpose=EmailOTP.Purpose.SIGNUP).update(
            expires_at=timezone.now() - timedelta(seconds=1),
        )

        response = self.csrf_post(
            "/api/v1/auth/signup/verify",
            {"email": user.email, "code": self.email_code()},
        )

        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.json()["detail"], "The verification code is invalid or expired.")
        self.assertNotIn("zf_user_access", response.cookies)
        user.refresh_from_db()
        self.assertFalse(user.email_verified)

    def test_development_origins_merge_configured_origins_with_both_local_hosts(self):
        origins = build_origins(
            "http://127.0.0.1:3000",
            LOCAL_FRONTEND_ORIGINS,
            include_defaults=True,
        )
        self.assertEqual(
            origins,
            ["http://127.0.0.1:3000", "http://localhost:3000"],
        )

    def test_refresh_rotates_and_blacklists_previous_refresh_token(self):
        login = self.csrf_post(
            "/api/v1/auth/login",
            {"identifier": self.user.username, "password": "SecureUserPassword8!"},
        )
        self.assertEqual(login.status_code, 200)
        thirty_days_seconds = 30 * 24 * 60 * 60
        self.assertEqual(int(login.cookies["zf_user_refresh"]["max-age"]), thirty_days_seconds)
        old_refresh = self.client.cookies["zf_user_refresh"].value
        old_refresh_token = RefreshToken(old_refresh)
        self.assertEqual(old_refresh_token["exp"] - old_refresh_token["iat"], thirty_days_seconds)

        refreshed = self.csrf_post("/api/v1/auth/refresh", {})
        self.assertEqual(refreshed.status_code, 200)
        self.assertEqual(int(refreshed.cookies["zf_user_refresh"]["max-age"]), thirty_days_seconds)
        new_refresh = self.client.cookies["zf_user_refresh"].value
        self.assertNotEqual(old_refresh, new_refresh)
        with self.assertRaises(TokenError):
            RefreshToken(old_refresh)

        self.client.cookies["zf_user_refresh"] = old_refresh
        replay = self.csrf_post("/api/v1/auth/refresh", {})
        self.assertEqual(replay.status_code, 401)

    def test_logout_revokes_the_access_token(self):
        self.csrf_post(
            "/api/v1/auth/login",
            {"identifier": self.user.username, "password": "SecureUserPassword8!"},
        )
        access = self.client.cookies["zf_user_access"].value
        logged_out = self.csrf_post("/api/v1/auth/logout", {})
        self.assertEqual(logged_out.status_code, 200)

        self.client.cookies["zf_user_access"] = access
        rejected = self.client.get("/api/v1/account/profile-settings")
        self.assertNotEqual(rejected.status_code, 200)

    def test_password_reset_otp_is_one_time_and_revokes_old_refresh_tokens(self):
        login = self.csrf_post(
            "/api/v1/auth/login",
            {"identifier": self.user.email, "password": "SecureUserPassword8!"},
        )
        self.assertEqual(login.status_code, 200)
        old_refresh = self.client.cookies["zf_user_refresh"].value
        mail.outbox.clear()
        self.assertEqual(
            self.csrf_post(
                "/api/v1/auth/password-reset/request",
                {"email": self.user.email},
            ).status_code,
            200,
        )
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn(self.user.email, mail.outbox[0].to)
        reset_payload = {
            "email": self.user.email,
            "code": self.email_code(),
            "new_password": SPECIAL_CHARACTER_PASSWORD,
        }

        reset = self.csrf_post("/api/v1/auth/password-reset/confirm", reset_payload)
        self.assertEqual(reset.status_code, 200)
        self.assertEqual(reset.json()["data"]["account"]["email"], self.user.email)
        self.assertIn("zf_user_access", reset.cookies)
        self.assertNotIn(reset_payload["new_password"], reset.content.decode())
        self.assertEqual(self.client.get("/api/v1/dashboard").status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual(self.user.auth_version, 1)
        self.assertTrue(self.user.check_password(reset_payload["new_password"]))
        with self.assertRaises(TokenError):
            RefreshToken(old_refresh)
        replay = self.csrf_post("/api/v1/auth/password-reset/confirm", reset_payload)
        self.assertNotEqual(replay.status_code, 200)

    def test_password_reset_requests_are_rate_limited_per_email(self):
        responses = [
            self.csrf_post(
                "/api/v1/auth/password-reset/request",
                {"email": self.user.email},
            )
            for _ in range(4)
        ]

        self.assertEqual(
            [response.status_code for response in responses],
            [200, 200, 200, 429],
        )

    def test_successful_password_login_sends_signin_notification(self):
        mail.outbox.clear()

        response = self.csrf_post(
            "/api/v1/auth/login",
            {"identifier": self.user.email, "password": "SecureUserPassword8!"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [self.user.email])
        self.assertIn("sign-in", mail.outbox[0].subject.lower())

    def test_unverified_email_cannot_sign_in(self):
        pending = User.objects.create_user(
            email="pending.email@gmail.com",
            username="PendingEmail",
            full_name="Pending Email",
            password="SecurePendingPassword8!",
            email_verified=False,
        )

        response = self.csrf_post(
            "/api/v1/auth/login",
            {"identifier": pending.email, "password": "SecurePendingPassword8!"},
        )

        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.json()["error"]["code"], "email_not_verified")
        self.assertNotIn("zf_user_access", response.cookies)

    def test_failed_password_attempts_trigger_lockout(self):
        statuses = [
            self.csrf_post(
                "/api/v1/auth/login",
                {"identifier": self.user.username, "password": "WrongPassword9!"},
            ).status_code
            for _ in range(5)
        ]
        self.assertEqual(statuses, [401, 401, 401, 401, 429])
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].subject, "Failed sign-in attempt on your ZayroFinder account")
        self.assertEqual(mail.outbox[0].to, [self.user.email])
        self.csrf_post("/api/v1/auth/login", {"identifier": self.user.username, "password": "WrongPassword9!"})
        self.assertEqual(len(mail.outbox), 1)

    def test_failed_signin_alert_every_third_failure(self):
        from apps.user_core.views import notify_failed_signin_if_needed

        for count in range(1, 8):
            notify_failed_signin_if_needed(self.user)
            self.assertEqual(len(mail.outbox), count // 3)
        for message in mail.outbox:
            self.assertEqual(message.to, [self.user.email])
            self.assertEqual(
                message.subject,
                "Failed sign-in attempt on your ZayroFinder account",
            )

    def test_third_failed_password_sends_warning_before_lockout(self):
        for count in range(1, 6):
            response = self.csrf_post(
                "/api/v1/auth/login",
                {"identifier": self.user.username, "password": "WrongPassword9!"},
            )
            self.assertEqual(response.status_code, 401 if count < 5 else 429)
            self.assertEqual(len(mail.outbox), count // 3)

    def test_csrf_rejects_missing_wrong_and_foreign_origin_then_accepts_valid(self):
        payload = {"identifier": self.user.username, "password": "SecureUserPassword8!"}
        path = "/api/v1/auth/login"
        missing = self.client.post(path, payload, format="json")
        self.assertEqual(missing.status_code, 403)
        self.assertEqual(missing.json()["code"], "csrf_failed")
        bootstrap = self.client.get("/api/v1/auth/csrf")
        self.assertIn("no-store", bootstrap["Cache-Control"])
        token = self.client.cookies["zf_csrf"].value
        for headers in ({}, {"HTTP_X_CSRFTOKEN": "invalid"},
                        {"HTTP_X_CSRFTOKEN": token, "HTTP_ORIGIN": "https://untrusted.invalid"}):
            rejected = self.client.post(path, payload, format="json", **headers)
            self.assertEqual(rejected.status_code, 403)
            self.assertEqual(rejected.json()["code"], "csrf_failed")
            self.assertNotIn("zf_user_access", rejected.cookies)
        self.user.refresh_from_db()
        self.assertEqual(self.user.login_count, 0)
        self.assertEqual(len(mail.outbox), 0)
        accepted = self.client.post(path, payload, format="json", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(accepted.status_code, 200)
        self.assertNotEqual(self.client.cookies["zf_csrf"].value, token)
        stale = self.client.post("/api/v1/auth/logout", {"role": "USER"}, format="json", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(stale.status_code, 403)
        self.assertEqual(stale.json()["code"], "csrf_failed")
        self.assertEqual(self.csrf_post("/api/v1/auth/logout", {"role": "USER"}).status_code, 200)

    def test_failed_signin_alert_counts_both_username_and_email(self):
        for identifier in [self.user.username] * 2 + [self.user.email] * 3:
            self.csrf_post("/api/v1/auth/login", {"identifier": identifier, "password": "WrongPassword9!"})
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [self.user.email])
        self.assertEqual(mail.outbox[0].subject, "Failed sign-in attempt on your ZayroFinder account")

    def test_unknown_account_failures_do_not_send_alerts(self):
        for _ in range(5):
            self.csrf_post("/api/v1/auth/login", {"identifier": "missing.user", "password": "WrongPassword9!"})
        self.assertEqual(len(mail.outbox), 0)

    @patch(
        "apps.user_core.views.verify_google_credential",
        return_value=(
            {"email_verified": True, "name": "Google Finder"},
            "google.finder@gmail.com",
            "google-subject-1",
        ),
    )
    def test_first_google_signup_auto_creates_account(self, verify_credential):
        generated_password = "Google-Random-Test-Password9!"
        with patch(
            "apps.user_core.views.secrets.token_urlsafe",
            return_value=generated_password,
        ) as generate_password:
            created = self.csrf_post(
                "/api/v1/auth/google",
                {"id_token": "test-token"},
            )
        self.assertEqual(created.status_code, 200)
        self.assertTrue(created.json()["success"])

        google_user = User.objects.get(email="google.finder@gmail.com")
        self.assertEqual(google_user.google_sub, "google-subject-1")
        self.assertEqual(google_user.username, "google.finder")
        self.assertTrue(google_user.email_verified)
        self.assertFalse(google_user.phone_verified)
        self.assertIsNone(google_user.phone)
        self.assertTrue(google_user.has_usable_password())
        self.assertTrue(google_user.check_password(generated_password))
        self.assertNotEqual(google_user.password, generated_password)
        self.assertFalse(google_user.must_change_password)
        self.assertFalse(created.json()["data"]["must_change_password"])
        self.assertNotIn(generated_password, created.content.decode())
        self.assertTrue(created.json()["data"]["account_created"])
        generate_password.assert_called_once_with(32)
        verify_credential.assert_called()
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[-1].subject, "Welcome to ZayroFinder")
        self.assertEqual(mail.outbox[-1].to, [google_user.email])
        self.assertIn(f"Welcome {google_user.username}", mail.outbox[-1].body)

        login_again = self.csrf_post("/api/v1/auth/google", {"id_token": "test-token"})
        self.assertEqual(login_again.status_code, 200)
        self.assertEqual(User.objects.filter(email="google.finder@gmail.com").count(), 1)
        self.assertFalse(login_again.json()["data"]["account_created"])
        self.assertEqual(len(mail.outbox), 2)
        self.assertIn("sign-in", mail.outbox[-1].subject.lower())
        self.assertEqual(mail.outbox[-1].to, [google_user.email])

    @patch(
        "apps.user_core.views.verify_google_credential",
        return_value=(
            {"email_verified": True},
            "google.finder@gmail.com",
            "google-subject-1",
        ),
    )
    def test_google_signup_requires_csrf_before_setting_auth_cookies(self, verify_credential):
        response = self.client.post(
            "/api/v1/auth/google",
            {"id_token": "test-token"},
            format="json",
        )
        self.assertEqual(response.status_code, 403)
        self.assertFalse(User.objects.filter(email="google.finder@gmail.com").exists())

    @patch(
        "apps.user_core.views.verify_google_credential",
        return_value=(
            {"email_verified": True},
            "google.finder@gmail.com",
            "google-subject-1",
        ),
    )
    def test_google_signup_uses_a_unique_valid_username_from_gmail_local_part(
        self,
        verify_credential,
    ):
        User.objects.create_user(
            email="existing.finder@gmail.com",
            username="google.finder",
            full_name="Existing Finder",
            password="SecureUserPassword8!",
        )
        response = self.csrf_post(
            "/api/v1/auth/google",
            {"id_token": "test-token"},
        )
        self.assertEqual(response.status_code, 200)
        created = User.objects.get(email="google.finder@gmail.com")
        self.assertEqual(created.username, "google.finder1")
        verify_credential.assert_called_once()

    @patch(
        "apps.user_core.views.verify_google_credential",
        return_value=(
            {"email_verified": True},
            "localhost.finder@gmail.com",
            "google-localhost-origin",
        ),
    )
    def test_google_signup_accepts_localhost_origin_with_csrf(self, verify_credential):
        response = self.csrf_post(
            "/api/v1/auth/google",
            {"id_token": "test-token"},
            origin="http://localhost:3000",
        )
        self.assertEqual(response.status_code, 200)
        self.assertTrue(User.objects.filter(email="localhost.finder@gmail.com").exists())
        verify_credential.assert_called_once()

    @patch(
        "apps.user_core.views.verify_google_credential",
        return_value=(
            {"email_verified": True},
            "an.extremely.long.google.account.name.which.exceeds.thirty.chars@gmail.com",
            "google-subject-long-name",
        ),
    )
    def test_google_signup_truncates_long_email_local_part_to_username_limit(
        self,
        verify_credential,
    ):
        response = self.csrf_post(
            "/api/v1/auth/google",
            {"id_token": "test-token"},
        )
        self.assertEqual(response.status_code, 200)
        created = User.objects.get(
            email="an.extremely.long.google.account.name.which.exceeds.thirty.chars@gmail.com"
        )
        self.assertEqual(
            created.username,
            "an.extremely.long.google.accou",
        )
        self.assertLessEqual(len(created.username), 30)
        verify_credential.assert_called_once()

    @patch(
        "apps.user_core.views.verify_google_credential",
        return_value=(
            {"email_verified": True},
            "google.finder+tag@gmail.com",
            "google-subject-plus",
        ),
    )
    def test_google_signup_sanitizes_gmail_plus_alias_for_username(self, verify_credential):
        response = self.csrf_post(
            "/api/v1/auth/google",
            {"id_token": "test-token"},
        )
        self.assertEqual(response.status_code, 200)
        created = User.objects.get(email="google.finder+tag@gmail.com")
        self.assertEqual(created.username, "google.findertag")
        verify_credential.assert_called_once()

    @patch(
        "apps.user_core.views.verify_google_credential",
        return_value=(
            {"email_verified": True},
            "google.finder@gmail.com",
            "google-subject-existing-email",
        ),
    )
    def test_google_signin_links_existing_email_without_creating_duplicate(
        self,
        verify_credential,
    ):
        existing = User.objects.create_user(
            email="google.finder@gmail.com",
            username="ExistingFinder",
            full_name="Existing Finder",
            password="SecureUserPassword8!",
        )
        response = self.csrf_post(
            "/api/v1/auth/google",
            {"id_token": "test-token"},
        )
        existing.refresh_from_db()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(existing.google_sub, "google-subject-existing-email")
        self.assertEqual(existing.username, "ExistingFinder")
        self.assertTrue(existing.check_password("SecureUserPassword8!"))
        self.assertFalse(response.json()["data"]["account_created"])
        self.assertEqual(User.objects.filter(email="google.finder@gmail.com").count(), 1)
        verify_credential.assert_called_once()

    @patch(
        "apps.user_core.views.verify_google_credential",
        return_value=(
            {"email_verified": True},
            "legacy.google@gmail.com",
            "google-subject-legacy",
        ),
    )
    def test_google_signin_adds_a_hashed_password_to_legacy_google_accounts(
        self,
        verify_credential,
    ):
        legacy_user = User.objects.create_user(
            email="legacy.google@gmail.com",
            username="LegacyGoogle",
            full_name="Legacy Google",
            password=None,
            google_sub="google-subject-legacy",
        )
        generated_password = "Legacy-Google-Random-Password9!"
        with patch(
            "apps.user_core.views.secrets.token_urlsafe",
            return_value=generated_password,
        ) as generate_password:
            response = self.csrf_post("/api/v1/auth/google", {"id_token": "test-token"})

        legacy_user.refresh_from_db()
        self.assertEqual(response.status_code, 200)
        self.assertTrue(legacy_user.has_usable_password())
        self.assertTrue(legacy_user.check_password(generated_password))
        self.assertNotEqual(legacy_user.password, generated_password)
        self.assertNotIn(generated_password, response.content.decode())
        generate_password.assert_called_once_with(32)
        verify_credential.assert_called_once()

@override_settings(**AUTH_TEST_SETTINGS)
class UserLocationUpdateTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient(enforce_csrf_checks=True)
        self.user = User.objects.create_user(
            email="location.user@gmail.com",
            username="LocationUser",
            full_name="Location User",
            phone="+15551234570",
            password="SecureLocationPassword8!",
            phone_verified=True,
        )
        self.csrf_post(
            "/api/v1/auth/login",
            {"identifier": self.user.username, "password": "SecureLocationPassword8!"},
        )

    def csrf_post(self, path, data):
        self.client.get("/api/v1/auth/csrf")
        csrf_token = self.client.cookies["zf_csrf"].value
        return self.client.post(
            path,
            data,
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

    def consent(self, consented):
        return self.csrf_post(
            "/api/v1/account/location-consent",
            {"consented": consented},
        )

    def csrf_patch(self, path, data):
        self.client.get("/api/v1/auth/csrf")
        csrf_token = self.client.cookies["zf_csrf"].value
        return self.client.patch(
            path,
            data,
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

    def test_location_updates_require_authentication_and_explicit_consent(self):
        anonymous_client = APIClient(enforce_csrf_checks=True)
        self.assertNotEqual(
            anonymous_client.get("/api/v1/account/locations").status_code,
            200,
        )

        rejected = self.csrf_post(
            "/api/v1/account/locations",
            {"latitude": "47.6205", "longitude": "-122.3493"},
        )
        self.assertEqual(rejected.status_code, 403)
        login_record = LocationUpdate.objects.get(user=self.user)
        self.assertEqual(login_record.capture_status, LocationUpdate.CaptureStatus.PENDING)
        self.assertIsNone(login_record.latitude)
        self.assertIsNone(login_record.longitude)

    def test_location_updates_require_csrf(self):
        response = self.client.post(
            "/api/v1/account/location-consent",
            {"consented": True},
            format="json",
        )

        self.assertEqual(response.status_code, 403)
        self.user.refresh_from_db()
        self.assertFalse(self.user.location_consent)

    def test_only_the_five_most_recent_updates_are_retained(self):
        consent_response = self.consent(True)
        self.assertEqual(consent_response.status_code, 200)

        responses = [
            self.csrf_post(
                "/api/v1/account/locations",
                {
                    "latitude": str(47 + index / 1000),
                    "longitude": str(-122 - index / 1000),
                    "accuracy_meters": "8.5",
                },
            )
            for index in range(6)
        ]

        self.assertTrue(all(response.status_code == 201 for response in responses))
        self.assertEqual(LocationUpdate.objects.filter(user=self.user).count(), 5)
        history = self.client.get("/api/v1/account/locations")
        self.assertEqual(history.status_code, 200)
        self.assertTrue(history.json()["data"]["consented"])
        self.assertIsNotNone(history.json()["data"]["location_consent_updated_at"])
        self.assertEqual(len(history.json()["data"]["locations"]), 5)
        self.assertEqual(
            [entry["id"] for entry in history.json()["data"]["locations"]],
            [response.json()["data"]["location"]["id"] for response in reversed(responses[-5:])],
        )
        self.assertEqual(responses[-1].json()["data"]["retained_location_count"], 5)

    def test_revoking_consent_redacts_location_history_and_blocks_new_updates(self):
        self.consent(True)
        created = self.csrf_post(
            "/api/v1/account/locations",
            {"latitude": "47.6205", "longitude": "-122.3493"},
        )
        self.assertEqual(created.status_code, 201)

        revoked = self.consent(False)

        self.assertEqual(revoked.status_code, 200)
        self.assertFalse(revoked.json()["data"]["consented"])
        records = LocationUpdate.objects.filter(user=self.user)
        self.assertEqual(records.count(), 2)
        self.assertFalse(records.exclude(latitude__isnull=True, longitude__isnull=True).exists())
        self.assertEqual(
            records.filter(capture_status=LocationUpdate.CaptureStatus.REVOKED).count(),
            2,
        )
        history = self.client.get("/api/v1/account/locations")
        self.assertFalse(history.json()["data"]["consented"])
        self.assertEqual(len(history.json()["data"]["locations"]), 2)
        rejected = self.csrf_post(
            "/api/v1/account/locations",
            {"latitude": "47.6205", "longitude": "-122.3493"},
        )
        self.assertEqual(rejected.status_code, 403)

    def test_invalid_coordinates_are_rejected(self):
        self.consent(True)

        response = self.csrf_post(
            "/api/v1/account/locations",
            {"latitude": "90.0001", "longitude": "-122.3493"},
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(LocationUpdate.objects.filter(user=self.user).count(), 1)

    def test_superadmin_cookie_reads_only_its_own_shared_user_record(self):
        admin = User.objects.create_superuser(
            email="location.admin@gmail.com",
            username="LocationAdmin",
            full_name="Location Admin",
            password="SecureAdminPassword8!",
        )
        admin_client = APIClient(enforce_csrf_checks=True)
        admin_client.get("/api/v1/auth/csrf")
        csrf_token = admin_client.cookies["zf_csrf"].value
        login = admin_client.post(
            "/api/v1/superadmin/auth/login",
            {"identifier": admin.email, "password": "SecureAdminPassword8!"},
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

        self.assertEqual(login.status_code, 200)
        response = admin_client.get("/api/v1/account/locations")
        self.assertEqual(response.status_code, 200)
        locations = response.json()["data"]["locations"]
        self.assertEqual(len(locations), 1)
        self.assertEqual(locations[0]["login_count"], 1)
        self.assertEqual(LocationUpdate.objects.filter(user=self.user).count(), 1)

        admin_client.get("/api/v1/auth/csrf")
        admin_csrf = admin_client.cookies["zf_csrf"].value
        captured = admin_client.post(
            "/api/v1/account/location-capture",
            {
                "role": "SUPERADMIN",
                "consented": True,
                "capture_status": "CAPTURED",
                "latitude": "47.6205",
                "longitude": "-122.3493",
            },
            format="json",
            HTTP_X_CSRFTOKEN=admin_csrf,
        )
        self.assertEqual(captured.status_code, 200)
        admin.refresh_from_db()
        self.assertTrue(admin.location_consent)
        self.assertTrue(
            LocationUpdate.objects.filter(
                user=admin,
                login_count=1,
                latitude="47.6205",
                longitude="-122.3493",
            ).exists()
        )

    def test_explicit_role_selects_the_correct_session_when_both_cookies_exist(self):
        admin = User.objects.create_superuser(
            email="dual.location.admin@gmail.com",
            username="DualLocationAdmin",
            full_name="Dual Location Admin",
            password="SecureAdminPassword8!",
        )
        admin_client = APIClient(enforce_csrf_checks=True)
        admin_client.get("/api/v1/auth/csrf")
        csrf_token = admin_client.cookies["zf_csrf"].value
        login = admin_client.post(
            "/api/v1/superadmin/auth/login",
            {"identifier": admin.email, "password": "SecureAdminPassword8!"},
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(login.status_code, 200)

        dual_client = APIClient()
        dual_client.cookies["zf_user_access"] = self.client.cookies["zf_user_access"].value
        dual_client.cookies["zf_admin_access"] = admin_client.cookies["zf_admin_access"].value
        user_state = dual_client.get("/api/v1/account/location-capture?role=USER")
        admin_state = dual_client.get("/api/v1/account/location-capture?role=SUPERADMIN")

        self.assertEqual(user_state.status_code, 200)
        self.assertEqual(admin_state.status_code, 200)
        self.assertEqual(user_state.json()["data"]["current_login"]["login_count"], 1)
        self.assertEqual(admin_state.json()["data"]["current_login"]["login_count"], 1)

    def test_login_capture_saves_coordinates_only_after_consent(self):
        state = self.client.get("/api/v1/account/location-capture")
        self.assertEqual(state.status_code, 200)
        self.assertEqual(state.json()["data"]["current_login"]["capture_status"], "PENDING")

        captured = self.csrf_post(
            "/api/v1/account/location-capture",
            {
                "consented": True,
                "capture_status": "CAPTURED",
                "latitude": "47.6205",
                "longitude": "-122.3493",
                "accuracy_meters": "8.5",
            },
        )
        self.assertEqual(captured.status_code, 200)
        record = LocationUpdate.objects.get(user=self.user, login_count=1)
        self.assertEqual(record.capture_status, LocationUpdate.CaptureStatus.CAPTURED)
        self.assertEqual(str(record.latitude), "47.6205000")
        self.assertEqual(str(record.longitude), "-122.3493000")
        self.assertTrue(self.user.__class__.objects.get(pk=self.user.pk).location_consent)

    def test_denied_geolocation_records_null_coordinates_and_revocation_redacts_history(self):
        denied = self.csrf_post(
            "/api/v1/account/location-capture",
            {"consented": True, "capture_status": "PERMISSION_DENIED"},
        )
        self.assertEqual(denied.status_code, 200)
        record = LocationUpdate.objects.get(user=self.user, login_count=1)
        self.assertEqual(
            record.capture_status,
            LocationUpdate.CaptureStatus.PERMISSION_DENIED,
        )
        self.assertIsNone(record.latitude)
        self.assertIsNone(record.longitude)

        revoked = self.consent(False)
        self.assertEqual(revoked.status_code, 200)
        record.refresh_from_db()
        self.assertEqual(record.capture_status, LocationUpdate.CaptureStatus.REVOKED)
        self.assertIsNone(record.latitude)
        self.assertIsNone(record.longitude)

    def test_capture_rejects_coordinates_without_consent_or_with_one_missing(self):
        no_consent = self.csrf_post(
            "/api/v1/account/location-capture",
            {
                "consented": False,
                "capture_status": "CAPTURED",
                "latitude": "47.6205",
                "longitude": "-122.3493",
            },
        )
        self.assertEqual(no_consent.status_code, 400)
        missing_coordinate = self.csrf_post(
            "/api/v1/account/location-capture",
            {
                "consented": True,
                "capture_status": "CAPTURED",
                "latitude": "47.6205",
            },
        )
        self.assertEqual(missing_coordinate.status_code, 400)
        self.assertFalse(
            LocationUpdate.objects.filter(user=self.user).exclude(latitude__isnull=True).exists()
        )

    def test_canonical_user_profile_dashboard_settings_and_location_routes(self):
        profile = self.client.get("/api/v1/me")
        self.assertEqual(profile.status_code, 200)
        self.assertEqual(profile.json()["data"]["profile"]["id"], str(self.user.pk))

        updated_profile = self.csrf_patch(
            "/api/v1/me/profile",
            {"full_name": "Updated Location User"},
        )
        self.assertEqual(updated_profile.status_code, 200)
        self.assertEqual(
            updated_profile.json()["data"]["profile"]["full_name"],
            "Updated Location User",
        )

        dashboard = self.client.get("/api/v1/dashboard")
        self.assertEqual(dashboard.status_code, 200)
        self.assertIn("stats", dashboard.json()["data"])
        self.assertEqual(self.client.get("/api/v1/devices").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/live-location").status_code, 200)

        settings_response = self.csrf_patch(
            "/api/v1/me/settings",
            {"location_consent": True},
        )
        self.assertEqual(settings_response.status_code, 200)
        self.assertTrue(settings_response.json()["data"]["sharing_enabled"])

        location = self.csrf_post(
            "/api/v1/live-location",
            {"latitude": "47.6205", "longitude": "-122.3493"},
        )
        self.assertEqual(location.status_code, 201)
        history = self.client.get("/api/v1/live-location")
        self.assertEqual(history.status_code, 200)
        entries = history.json()["data"]["locations"]
        self.assertEqual(len(entries), 2)
        self.assertEqual(entries[0]["id"], location.json()["data"]["location"]["id"])
        self.assertEqual(entries[0]["capture_status"], LocationUpdate.CaptureStatus.CAPTURED)
        self.assertEqual(entries[1]["capture_status"], LocationUpdate.CaptureStatus.PENDING)
        self.assertEqual(entries[1]["login_count"], 1)
        self.assertIsNone(entries[1]["latitude"])
        self.assertIsNone(entries[1]["longitude"])


@override_settings(**AUTH_TEST_SETTINGS)
class UserDeviceManagementTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient(enforce_csrf_checks=True)
        self.user = User.objects.create_user(
            email="device.user@gmail.com",
            username="DeviceUser",
            full_name="Device User",
            phone="+15551234571",
            password="SecureDevicePassword8!",
            phone_verified=True,
        )
        self.csrf_request(
            "post",
            "/api/v1/auth/login",
            {"identifier": self.user.username, "password": "SecureDevicePassword8!"},
        )

    def csrf_request(self, method, path, data=None):
        self.client.get("/api/v1/auth/csrf")
        csrf_token = self.client.cookies["zf_csrf"].value
        return getattr(self.client, method)(
            path,
            data,
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

    def register_device(self, name="My phone", device_token="device-token-0001"):
        return self.csrf_request(
            "post",
            "/api/v1/account/devices",
            {"name": name, "device_token": device_token},
        )

    def test_device_endpoints_require_authentication_and_csrf(self):
        anonymous_client = APIClient(enforce_csrf_checks=True)
        self.assertNotEqual(
            anonymous_client.get("/api/v1/account/devices").status_code,
            200,
        )

        rejected = self.client.post(
            "/api/v1/account/devices",
            {"name": "My phone", "device_token": "device-token-0001"},
            format="json",
        )
        self.assertEqual(rejected.status_code, 403)

    def test_canonical_device_ring_is_explicitly_unavailable(self):
        registered = self.register_device()
        self.assertEqual(registered.status_code, 201)
        device_id = registered.json()["data"]["device"]["id"]

        response = self.csrf_request(
            "post",
            f"/api/v1/devices/{device_id}/ring",
            {},
        )

        self.assertEqual(response.status_code, 501)
        self.assertEqual(
            response.json()["error"]["code"],
            "device_action_unavailable",
        )

    def test_device_registration_is_idempotent_and_does_not_return_token(self):
        registered = self.register_device()

        self.assertEqual(registered.status_code, 201)
        self.assertNotIn("device_token", registered.json()["data"]["device"])
        self.assertEqual(RegisteredDevice.objects.filter(user=self.user).count(), 1)

        repeated = self.register_device(name="Renamed phone")

        self.assertEqual(repeated.status_code, 200)
        self.assertEqual(repeated.json()["data"]["device"]["name"], "Renamed phone")
        devices = self.client.get("/api/v1/account/devices")
        self.assertEqual(len(devices.json()["data"]["devices"]), 1)

    def test_device_token_cannot_be_registered_to_another_user(self):
        other_user = User.objects.create_user(
            email="other.device.user@gmail.com",
            username="OtherDeviceUser",
            full_name="Other Device User",
            phone="+15551234572",
            password="SecureDevicePassword8!",
        )
        RegisteredDevice.objects.create(
            user=other_user,
            name="Other phone",
            device_token="owned-device-token",
        )

        response = self.register_device(device_token="owned-device-token")

        self.assertEqual(response.status_code, 400)
        self.assertEqual(RegisteredDevice.objects.filter(user=self.user).count(), 0)

    def test_device_token_must_meet_minimum_length(self):
        response = self.register_device(device_token="short")

        self.assertEqual(response.status_code, 400)
        self.assertEqual(RegisteredDevice.objects.filter(user=self.user).count(), 0)

    def test_device_deletion_is_scoped_to_the_authenticated_user(self):
        other_user = User.objects.create_user(
            email="other.owner@gmail.com",
            username="OtherOwner",
            full_name="Other Owner",
            phone="+15551234573",
            password="SecureDevicePassword8!",
        )
        other_device = RegisteredDevice.objects.create(
            user=other_user,
            name="Other phone",
            device_token="device-token-owned-by-other",
        )
        own_device = self.register_device().json()["data"]["device"]

        forbidden_delete = self.csrf_request(
            "delete",
            f"/api/v1/account/devices/{other_device.pk}",
        )
        self.assertEqual(forbidden_delete.status_code, 404)
        self.assertTrue(RegisteredDevice.objects.filter(pk=other_device.pk).exists())

        deleted = self.csrf_request(
            "delete",
            f"/api/v1/account/devices/{own_device['id']}",
        )
        self.assertEqual(deleted.status_code, 200)
        self.assertFalse(RegisteredDevice.objects.filter(pk=own_device["id"]).exists())

@override_settings(**AUTH_TEST_SETTINGS)
class SuperAdminSeedTests(TestCase):
    def test_seed_is_idempotent_and_does_not_reset_an_existing_password(self):
        env = {
            "SUPERADMIN_EMAIL": "vamsi.admin@gmail.com",
            "SUPERADMIN_USERNAME": "Vamsi",
            "SUPERADMIN_PASSWORD": "FirstAdminPassword9!",
        }
        with patch.dict("os.environ", env, clear=False):
            call_command("seed_superadmin", verbosity=0)
            admin = User.objects.get(role=User.Role.SUPERADMIN)
            self.assertFalse(admin.must_change_password)
            self.assertTrue(admin.check_password(env["SUPERADMIN_PASSWORD"]))
            self.assertNotEqual(admin.password, env["SUPERADMIN_PASSWORD"])

            admin.set_password("ChangedAdminPassword9!")
            admin.must_change_password = False
            admin.save(update_fields=["password", "must_change_password"])
            call_command("seed_superadmin", verbosity=0)

        admin.refresh_from_db()
        self.assertFalse(admin.must_change_password)
        self.assertTrue(admin.check_password("ChangedAdminPassword9!"))
        self.assertEqual(User.objects.filter(role=User.Role.SUPERADMIN).count(), 1)

    def test_seed_rejects_a_weak_password(self):
        env = {
            "SUPERADMIN_EMAIL": "vamsi.admin@gmail.com",
            "SUPERADMIN_USERNAME": "Vamsi",
            "SUPERADMIN_PASSWORD": "weak",
        }
        with patch.dict("os.environ", env, clear=False):
            with self.assertRaisesMessage(CommandError, "at least 14 characters"):
                call_command("seed_superadmin", verbosity=0)

    def test_seed_without_env_provisions_permanent_otp_exempt_superadmin(self):
        cleared_env = {
            "SUPERADMIN_EMAIL": "",
            "SUPERADMIN_USERNAME": "",
            "SUPERADMIN_PASSWORD": "",
        }
        with patch.dict("os.environ", cleared_env, clear=False):
            call_command("seed_superadmin", verbosity=0)
            admin = User.objects.get(role=User.Role.SUPERADMIN)
            self.assertEqual(admin.email, "vamsi.admin@gmail.com")
            self.assertEqual(admin.username, "vamsi.admin")
            self.assertEqual(admin.full_name, "Vamsi")
            self.assertTrue(admin.email_verified)
            self.assertFalse(admin.must_change_password)
            self.assertTrue(admin.login_otp_exempt)
            self.assertTrue(admin.check_password("ZayroFinder@#AK1230"))


@override_settings(**AUTH_TEST_SETTINGS)
class TestAccountProvisioningTests(TestCase):
    def setUp(self):
        self.payload = {
            "admins": [
                {
                    "email": f"test.admin{index}@gmail.com",
                    "username": f"test.admin{index}",
                    "full_name": f"Test Admin {index}",
                    "password": f"Secure Admin Pass 9{index}!",
                }
                for index in range(1, 6)
            ],
            "users": [
                {
                    "email": f"test.user{index}@gmail.com",
                    "username": f"test.user{index}",
                    "full_name": f"Test User {index}",
                    "password": f"Secure User Pass 8{index}!",
                }
                for index in range(1, 6)
            ],
        }
        self.payload["users"][0]["password"] = SPECIAL_CHARACTER_PASSWORD
        self.payload["users"][1]["password"] = "  Secure User Pass 82! with spaces  "

    def provision_accounts(self):
        output = StringIO()
        with patch("sys.stdin", StringIO(json.dumps(self.payload))):
            call_command(
                "provision_test_accounts",
                stdin=True,
                confirm_test_data=True,
                stdout=output,
            )
        return json.loads(output.getvalue())["accounts"]

    def test_provisions_five_admins_and_ten_hashed_users_with_optional_phone(self):
        unrelated_user = User.objects.create_user(
            email="unrelated.user@gmail.com",
            username="UnrelatedUser",
            full_name="Unrelated User",
            password="Secure Unrelated Password9!",
        )

        accounts = self.provision_accounts()

        self.assertEqual(len(accounts), 15)
        self.assertEqual(User.objects.filter(role=User.Role.SUPERADMIN).count(), 5)
        self.assertEqual(User.objects.filter(role=User.Role.USER).count(), 11)
        self.assertTrue(User.objects.filter(pk=unrelated_user.pk).exists())
        self.assertEqual(len({account["username"].casefold() for account in accounts}), 15)
        self.assertEqual(len({account["email"].casefold() for account in accounts}), 15)

        for account in accounts:
            user = User.objects.get(email=account["email"])
            self.assertTrue(user.check_password(account["password"]))
            self.assertNotEqual(user.password, account["password"])
            self.assertIsNone(user.phone)
            self.assertFalse(user.phone_verified)
            self.assertFalse(user.must_change_password)
            if account["role"] == User.Role.SUPERADMIN:
                self.assertTrue(user.is_staff)
                self.assertTrue(user.is_superuser)

        generated_accounts = [
            account for account in accounts if account["username"].startswith("zfqa")
        ]
        self.assertEqual(len(generated_accounts), 5)
        self.assertTrue(
            all(
                any(not character.isalnum() for character in account["password"])
                for account in generated_accounts
            )
        )

    def test_rerunning_updates_the_generated_set_instead_of_duplicating_it(self):
        first_run = self.provision_accounts()
        first_generated_usernames = {
            account["username"]
            for account in first_run
            if account["username"].startswith("zfqa")
        }

        second_run = self.provision_accounts()

        second_generated_usernames = {
            account["username"]
            for account in second_run
            if account["username"].startswith("zfqa")
        }
        self.assertEqual(first_generated_usernames, second_generated_usernames)
        self.assertEqual(User.objects.filter(role=User.Role.SUPERADMIN).count(), 5)
        self.assertEqual(User.objects.filter(role=User.Role.USER).count(), 10)

    def test_provisioning_requires_explicit_test_data_confirmation(self):
        with self.assertRaisesMessage(CommandError, "--confirm-test-data"):
            call_command("provision_test_accounts", stdin=True)


@override_settings(**AUTH_TEST_SETTINGS)
class UnifiedRoleLoginTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient(enforce_csrf_checks=True)
        self.user = User.objects.create_user(
            email="unified.user@gmail.com",
            username="unified.user",
            full_name="Unified User",
            password="SecureUserPassword8!",
        )
        self.admin = User.objects.create_superuser(
            email="unified.admin@gmail.com",
            username="unified.admin",
            full_name="Unified Admin",
            password="SuperAdminPassword14!",
        )

    def csrf_post(self, path, data):
        self.client.get("/api/v1/auth/csrf")
        csrf_token = self.client.cookies["zf_csrf"].value
        return self.client.post(
            path,
            data,
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

    def test_unified_login_routes_user_and_superadmin_by_db_role_without_role_param(self):
        for identifier in (self.user.email, self.user.username):
            with self.subTest(role="USER", identifier=identifier):
                res = self.csrf_post(
                    "/api/v1/auth/login",
                    {"identifier": identifier, "password": "SecureUserPassword8!"},
                )
                self.assertEqual(res.status_code, 200)
                self.assertEqual(res.json()["data"]["account"]["role"], User.Role.USER)
                self.assertIn("zf_user_access", res.cookies)
                self.assertEqual(res.cookies["zf_admin_access"].value, "")
                self.assertEqual(self.client.get("/api/v1/dashboard").status_code, 200)

        for identifier in (self.admin.email, self.admin.username):
            with self.subTest(role="SUPERADMIN", identifier=identifier):
                res = self.csrf_post(
                    "/api/v1/auth/login",
                    {"identifier": identifier, "password": "SuperAdminPassword14!"},
                )
                self.assertEqual(res.status_code, 200)
                self.assertEqual(res.json()["data"]["account"]["role"], User.Role.SUPERADMIN)
                self.assertIn("zf_admin_access", res.cookies)
                self.assertEqual(res.cookies["zf_user_access"].value, "")
                self.assertEqual(self.client.get("/api/v1/superadmin/dashboard").status_code, 200)

    def test_unified_password_reset_works_for_superadmin_without_role_param(self):
        mail.outbox.clear()
        req = self.csrf_post(
            "/api/v1/auth/password-reset/request",
            {"email": self.admin.email},
        )
        self.assertEqual(req.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        code = re.search(r"\b(\d{6})\b", mail.outbox[0].body).group(1)

        too_short = self.csrf_post(
            "/api/v1/auth/password-reset/confirm",
            {
                "email": self.admin.email,
                "code": code,
                "new_password": "ShortUser12!",
            },
        )
        self.assertEqual(too_short.status_code, 400)

        confirm = self.csrf_post(
            "/api/v1/auth/password-reset/confirm",
            {
                "email": self.admin.email,
                "code": code,
                "new_password": "UpdatedSuperAdmin14!",
            },
        )
        self.assertEqual(confirm.status_code, 200)
        self.assertEqual(confirm.json()["data"]["account"]["role"], User.Role.SUPERADMIN)
        self.assertIn("zf_admin_access", confirm.cookies)
        self.assertEqual(self.client.get("/api/v1/superadmin/dashboard").status_code, 200)
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.check_password("UpdatedSuperAdmin14!"))

    @patch(
        "apps.user_core.views.verify_google_credential",
        return_value=(
            {"email_verified": True, "name": "Unified Admin"},
            "unified.admin@gmail.com",
            "google-unified-admin-sub",
        ),
    )
    def test_unified_google_login_preserves_existing_superadmin_role(self, verify_credential):
        res = self.csrf_post("/api/v1/auth/google", {"id_token": "test-token"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["data"]["account"]["role"], User.Role.SUPERADMIN)
        self.assertIn("zf_admin_access", res.cookies)
        self.assertEqual(self.client.get("/api/v1/superadmin/dashboard").status_code, 200)

    def test_signup_and_availability_enforce_username_charset_and_min_length(self):
        for bad_username in (
            "abcd",
            "UpperCase",
            "user-name",
            "bad user",
            "satyamlal.",
            ".satyamlal",
            "$atyamlal",
            "satyamlal$",
            "12345",
            "_____",
            "ab_12",
        ):
            cache.clear()
            availability = self.client.get(
                "/api/v1/auth/username-availability",
                {"username": bad_username},
            )
            self.assertEqual(availability.status_code, 400, msg=f"Expected 400 for {bad_username}")
            signup = self.csrf_post(
                "/api/v1/auth/signup",
                {
                    "full_name": "Invalid Username",
                    "username": bad_username,
                    "email": "invalid.username@gmail.com",
                    "password": SPECIAL_CHARACTER_PASSWORD,
                },
            )
            self.assertEqual(signup.status_code, 400, msg=f"Expected 400 for {bad_username}")

        taken_email = self.client.get(
            "/api/v1/auth/email-availability",
            {"email": self.user.email},
        )
        self.assertEqual(taken_email.status_code, 200)
        self.assertFalse(taken_email.json()["data"]["available"])

        free_email = self.client.get(
            "/api/v1/auth/email-availability",
            {"email": "brand.new.finder@gmail.com"},
        )
        self.assertEqual(free_email.status_code, 200)
        self.assertTrue(free_email.json()["data"]["available"])

        good_username = "user.$_01"
        ok_availability = self.client.get(
            "/api/v1/auth/username-availability",
            {"username": good_username},
        )
        self.assertEqual(ok_availability.status_code, 200)
        self.assertTrue(ok_availability.json()["data"]["available"])

        ok_signup = self.csrf_post(
            "/api/v1/auth/signup",
            {
                "full_name": "Valid Username",
                "username": good_username,
                "email": "valid.username@gmail.com",
                "password": SPECIAL_CHARACTER_PASSWORD,
            },
        )
        self.assertEqual(ok_signup.status_code, 202)
        self.assertTrue(User.objects.filter(username=good_username).exists())

    def test_device_enrollment_metadata_beacon_clear_history_and_account_delete(self):
        deletable_user = User.objects.create_user(
            email="beacon.user@gmail.com",
            username="beacon_u1",
            full_name="Beacon User",
            password=SPECIAL_CHARACTER_PASSWORD,
            email_verified=True,
            location_consent=True,
        )
        self.csrf_post(
            "/api/v1/auth/login",
            {"identifier": deletable_user.email, "password": SPECIAL_CHARACTER_PASSWORD},
        )
        enroll = self.csrf_post(
            "/api/v1/devices",
            {
                "name": "Pixel 9 Pro",
                "device_email": "beacon.user@gmail.com",
                "device_type": "PHONE",
                "marker_color": "sky",
                "tracking_consent": True,
            },
        )
        self.assertEqual(enroll.status_code, 201)
        device = enroll.json()["data"]["device"]
        self.assertEqual(device["device_type"], "PHONE")
        self.assertEqual(device["marker_color"], "sky")
        self.assertTrue(device["pairing_code"].startswith("ZF-"))
        self.assertNotIn("device_token", device)

        beacon = self.csrf_post(
            "/api/v1/devices/beacon",
            {
                "pairing_code": device["pairing_code"],
                "action": "location",
                "latitude": "25.6370900",
                "longitude": "85.5878400",
                "accuracy_meters": "12.50",
            },
        )
        self.assertEqual(beacon.status_code, 200)
        self.assertIsNotNone(beacon.json()["data"]["location"])

        self.client.get("/api/v1/auth/csrf")
        csrf_token = self.client.cookies["zf_csrf"].value
        cleared = self.client.delete(
            "/api/v1/live-location",
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(cleared.status_code, 200)
        self.assertGreaterEqual(cleared.json()["data"]["cleared"], 1)

        prefs = self.client.patch(
            "/api/v1/me/profile",
            {
                "phone": "+15559876543",
                "phone_verified": True,
                "acoustic_alerts_enabled": False,
                "sms_alerts_enabled": True,
            },
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(prefs.status_code, 200)
        profile = prefs.json()["data"]["profile"]
        self.assertTrue(profile["phone_verified"])
        self.assertFalse(profile["acoustic_alerts_enabled"])
        self.assertTrue(profile["sms_alerts_enabled"])

        deleted = self.client.delete(
            "/api/v1/me/profile",
            {"confirm_email": deletable_user.email},
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(deleted.status_code, 200)
        self.assertFalse(User.objects.filter(pk=deletable_user.pk).exists())


@override_settings(**AUTH_TEST_SETTINGS)
class LocationPermissionTimerTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient(enforce_csrf_checks=True)
        self.user = User.objects.create_user(
            email="timer.user@gmail.com",
            username="TimerUser",
            full_name="Timer User",
            password=SPECIAL_CHARACTER_PASSWORD,
        )
        self.admin = User.objects.create_superuser(
            email="timer.admin@gmail.com",
            username="TimerAdmin",
            full_name="Timer Admin",
            password="SecureAdminPassword8!",
        )

    def _login(self, user, password, endpoint="/api/v1/auth/login"):
        self.client.get("/api/v1/auth/csrf")
        csrf_token = self.client.cookies["zf_csrf"].value
        res = self.client.post(
            endpoint,
            {"identifier": user.email, "password": password},
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(res.status_code, 200)
        return res

    def _post_csrf(self, path, payload):
        self.client.get("/api/v1/auth/csrf")
        csrf_token = self.client.cookies["zf_csrf"].value
        return self.client.post(
            path,
            payload,
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

    def test_until_close_asks_on_every_login_for_user_and_superadmin(self):
        self._login(self.user, SPECIAL_CHARACTER_PASSWORD)
        capture = self._post_csrf(
            "/api/v1/account/location-capture",
            {
                "consented": True,
                "capture_status": "CAPTURED",
                "latitude": "28.6139000",
                "longitude": "77.2090000",
                "permission_mode": "until_close",
            },
        )
        self.assertEqual(capture.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.location_allow_until_close)
        self.assertFalse(self.user.location_allow_24h)
        self.assertFalse(self.user.location_allow_1w)
        self.assertFalse(self.user.location_allow_forever)

        self._login(self.user, SPECIAL_CHARACTER_PASSWORD)
        state = self.client.get("/api/v1/account/location-capture?role=USER")
        self.assertEqual(state.status_code, 200)
        self.assertTrue(state.json()["data"]["should_prompt_location"])
        self.assertTrue(state.json()["data"]["location_permission"]["allow_until_close"])

        # Same behavior for SuperAdmin
        self._login(self.admin, "SecureAdminPassword8!", "/api/v1/superadmin/auth/login")
        sa_set = self._post_csrf(
            "/api/v1/account/location-consent",
            {"role": "SUPERADMIN", "permission_mode": "until_close"},
        )
        self.assertEqual(sa_set.status_code, 200)
        self.assertTrue(sa_set.json()["data"]["location_permission"]["allow_until_close"])
        self.assertTrue(sa_set.json()["data"]["should_prompt_location"])

    def test_24_hours_boolean_stays_true_then_auto_resets_false_after_24h(self):
        self._login(self.user, SPECIAL_CHARACTER_PASSWORD)
        res = self._post_csrf(
            "/api/v1/account/location-consent",
            {"permission_mode": "24_hours"},
        )
        self.assertEqual(res.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.location_allow_24h)
        self.assertIsNotNone(self.user.location_allow_24h_expires_at)
        self.assertFalse(res.json()["data"]["should_prompt_location"])

        # Before 24h: next login should not prompt
        self._login(self.user, SPECIAL_CHARACTER_PASSWORD)
        before_expiry = self.client.get("/api/v1/account/location-capture")
        self.assertFalse(before_expiry.json()["data"]["should_prompt_location"])
        self.assertTrue(before_expiry.json()["data"]["location_permission"]["allow_24h"])

        # Simulate 24 hours + 1 minute elapsed
        User.objects.filter(pk=self.user.pk).update(
            location_allow_24h_expires_at=timezone.now() - timedelta(minutes=1)
        )
        after_expiry = self.client.get("/api/v1/account/location-capture")
        self.assertEqual(after_expiry.status_code, 200)
        self.user.refresh_from_db()
        self.assertFalse(self.user.location_allow_24h)
        self.assertIsNone(self.user.location_allow_24h_expires_at)
        self.assertFalse(self.user.location_consent)
        self.assertTrue(after_expiry.json()["data"]["should_prompt_location"])

    def test_1_week_boolean_stays_true_then_auto_resets_false_after_1_week(self):
        self._login(self.admin, "SecureAdminPassword8!", "/api/v1/superadmin/auth/login")
        res = self._post_csrf(
            "/api/v1/account/location-consent",
            {"role": "SUPERADMIN", "permission_mode": "1_week"},
        )
        self.assertEqual(res.status_code, 200)
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.location_allow_1w)
        self.assertIsNotNone(self.admin.location_allow_1w_expires_at)
        self.assertFalse(res.json()["data"]["should_prompt_location"])

        # Simulate 6 days elapsed -> still active
        User.objects.filter(pk=self.admin.pk).update(
            location_allow_1w_expires_at=timezone.now() + timedelta(days=1)
        )
        still_valid = self.client.get("/api/v1/account/location-capture?role=SUPERADMIN")
        self.assertFalse(still_valid.json()["data"]["should_prompt_location"])
        self.assertTrue(still_valid.json()["data"]["location_permission"]["allow_1w"])

        # Simulate 1 week elapsed -> automatically reset to false
        User.objects.filter(pk=self.admin.pk).update(
            location_allow_1w_expires_at=timezone.now() - timedelta(seconds=5)
        )
        expired = self.client.get("/api/v1/account/location-capture?role=SUPERADMIN")
        self.admin.refresh_from_db()
        self.assertFalse(self.admin.location_allow_1w)
        self.assertFalse(self.admin.location_consent)
        self.assertTrue(expired.json()["data"]["should_prompt_location"])

    def test_forever_boolean_and_1_week_cooldown_after_manual_browser_reset(self):
        self._login(self.user, SPECIAL_CHARACTER_PASSWORD)
        forever_res = self._post_csrf(
            "/api/v1/account/location-consent",
            {"permission_mode": "forever"},
        )
        self.assertEqual(forever_res.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.location_allow_forever)
        self.assertFalse(forever_res.json()["data"]["should_prompt_location"])

        # Manually reset/disabled in browser settings -> mark false & ask again after 1 week
        disabled_res = self._post_csrf(
            "/api/v1/account/location-consent",
            {"browser_disabled": True, "permission_mode": "browser_disabled"},
        )
        self.assertEqual(disabled_res.status_code, 200)
        self.user.refresh_from_db()
        self.assertFalse(self.user.location_allow_forever)
        self.assertFalse(self.user.location_consent)
        self.assertIsNotNone(self.user.location_reask_after)
        self.assertFalse(disabled_res.json()["data"]["should_prompt_location"])

        # Inside 1-week window -> next login still does not prompt
        self._login(self.user, SPECIAL_CHARACTER_PASSWORD)
        during_cooldown = self.client.get("/api/v1/account/location-capture")
        self.assertFalse(during_cooldown.json()["data"]["should_prompt_location"])

        # Simulate 6 days elapsed -> still inside 1-week cooldown
        User.objects.filter(pk=self.user.pk).update(
            location_reask_after=timezone.now() + timedelta(days=1)
        )
        day_6 = self.client.get("/api/v1/account/location-capture")
        self.assertFalse(day_6.json()["data"]["should_prompt_location"])

        # After 1 week -> ask again
        User.objects.filter(pk=self.user.pk).update(
            location_reask_after=timezone.now() - timedelta(seconds=5)
        )
        after_1_week = self.client.get("/api/v1/account/location-capture")
        self.user.refresh_from_db()
        self.assertIsNone(self.user.location_reask_after)
        self.assertTrue(after_1_week.json()["data"]["should_prompt_location"])


class PostOfficeEmailDeliveryTests(TestCase):
    def setUp(self):
        cache.clear()
        mail.outbox.clear()

    def test_post_office_immediate_send_logs_only_on_failure(self):
        from django.conf import settings
        from post_office.models import STATUS, Email, Log

        self.assertEqual(settings.POST_OFFICE["LOG_LEVEL"], 1)

        with override_settings(
            EMAIL_BACKEND="post_office.EmailBackend",
            POST_OFFICE={
                "BACKENDS": {"default": "django.core.mail.backends.locmem.EmailBackend"},
                "DEFAULT_PRIORITY": "now",
                "LOG_LEVEL": 1,
                "BATCH_SIZE": 100,
                "MAX_RETRIES": 2,
                "RETRY_INTERVAL": timedelta(minutes=1),
            },
        ):
            user = User.objects.create_user(
                email="postoffice.otp@gmail.com",
                username="postoffice.otp",
                full_name="Post Office User",
                password="SecureUserPassword8!",
                email_verified=False,
            )
            from apps.user_core.email_otp import issue_email_otp

            issue_email_otp(user, EmailOTP.Purpose.SIGNUP)
            self.assertEqual(len(mail.outbox), 1)
            self.assertEqual(Email.objects.filter(status=STATUS.sent).count(), 1)
            self.assertEqual(Log.objects.count(), 0)

    def test_post_office_immediate_failure_raises_smtp_exception_and_logs_error(self):
        import smtplib
        from post_office.models import STATUS, Email, Log

        with override_settings(
            EMAIL_BACKEND="post_office.EmailBackend",
            POST_OFFICE={
                "BACKENDS": {"default": "django.core.mail.backends.locmem.EmailBackend"},
                "DEFAULT_PRIORITY": "now",
                "LOG_LEVEL": 1,
                "BATCH_SIZE": 100,
                "MAX_RETRIES": 2,
                "RETRY_INTERVAL": timedelta(minutes=1),
            },
        ), patch(
            "django.core.mail.backends.locmem.EmailBackend.send_messages",
            side_effect=smtplib.SMTPException("Auth rejected"),
        ):
            from shared.email import send_transactional_email

            with self.assertRaises(smtplib.SMTPException):
                send_transactional_email(
                    subject="OTP Test",
                    message="Your code is 123456.",
                    recipient_list=["otp.fail@gmail.com"],
                )
            self.assertEqual(Email.objects.filter(status=STATUS.failed).count(), 1)
            self.assertEqual(Log.objects.filter(status=STATUS.failed).count(), 1)

    def test_production_settings_enforces_tls_or_ssl_smtp(self):
        import importlib
        import sys
        from django.core.exceptions import ImproperlyConfigured

        with patch.dict(
            "os.environ",
            {
                "EMAIL_HOST": "smtp.gmail.com",
                "EMAIL_PORT": "1025",
                "EMAIL_USE_TLS": "false",
                "EMAIL_USE_SSL": "false",
            },
            clear=False,
        ):
            sys.modules.pop("config.settings.production", None)
            sys.modules.pop("config.settings.base", None)
            with self.assertRaises(ImproperlyConfigured):
                importlib.import_module("config.settings.production")
            sys.modules.pop("config.settings.production", None)
            sys.modules.pop("config.settings.base", None)

        with patch.dict(
            "os.environ",
            {
                "EMAIL_HOST": "smtp.gmail.com",
                "EMAIL_PORT": "587",
                "EMAIL_USE_TLS": "true",
                "EMAIL_USE_SSL": "false",
            },
            clear=False,
        ):
            sys.modules.pop("config.settings.production", None)
            sys.modules.pop("config.settings.base", None)
            prod = importlib.import_module("config.settings.production")
            self.assertFalse(prod.DEBUG)
            self.assertTrue(prod.EMAIL_USE_TLS)
            self.assertEqual(prod.EMAIL_PORT, 587)
            self.assertEqual(prod.POST_OFFICE["LOG_LEVEL"], 1)
            sys.modules.pop("config.settings.production", None)
            sys.modules.pop("config.settings.base", None)


class PostOfficeQueueCommandTests(TransactionTestCase):
    def setUp(self):
        cache.clear()
        mail.outbox.clear()

    def test_post_office_queued_flush_and_cleanup_mail(self):
        from post_office.models import STATUS, Email

        with override_settings(
            EMAIL_BACKEND="post_office.EmailBackend",
            POST_OFFICE={
                "BACKENDS": {"default": "django.core.mail.backends.locmem.EmailBackend"},
                "DEFAULT_PRIORITY": "medium",
                "LOG_LEVEL": 1,
                "BATCH_SIZE": 100,
                "MAX_RETRIES": 2,
                "RETRY_INTERVAL": timedelta(minutes=1),
            },
        ):
            from shared.email import send_transactional_email

            send_transactional_email(
                subject="Queued OTP",
                message="Code 654321",
                recipient_list=["queued.otp@gmail.com"],
            )
            self.assertEqual(Email.objects.filter(status=STATUS.queued).count(), 1)
            self.assertEqual(len(mail.outbox), 0)

            call_command("send_queued_mail")
            self.assertEqual(Email.objects.filter(status=STATUS.sent).count(), 1)
            self.assertEqual(len(mail.outbox), 1)

            Email.objects.update(created=timezone.now() - timedelta(days=2))
            out = StringIO()
            call_command("cleanup_mail", days=1, stdout=out)
            self.assertEqual(Email.objects.count(), 0)




