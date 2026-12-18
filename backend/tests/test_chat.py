import io
from unittest.mock import patch
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from rest_framework.test import APIClient
from PIL import Image
from apps.nutrition.models import MealLog
from apps.exercise.models import ExerciseLog
from .helpers import authed_client, make_user

_FOOD_AI_RESPONSE = {
    "message": "He registrado tu desayuno.",
    "extracted_foods": [{
        "name": "Bowl de avena con frutas", "quantity_grams": 350,
        "quantity_description": "1 tazón", "meal_type": "breakfast",
        "calories_estimated": 450, "protein_g": 18.0, "carbs_g": 72.0, "fat_g": 8.0,
        "confidence": "medium", "event_date": None,
    }],
    "extracted_exercises": [],
    "message_type": "food_log",
    "daily_analysis": {"status": "on_track", "short_message": "",
                       "recommendations": [], "next_meal_suggestion": ""},
}

_EXERCISE_AI_RESPONSE = {
    "message": "He registrado tu entrenamiento.",
    "extracted_foods": [],
    "extracted_exercises": [{
        "name": "Carrera en el parque", "exercise_type": "cardio",
        "duration_minutes": 30, "intensity": "moderate",
        "calories_burned_estimated": 250, "notes": "",
    }],
    "message_type": "exercise_log",
    "daily_analysis": {"status": "on_track", "short_message": "",
                       "recommendations": [], "next_meal_suggestion": ""},
}

_ASK_AI_RESPONSE = {
    "message": "La proteína es esencial para construir músculo.",
    "extracted_foods": [], "extracted_exercises": [],
    "message_type": "text",
    "daily_analysis": {"status": "on_track", "short_message": "",
                       "recommendations": [], "next_meal_suggestion": ""},
}


def _make_jpeg_file(name="label.jpg"):
    buf = io.BytesIO()
    Image.new("RGB", (10, 10), color=(128, 128, 128)).save(buf, format="JPEG")
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/jpeg")



class ChatMessageRegisterTests(TestCase):
    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    @patch("apps.chat.views.AIService")
    def test_register_mode_creates_meal_log(self, mock_ai):
        mock_ai.return_value.process_user_message.return_value = _FOOD_AI_RESPONSE
        resp = self.client.post("/api/v1/chat/message/", {
            "message": "Desayuné un bowl de avena con frutas", "mode": "register",
        }, format="json")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("user_message", data)
        self.assertIn("assistant_message", data)
        self.assertIn("daily_update", data)
        self.assertIn("foods_logged", data)
        self.assertEqual(len(data["foods_logged"]), 1)
        self.assertEqual(data["foods_logged"][0]["name"], "Bowl de avena con frutas")
        # La comida quedó guardada en la DB
        self.assertEqual(MealLog.objects.filter(user=self.user).count(), 1)
        meal = MealLog.objects.get(user=self.user)
        self.assertEqual(meal.calories, 450)
        self.assertEqual(meal.meal_type, "breakfast")
        # El daily_update refleja las calorías
        self.assertGreater(data["daily_update"]["calories_consumed"], 0)

    @patch("apps.chat.views.AIService")
    def test_register_mode_creates_exercise_log(self, mock_ai):
        mock_ai.return_value.process_user_message.return_value = _EXERCISE_AI_RESPONSE
        resp = self.client.post("/api/v1/chat/message/", {
            "message": "Corrí 30 minutos en el parque", "mode": "register",
        }, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(ExerciseLog.objects.filter(user=self.user).count(), 1)
        ex = ExerciseLog.objects.get(user=self.user)
        self.assertEqual(ex.exercise_type, "cardio")
        self.assertEqual(ex.duration_minutes, 30)

    @patch("apps.chat.views.AIService")
    def test_ask_mode_does_not_create_logs(self, mock_ai):
        mock_ai.return_value.process_user_message.return_value = _ASK_AI_RESPONSE
        resp = self.client.post("/api/v1/chat/message/", {
            "message": "¿Cuánta proteína necesito?", "mode": "ask",
        }, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(MealLog.objects.filter(user=self.user).count(), 0)
        self.assertEqual(ExerciseLog.objects.filter(user=self.user).count(), 0)
        self.assertEqual(resp.json()["assistant_message"]["message_type"], "text")

    @patch("apps.chat.views.AIService")
    def test_response_shape_has_required_fields(self, mock_ai):
        mock_ai.return_value.process_user_message.return_value = _ASK_AI_RESPONSE
        resp = self.client.post("/api/v1/chat/message/", {
            "message": "¿Qué es el índice glucémico?", "mode": "ask",
        }, format="json")
        data = resp.json()
        for field in ("user_message", "assistant_message", "daily_update",
                      "foods_logged", "exercises_logged"):
            self.assertIn(field, data, f"Falta '{field}' en la respuesta")
        for field in ("calories_consumed", "calories_burned", "net_calories",
                      "calorie_target", "progress_pct"):
            self.assertIn(field, data["daily_update"],
                          f"Falta '{field}' en daily_update")

    def test_missing_message_returns_400(self):
        resp = self.client.post("/api/v1/chat/message/", {"mode": "register"}, format="json")
        self.assertEqual(resp.status_code, 400)

    def test_missing_mode_returns_400(self):
        resp = self.client.post("/api/v1/chat/message/",
                                {"message": "hola"}, format="json")
        self.assertEqual(resp.status_code, 400)

    def test_invalid_mode_returns_400(self):
        resp = self.client.post("/api/v1/chat/message/",
                                {"message": "hola", "mode": "invalid"}, format="json")
        self.assertEqual(resp.status_code, 400)

    def test_requires_auth(self):
        resp = APIClient().post("/api/v1/chat/message/",
                                {"message": "hola", "mode": "register"}, format="json")
        self.assertEqual(resp.status_code, 401)


class ChatTranscribeTests(TestCase):
    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    def test_no_audio_returns_400(self):
        resp = self.client.post("/api/v1/chat/transcribe/")
        self.assertEqual(resp.status_code, 400)
        self.assertIn("error", resp.json())

    def test_unsupported_format_returns_415(self):
        # R6: Whisper no soporta .3gp; la app mobile usará .m4a (audio/mp4), que sí está aceptado.
        audio = SimpleUploadedFile("nota.3gp", b"fake", content_type="audio/3gpp")
        resp = self.client.post("/api/v1/chat/transcribe/", {"audio": audio}, format="multipart")
        self.assertEqual(resp.status_code, 415)
        self.assertEqual(resp.json()["error"], "Formato de audio no soportado")

    @patch("apps.chat.views.AIService")
    def test_valid_audio_returns_transcribed_text(self, mock_ai_class):
        mock_ai_class.return_value.transcribe_audio.return_value = (
            "Desayuné un bowl de avena con frutas"
        )
        audio = SimpleUploadedFile("nota.m4a", b"fake audio bytes", content_type="audio/mp4")
        resp = self.client.post("/api/v1/chat/transcribe/", {"audio": audio}, format="multipart")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["text"], "Desayuné un bowl de avena con frutas")

    @patch("apps.chat.views.AIService")
    def test_silence_returns_422(self, mock_ai_class):
        mock_ai_class.return_value.transcribe_audio.return_value = ""
        audio = SimpleUploadedFile("silence.m4a", b"silence bytes", content_type="audio/mp4")
        resp = self.client.post("/api/v1/chat/transcribe/", {"audio": audio}, format="multipart")
        self.assertEqual(resp.status_code, 422)
        self.assertIn("error", resp.json())

    def test_requires_auth(self):
        self.assertEqual(APIClient().post("/api/v1/chat/transcribe/").status_code, 401)


class ChatScanTests(TestCase):
    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    def test_no_image_returns_400(self):
        resp = self.client.post("/api/v1/chat/scan/")
        self.assertEqual(resp.status_code, 400)
        self.assertIn("error", resp.json())

    @patch("apps.chat.views.USDAService")
    @patch("apps.chat.views.AIService")
    def test_scan_creates_meal_log_and_returns_contract(self, mock_ai, mock_usda):
        mock_ai.return_value.process_image.return_value = {
            "message": "Avena instantánea: 150 kcal por porción.",
            "extracted_foods": [{
                "name": "Avena instantánea", "quantity_grams": 40,
                "quantity_description": "1 porción (40g)", "meal_type": "breakfast",
                "calories_estimated": 150, "protein_g": 5.0, "carbs_g": 27.0, "fat_g": 3.0,
                "confidence": "high", "event_date": None,
            }],
            "extracted_exercises": [],
            "message_type": "food_log",
            "daily_analysis": {"status": "on_track", "short_message": "",
                               "recommendations": [], "next_meal_suggestion": ""},
        }
        mock_usda.return_value.enrich_food.side_effect = lambda food, **kw: food

        resp = self.client.post("/api/v1/chat/scan/",
                                {"image": _make_jpeg_file()}, format="multipart")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        for field in ("user_message", "assistant_message", "daily_update", "foods_logged"):
            self.assertIn(field, data)
        self.assertEqual(MealLog.objects.filter(user=self.user).count(), 1)
        meal = MealLog.objects.get(user=self.user)
        self.assertEqual(meal.calories, 150)
        self.assertEqual(meal.name, "Avena instantánea")

    def test_requires_auth(self):
        self.assertEqual(APIClient().post("/api/v1/chat/scan/").status_code, 401)
