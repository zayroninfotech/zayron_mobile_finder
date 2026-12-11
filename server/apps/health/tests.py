from django.test import TestCase
class HealthEndpointTests(TestCase):
    def test_health_endpoint_reports_database_ready(self) -> None:
        response = self.client.get("/api/v1/health")

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["success"])
        self.assertEqual(response.json()["data"]["database"], "ready")
