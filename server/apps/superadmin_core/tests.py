import re

from django.core.exceptions import ValidationError
from django.core.cache import cache
from django.core import mail
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from apps.superadmin_core.models import AuditEvent
from apps.user_core.models import LocationUpdate, User

SPECIAL_CHARACTER_PASSWORD = r'''Aa9!<script>alert(9)</script>&$%^*()_+-={}[]|\\:;"'<>,.?/~`'''

@override_settings(
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "zayrofinder-superadmin-tests",
        }
    }
)
class SuperAdminAuthenticationTests(TestCase):
    def setUp(self):
        cache.clear()
        mail.outbox.clear()
        self.client = APIClient(enforce_csrf_checks=True)
        self.admin = User.objects.create_superuser(
            email="vamsi.admin@gmail.com",
            username="vamsi",
            full_name="Vamsi",
            password="FirstAdminPassword9!",
            must_change_password=False,
            phone=None,
            phone_verified=False,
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

    def csrf_patch(self, path, data):
        self.client.get("/api/v1/auth/csrf")
        csrf_token = self.client.cookies["zf_csrf"].value
        return self.client.patch(
            path,
            data,
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

    def test_superadmin_login_does_not_require_password_rotation(self):
        response = self.csrf_post(
            "/api/v1/superadmin/auth/login",
            {"identifier": "Vamsi", "password": "FirstAdminPassword9!"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["data"]["must_change_password"])
        self.assertTrue(response.cookies["zf_admin_access"]["httponly"])
        self.assertTrue(response.cookies["zf_admin_refresh"]["httponly"])
        self.assertEqual(int(response.cookies["zf_admin_refresh"]["max-age"]), 30 * 24 * 60 * 60)
        self.assertEqual(
            response.cookies["zf_admin_access"]["path"],
            "/api/v1/",
        )
        self.assertNotIn("zf_user_access", response.cookies)

        profile = self.client.get("/api/v1/superadmin/profile-settings")
        self.assertEqual(profile.status_code, 200)
        self.assertEqual(profile.json()["data"]["account"]["role"], User.Role.SUPERADMIN)
        self.assertEqual(self.client.get("/api/v1/superadmin/dashboard").status_code, 200)

        user_surface = self.client.get("/api/v1/account/profile-settings")
        self.assertNotEqual(user_surface.status_code, 200)

        self.client.cookies["zf_user_access"] = self.client.cookies["zf_admin_access"].value
        copied_token = self.client.get("/api/v1/account/profile-settings")
        self.assertNotEqual(copied_token.status_code, 200)

    def test_superadmin_password_reset_request_sends_admin_reset_email(self):
        response = self.csrf_post(
            "/api/v1/superadmin/auth/password-reset/request",
            {"email": self.admin.email},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [self.admin.email])
        code = re.search(r"(?<!\d)\d{6}(?!\d)", mail.outbox[0].body).group()
        reset = self.csrf_post(
            "/api/v1/superadmin/auth/password-reset/confirm",
            {
                "email": self.admin.email,
                "code": code,
                "new_password": SPECIAL_CHARACTER_PASSWORD,
            },
        )

        self.assertEqual(reset.status_code, 200)
        self.assertEqual(reset.json()["data"]["account"]["role"], User.Role.SUPERADMIN)
        self.assertIn("zf_admin_access", reset.cookies)
        self.assertNotIn(SPECIAL_CHARACTER_PASSWORD, reset.content.decode())
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.check_password(SPECIAL_CHARACTER_PASSWORD))

    def test_superadmin_user_reset_sends_email_to_normal_user(self):
        user = User.objects.create_user(
            email="reset.user@gmail.com",
            username="ResetUser",
            full_name="Reset User",
            password="SecureUserPassword8!",
        )
        self.csrf_post(
            "/api/v1/superadmin/auth/login",
            {"identifier": self.admin.username, "password": "FirstAdminPassword9!"},
        )
        mail.outbox.clear()

        response = self.csrf_post(
            f"/api/v1/superadmin/users/{user.pk}/password-reset",
            {},
        )

        self.assertEqual(response.status_code, 202)
        payload = response.json()["data"]
        self.assertTrue(payload["reset_email_sent"])
        self.assertEqual(payload["cooldown_seconds"], 600)
        self.assertIn("server_time", payload)
        self.assertIn("cooldown_until", payload)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [user.email])
        self.assertRegex(mail.outbox[0].body, r"\b\d{6}\b")

        replay_cooldown = self.csrf_post(
            f"/api/v1/superadmin/users/{user.pk}/password-reset",
            {},
        )
        self.assertEqual(replay_cooldown.status_code, 429)
        self.assertGreater(replay_cooldown.json()["error"]["retry_after_seconds"], 0)
        self.assertEqual(len(mail.outbox), 1)

        directory = self.client.get("/api/v1/superadmin/users")
        self.assertEqual(directory.status_code, 200)
        self.assertIn("server_time", directory.json()["data"])
        row = next(r for r in directory.json()["data"]["users"] if str(r["id"]) == str(user.pk))
        self.assertGreater(row["password_reset_cooldown_seconds"], 0)
        self.assertIsNotNone(row["password_reset_cooldown_until"])

    def test_superadmin_user_reset_rejects_superadmin_target(self):
        self.csrf_post(
            "/api/v1/superadmin/auth/login",
            {"identifier": self.admin.username, "password": "FirstAdminPassword9!"},
        )
        mail.outbox.clear()

        response = self.csrf_post(
            f"/api/v1/superadmin/users/{self.admin.pk}/password-reset",
            {},
        )

        self.assertEqual(response.status_code, 403)
        self.assertEqual(len(mail.outbox), 0)

    def test_canonical_superadmin_data_routes_are_available(self):
        verified_user = User.objects.create_user(
            email="verified.user@gmail.com",
            username="VerifiedUser",
            full_name="Verified User",
            phone="+15551234567",
            password="SecureUserPassword8!",
            phone_verified=True,
        )
        User.objects.create_user(
            email="pending.user@gmail.com",
            username="PendingUser",
            full_name="Pending User",
            phone="+15551234568",
            password="SecureUserPassword8!",
        )
        response = self.csrf_post(
            "/api/v1/auth/login",
            {
                "identifier": "Vamsi",
                "password": "FirstAdminPassword9!",
                "role": "SUPERADMIN",
            },
        )
        self.assertEqual(response.status_code, 200)
        dashboard = self.client.get("/api/v1/superadmin/dashboard")
        self.assertEqual(
            dashboard.json()["data"]["stats"]["phone_verified_users"],
            1,
        )
        self.assertEqual(
            dashboard.json()["data"]["stats"]["phone_unverified_users"],
            1,
        )
        original_refresh = self.client.cookies["zf_admin_refresh"].value
        refresh_response = self.csrf_post(
            "/api/v1/auth/refresh",
            {"role": "SUPERADMIN"},
        )
        self.assertEqual(refresh_response.status_code, 200)
        self.assertEqual(int(refresh_response.cookies["zf_admin_refresh"]["max-age"]), 30 * 24 * 60 * 60)
        self.assertNotEqual(
            original_refresh,
            self.client.cookies["zf_admin_refresh"].value,
        )

        paths = (
            "/api/v1/superadmin/dashboard",
            "/api/v1/superadmin/refresh-snapshot",
            "/api/v1/superadmin/audit-logs",
            "/api/v1/superadmin/audit-logs/export",
            "/api/v1/superadmin/live-locations",
            "/api/v1/superadmin/devices",
            "/api/v1/superadmin/users",
            f"/api/v1/superadmin/users/{self.admin.pk}",
        )
        for path in paths:
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 200)

        logout = self.csrf_post(
            "/api/v1/auth/logout",
            {"role": "SUPERADMIN"},
        )
        self.assertEqual(logout.status_code, 200)

    def test_superadmin_data_routes_reject_anonymous_and_user_sessions(self):
        paths = (
            "/api/v1/superadmin/dashboard",
            "/api/v1/superadmin/refresh-snapshot",
            "/api/v1/superadmin/audit-logs",
            "/api/v1/superadmin/audit-logs/export",
            "/api/v1/superadmin/live-locations",
            "/api/v1/superadmin/devices",
            "/api/v1/superadmin/users",
            f"/api/v1/superadmin/users/{self.admin.pk}",
        )
        for path in paths:
            with self.subTest(path=path, identity="anonymous"):
                self.assertIn(self.client.get(path).status_code, (401, 403))

        regular_user = User.objects.create_user(
            email="regular@gmail.com",
            username="Regular",
            full_name="Regular User",
            phone="+15551234567",
            password="SecureUserPassword8!",
        )
        user_client = APIClient(enforce_csrf_checks=True)
        user_client.get("/api/v1/auth/csrf")
        csrf_token = user_client.cookies["zf_csrf"].value
        login = user_client.post(
            "/api/v1/auth/login",
            {
                "identifier": regular_user.username,
                "password": "SecureUserPassword8!",
                "role": "USER",
            },
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(login.status_code, 200)
        for path in paths:
            with self.subTest(path=path, identity="user"):
                self.assertIn(user_client.get(path).status_code, (401, 403))

    def test_audit_log_export_returns_all_events_beyond_page_limit(self):
        self.csrf_post(
            "/api/v1/superadmin/auth/login",
            {"identifier": self.admin.username, "password": "FirstAdminPassword9!"},
        )
        from apps.superadmin_core.models import AuditEvent

        AuditEvent.objects.bulk_create(
            [
                AuditEvent(
                    action="superadmin.snapshot.refreshed",
                    username_id=self.admin.pk,
                    username_role=self.admin.role,
                    metadata={"result_count": idx},
                )
                for idx in range(25)
            ]
        )
        list_res = self.client.get("/api/v1/superadmin/audit-logs")
        export_res = self.client.get("/api/v1/superadmin/audit-logs/export")
        self.assertEqual(list_res.status_code, 200)
        self.assertEqual(export_res.status_code, 200)
        self.assertEqual(len(list_res.json()["data"]["events"]), 20)
        self.assertGreaterEqual(len(export_res.json()["data"]["events"]), 25)

    def test_admin_location_policy_does_not_grant_user_consent(self):
        user = User.objects.create_user(
            email="location.user@gmail.com",
            username="LocationUser",
            full_name="Location User",
            phone="+15551234567",
            password="SecureUserPassword8!",
        )
        self.csrf_post(
            "/api/v1/auth/login",
            {
                "identifier": "Vamsi",
                "password": "FirstAdminPassword9!",
                "role": "SUPERADMIN",
            },
        )

        response = self.csrf_patch(
            f"/api/v1/superadmin/live-locations/{user.pk}",
            {
                "admin_disabled": False,
                "reason": "Account policy review completed",
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["data"]["location_consent"])
        self.assertFalse(response.json()["data"]["sharing_enabled"])
        user.refresh_from_db()
        self.assertFalse(user.location_consent)

    def test_superadmin_location_monitor_requires_user_consent(self):
        user = User.objects.create_user(
            email="consented.location.user@gmail.com",
            username="ConsentedLocationUser",
            full_name="Consented Location User",
            password="SecureUserPassword8!",
            location_consent=True,
        )
        location = LocationUpdate.objects.create(
            user=user,
            latitude="47.6205",
            longitude="-122.3493",
            capture_status=LocationUpdate.CaptureStatus.CAPTURED,
        )
        self.csrf_post(
            "/api/v1/superadmin/auth/login",
            {"identifier": self.admin.email, "password": "FirstAdminPassword9!"},
        )

        visible = self.client.get("/api/v1/superadmin/live-locations")
        self.assertEqual(visible.status_code, 200)
        self.assertEqual(
            [row["id"] for row in visible.json()["data"]["locations"]],
            [location.pk],
        )

        user.location_consent = False
        user.save(update_fields=["location_consent"])
        hidden = self.client.get("/api/v1/superadmin/live-locations")
        self.assertEqual(hidden.status_code, 200)
        self.assertEqual(hidden.json()["data"]["locations"], [])

    def test_audit_events_cannot_be_updated_or_deleted(self):
        event = AuditEvent.objects.create(action="test.immutable")

        with self.assertRaises(ValidationError):
            AuditEvent.objects.filter(pk=event.pk).update(action="test.changed")
        with self.assertRaises(ValidationError):
            event.delete()

    def test_superadmin_console_does_not_require_phone_verification(self):
        self.admin.phone_verified = False
        self.admin.phone = None
        self.admin.save(update_fields=["phone", "phone_verified"])
        self.csrf_post(
            "/api/v1/auth/login",
            {
                "identifier": "Vamsi",
                "password": "FirstAdminPassword9!",
                "role": "SUPERADMIN",
            },
        )
        self.assertEqual(self.client.get("/api/v1/superadmin/dashboard").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/superadmin/profile-settings").status_code, 200)

    def test_superadmin_can_change_password_voluntarily(self):
        self.csrf_post(
            "/api/v1/superadmin/auth/login",
            {"identifier": self.admin.email, "password": "FirstAdminPassword9!"},
        )
        response = self.csrf_patch(
            "/api/v1/superadmin/profile-settings",
            {
                "current_password": "FirstAdminPassword9!",
                "new_password": SPECIAL_CHARACTER_PASSWORD,
            },
        )
        self.assertEqual(response.status_code, 200)
        self.admin.refresh_from_db()
        self.assertFalse(self.admin.must_change_password)
        self.assertTrue(self.admin.check_password(SPECIAL_CHARACTER_PASSWORD))
        self.assertEqual(self.admin.auth_version, 1)
        self.csrf_post(
            "/api/v1/superadmin/auth/login",
            {"identifier": self.admin.email, "password": SPECIAL_CHARACTER_PASSWORD},
        )
        self.assertEqual(self.client.get("/api/v1/superadmin/dashboard").status_code, 200)

    def test_normal_user_cannot_use_superadmin_login(self):
        User.objects.create_user(
            email="regular@gmail.com",
            username="Regular",
            full_name="Regular User",
            phone="+15551234567",
            password="SecureUserPassword8!",
        )
        response = self.csrf_post(
            "/api/v1/superadmin/auth/login",
            {"identifier": "Regular", "password": "SecureUserPassword8!"},
        )
        self.assertEqual(response.status_code, 401)

    def test_superadmin_profile_settings_and_audit_logs_return_dynamic_data(self):
        self.csrf_post(
            "/api/v1/superadmin/auth/login",
            {"identifier": self.admin.email, "password": "FirstAdminPassword9!"},
        )
        profile_res = self.client.get("/api/v1/superadmin/profile-settings")
        self.assertEqual(profile_res.status_code, 200)
        profile_data = profile_res.json()["data"]
        self.assertEqual(profile_data["account"]["email"], self.admin.email)
        self.assertIn("date_joined", profile_data["account"])
        self.assertIn("ip_address", profile_data["session"])

        update_res = self.csrf_patch(
            "/api/v1/superadmin/profile-settings",
            {"full_name": "Updated Admin Name"},
        )
        self.assertEqual(update_res.status_code, 200)
        self.assertEqual(
            update_res.json()["data"]["account"]["full_name"],
            "Updated Admin Name",
        )

        revoke_res = self.csrf_patch(
            "/api/v1/superadmin/profile-settings",
            {"action": "revoke_other_sessions"},
        )
        self.assertEqual(revoke_res.status_code, 200)
        self.assertTrue(revoke_res.json()["data"]["sessions_revoked"])

        audit_res = self.client.get("/api/v1/superadmin/audit-logs")
        self.assertEqual(audit_res.status_code, 200)
        events = audit_res.json()["data"]["events"]
        self.assertTrue(any(e["action"] == "superadmin.profile.updated" for e in events))
        self.assertTrue(any(e["username_email"] == self.admin.email for e in events))

    def test_superadmin_can_suspend_and_activate_user_and_clear_locations(self):
        target_user = User.objects.create_user(
            email="suspend.target@gmail.com",
            username="suspend_target",
            full_name="Suspend Target",
            password="SecureUserPassword8!",
            email_verified=True,
        )
        self.csrf_post(
            "/api/v1/superadmin/auth/login",
            {"identifier": self.admin.email, "password": "FirstAdminPassword9!"},
        )
        suspend = self.csrf_patch(
            f"/api/v1/superadmin/users/{target_user.pk}",
            {"is_active": False},
        )
        self.assertEqual(suspend.status_code, 200)
        self.assertFalse(suspend.json()["data"]["user"]["is_active"])
        target_user.refresh_from_db()
        self.assertFalse(target_user.is_active)

        self_suspend = self.csrf_patch(
            f"/api/v1/superadmin/users/{self.admin.pk}",
            {"is_active": False},
        )
        self.assertEqual(self_suspend.status_code, 409)

        reactivate = self.csrf_patch(
            f"/api/v1/superadmin/users/{target_user.pk}",
            {"is_active": True},
        )
        self.assertEqual(reactivate.status_code, 200)
        self.assertTrue(reactivate.json()["data"]["user"]["is_active"])

        users_res = self.client.get("/api/v1/superadmin/users?role=USER&status=active")
        self.assertEqual(users_res.status_code, 200)
        self.assertIn("device_count", users_res.json()["data"]["users"][0])

        self.client.get("/api/v1/auth/csrf")
        csrf_token = self.client.cookies["zf_csrf"].value
        cleared = self.client.delete(
            "/api/v1/superadmin/live-locations",
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(cleared.status_code, 200)


@override_settings(
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "zayrofinder-permanent-superadmin-tests",
        }
    }
)
class PermanentSuperAdminLoginTests(TestCase):
    def setUp(self):
        cache.clear()
        mail.outbox.clear()
        self.client = APIClient(enforce_csrf_checks=True)

    def csrf_post(self, path, data):
        self.client.get("/api/v1/auth/csrf")
        csrf_token = self.client.cookies["zf_csrf"].value
        return self.client.post(
            path,
            data,
            format="json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )

    def test_auth_modal_login_auto_provisions_permanent_superadmin_without_otp(self):
        self.assertFalse(User.objects.filter(role=User.Role.SUPERADMIN).exists())

        login_by_username = self.csrf_post(
            "/api/v1/auth/login",
            {"identifier": "vamsi.admin", "password": "ZayroFinder@#AK1230"},
        )
        self.assertEqual(login_by_username.status_code, 200)
        account = login_by_username.json()["data"]["account"]
        self.assertEqual(account["email"], "vamsi.admin@gmail.com")
        self.assertEqual(account["username"], "vamsi.admin")
        self.assertEqual(account["full_name"], "Vamsi")
        self.assertEqual(account["role"], User.Role.SUPERADMIN)
        self.assertTrue(account["login_otp_exempt"])
        self.assertIn("zf_admin_access", login_by_username.cookies)
        self.assertEqual(self.client.get("/api/v1/superadmin/dashboard").status_code, 200)

        # Verify login by email also bypasses any OTP/TOTP MFA challenge on LoginView.
        from apps.user_core.views import LoginView

        class MfaEnforcedLoginView(LoginView):
            def requires_login_mfa(self, request, user) -> bool:
                from apps.user_core.permanent_superadmin import is_login_otp_exempt

                if is_login_otp_exempt(user):
                    return False
                return True

        admin = User.objects.get(email="vamsi.admin@gmail.com")
        normal_user = User.objects.create_user(
            email="mfa.user@gmail.com",
            username="mfa_user",
            full_name="MFA User",
            password="SecureUserPassword8!",
            email_verified=True,
        )
        enforced = MfaEnforcedLoginView()
        self.assertFalse(enforced.requires_login_mfa(None, admin))
        self.assertTrue(enforced.requires_login_mfa(None, normal_user))

        login_by_email = self.csrf_post(
            "/api/v1/auth/login",
            {"identifier": "vamsi.admin@gmail.com", "password": "ZayroFinder@#AK1230"},
        )
        self.assertEqual(login_by_email.status_code, 200)

    def test_wrong_password_for_permanent_superadmin_does_not_create_account(self):
        response = self.csrf_post(
            "/api/v1/auth/login",
            {"identifier": "vamsi.admin", "password": "WrongPassword123!"},
        )
        self.assertEqual(response.status_code, 401)
        self.assertFalse(User.objects.filter(email="vamsi.admin@gmail.com").exists())


@override_settings(
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "zayrofinder-map-config-security-tests",
        }
    }
)
class MapConfigSecurityTests(TestCase):
    VALID_KEY = "AIzaSyD4k9mQp2Lx8NvR7wYz3JcB6tFhG1sK0uE"

    def setUp(self):
        cache.clear()
        self.client = APIClient(enforce_csrf_checks=True)
        self.admin = User.objects.create_superuser(
            email="vamsi.admin@gmail.com",
            username="vamsi.admin",
            full_name="Vamsi",
            password="ZayroFinder@#AK1230",
            must_change_password=False,
        )
        self.user = User.objects.create_user(
            email="normal.map.user@gmail.com",
            username="normal_map_user",
            full_name="Normal Map User",
            password="SecureUserPassword8!",
            email_verified=True,
        )

    def _csrf_token(self, client):
        client.get("/api/v1/auth/csrf")
        return client.cookies["zf_csrf"].value

    def test_map_config_requires_superadmin_role_csrf_and_rejects_fake_keys(self):
        # Anonymous rejected
        anon_get = self.client.get("/api/v1/superadmin/map-config")
        self.assertNotEqual(anon_get.status_code, 200)
        anon_portal = self.client.get("/api/v1/map-config")
        self.assertNotEqual(anon_portal.status_code, 200)

        # Normal user cannot write map config even with CSRF
        user_client = APIClient(enforce_csrf_checks=True)
        user_csrf = self._csrf_token(user_client)
        user_login = user_client.post(
            "/api/v1/auth/login",
            {"identifier": self.user.email, "password": "SecureUserPassword8!"},
            format="json",
            HTTP_X_CSRFTOKEN=user_csrf,
        )
        self.assertEqual(user_login.status_code, 200)
        user_csrf = user_client.cookies["zf_csrf"].value
        forbidden_write = user_client.put(
            "/api/v1/superadmin/map-config",
            {"activeProvider": "google", "customApiKey": self.VALID_KEY, "googleKeyStatus": "verified"},
            format="json",
            HTTP_X_CSRFTOKEN=user_csrf,
        )
        self.assertEqual(forbidden_write.status_code, 403)

        # SuperAdmin login
        sa_csrf = self._csrf_token(self.client)
        sa_login = self.client.post(
            "/api/v1/superadmin/auth/login",
            {"identifier": self.admin.email, "password": "ZayroFinder@#AK1230"},
            format="json",
            HTTP_X_CSRFTOKEN=sa_csrf,
        )
        self.assertEqual(sa_login.status_code, 200)
        sa_csrf = self.client.cookies["zf_csrf"].value

        # Missing CSRF rejected
        no_csrf = self.client.put(
            "/api/v1/superadmin/map-config",
            {"activeProvider": "leaflet"},
            format="json",
        )
        self.assertEqual(no_csrf.status_code, 403)

        # Fake / malformed / injection / unverified keys rejected by server (400)
        bad_payloads = [
            {"activeProvider": "google", "customApiKey": "sk_live_12345", "googleKeyStatus": "verified"},
            {"activeProvider": "google", "customApiKey": "AIzaSyAAAAk9mQp2Lx8NvR7wYz3JcB6tFhG1sK0", "googleKeyStatus": "verified"},
            {"activeProvider": "google", "customApiKey": "AIzaSyD4k9mQp2Lx8NvR7wYz3JcB6tFhG1s0000", "googleKeyStatus": "verified"},
            {"activeProvider": "google", "customApiKey": self.VALID_KEY, "googleKeyStatus": "unverified"},
        ]
        for payload in bad_payloads:
            res = self.client.put(
                "/api/v1/superadmin/map-config",
                payload,
                format="json",
                HTTP_X_CSRFTOKEN=sa_csrf,
            )
            self.assertEqual(res.status_code, 400, msg=f"Expected 400 for {payload}")

        # Valid verified config succeeds and syncs to authenticated user portal
        ok_res = self.client.put(
            "/api/v1/superadmin/map-config",
            {
                "activeProvider": "google",
                "customApiKey": self.VALID_KEY,
                "googleKeyStatus": "verified",
                "googleStatusMessage": "Google API key verified and active.",
            },
            format="json",
            HTTP_X_CSRFTOKEN=sa_csrf,
        )
        self.assertEqual(ok_res.status_code, 200)
        self.assertEqual(ok_res.json()["data"]["activeProvider"], "google")

        portal_res = user_client.get("/api/v1/map-config")
        self.assertEqual(portal_res.status_code, 200)
        self.assertEqual(portal_res.json()["data"]["activeProvider"], "google")

        # Runtime error report switches all portals back to Leaflet
        err_res = user_client.post(
            "/api/v1/map-config/report-error",
            {"message": "Google Maps API key authentication failed."},
            format="json",
            HTTP_X_CSRFTOKEN=user_csrf,
        )
        self.assertEqual(err_res.status_code, 200)
        self.assertEqual(err_res.json()["data"]["activeProvider"], "leaflet")

    def test_map_config_write_is_rate_limited_against_postman_bursts(self):
        sa_csrf = self._csrf_token(self.client)
        self.client.post(
            "/api/v1/superadmin/auth/login",
            {"identifier": self.admin.email, "password": "ZayroFinder@#AK1230"},
            format="json",
            HTTP_X_CSRFTOKEN=sa_csrf,
        )
        sa_csrf = self.client.cookies["zf_csrf"].value

        statuses = []
        for _ in range(12):
            res = self.client.put(
                "/api/v1/superadmin/map-config",
                {"activeProvider": "leaflet"},
                format="json",
                HTTP_X_CSRFTOKEN=sa_csrf,
            )
            statuses.append(res.status_code)

        self.assertIn(429, statuses)
