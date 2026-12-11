from unittest.mock import patch

from django.db import OperationalError
from django.test import TestCase


class HealthAPITests(TestCase):
    def test_api_root(self):
        response = self.client.get("/api/v1/")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["success"])
        self.assertEqual(response.json()["data"]["version"], "v1")

    def test_health_check(self):
        for path in ("/api/v1/health", "/api/v1/health/"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["data"]["status"], "healthy")

    def test_readiness_check(self):
        for path in ("/api/v1/ready", "/api/v1/ready/"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["data"]["checks"]["database"], "ok")

    def test_frontend_cors(self):
        response = self.client.get(
            "/api/v1/health/", HTTP_ORIGIN="http://localhost:3000"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.headers.get("Access-Control-Allow-Origin"),
            "http://localhost:3000",
        )

    @patch("apps.health.views.connection.cursor", side_effect=OperationalError("test outage"))
    def test_database_outage_returns_503(self, _cursor):
        for path in ("/api/v1/health", "/api/v1/ready"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 503)
                self.assertFalse(response.json()["success"])

    def test_health_rejects_post(self):
        self.assertEqual(self.client.post("/api/v1/health").status_code, 405)