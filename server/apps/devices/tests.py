from django.core.cache import cache
from django.test import TestCase, override_settings
from django.urls import Resolver404, resolve
from rest_framework.test import APIClient

from apps.user_core.models import RegisteredDevice, User

@override_settings(
    CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache", "LOCATION": "device-fleet-tests"}},
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
)
class DeviceFleetAPITests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.password = "Orbit-Mango-93!Velvet"
        self.owner = User.objects.create_user(
            username="fleet.owner", email="fleet.owner@gmail.com",
            full_name="Fleet Owner", password=self.password, email_verified=True,
        )
        self.other = User.objects.create_user(
            username="fleet.other", email="fleet.other@gmail.com",
            full_name="Fleet Other", password=self.password, email_verified=True,
        )
        self.client = APIClient(enforce_csrf_checks=True)
        self.csrf_request(self.client, "post", "/api/v1/auth/login", {
            "identifier": self.owner.username, "password": self.password,
        }, expected=200)
        self.own_device = RegisteredDevice.objects.create(
            user=self.owner, name="Owner phone", device_token="fleet-owner-token-01",
        )
        self.other_device = RegisteredDevice.objects.create(
            user=self.other, name="Other phone", device_token="fleet-other-token-01",
        )

    def csrf_request(self, client, method, path, data=None, *, expected=None):
        response = client.get("/api/v1/auth/csrf")
        self.assertEqual(response.status_code, 200)
        token = client.cookies["zf_csrf"].value
        response = getattr(client, method)(path, data or {}, format="json", HTTP_X_CSRFTOKEN=token)
        if expected is not None:
            self.assertEqual(response.status_code, expected)
        return response

    def test_owner_isolation(self):
        response = self.client.get("/api/v1/devices")
        self.assertEqual(response.status_code, 200)
        devices = response.json()["data"]["devices"]
        self.assertEqual([device["id"] for device in devices], [str(self.own_device.pk)])
        self.assertNotIn("device_token", devices[0])
        self.csrf_request(self.client, "delete", f"/api/v1/devices/{self.other_device.pk}", expected=404)
        self.assertTrue(RegisteredDevice.objects.filter(pk=self.other_device.pk).exists())

    def test_other_owners_token_cannot_be_enrolled(self):
        self.csrf_request(self.client, "post", "/api/v1/devices", {
            "name": "Duplicate device", "device_token": self.other_device.device_token,
        }, expected=400)
        self.assertEqual(RegisteredDevice.objects.get(pk=self.other_device.pk).user_id, self.other.pk)

    def test_location_requires_consent(self):
        self.assertFalse(self.owner.location_consent)
        response = self.csrf_request(self.client, "post", "/api/v1/live-location", {
            "latitude": "40.7000000", "longitude": "-74.0000000",
        }, expected=403)
        self.assertNotIn("location", response.json().get("data", {}))

    def test_authenticated_mutations_require_csrf(self):
        response = self.client.delete(f"/api/v1/devices/{self.own_device.pk}", format="json")
        self.assertEqual(response.status_code, 403)
        self.assertTrue(RegisteredDevice.objects.filter(pk=self.own_device.pk).exists())
        self.csrf_request(self.client, "delete", f"/api/v1/devices/{self.own_device.pk}", expected=200)
        self.assertFalse(RegisteredDevice.objects.filter(pk=self.own_device.pk).exists())

    def test_retired_tracking_endpoint_is_not_registered(self):
        with self.assertRaises(Resolver404):
            resolve("/api/v1/tracking/00000000-0000-0000-0000-000000000001/location/")
