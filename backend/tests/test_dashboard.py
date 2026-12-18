from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient
from apps.chat.models import ChatSession
from apps.nutrition.models import MealLog
from apps.exercise.models import ExerciseLog
from .helpers import authed_client, make_user


def _make_meal(user, session, calories=500, protein=30, carbs=60, fat=15):
    return MealLog.objects.create(
        user=user, session=session,
        name="Almuerzo de prueba", meal_type="lunch",
        calories=calories, protein_g=protein, carbs_g=carbs, fat_g=fat,
        occurred_at=timezone.now(),
    )


def _make_exercise(user, session, burned=250):
    return ExerciseLog.objects.create(
        user=user, session=session,
        name="Carrera", exercise_type="cardio",
        duration_minutes=30, intensity="moderate",
        calories_burned=burned, occurred_at=timezone.now(),
    )


class DashboardTodayTests(TestCase):
    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    def test_empty_day_returns_zeros(self):
        resp = self.client.get("/api/v1/dashboard/today/")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["calories_consumed"], 0)
        self.assertEqual(data["calories_burned"], 0)
        self.assertEqual(data["net_calories"], 0)
        self.assertGreater(data["calorie_target"], 0)
        self.assertEqual(data["meals"], [])
        self.assertEqual(data["exercises"], [])

    def test_day_with_data_returns_correct_totals(self):
        session, _ = ChatSession.objects.get_or_create(
            user=self.user, date=timezone.now().date()
        )
        _make_meal(self.user, session, calories=500)
        _make_exercise(self.user, session, burned=250)

        resp = self.client.get("/api/v1/dashboard/today/")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["calories_consumed"], 500)
        self.assertEqual(data["calories_burned"], 250)
        self.assertEqual(data["net_calories"], 250)
        self.assertIn("progress_pct", data)
        self.assertEqual(len(data["meals"]), 1)
        self.assertEqual(len(data["exercises"]), 1)
        # Verificar forma de los items
        self.assertIn("id", data["meals"][0])
        self.assertIn("name", data["meals"][0])
        self.assertIn("meal_type", data["meals"][0])
        self.assertIn("calories", data["meals"][0])

    def test_response_has_macros(self):
        session, _ = ChatSession.objects.get_or_create(
            user=self.user, date=timezone.now().date()
        )
        _make_meal(self.user, session, protein=40, carbs=80, fat=20)
        resp = self.client.get("/api/v1/dashboard/today/")
        data = resp.json()
        self.assertEqual(data["protein_g"], 40)
        self.assertEqual(data["carbs_g"], 80)
        self.assertEqual(data["fat_g"], 20)

    def test_requires_auth(self):
        self.assertEqual(APIClient().get("/api/v1/dashboard/today/").status_code, 401)


class DashboardHistoryTests(TestCase):
    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    def test_default_30_days(self):
        resp = self.client.get("/api/v1/dashboard/history/")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(len(data["days"]), 30)
        self.assertIn("period_summary", data)
        self.assertIn("calorie_target", data)
        self.assertIn("previous_avg_calories", data)
        # Verificar forma de cada día
        day = data["days"][0]
        for field in ("date", "calories_consumed", "calories_burned", "net_calories",
                      "calorie_target", "progress_pct", "protein_g", "carbs_g", "fat_g",
                      "meals_count", "exercises_count"):
            self.assertIn(field, day, f"Falta '{field}' en cada día del historial")

    def test_custom_range_returns_correct_days(self):
        resp = self.client.get("/api/v1/dashboard/history/",
                               {"start_date": "2026-12-01", "end_date": "2026-12-07"})
        self.assertEqual(resp.status_code, 200)
        days = resp.json()["days"]
        self.assertEqual(len(days), 7)
        self.assertEqual(days[0]["date"], "2026-12-01")
        self.assertEqual(days[-1]["date"], "2026-12-07")

    def test_days_param(self):
        resp = self.client.get("/api/v1/dashboard/history/", {"days": "7"})
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(resp.json()["days"]), 7)

    def test_invalid_date_returns_400(self):
        # El endpoint solo valida fechas cuando llegan los dos parámetros juntos
        resp = self.client.get("/api/v1/dashboard/history/",
                               {"start_date": "not-a-date", "end_date": "2026-12-07"})
        self.assertEqual(resp.status_code, 400)
        self.assertIn("error", resp.json())

    def test_start_after_end_returns_400(self):
        resp = self.client.get("/api/v1/dashboard/history/",
                               {"start_date": "2026-12-10", "end_date": "2026-12-01"})
        self.assertEqual(resp.status_code, 400)
        self.assertIn("error", resp.json())

    def test_period_summary_shape(self):
        resp = self.client.get("/api/v1/dashboard/history/")
        summary = resp.json()["period_summary"]
        for field in ("avg_calories", "registered_days", "total_days", "streak_days"):
            self.assertIn(field, summary)

    def test_requires_auth(self):
        self.assertEqual(APIClient().get("/api/v1/dashboard/history/").status_code, 401)
