from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient
from apps.chat.models import ChatSession
from apps.nutrition.models import MealLog
from apps.exercise.models import ExerciseLog
from .helpers import authed_client, make_user


def _today_session(user):
    session, _ = ChatSession.objects.get_or_create(user=user, date=timezone.now().date())
    return session


def _make_meal(user, session=None, **kwargs):
    if session is None:
        session = _today_session(user)
    defaults = dict(name="Ensalada César", meal_type="lunch",
                    calories=380, protein_g=22, carbs_g=18, fat_g=28,
                    occurred_at=timezone.now())
    defaults.update(kwargs)
    return MealLog.objects.create(user=user, session=session, **defaults)


def _make_exercise(user, session=None, **kwargs):
    if session is None:
        session = _today_session(user)
    defaults = dict(name="Ciclismo", exercise_type="cycling",
                    duration_minutes=45, intensity="moderate",
                    calories_burned=320, occurred_at=timezone.now())
    defaults.update(kwargs)
    return ExerciseLog.objects.create(user=user, session=session, **defaults)


class MealDeleteTests(TestCase):
    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    def test_delete_removes_meal_from_db(self):
        meal = _make_meal(self.user)
        resp = self.client.delete(f"/api/v1/nutrition/meal/{meal.id}/")
        self.assertEqual(resp.status_code, 200)
        self.assertFalse(MealLog.objects.filter(id=meal.id).exists())

    def test_delete_returns_daily_update(self):
        meal = _make_meal(self.user)
        resp = self.client.delete(f"/api/v1/nutrition/meal/{meal.id}/")
        data = resp.json()
        self.assertIn("daily_update", data)
        du = data["daily_update"]
        for field in ("calories_consumed", "calories_burned", "net_calories",
                      "calorie_target", "progress_pct", "protein_g", "carbs_g", "fat_g"):
            self.assertIn(field, du, f"Falta '{field}' en daily_update")
        # Después de borrar la única comida las calorías vuelven a 0
        self.assertEqual(du["calories_consumed"], 0)

    def test_delete_not_found_returns_404(self):
        resp = self.client.delete("/api/v1/nutrition/meal/99999/")
        self.assertEqual(resp.status_code, 404)
        self.assertIn("error", resp.json())

    def test_cannot_delete_other_users_meal(self):
        other = make_user(email="other@example.com")
        other_meal = _make_meal(other)
        resp = self.client.delete(f"/api/v1/nutrition/meal/{other_meal.id}/")
        self.assertEqual(resp.status_code, 404)
        self.assertTrue(MealLog.objects.filter(id=other_meal.id).exists())

    def test_requires_auth(self):
        meal = _make_meal(self.user)
        self.assertEqual(APIClient().delete(f"/api/v1/nutrition/meal/{meal.id}/").status_code, 401)

    def test_daily_update_reflects_remaining_meals(self):
        # Con dos comidas, borrar una → las calorías bajan pero no llegan a 0
        _make_meal(self.user, calories=400)
        meal2 = _make_meal(self.user, calories=300)
        resp = self.client.delete(f"/api/v1/nutrition/meal/{meal2.id}/")
        self.assertEqual(resp.json()["daily_update"]["calories_consumed"], 400)


class ExerciseDeleteTests(TestCase):
    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    def test_delete_removes_exercise_from_db(self):
        log = _make_exercise(self.user)
        resp = self.client.delete(f"/api/v1/exercise/log/{log.id}/")
        self.assertEqual(resp.status_code, 200)
        self.assertFalse(ExerciseLog.objects.filter(id=log.id).exists())

    def test_delete_returns_daily_update(self):
        log = _make_exercise(self.user)
        resp = self.client.delete(f"/api/v1/exercise/log/{log.id}/")
        data = resp.json()
        self.assertIn("daily_update", data)
        du = data["daily_update"]
        for field in ("calories_consumed", "calories_burned", "net_calories",
                      "calorie_target", "progress_pct"):
            self.assertIn(field, du)
        self.assertEqual(du["calories_burned"], 0)

    def test_delete_not_found_returns_404(self):
        resp = self.client.delete("/api/v1/exercise/log/99999/")
        self.assertEqual(resp.status_code, 404)
        self.assertIn("error", resp.json())

    def test_cannot_delete_other_users_exercise(self):
        other = make_user(email="other2@example.com")
        other_log = _make_exercise(other)
        resp = self.client.delete(f"/api/v1/exercise/log/{other_log.id}/")
        self.assertEqual(resp.status_code, 404)
        self.assertTrue(ExerciseLog.objects.filter(id=other_log.id).exists())

    def test_requires_auth(self):
        log = _make_exercise(self.user)
        self.assertEqual(APIClient().delete(f"/api/v1/exercise/log/{log.id}/").status_code, 401)
