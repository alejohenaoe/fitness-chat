from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework.test import APIClient
from .helpers import authed_client, make_user


class RegisterTests(TestCase):
    def test_creates_user_and_returns_tokens(self):
        resp = APIClient().post("/api/v1/auth/register/", {
            "name": "Ana Gómez", "email": "ana@example.com", "password": "securepass123",
            "age": 28, "gender": "female", "weight_kg": 60, "height_cm": 165,
            "goal": "weight_loss", "activity_level": "moderate",
        }, format="json")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("access", data)
        self.assertIn("refresh", data)
        self.assertEqual(data["user"]["email"], "ana@example.com")
        self.assertIn("profile", data["user"])
        self.assertGreater(data["user"]["profile"]["daily_calorie_target"], 0)
        self.assertGreater(data["user"]["profile"]["protein_target_g"], 0)
        self.assertTrue(User.objects.filter(username="ana@example.com").exists())

    def test_duplicate_email_returns_400(self):
        make_user(email="dup@example.com")
        resp = APIClient().post("/api/v1/auth/register/", {
            "name": "Otro", "email": "dup@example.com", "password": "pass123",
        }, format="json")
        self.assertEqual(resp.status_code, 400)

    def test_missing_name_returns_400(self):
        resp = APIClient().post("/api/v1/auth/register/",
                                {"email": "x@example.com", "password": "pass"},
                                format="json")
        self.assertEqual(resp.status_code, 400)


class LoginTests(TestCase):
    def setUp(self):
        self.user = make_user(email="user@example.com", password="pass123")

    def test_valid_credentials_returns_tokens(self):
        resp = APIClient().post("/api/v1/auth/login/",
                                {"email": "user@example.com", "password": "pass123"},
                                format="json")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("access", data)
        self.assertIn("refresh", data)
        self.assertEqual(data["user"]["email"], "user@example.com")
        self.assertIn("profile", data["user"])

    def test_wrong_password_returns_401(self):
        resp = APIClient().post("/api/v1/auth/login/",
                                {"email": "user@example.com", "password": "wrong"},
                                format="json")
        self.assertEqual(resp.status_code, 401)
        self.assertIn("error", resp.json())

    def test_unknown_email_returns_401(self):
        resp = APIClient().post("/api/v1/auth/login/",
                                {"email": "nobody@example.com", "password": "pass"},
                                format="json")
        self.assertEqual(resp.status_code, 401)


class TokenRefreshTests(TestCase):
    def setUp(self):
        self.user = make_user()
        _, self.refresh, _ = authed_client(self.user)

    def test_returns_new_tokens(self):
        resp = APIClient().post("/api/v1/auth/token/refresh/",
                                {"refresh": self.refresh}, format="json")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("access", data)
        self.assertIn("refresh", data)
        # El refresh rota: el token nuevo es distinto
        self.assertNotEqual(data["refresh"], self.refresh)

    def test_invalid_token_returns_401(self):
        resp = APIClient().post("/api/v1/auth/token/refresh/",
                                {"refresh": "not-a-token"}, format="json")
        self.assertEqual(resp.status_code, 401)

    def test_used_token_cannot_be_reused(self):
        # Después de rotar, el refresh viejo queda en blacklist
        APIClient().post("/api/v1/auth/token/refresh/",
                         {"refresh": self.refresh}, format="json")
        resp = APIClient().post("/api/v1/auth/token/refresh/",
                                {"refresh": self.refresh}, format="json")
        self.assertEqual(resp.status_code, 401)


class MeTests(TestCase):
    def test_returns_user_with_profile(self):
        user = make_user()
        client, _, _ = authed_client(user)
        resp = client.get("/api/v1/auth/me/")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["email"], user.email)
        self.assertIn("profile", data)
        self.assertIn("daily_calorie_target", data["profile"])
        self.assertIn("protein_target_g", data["profile"])

    def test_without_auth_returns_401(self):
        self.assertEqual(APIClient().get("/api/v1/auth/me/").status_code, 401)


class ApiV1SmokeTests(TestCase):
    """Verifica que /api/v1/ enruta a los mismos views que /api/v1/."""

    def test_v1_login_works(self):
        make_user(email="v1@example.com", password="pass123")
        resp = APIClient().post("/api/v1/auth/login/",
                                {"email": "v1@example.com", "password": "pass123"},
                                format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertIn("access", resp.json())

    def test_v1_me_requires_auth(self):
        self.assertEqual(APIClient().get("/api/v1/auth/me/").status_code, 401)

    def test_v1_dashboard_today_works(self):
        user = make_user()
        client, _, _ = authed_client(user)
        resp = client.get("/api/v1/dashboard/today/")
        self.assertEqual(resp.status_code, 200)
        self.assertIn("calories_consumed", resp.json())
