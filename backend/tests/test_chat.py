import io
import json
from unittest.mock import patch
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from rest_framework.test import APIClient
from PIL import Image
from apps.nutrition.models import MealLog
from apps.exercise.models import ExerciseLog
from apps.ai.models import AIUsage
from apps.ai.usage import record_usage
from .helpers import authed_client, make_user

# Lo que Groq devuelve hoy en Registrar (register_prompt.md, desde ac5adf7): valores por 100 g y SIN los
# totales de la porción. Las pruebas que simulan Groq usan este formato.
_FOOD_AI_RESPONSE = {
    "message": "He registrado tu desayuno.",
    "extracted_foods": [{
        "name": "Bowl de avena con frutas", "quantity_grams": 350,
        "quantity_description": "1 tazón", "meal_type": "breakfast",
        "calories_per_100g": 128, "protein_per_100g": 5, "carbs_per_100g": 20, "fat_per_100g": 2.4,
        "confidence": "medium", "event_date": None,
    }],
    "extracted_exercises": [],
    "message_type": "food_log",
}

# Lo que AIService.process_user_message devuelve para esa respuesta (el servidor ya multiplicó por la
# porción). Las pruebas que simulan AIService completo usan este. FixtureSyncTests comprueba que coincide.
_FOOD_AI_RESULT = {
    "message": "He registrado tu desayuno.",
    "extracted_foods": [{
        **_FOOD_AI_RESPONSE["extracted_foods"][0],
        "calories_estimated": 448.0, "protein_g": 17.5, "carbs_g": 70.0, "fat_g": 8.4,
    }],
    "extracted_exercises": [],
    "message_type": "food_log",
    "daily_analysis": {"status": "on_track", "short_message": "",
                       "recommendations": [], "next_meal_suggestion": ""},
    "updated_foods": [], "deleted_foods": [], "updated_exercises": [], "deleted_exercises": [],
    "already_logged": [], "rejected_foods": [],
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
        mock_ai.return_value.process_user_message.return_value = _FOOD_AI_RESULT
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
        self.assertEqual(meal.calories, 448)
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


# ── Consumo de la IA por usuario (Fase 8.1) ─────────────────────────────────

_USAGE = {
    "model": "openai/gpt-oss-120b", "status": "ok", "attempts": 1,
    "prompt_tokens": 2400, "completion_tokens": 300, "total_tokens": 2700,
    "cached_tokens": 1800, "reasoning_tokens": 120, "duration_ms": 950,
}


def _groq_response(content, usage=None, finish_reason="stop"):
    from types import SimpleNamespace
    from groq.types import CompletionUsage
    usage = usage or {"prompt_tokens": 2400, "completion_tokens": 300, "total_tokens": 2700}
    return SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content=content), finish_reason=finish_reason)],
        usage=CompletionUsage.construct(**usage),
    )


def _rate_limit_error():
    import httpx
    from groq import RateLimitError
    request = httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions")
    return RateLimitError("Rate limit reached", response=httpx.Response(429, request=request), body=None)


class AIUsageRecordingTests(TestCase):
    """La vista guarda una fila de AIUsage por llamada, sin cambiar la respuesta."""

    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    def _post_message(self, mock_ai, mode, ai_response):
        mock_ai.return_value.process_user_message.return_value = ai_response
        mock_ai.return_value.last_usage = dict(_USAGE)
        return self.client.post("/api/v1/chat/message/",
                                {"message": "almorcé salmón", "mode": mode}, format="json")

    @patch("apps.chat.views.AIService")
    def test_register_records_usage(self, mock_ai):
        resp = self._post_message(mock_ai, "register", _FOOD_AI_RESULT)
        self.assertEqual(resp.status_code, 200)
        row = AIUsage.objects.get(user=self.user)
        self.assertEqual(row.kind, "register")
        self.assertEqual(row.model, "openai/gpt-oss-120b")
        self.assertEqual(row.status, "ok")
        self.assertEqual((row.prompt_tokens, row.completion_tokens, row.total_tokens), (2400, 300, 2700))
        self.assertEqual((row.cached_tokens, row.reasoning_tokens, row.duration_ms), (1800, 120, 950))

    @patch("apps.chat.views.AIService")
    def test_ask_records_usage(self, mock_ai):
        self._post_message(mock_ai, "ask", _ASK_AI_RESPONSE)
        self.assertEqual(AIUsage.objects.get(user=self.user).kind, "ask")

    @patch("apps.chat.views.AIService")
    def test_response_shape_unchanged_with_usage(self, mock_ai):
        data = self._post_message(mock_ai, "ask", _ASK_AI_RESPONSE).json()
        self.assertEqual(set(data), {"user_message", "assistant_message", "daily_update",
                                     "foods_logged", "exercises_logged"})

    @patch("apps.chat.views.AIService")
    def test_non_dict_usage_is_ignored(self, mock_ai):
        # Un mock sin last_usage real (como en las pruebas antiguas) no debe crear filas.
        mock_ai.return_value.process_user_message.return_value = _ASK_AI_RESPONSE
        resp = self.client.post("/api/v1/chat/message/",
                                {"message": "hola", "mode": "ask"}, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(AIUsage.objects.count(), 0)

    @patch("apps.ai.usage.AIUsage.objects.create", side_effect=RuntimeError("db caída"))
    @patch("apps.chat.views.AIService")
    def test_failure_saving_usage_does_not_break_response(self, mock_ai, _create):
        with self.assertLogs("apps.ai.usage", level="ERROR"):
            resp = self._post_message(mock_ai, "register", _FOOD_AI_RESULT)
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(MealLog.objects.filter(user=self.user).count(), 1)

    @patch("apps.chat.views.USDAService")
    @patch("apps.chat.views.AIService")
    def test_scan_records_usage(self, mock_ai, mock_usda):
        mock_ai.return_value.process_image.return_value = {
            "message": "ok", "extracted_foods": [], "extracted_exercises": [],
            "message_type": "food_log", "daily_analysis": {},
        }
        mock_ai.return_value.last_usage = {**_USAGE, "model": "qwen/qwen3.8-27b"}
        resp = self.client.post("/api/v1/chat/scan/", {"image": _make_jpeg_file()}, format="multipart")
        self.assertEqual(resp.status_code, 200)
        row = AIUsage.objects.get(user=self.user)
        self.assertEqual((row.kind, row.model), ("scan", "qwen/qwen3.8-27b"))

    @patch("apps.chat.views.AIService")
    def test_transcribe_records_request(self, mock_ai):
        mock_ai.return_value.transcribe_audio.return_value = "almorcé salmón"
        audio = SimpleUploadedFile("nota.m4a", b"\x00" * 100, content_type="audio/mp4")
        resp = self.client.post("/api/v1/chat/transcribe/", {"audio": audio}, format="multipart")
        self.assertEqual(resp.status_code, 200)
        row = AIUsage.objects.get(user=self.user)
        self.assertEqual((row.kind, row.status, row.total_tokens), ("transcribe", "ok", 0))

    @patch("apps.chat.views.AIService")
    def test_transcribe_rate_limit_recorded(self, mock_ai):
        mock_ai.return_value.transcribe_audio.side_effect = _rate_limit_error()
        audio = SimpleUploadedFile("nota.m4a", b"\x00" * 100, content_type="audio/mp4")
        resp = self.client.post("/api/v1/chat/transcribe/", {"audio": audio}, format="multipart")
        self.assertEqual(resp.status_code, 429)
        self.assertEqual(AIUsage.objects.get(user=self.user).status, "rate_limited")

    def test_deleting_account_deletes_usage(self):
        record_usage(self.user, "ask", dict(_USAGE))
        self.assertEqual(AIUsage.objects.count(), 1)
        self.user.delete()
        self.assertEqual(AIUsage.objects.count(), 0)


@patch("apps.ai.service.Groq")
class AIServiceUsageTests(TestCase):
    """AIService anota el consumo de cada llamada en last_usage, sin cambiar lo que devuelve."""

    def setUp(self):
        self.profile = make_user().profile
        self.context = {"calories_consumed": 0, "calories_burned": 0}

    def _process(self):
        from django.utils import timezone
        from apps.ai.service import AIService
        ai = AIService()
        result = ai.process_user_message("almorcé salmón", self.profile, self.context,
                                         timezone.now(), "register")
        return ai, result

    def test_ok_reads_tokens_including_cached_and_reasoning(self, mock_groq):
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(
            json.dumps(_FOOD_AI_RESPONSE),
            {"prompt_tokens": 2400, "completion_tokens": 300, "total_tokens": 2700,
             "prompt_tokens_details": {"cached_tokens": 1800},
             "completion_tokens_details": {"reasoning_tokens": 120}},
        )
        ai, result = self._process()
        # El servidor multiplica los valores por 100 g y agrega las listas vacías (Fases 8.4 y 8.4b).
        self.assertEqual(result, _FOOD_AI_RESULT)
        u = ai.last_usage
        self.assertEqual((u["model"], u["status"], u["attempts"]), ("openai/gpt-oss-120b", "ok", 1))
        self.assertEqual((u["prompt_tokens"], u["completion_tokens"], u["total_tokens"]), (2400, 300, 2700))
        self.assertEqual((u["cached_tokens"], u["reasoning_tokens"]), (1800, 120))
        self.assertIsInstance(u["duration_ms"], int)

    def test_missing_details_are_none(self, mock_groq):
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(
            json.dumps(_ASK_AI_RESPONSE))
        ai, _ = self._process()
        self.assertIsNone(ai.last_usage["cached_tokens"])
        self.assertIsNone(ai.last_usage["reasoning_tokens"])

    def test_fallback_counts_attempts_and_model(self, mock_groq):
        mock_groq.return_value.chat.completions.create.side_effect = [
            _rate_limit_error(), _groq_response(json.dumps(_ASK_AI_RESPONSE))]
        ai, _ = self._process()
        self.assertEqual((ai.last_usage["model"], ai.last_usage["attempts"], ai.last_usage["status"]),
                         ("qwen/qwen3.8-27b", 2, "ok"))

    def test_all_models_rate_limited(self, mock_groq):
        mock_groq.return_value.chat.completions.create.side_effect = _rate_limit_error()
        ai, result = self._process()
        self.assertEqual((ai.last_usage["status"], ai.last_usage["attempts"]), ("rate_limited", 3))
        self.assertNotIn("total_tokens", ai.last_usage)
        self.assertIn("límite", result["message"])

    def test_invalid_json_is_flagged(self, mock_groq):
        mock_groq.return_value.chat.completions.create.return_value = _groq_response("esto no es json")
        with patch("apps.ai.service.logger"):
            ai, result = self._process()
        self.assertEqual(ai.last_usage["status"], "invalid_json")
        # Fase 8.5: antes el usuario veía el texto crudo de la IA.
        self.assertEqual(result["message"], "No pude procesar tu mensaje. ¿Me lo repites?")


# ── Paso 8.2: una instrucción por modo, menos razonamiento, campos rellenados por el servidor ──

_PROFILE_CONTEXT = {
    "calories_consumed": 650, "calories_burned": 0, "protein_g": 38, "carbs_g": 70, "fat_g": 22,
    "meals_logged": [{"name": "Yogur griego", "meal_type": "breakfast", "calories": 320.0, "quantity_grams": 250.0}],
    "exercises_logged": [],
}


class PromptPerModeTests(TestCase):
    def setUp(self):
        from django.utils import timezone
        from apps.ai.service import AIService
        self.ai = AIService.__new__(AIService)  # sin cliente de Groq
        self.profile = make_user().profile
        self.now = timezone.now()

    def _prompt(self, mode):
        return self.ai._build_system_prompt(self.profile, _PROFILE_CONTEXT, self.now, mode)

    def test_register_prompt_has_extraction_rules_only(self):
        p = self._prompt("register")
        self.assertIn("event_date", p)
        self.assertIn("MET", p)
        self.assertNotIn("SEGÚN LA HORA", p)

    def test_ask_prompt_has_no_extraction_rules(self):
        p = self._prompt("ask")
        self.assertNotIn("event_date", p)
        self.assertNotIn("extracted_foods", p)
        self.assertIn("SEGÚN LA HORA", p)

    def test_unused_fields_are_not_requested(self):
        for mode in ("register", "ask"):
            p = self._prompt(mode)
            self.assertNotIn("daily_analysis", p)
            self.assertNotIn("name_en", p)

    def test_dynamic_context_goes_last_and_is_compact(self):
        p = self._prompt("register")
        self.assertGreater(p.index("CONTEXTO ACTUAL"), p.index("REGLAS PARA event_date"))
        self.assertIn("Yogur griego 250g 320kcal (breakfast)", p)
        self.assertNotIn("{'name'", p)

    def test_ask_prompt_includes_targets_and_macros(self):
        p = self._prompt("ask")
        self.assertIn(f"Proteína {self.profile.protein_target_g} g", p)
        self.assertIn("proteína 38 g", p)


@patch("apps.ai.service.Groq")
class ModelSettingsTests(TestCase):
    def setUp(self):
        self.profile = make_user().profile

    def _process(self, mode):
        from django.utils import timezone
        from apps.ai.service import AIService
        ai = AIService()
        return ai.process_user_message("almorcé salmón", self.profile, _PROFILE_CONTEXT, timezone.now(), mode)

    def test_gpt_oss_uses_low_reasoning_and_mode_temperature(self, mock_groq):
        create = mock_groq.return_value.chat.completions.create
        create.return_value = _groq_response(json.dumps(_FOOD_AI_RESPONSE))
        self._process("register")
        kwargs = create.call_args.kwargs
        self.assertEqual(kwargs["extra_body"], {"reasoning_effort": "low"})
        self.assertEqual(kwargs["temperature"], 0.3)
        self._process("ask")
        self.assertEqual(create.call_args.kwargs["temperature"], 0.7)

    def test_qwen_fallback_uses_none_reasoning(self, mock_groq):
        create = mock_groq.return_value.chat.completions.create
        create.side_effect = [_rate_limit_error(), _groq_response(json.dumps(_ASK_AI_RESPONSE))]
        self._process("ask")
        second = create.call_args_list[1].kwargs
        self.assertEqual(second["model"], "qwen/qwen3.8-27b")
        self.assertEqual(second["extra_body"], {"reasoning_effort": "none"})

    def test_server_fills_daily_analysis(self, mock_groq):
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(
            json.dumps({"message": "Listo.", "message_type": "food_log",
                        "extracted_foods": _FOOD_AI_RESPONSE["extracted_foods"], "extracted_exercises": []}))
        result = self._process("register")
        self.assertEqual(result["daily_analysis"], {"status": "on_track", "short_message": "",
                                                    "recommendations": [], "next_meal_suggestion": ""})
        self.assertEqual(len(result["extracted_foods"]), 1)

    def test_ask_mode_minimal_answer_gets_full_shape(self, mock_groq):
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(
            json.dumps({"message": "Te faltan 52 g de proteína.", "message_type": "analysis"}))
        result = self._process("ask")
        self.assertEqual(result["extracted_foods"], [])
        self.assertEqual(result["extracted_exercises"], [])
        self.assertIn("daily_analysis", result)

    def test_ask_mode_never_returns_foods(self, mock_groq):
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(
            json.dumps(_FOOD_AI_RESPONSE))
        self.assertEqual(self._process("ask")["extracted_foods"], [])


class AskModeEndToEndShapeTests(TestCase):
    """Con la respuesta mínima del modo preguntar, la API devuelve el mismo formato de siempre."""

    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    @patch("apps.ai.service.Groq")
    def test_shape_unchanged(self, mock_groq):
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(
            json.dumps({"message": "Te faltan 52 g de proteína.", "message_type": "analysis"}))
        data = self.client.post("/api/v1/chat/message/",
                                {"message": "¿Cuánta proteína me falta?", "mode": "ask"}, format="json").json()
        self.assertEqual(set(data), {"user_message", "assistant_message", "daily_update",
                                     "foods_logged", "exercises_logged"})
        ext = data["assistant_message"]["extracted_data"]
        self.assertEqual(set(ext), {"extracted_foods", "extracted_exercises", "daily_analysis"})
        self.assertEqual(ext["daily_analysis"]["status"], "on_track")


class PromptUserTimeTests(TestCase):
    """La instrucción muestra la hora y la fecha del usuario, no la UTC del servidor."""

    def setUp(self):
        from apps.ai.service import AIService
        self.ai = AIService.__new__(AIService)
        self.profile = make_user().profile  # timezone por defecto: America/Bogota

    def _prompt_at_utc(self, *args):
        from datetime import datetime, timezone as dt_tz
        return self.ai._build_system_prompt(
            self.profile, _PROFILE_CONTEXT, datetime(*args, tzinfo=dt_tz.utc), "register")

    def test_utc_is_converted_to_bogota(self):
        p = self._prompt_at_utc(2026, 12, 18, 18, 5)  # 13:05 en Bogotá
        self.assertIn("2026-12-18 13:05 (hora de almuerzo)", p)

    def test_date_does_not_jump_to_next_day_at_night(self):
        p = self._prompt_at_utc(2026, 12, 19, 1, 30)  # 20:30 del 18 en Bogotá
        self.assertIn("2026-12-18 20:30 (hora de cena)", p)

    def test_profile_timezone_is_respected(self):
        self.profile.timezone = "Europe/Madrid"
        p = self._prompt_at_utc(2026, 12, 18, 12, 0)
        self.assertIn("2026-12-18 13:00", p)

    def test_invalid_timezone_falls_back_to_bogota(self):
        self.profile.timezone = "No/Existe"
        p = self._prompt_at_utc(2026, 12, 18, 18, 5)
        self.assertIn("2026-12-18 13:05", p)


class EnergyConsistencyTests(TestCase):
    """El servidor avisa en el log cuando las calorías de un alimento no cuadran con sus macros."""

    def _check(self, **food):
        from apps.ai.service import _check_energy_consistency
        _check_energy_consistency([{"name": "x", "quantity_grams": 150, **food}])

    def test_mismatch_is_logged(self):
        # El caso real: salmón con las calorías del salmón y los macros del pollo.
        with self.assertLogs("apps.ai.service", level="WARNING") as logs:
            self._check(calories_estimated=309, protein_g=46.5, carbs_g=0, fat_g=5.4)
        self.assertIn("ai_energy_mismatch", logs.output[0])
        self.assertIn('"diff_pct": 32', logs.output[0])

    def test_consistent_food_is_not_logged(self):
        with self.assertNoLogs("apps.ai.service", level="WARNING"):
            self._check(calories_estimated=310, protein_g=30, carbs_g=0, fat_g=18)

    def test_small_values_are_ignored(self):
        with self.assertNoLogs("apps.ai.service", level="WARNING"):
            self._check(calories_estimated=2, protein_g=0.3, carbs_g=0, fat_g=0)

    def test_does_not_change_the_food(self):
        from apps.ai.service import _check_energy_consistency
        foods = [{"name": "x", "calories_estimated": 309, "protein_g": 46.5, "carbs_g": 0, "fat_g": 5.4}]
        with self.assertLogs("apps.ai.service", level="WARNING"):
            _check_energy_consistency(foods)
        self.assertEqual(foods[0]["calories_estimated"], 309)


class Per100gScalingTests(TestCase):
    """La IA da valores por 100 g; el servidor los multiplica por la porción."""

    def _apply(self, **food):
        from apps.ai.service import _apply_per_100g
        item = {"name": "x", **food}
        _apply_per_100g([item])
        return item

    def test_chicken_150g_is_scaled(self):
        # El caso real: la IA dejaba P 31 (valor por 100 g) para 150 g.
        f = self._apply(quantity_grams=150, calories_per_100g=165, protein_per_100g=31,
                        carbs_per_100g=0, fat_per_100g=3.6)
        self.assertEqual((f["calories_estimated"], f["protein_g"], f["carbs_g"], f["fat_g"]),
                         (247.5, 46.5, 0.0, 5.4))

    def test_per_100g_overrides_ai_totals(self):
        f = self._apply(quantity_grams=150, calories_per_100g=165, protein_per_100g=31, carbs_per_100g=0,
                        fat_per_100g=3.6, calories_estimated=250, protein_g=31, fat_g=3.5)
        self.assertEqual(f["protein_g"], 46.5)

    def test_numeric_strings_are_accepted(self):
        f = self._apply(quantity_grams="200", calories_per_100g="130", protein_per_100g="2.7",
                        carbs_per_100g="28", fat_per_100g="0.3")
        self.assertEqual(f["calories_estimated"], 260.0)

    def test_scan_style_totals_without_per_100g_are_kept(self):
        # Formato del escaneo: totales por porción, sin valores por 100 g.
        f = self._apply(quantity_grams=150, calories_estimated=310, protein_g=30, carbs_g=0, fat_g=18)
        self.assertEqual((f["calories_estimated"], f["protein_g"], f["fat_g"]), (310, 30, 18))


def _chat_normalize(foods, user_message="almorcé"):
    """El camino real del chat en Registrar: _normalize_result con el mensaje del usuario."""
    from apps.ai.service import _normalize_result
    return _normalize_result({"message": "Listo.", "message_type": "food_log", "extracted_foods": foods},
                             "register", user_message)


def _food(**kw):
    return {"name": "x", "meal_type": "lunch", "confidence": "medium", "event_date": None, **kw}


class InvalidPer100gTests(TestCase):
    """Fase 8.4b: en el chat la IA no manda totales; un alimento sin números se aparta, nunca queda en None."""

    def test_impossible_kcal_is_rejected_and_logged_once(self):
        with self.assertLogs("apps.ai.service", level="WARNING") as logs:
            r = _chat_normalize([_food(quantity_grams=100, calories_per_100g=1500, protein_per_100g=10,
                                       carbs_per_100g=10, fat_per_100g=10)])
        self.assertEqual(r["extracted_foods"], [])
        self.assertEqual(r["rejected_foods"][0]["rejected_reason"], "kcal")
        self.assertEqual(sum("ai_impossible_per_100g" in line for line in logs.output), 1)  # G9

    def test_macros_over_the_margin_are_rejected(self):
        with self.assertLogs("apps.ai.service", level="WARNING"):
            r = _chat_normalize([_food(quantity_grams=100, calories_per_100g=400, protein_per_100g=60,
                                       carbs_per_100g=50, fat_per_100g=5)])
        self.assertEqual(r["rejected_foods"][0]["rejected_reason"], "macros")

    def test_incomplete_per_100g_is_rejected(self):
        r = _chat_normalize([_food(quantity_grams=150, calories_per_100g=165, protein_per_100g=31)])
        self.assertEqual(r["rejected_foods"][0]["rejected_reason"], "missing")

    def test_missing_grams_is_rejected(self):
        r = _chat_normalize([_food(calories_per_100g=165, protein_per_100g=31, carbs_per_100g=0,
                                   fat_per_100g=3.6)])
        self.assertEqual(r["rejected_foods"][0]["rejected_reason"], "missing")

    def test_valid_foods_stay_and_rejected_list_is_always_there(self):
        r = _chat_normalize([_food(quantity_grams=150, calories_per_100g=165, protein_per_100g=31,
                                   carbs_per_100g=0, fat_per_100g=3.6)])
        self.assertEqual(len(r["extracted_foods"]), 1)
        self.assertEqual(r["rejected_foods"], [])

    def test_scan_path_does_not_split(self):
        # El escaneo no pasa user_message: sigue como antes.
        from apps.ai.service import _normalize_result
        r = _normalize_result({"extracted_foods": [_food(quantity_grams=40)]}, "register")
        self.assertEqual(len(r["extracted_foods"]), 1)
        self.assertNotIn("rejected_foods", r)


class RoundingMarginTests(TestCase):
    """D2: el exceso por redondeo se acepta tal cual según la porción, con confianza baja."""

    def _one(self, grams, p, c, f, kcal=400):
        return _chat_normalize([_food(quantity_grams=grams, calories_per_100g=kcal, protein_per_100g=p,
                                      carbs_per_100g=c, fat_per_100g=f)])

    def test_real_shake_101g_over_30g_is_accepted_unchanged_with_low_confidence(self):
        # Mensaje 571 de producción (2026-12-21): P 66 / C 30 / F 5 en 30 g.
        r = self._one(30, 66, 30, 5)
        food = r["extracted_foods"][0]
        self.assertEqual((food["calories_estimated"], food["protein_g"], food["carbs_g"], food["fat_g"]),
                         (120.0, 19.8, 9.0, 1.5))
        self.assertEqual(food["confidence"], "low")

    def test_real_unknown_food_103g_over_300g_is_rejected(self):
        # Mensaje 565 de producción: los números del usuario divididos por un peso inventado.
        with self.assertLogs("apps.ai.service", level="WARNING"):
            r = self._one(300, 46.7, 46.7, 10, kcal=464)
        self.assertEqual(r["rejected_foods"][0]["rejected_reason"], "macros")

    def test_small_portion_has_a_wider_margin_up_to_15(self):
        self.assertEqual(len(self._one(10, 60, 30, 14)["extracted_foods"]), 1)  # 104 ≤ 115
        with self.assertLogs("apps.ai.service", level="WARNING"):
            self.assertEqual(self._one(10, 60, 40, 16)["extracted_foods"], [])  # 116 > 115

    def test_at_or_under_100_keeps_its_confidence(self):
        self.assertEqual(self._one(30, 80, 10, 5)["extracted_foods"][0]["confidence"], "medium")


class UserStatedValuesTests(TestCase):
    """D1: si el usuario dice los números, se registran tal cual cuando aparecen en su mensaje."""

    MSG_565 = "Comí algo que tiene 140 gramos de proteína, 30 de grasa y 140 de carbohidratos. Registrarlo como comida."

    def _user(self, msg, **totals):
        return _chat_normalize([_food(name="comida", quantity_grams=0, values_source="user", **totals)], msg)

    def test_real_message_565_is_saved_as_given(self):
        r = self._user(self.MSG_565, protein_g=140, fat_g=30, carbs_g=140)
        f = r["extracted_foods"][0]
        self.assertEqual((f["calories_estimated"], f["protein_g"], f["carbs_g"], f["fat_g"]), (1390, 140, 140, 30))
        self.assertEqual(f["values_source"], "user")
        self.assertNotIn("calories_per_100g", f)

    def test_spoken_self_correction_563(self):
        msg = ("Acabo de comer algo que tiene 140 gramos de proteína y también tiene 140 gramos de grasa y "
               "30 gramos de perdón 30 gramos de grasa y 140 gramos de carbohidratos.")
        self.assertEqual(self._user(msg, protein_g=140, fat_g=30, carbs_g=140)["extracted_foods"][0]["fat_g"], 30)

    def test_number_not_in_message_falls_back_and_is_rejected_without_per_100g(self):
        with self.assertLogs("apps.ai.service", level="WARNING") as logs:
            r = self._user("comí algo con mucha proteína", protein_g=140, fat_g=30, carbs_g=140)
        self.assertEqual(r["extracted_foods"], [])
        self.assertEqual(r["rejected_foods"][0]["values_source"], "estimate")
        self.assertNotIn("protein_g", r["rejected_foods"][0])
        self.assertIn("user_values_not_in_message", logs.output[0])

    def test_number_not_in_message_uses_per_100g_when_present(self):
        with self.assertLogs("apps.ai.service", level="WARNING"):
            r = _chat_normalize([_food(quantity_grams=150, values_source="user", protein_g=99,
                                       calories_per_100g=165, protein_per_100g=31, carbs_per_100g=0,
                                       fat_per_100g=3.6)], "comí pollo")
        self.assertEqual(r["extracted_foods"][0]["protein_g"], 46.5)

    def test_decimal_comma_and_thousands_dot(self):
        f = self._user("una barra de 1.390 calorías con 30,5 g de proteína", calories_estimated=1390,
                       protein_g=30.5)["extracted_foods"][0]
        self.assertEqual((f["calories_estimated"], f["protein_g"], f["fat_g"]), (1390, 30.5, 0))

    def test_only_calories_leaves_macros_at_zero(self):
        f = self._user("una barra de 200 calorías", calories_estimated=200)["extracted_foods"][0]
        self.assertEqual((f["calories_estimated"], f["protein_g"], f["carbs_g"], f["fat_g"]), (200, 0, 0, 0))

    def test_unmentioned_zero_macro_is_fine(self):
        f = self._user("140 de proteína y 30 de carbohidratos", protein_g=140, carbs_g=30, fat_g=0)
        self.assertEqual(f["extracted_foods"][0]["calories_estimated"], 680)

    def test_user_calories_win_over_4_4_9_and_mismatch_is_logged(self):
        with self.assertLogs("apps.ai.service", level="WARNING") as logs:
            f = self._user("500 calorías, 10 de proteína", calories_estimated=500, protein_g=10)
        self.assertEqual(f["extracted_foods"][0]["calories_estimated"], 500)
        self.assertIn("user_energy_mismatch", logs.output[0])


@patch("apps.ai.service.Groq")
class Per100gEndToEndTests(TestCase):
    """Con valores por 100 g, el MealLog, la tarjeta del chat y los totales usan la porción calculada."""

    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    def test_register_saves_scaled_totals(self, mock_groq):
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(json.dumps({
            "message": "Registrado.", "message_type": "food_log", "extracted_exercises": [],
            "extracted_foods": [{
                "name": "pechuga de pollo a la plancha", "quantity_grams": 150,
                "quantity_description": "1 porción", "meal_type": "dinner",
                "calories_per_100g": 165, "protein_per_100g": 31, "carbs_per_100g": 0, "fat_per_100g": 3.6,
                "confidence": "high", "event_date": None,
            }],
        }))
        data = self.client.post("/api/v1/chat/message/",
                                {"message": "Cené 150 g de pechuga", "mode": "register"}, format="json").json()
        meal = MealLog.objects.get(user=self.user)
        self.assertEqual((meal.calories, meal.protein_g, meal.fat_g), (247.5, 46.5, 5.4))
        card = data["assistant_message"]["extracted_data"]["extracted_foods"][0]
        self.assertEqual((card["calories_estimated"], card["protein_g"]), (247.5, 46.5))
        self.assertEqual(data["daily_update"]["protein_g"], 46.5)
        self.assertEqual(set(data), {"user_message", "assistant_message", "daily_update",
                                     "foods_logged", "exercises_logged"})

    @patch("apps.chat.views.USDAService")
    def test_scan_is_not_rescaled(self, mock_usda, mock_groq):
        # La etiqueta da valores por porción: el escaneo no manda valores por 100 g y no se recalcula.
        mock_usda.return_value.enrich_food.side_effect = lambda food, **kw: food
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(json.dumps({
            "message": "Avena: 150 kcal por porción.", "message_type": "food_log", "extracted_exercises": [],
            "extracted_foods": [{"name": "Avena", "quantity_grams": 40, "meal_type": "breakfast",
                                 "calories_estimated": 150, "protein_g": 5, "carbs_g": 27, "fat_g": 3,
                                 "confidence": "high", "event_date": None}],
        }))
        resp = self.client.post("/api/v1/chat/scan/", {"image": _make_jpeg_file()}, format="multipart")
        self.assertEqual(resp.status_code, 200)
        meal = MealLog.objects.get(user=self.user)
        self.assertEqual((meal.calories, meal.protein_g), (150, 5))


# ── Paso 8.3: historial de la conversación de hoy ───────────────────────────

def _assert_every_food_has_numbers(test, data, user):
    """La regla que se rompió el 2026-12-21: toda comida de la respuesta y de la base tiene sus 4 números."""
    cards = data["assistant_message"]["extracted_data"]["extracted_foods"] + data["foods_logged"]
    for food in cards:
        for k in ("calories_estimated", "protein_g", "carbs_g", "fat_g"):
            test.assertIsInstance(food.get(k), (int, float), f"{food.get('name')}: falta {k}")
    for meal in MealLog.objects.filter(user=user):
        for v in (meal.calories, meal.protein_g, meal.carbs_g, meal.fat_g):
            test.assertIsNotNone(v)


@patch("apps.ai.service.Groq")
class InvalidFoodsViewTests(TestCase):
    """Fase 8.4b por la vista completa, con la respuesta de Groq simulada en el formato real."""

    IMPOSSIBLE = {"name": "polvo raro", "quantity_grams": 100, "meal_type": "lunch", "calories_per_100g": 400,
                  "protein_per_100g": 60, "carbs_per_100g": 50, "fat_per_100g": 5}
    RICE = {"name": "arroz blanco cocido", "quantity_grams": 180, "meal_type": "lunch", "calories_per_100g": 130,
            "protein_per_100g": 2.4, "carbs_per_100g": 28, "fat_per_100g": 0.2}

    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    def _send(self, mock_groq, foods, message="almorcé", ai_message="Listo, registré tu almuerzo."):
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(json.dumps({
            "message": ai_message, "message_type": "food_log", "extracted_exercises": [], "extracted_foods": foods}))
        with patch("apps.ai.service.logger"):  # los avisos del log se prueban en las pruebas unitarias
            return self.client.post("/api/v1/chat/message/", {"message": message, "mode": "register"},
                                    format="json").json()

    def _today_log(self, **kw):
        from datetime import datetime
        from zoneinfo import ZoneInfo
        from apps.chat.models import ChatSession
        today = datetime.now(ZoneInfo("America/Bogota")).date()
        session, _ = ChatSession.objects.get_or_create(user=self.user, date=today)
        return MealLog.objects.create(user=self.user, session=session, **kw)

    def test_regression_production_message_571(self, mock_groq):
        # Antes de 8.4b: MealLog en 0 / 0 / 0 / 0 y la tarjeta sin calorías (NaN en la app).
        data = self._send(mock_groq, [{"name": "batido de proteína", "meal_type": "lunch", "confidence": "medium",
                                       "event_date": None, "fat_per_100g": 5, "carbs_per_100g": 30,
                                       "quantity_grams": 30, "protein_per_100g": 66, "calories_per_100g": 400,
                                       "quantity_description": "una porción"}],
                          "También me acabo de comer otro batido de proteína.")
        meal = MealLog.objects.get(user=self.user)
        self.assertEqual((meal.calories, meal.protein_g, meal.nutrition_confidence), (120, 19.8, "low"))
        _assert_every_food_has_numbers(self, data, self.user)

    def test_production_message_565_user_numbers(self, mock_groq):
        data = self._send(mock_groq, [{"name": "comida", "meal_type": "lunch", "quantity_grams": 0,
                                       "values_source": "user", "protein_g": 140, "fat_g": 30, "carbs_g": 140}],
                          UserStatedValuesTests.MSG_565)
        meal = MealLog.objects.get(user=self.user)
        self.assertEqual((meal.calories, meal.protein_g, meal.quantity_grams), (1390, 140, 0))
        _assert_every_food_has_numbers(self, data, self.user)

    def test_invalid_food_is_not_saved_and_the_rest_is(self, mock_groq):
        data = self._send(mock_groq, [self.IMPOSSIBLE, self.RICE])
        self.assertEqual(list(MealLog.objects.filter(user=self.user).values_list("name", flat=True)),
                         ["arroz blanco cocido"])
        self.assertEqual([f["name"] for f in data["foods_logged"]], ["arroz blanco cocido"])
        self.assertEqual(data["assistant_message"]["content"],
                         "Listo, registré tu almuerzo. No registré polvo raro porque sus valores no cuadran: "
                         "tendría más nutrientes que peso. ¿Me dices los datos de la etiqueta (por porción)?")
        rejected = data["user_message"]["extracted_data"]["rejected_foods"]
        self.assertEqual((rejected[0]["name"], rejected[0]["rejected_reason"]), ("polvo raro", "macros"))
        _assert_every_food_has_numbers(self, data, self.user)

    def test_only_invalid_food_replaces_the_ai_confirmation(self, mock_groq):
        data = self._send(mock_groq, [self.IMPOSSIBLE], ai_message="Listo, registré tu polvo.")
        self.assertEqual(MealLog.objects.count(), 0)
        self.assertEqual(data["foods_logged"], [])
        self.assertTrue(data["assistant_message"]["content"].startswith("No registré polvo raro"))
        self.assertNotIn("Listo", data["assistant_message"]["content"])
        self.assertEqual(data["assistant_message"]["message_type"], "text")
        self.assertEqual(data["daily_update"]["calories_consumed"], 0)

    def test_missing_values_note(self, mock_groq):
        data = self._send(mock_groq, [{"name": "sopa", "meal_type": "lunch", "quantity_grams": 300}])
        self.assertIn("No registré sopa porque me faltaron datos", data["assistant_message"]["content"])

    def test_same_food_today_reuses_its_values(self, mock_groq):
        log = self._today_log(name="batido de proteína", quantity_grams=30, calories=120, protein_g=24,
                              carbs_g=3, fat_g=1.5)
        data = self._send(mock_groq, [{**self.IMPOSSIBLE, "name": "Batido de Proteina", "quantity_grams": 60}])
        new = MealLog.objects.filter(user=self.user).exclude(id=log.id).get()
        self.assertEqual((new.calories, new.protein_g, new.carbs_g, new.fat_g), (240, 48, 6, 3))
        self.assertIn("usé los mismos valores que registraste hoy", data["assistant_message"]["content"])
        self.assertEqual(data["foods_logged"][0]["reused_from"], log.id)
        _assert_every_food_has_numbers(self, data, self.user)

    def test_reuse_ignores_logs_at_zero_and_from_other_days(self, mock_groq):
        from datetime import timedelta
        from django.utils import timezone
        self._today_log(name="polvo raro", quantity_grams=30, calories=0)
        self._today_log(name="polvo raro", quantity_grams=30, calories=120, protein_g=24,
                        occurred_at=timezone.now() - timedelta(days=2))
        data = self._send(mock_groq, [self.IMPOSSIBLE])
        self.assertEqual(data["foods_logged"], [])
        self.assertEqual(MealLog.objects.filter(user=self.user).count(), 2)


class PromptServerContractTests(TestCase):
    """El prompt de Registrar y el servidor deben hablar el mismo formato (lo que falló en ac5adf7)."""

    def test_prompt_fields_produce_portion_values(self):
        from apps.ai.service import AIService, _PER_100G_FIELDS
        prompt = AIService._register_tpl.template
        for src, _ in _PER_100G_FIELDS:
            self.assertIn(f'"{src}"', prompt)
        self.assertIn('"values_source": "user"', prompt)
        # Exactamente los campos que pide el prompt, sin totales: el servidor debe calcularlos.
        r = _chat_normalize([_food(quantity_grams=200, **{src: 10 for src, _ in _PER_100G_FIELDS})])
        food = r["extracted_foods"][0]
        self.assertEqual([food[dst] for _, dst in _PER_100G_FIELDS], [20.0, 20.0, 20.0, 20.0])

    def test_fixture_matches_real_normalization(self):
        import copy
        from apps.ai.service import _normalize_result
        self.assertEqual(_normalize_result(copy.deepcopy(_FOOD_AI_RESPONSE), "register", "desayuné avena"),
                         _FOOD_AI_RESULT)


class HistoryInViewTests(TestCase):
    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    def _today_session(self):
        from datetime import datetime
        from zoneinfo import ZoneInfo
        from apps.chat.models import ChatSession
        session, _ = ChatSession.objects.get_or_create(
            user=self.user, date=datetime.now(ZoneInfo("America/Bogota")).date())
        return session

    @patch("apps.chat.views.AIService")
    def test_history_reaches_ai_without_current_message(self, mock_ai):
        from apps.chat.models import ChatMessage
        session = self._today_session()
        ChatMessage.objects.create(session=session, role="user", content="Almorcé salmón")
        ChatMessage.objects.create(session=session, role="assistant", content="Registrado, Ana",
                                   extracted_data={"extracted_foods": [{"name": "salmón", "quantity_grams": 150}]})
        mock_ai.return_value.process_user_message.return_value = _ASK_AI_RESPONSE
        self.client.post("/api/v1/chat/message/", {"message": "¿eso es mucha proteína?", "mode": "ask"},
                         format="json")
        history = mock_ai.return_value.process_user_message.call_args.kwargs["history"]
        self.assertEqual([h["content"] for h in history], ["Almorcé salmón", "Registrado, Ana"])

    @patch("apps.chat.views.AIService")
    def test_history_is_capped_to_last_10(self, mock_ai):
        from apps.chat.models import ChatMessage
        from apps.chat.views import HISTORY_MESSAGES
        session = self._today_session()
        for i in range(15):
            ChatMessage.objects.create(session=session, role="user", content=f"m{i}")
        mock_ai.return_value.process_user_message.return_value = _ASK_AI_RESPONSE
        self.client.post("/api/v1/chat/message/", {"message": "hola", "mode": "ask"}, format="json")
        history = mock_ai.return_value.process_user_message.call_args.kwargs["history"]
        self.assertEqual(len(history), HISTORY_MESSAGES)
        self.assertEqual(history[-1]["content"], "m14")
        self.assertEqual(history[0]["content"], "m5")

    @patch("apps.chat.views.AIService")
    def test_failed_reply_is_flagged(self, mock_ai):
        mock_ai.return_value.process_user_message.return_value = _ASK_AI_RESPONSE
        mock_ai.return_value.last_usage = {"status": "rate_limited", "model": "openai/gpt-oss-120b"}
        data = self.client.post("/api/v1/chat/message/", {"message": "hola", "mode": "ask"},
                                format="json").json()
        self.assertTrue(data["assistant_message"]["extracted_data"]["ai_error"])

    @patch("apps.chat.views.AIService")
    def test_ok_reply_is_not_flagged(self, mock_ai):
        mock_ai.return_value.process_user_message.return_value = _ASK_AI_RESPONSE
        mock_ai.return_value.last_usage = {"status": "ok"}
        data = self.client.post("/api/v1/chat/message/", {"message": "hola", "mode": "ask"},
                                format="json").json()
        self.assertNotIn("ai_error", data["assistant_message"]["extracted_data"])


class FormatHistoryTests(TestCase):
    def _fmt(self, history):
        from apps.ai.service import _format_history
        return _format_history(history)

    def test_empty(self):
        self.assertEqual(self._fmt([]), "(todavía no hay mensajes hoy)")

    def test_assistant_gets_internal_summary(self):
        text = self._fmt([
            {"role": "user", "content": "Almorcé salmón con quinoa", "extracted_data": {
                "extracted_foods": [{"name": "salmón", "quantity_grams": 150}]}},
            {"role": "assistant", "content": "Registrado, Ana 😊", "extracted_data": {
                "extracted_foods": [{"name": "salmón a la plancha", "quantity_grams": 150},
                                    {"name": "quinoa", "quantity_grams": 100}],
                "extracted_exercises": [{"name": "correr", "duration_minutes": 30}]}},
        ])
        self.assertEqual(text, "- Usuario: Almorcé salmón con quinoa\n"
                               "- Asistente: Registrado, Ana [registró: salmón a la plancha 150g, quinoa 100g, correr 30min]")

    def test_errors_are_excluded(self):
        text = self._fmt([
            {"role": "user", "content": "hola", "extracted_data": {}},
            {"role": "assistant", "content": "Algo raro", "extracted_data": {"ai_error": True}},
            {"role": "assistant", "content": "He alcanzado mi límite de consultas por hoy.", "extracted_data": {}},
            {"role": "assistant", "content": "Ocurrió un error al procesar tu mensaje. Intenta de nuevo.",
             "extracted_data": {}},
        ])
        self.assertEqual(text, "- Usuario: hola")

    def test_scan_has_no_image(self):
        text = self._fmt([{"role": "user", "content": "",
                           "extracted_data": {"image_data": "data:image/jpeg;base64,AAAA"}}])
        self.assertEqual(text, "- Usuario: [escaneó una etiqueta]")
        self.assertNotIn("base64", text)

    def test_long_messages_are_truncated(self):
        text = self._fmt([{"role": "user", "content": "a" * 1000, "extracted_data": {}}])
        self.assertLessEqual(len(text), len("- Usuario: ") + 300)
        self.assertTrue(text.endswith("…"))


class HistoryPromptTests(TestCase):
    def setUp(self):
        from apps.ai.service import AIService
        self.ai = AIService.__new__(AIService)
        self.profile = make_user().profile

    def test_history_goes_last_in_both_prompts(self):
        from django.utils import timezone
        history = [{"role": "user", "content": "Almorcé salmón", "extracted_data": {}}]
        for mode in ("register", "ask"):
            p = self.ai._build_system_prompt(self.profile, _PROFILE_CONTEXT, timezone.now(), mode, history)
            self.assertTrue(p.rstrip().endswith("- Usuario: Almorcé salmón"))
            self.assertIn("CONVERSACIÓN DE HOY", p)

    def test_register_prompt_forbids_re_extracting(self):
        from django.utils import timezone
        p = self.ai._build_system_prompt(self.profile, _PROFILE_CONTEXT, timezone.now(), "register")
        self.assertIn("Nunca vuelvas a registrar algo de mensajes anteriores", p)


@patch("apps.ai.service.Groq")
class InternalNoteNeverShownTests(TestCase):
    def test_bracket_summary_is_stripped_from_reply(self, mock_groq):
        from django.utils import timezone
        from apps.ai.service import AIService
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(json.dumps({
            "message": "Registrado, Ana 😊 [registró: café 240g]", "message_type": "food_log",
            "extracted_foods": [], "extracted_exercises": []}))
        result = AIService().process_user_message("y un café", make_user().profile, _PROFILE_CONTEXT,
                                                  timezone.now(), "register", history=[])
        self.assertEqual(result["message"], "Registrado, Ana")  # sin el emoji (Fase E)


# ── Paso 8.4: corregir y borrar registros de hoy desde el chat ──────────────

def _register_reply(**extra):
    return json.dumps({"message": "Listo.", "message_type": "food_log",
                       "extracted_foods": [], "extracted_exercises": [], **extra})


@patch("apps.ai.service.Groq")
class CorrectionsTests(TestCase):
    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    def _send(self, mock_groq, reply, message="no, eran 200 g", mode="register"):
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(reply)
        return self.client.post("/api/v1/chat/message/", {"message": message, "mode": mode}, format="json")

    def _salmon(self, mock_groq):
        self._send(mock_groq, _register_reply(extracted_foods=[{
            "name": "salmón a la plancha", "quantity_grams": 150, "meal_type": "lunch",
            "calories_per_100g": 206, "protein_per_100g": 20, "carbs_per_100g": 0, "fat_per_100g": 12,
            "confidence": "high", "event_date": None}]), message="Almorcé 150 g de salmón")
        return MealLog.objects.get(user=self.user)

    def test_grams_only_update_rescales_existing_values(self, mock_groq):
        meal = self._salmon(mock_groq)
        data = self._send(mock_groq, _register_reply(
            message="Listo, corregí el salmón a 200 g.",
            updated_foods=[{"id": meal.id, "quantity_grams": 200}])).json()
        meal.refresh_from_db()
        self.assertEqual(MealLog.objects.filter(user=self.user).count(), 1)  # no se duplica
        self.assertEqual((meal.quantity_grams, meal.calories, meal.protein_g, meal.fat_g), (200, 412.0, 40.0, 24.0))
        ext = data["assistant_message"]["extracted_data"]
        self.assertEqual(ext["extracted_foods"][0]["calories_estimated"], 412.0)
        self.assertTrue(ext["extracted_foods"][0]["corrected"])
        self.assertEqual(ext["updated"], ["salmón a la plancha 200g"])
        self.assertEqual(data["daily_update"]["calories_consumed"], 412.0)
        self.assertEqual(set(data), {"user_message", "assistant_message", "daily_update",
                                     "foods_logged", "exercises_logged"})

    def test_changed_food_uses_new_per_100g(self, mock_groq):
        meal = self._salmon(mock_groq)
        self._send(mock_groq, _register_reply(updated_foods=[{
            "id": meal.id, "name": "trucha a la plancha", "calories_per_100g": 150,
            "protein_per_100g": 21, "carbs_per_100g": 0, "fat_per_100g": 6.6}]), message="era trucha")
        meal.refresh_from_db()
        self.assertEqual((meal.name, meal.calories, meal.protein_g), ("trucha a la plancha", 225.0, 31.5))

    def test_delete_food(self, mock_groq):
        meal = self._salmon(mock_groq)
        data = self._send(mock_groq, _register_reply(deleted_foods=[{"id": meal.id}]),
                          message="olvida el salmón").json()
        self.assertFalse(MealLog.objects.filter(id=meal.id).exists())
        self.assertEqual(data["assistant_message"]["extracted_data"]["deleted"], ["salmón a la plancha"])
        self.assertEqual(data["assistant_message"]["extracted_data"]["extracted_foods"], [])
        self.assertEqual(data["daily_update"]["calories_consumed"], 0)

    def test_exercise_update_recomputes_calories_and_delete(self, mock_groq):
        self._send(mock_groq, json.dumps({"message": "Listo.", "message_type": "exercise_log", "extracted_foods": [],
                                          "extracted_exercises": [{"name": "correr", "exercise_type": "cardio",
                                                                   "duration_minutes": 30, "intensity": "moderate",
                                                                   "calories_burned_estimated": 0}]}),
                   message="corrí 30 minutos")
        ex = ExerciseLog.objects.get(user=self.user)
        self._send(mock_groq, _register_reply(updated_exercises=[{"id": ex.id, "duration_minutes": 45}]),
                   message="fueron 45")
        ex.refresh_from_db()
        from apps.chat.views import calculate_calories_burned
        self.assertEqual(ex.duration_minutes, 45)
        self.assertEqual(ex.calories_burned, calculate_calories_burned("cardio", "moderate", 45, self.user.profile.weight_kg))
        self._send(mock_groq, _register_reply(deleted_exercises=[{"id": ex.id}]), message="borra la carrera")
        self.assertFalse(ExerciseLog.objects.filter(id=ex.id).exists())

    def test_other_users_log_is_ignored(self, mock_groq):
        other = make_user(email="otra@example.com")
        from apps.chat.models import ChatSession
        from django.utils import timezone as dj_tz
        s = ChatSession.objects.create(user=other, date=dj_tz.localdate())
        theirs = MealLog.objects.create(user=other, session=s, name="ajeno", quantity_grams=100, calories=100)
        with self.assertLogs("apps.chat.corrections", level="WARNING"):
            data = self._send(mock_groq, _register_reply(deleted_foods=[{"id": theirs.id}])).json()
        self.assertTrue(MealLog.objects.filter(id=theirs.id).exists())
        self.assertEqual(data["assistant_message"]["content"], "No encontré ese registro para modificarlo.")

    def test_log_from_another_day_is_ignored(self, mock_groq):
        meal = self._salmon(mock_groq)
        from datetime import timedelta
        MealLog.objects.filter(id=meal.id).update(occurred_at=meal.occurred_at - timedelta(days=2))
        with self.assertLogs("apps.chat.corrections", level="WARNING"):
            self._send(mock_groq, _register_reply(updated_foods=[{"id": meal.id, "quantity_grams": 500}]))
        meal.refresh_from_db()
        self.assertEqual(meal.quantity_grams, 150)

    def test_partial_failure_adds_note(self, mock_groq):
        meal = self._salmon(mock_groq)
        with self.assertLogs("apps.chat.corrections", level="WARNING"):
            data = self._send(mock_groq, _register_reply(
                message="Listo, corregí el salmón.",
                updated_foods=[{"id": meal.id, "quantity_grams": 200}], deleted_foods=[{"id": 999999}])).json()
        self.assertEqual(data["assistant_message"]["content"],
                         "Listo, corregí el salmón. (No encontré uno de los registros para modificarlo.)")

    def test_ask_mode_never_modifies(self, mock_groq):
        meal = self._salmon(mock_groq)
        self._send(mock_groq, json.dumps({"message": "Usa el modo Registrar.", "message_type": "text",
                                          "deleted_foods": [{"id": meal.id}]}), message="borra el salmón", mode="ask")
        self.assertTrue(MealLog.objects.filter(id=meal.id).exists())

    def test_context_shows_ids(self, mock_groq):
        meal = self._salmon(mock_groq)
        self._send(mock_groq, _register_reply(), message="y un café")
        system_prompt = mock_groq.return_value.chat.completions.create.call_args.kwargs["messages"][0]["content"]
        self.assertIn(f"#{meal.id} salmón a la plancha 150g 309kcal (lunch)", system_prompt)

    def test_history_summarizes_changes(self, mock_groq):
        meal = self._salmon(mock_groq)
        self._send(mock_groq, _register_reply(updated_foods=[{"id": meal.id, "quantity_grams": 200}]))
        self._send(mock_groq, _register_reply(), message="¿cuánto llevo?")
        system_prompt = mock_groq.return_value.chat.completions.create.call_args.kwargs["messages"][0]["content"]
        self.assertIn("[corrigió: salmón a la plancha 200g]", system_prompt)
        self.assertNotIn("[registró: salmón a la plancha 200g]", system_prompt)


@patch("apps.ai.service.Groq")
class AlreadyLoggedTests(TestCase):
    """Si la IA no duplica algo ya registrado hoy, el servidor le avisa al usuario."""

    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)
        from apps.chat.models import ChatSession
        from django.utils import timezone as dj_tz
        s = ChatSession.objects.create(user=self.user, date=dj_tz.localdate())
        self.meal = MealLog.objects.create(user=self.user, session=s, name="salmón a la plancha",
                                           quantity_grams=150, calories=309, protein_g=30, fat_g=18)

    def _send(self, mock_groq, reply):
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(reply)
        return self.client.post("/api/v1/chat/message/", {"message": "almorcé salmón y un café",
                                                          "mode": "register"}, format="json").json()

    def test_note_is_added_and_nothing_duplicated(self, mock_groq):
        data = self._send(mock_groq, _register_reply(
            message="Listo, registré el café.", already_logged=[{"id": self.meal.id}],
            extracted_foods=[{"name": "café americano", "quantity_grams": 240, "calories_per_100g": 2,
                              "protein_per_100g": 0.1, "carbs_per_100g": 0, "fat_per_100g": 0}]))
        self.assertEqual(MealLog.objects.filter(user=self.user, name="salmón a la plancha").count(), 1)
        self.assertEqual(MealLog.objects.filter(user=self.user).count(), 2)
        self.assertEqual(data["assistant_message"]["content"],
                         'Listo, registré el café. Salmón a la plancha ya estaba registrado hoy, así que no lo '
                         'dupliqué. Si fue otra porción, dime "otro salmón a la plancha".')

    def test_unknown_id_in_already_logged_adds_nothing(self, mock_groq):
        data = self._send(mock_groq, _register_reply(message="Listo.", already_logged=[{"id": 999999}]))
        self.assertEqual(data["assistant_message"]["content"], "Listo.")


# ── Fase 8.5: el usuario nunca ve la respuesta cruda de la IA ──
# Producción, jul–oct 2026: 7 respuestas cortadas por el límite de tokens se mostraron como JSON crudo (p. ej. el
# mensaje 108 terminaba en `"event_date": null` sin cerrar). Así se veía una respuesta cortada:
_CUT_RESPONSE = json.dumps(_FOOD_AI_RESPONSE, indent=2)[:300]


def _assert_no_raw_json(test, message):
    for token in ("{", "}", '"extracted_foods"', '"message_type"', '"quantity_grams"', "```"):
        test.assertNotIn(token, message)


@patch("apps.ai.service.Groq")
class UnreadableAIResponseTests(TestCase):
    def setUp(self):
        self.profile = make_user().profile

    def _process(self, mock_groq, content, finish_reason="stop", mode="register"):
        from django.utils import timezone
        from apps.ai.service import AIService
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(
            content, finish_reason=finish_reason)
        ai = AIService()
        with patch("apps.ai.service.logger") as log:
            result = ai.process_user_message("desayuné avena", self.profile, {}, timezone.now(), mode)
        return ai, result, log

    def test_cut_response_asks_to_split_the_message(self, mock_groq):
        ai, result, log = self._process(mock_groq, _CUT_RESPONSE, finish_reason="length")
        self.assertEqual(ai.last_usage["status"], "truncated")
        self.assertEqual(result["message"],
                         "Tu mensaje tenía muchas cosas y no alcancé a procesarlo todo. ¿Me lo mandas en dos partes?")
        self.assertEqual((result["extracted_foods"], result["message_type"]), ([], "text"))
        _assert_no_raw_json(self, result["message"])
        # El texto crudo queda solo en el registro interno.
        self.assertIn("ai_unreadable_response", log.warning.call_args[0][0])
        self.assertIn('"truncated"', log.warning.call_args[0][1])

    def test_cut_response_without_finish_reason_is_still_hidden(self, mock_groq):
        ai, result, _ = self._process(mock_groq, _CUT_RESPONSE, finish_reason=None)
        self.assertEqual(ai.last_usage["status"], "invalid_json")
        self.assertEqual(result["message"], "No pude procesar tu mensaje. ¿Me lo repites?")
        _assert_no_raw_json(self, result["message"])

    def test_text_around_json_is_recovered(self, mock_groq):
        content = "Aquí tienes el registro:\n" + json.dumps(_FOOD_AI_RESPONSE) + "\n¡Buen provecho!"
        ai, result, log = self._process(mock_groq, content)
        self.assertEqual(ai.last_usage["status"], "ok")
        self.assertEqual(result["extracted_foods"][0]["calories_estimated"], 448.0)
        self.assertIn("ai_json_recovered", log.info.call_args[0][0])

    def test_markdown_fences_still_work(self, mock_groq):
        ai, result, _ = self._process(mock_groq, "```json\n" + json.dumps(_FOOD_AI_RESPONSE) + "\n```")
        self.assertEqual(ai.last_usage["status"], "ok")
        self.assertEqual(result["extracted_foods"][0]["calories_estimated"], 448.0)

    def test_json_that_is_not_an_object_is_hidden(self, mock_groq):
        for content in ('["avena"]', '"Listo, registré tu avena"', "42"):
            ai, result, _ = self._process(mock_groq, content)
            self.assertEqual(ai.last_usage["status"], "invalid_json")
            self.assertEqual(result["message"], "No pude procesar tu mensaje. ¿Me lo repites?")

    def test_empty_content_does_not_crash(self, mock_groq):
        # gpt-oss puede gastar todo el límite razonando y devolver el contenido vacío.
        for content in (None, ""):
            ai, result, _ = self._process(mock_groq, content, finish_reason="length")
            self.assertEqual(ai.last_usage["status"], "truncated")
            _assert_no_raw_json(self, result["message"])

    def test_ask_mode_is_covered_too(self, mock_groq):
        ai, result, _ = self._process(mock_groq, '{"message": "Te faltan 40 g de prote', finish_reason="length",
                                      mode="ask")
        self.assertEqual(ai.last_usage["status"], "truncated")
        _assert_no_raw_json(self, result["message"])

    def test_scan_cut_response_is_hidden(self, mock_groq):
        from io import BytesIO
        from PIL import Image
        from django.utils import timezone
        from apps.ai.service import AIService
        buf = BytesIO()
        Image.new("RGB", (10, 10)).save(buf, format="JPEG")
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(
            '{"message": "Etiqueta de avena", "extracted_foods": [{"name": "av', finish_reason="length")
        ai = AIService()
        with patch("apps.ai.service.logger"):
            result = ai.process_image(buf.getvalue(), timezone.now())
        self.assertEqual(ai.last_usage["status"], "truncated")
        self.assertEqual(result["message"], "No alcancé a leer toda la etiqueta. Intenta de nuevo.")
        self.assertEqual(result["extracted_foods"], [])


@patch("apps.ai.service.Groq")
class UnreadableAIResponseViewTests(TestCase):
    """Por la vista completa: lo que el usuario ve en el chat y lo que queda guardado."""

    def test_cut_response_is_never_shown_or_saved(self, mock_groq):
        from apps.ai.models import AIUsage
        from apps.chat.models import ChatMessage
        user = make_user()
        client, _, _ = authed_client(user)
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(
            _CUT_RESPONSE, finish_reason="length")
        with patch("apps.ai.service.logger"):
            data = client.post("/api/v1/chat/message/", {"message": "desayuné avena", "mode": "register"},
                               format="json").json()
        shown = data["assistant_message"]["content"]
        _assert_no_raw_json(self, shown)
        self.assertIn("dos partes", shown)
        self.assertEqual(data["foods_logged"], [])
        self.assertFalse(MealLog.objects.filter(user=user).exists())
        _assert_no_raw_json(self, ChatMessage.objects.filter(role="assistant").latest("id").content)
        self.assertEqual(AIUsage.objects.get(user=user, kind="register").status, "truncated")


# ── Fase 8.6: la respuesta original de la IA y los avisos del servidor quedan en nuestra base ──
@patch("apps.ai.service.Groq")
class ObservabilityTests(TestCase):
    """ChatMessage.ai_raw / ai_events: lo que faltó al investigar el NaN (2026-12-21), cuando los logs de Vercel
    ya no existían (el plan gratuito los guarda 1 hora)."""

    IMPOSSIBLE = InvalidFoodsViewTests.IMPOSSIBLE

    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    def _send(self, mock_groq, content, message="almorcé", mode="register", finish_reason="stop"):
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(
            content, finish_reason=finish_reason)
        with patch("apps.ai.service.logger"), patch("apps.chat.corrections.logger"):
            data = self.client.post("/api/v1/chat/message/", {"message": message, "mode": mode},
                                    format="json").json()
        from apps.chat.models import ChatMessage
        return data, ChatMessage.objects.filter(role="assistant").latest("id")

    @staticmethod
    def _reply(foods, **extra):
        return json.dumps({"message": "Listo.", "message_type": "food_log", "extracted_exercises": [],
                           "extracted_foods": foods, **extra})

    def test_raw_reply_is_saved_as_it_arrived(self, mock_groq):
        content = json.dumps(_FOOD_AI_RESPONSE)
        _, saved = self._send(mock_groq, content)
        self.assertEqual(saved.ai_raw, content)
        self.assertEqual(saved.ai_events, [])

    def test_server_warnings_are_saved_with_the_message(self, mock_groq):
        # El caso del NaN: valores por 100 g imposibles. Antes este aviso solo iba al log de Vercel.
        _, saved = self._send(mock_groq, self._reply([self.IMPOSSIBLE]))
        self.assertEqual([e["code"] for e in saved.ai_events], ["ai_impossible_per_100g"])
        event = saved.ai_events[0]
        self.assertEqual((event["level"], event["food"], event["grams"]), ("warning", "polvo raro", 100))
        self.assertEqual(event["protein_per_100g"], 60)

    def test_several_warnings_in_one_message(self, mock_groq):
        mismatch = {"name": "pechuga de pollo", "quantity_grams": 150, "meal_type": "lunch",
                    "calories_per_100g": 167, "protein_per_100g": 20, "carbs_per_100g": 0, "fat_per_100g": 2}
        _, saved = self._send(mock_groq, self._reply([self.IMPOSSIBLE, mismatch]))
        self.assertEqual(sorted(e["code"] for e in saved.ai_events), ["ai_energy_mismatch", "ai_impossible_per_100g"])

    def test_cut_reply_keeps_the_full_raw_text(self, mock_groq):
        _, saved = self._send(mock_groq, _CUT_RESPONSE, finish_reason="length")
        self.assertEqual(saved.ai_raw, _CUT_RESPONSE)
        self.assertEqual(saved.ai_events[0]["code"], "ai_unreadable_response")
        self.assertEqual(saved.ai_events[0]["status"], "truncated")
        _assert_no_raw_json(self, saved.content)

    def test_correction_of_missing_log_is_saved(self, mock_groq):
        _, saved = self._send(mock_groq, self._reply([], deleted_foods=[{"id": 99999}]), message="borra el café")
        self.assertEqual(saved.ai_events[0]["code"], "chat_change_not_found")
        self.assertEqual(saved.ai_events[0]["id"], 99999)

    def test_ask_mode_saves_raw_too(self, mock_groq):
        content = json.dumps(_ASK_AI_RESPONSE)
        _, saved = self._send(mock_groq, content, message="¿cómo voy?", mode="ask")
        self.assertEqual(saved.ai_raw, content)

    def test_groq_error_saves_no_raw(self, mock_groq):
        mock_groq.return_value.chat.completions.create.side_effect = RuntimeError("caído")
        self.client.post("/api/v1/chat/message/", {"message": "almorcé", "mode": "register"}, format="json")
        from apps.chat.models import ChatMessage
        self.assertEqual(ChatMessage.objects.filter(role="assistant").latest("id").ai_raw, "")

    def test_events_do_not_leak_between_messages(self, mock_groq):
        self._send(mock_groq, self._reply([self.IMPOSSIBLE]))
        _, second = self._send(mock_groq, json.dumps(_FOOD_AI_RESPONSE))
        self.assertEqual(second.ai_events, [])

    def test_clients_never_receive_raw_or_events(self, mock_groq):
        data, _ = self._send(mock_groq, self._reply([self.IMPOSSIBLE]))
        for msg in (data["assistant_message"], data["user_message"]):
            self.assertNotIn("ai_raw", msg)
            self.assertNotIn("ai_events", msg)
        today = self.client.get("/api/v1/chat/sessions/today/").json()
        for msg in today["messages"]:
            self.assertNotIn("ai_raw", msg)
            self.assertNotIn("ai_events", msg)
        session_id = today["id"]
        for msg in self.client.get(f"/api/v1/chat/sessions/{session_id}/messages/").json():
            self.assertNotIn("ai_raw", msg)

    def test_deleting_the_account_deletes_them(self, mock_groq):
        from apps.chat.models import ChatMessage
        self._send(mock_groq, self._reply([self.IMPOSSIBLE]))
        self.user.delete()
        self.assertFalse(ChatMessage.objects.exists())

    def test_record_outside_a_message_only_logs(self, mock_groq):
        from unittest.mock import MagicMock
        from apps.ai.events import record
        log = MagicMock()
        record(log, "warning", "ai_energy_mismatch", {"food": "pollo"})
        log.warning.assert_called_once_with("ai_energy_mismatch %s", '{"food": "pollo"}')

    @patch("apps.chat.views.USDAService")
    def test_scan_saves_raw_and_events(self, mock_usda, mock_groq):
        mock_usda.return_value.enrich_food.side_effect = lambda food, **kw: food
        content = '{"message": "Etiqueta de av'
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(content, finish_reason="length")
        with patch("apps.ai.service.logger"):
            self.client.post("/api/v1/chat/scan/", {"image": _make_jpeg_file()}, format="multipart")
        from apps.chat.models import ChatMessage
        saved = ChatMessage.objects.filter(role="assistant").latest("id")
        self.assertEqual(saved.ai_raw, content)
        self.assertEqual(saved.ai_events[0]["code"], "ai_unreadable_response")


@patch("apps.ai.service.Groq")
class ObservabilityAdminTests(TestCase):
    """El panel de administración muestra los mensajes con avisos y deja filtrarlos (F4)."""

    def setUp(self):
        from django.contrib.auth.models import User
        self.admin = User.objects.create_superuser("admin", "admin@example.com", "x")
        self.user = make_user()
        self.api, _, _ = authed_client(self.user)

    def _message(self, mock_groq, foods):
        from apps.chat.models import ChatMessage
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(
            ObservabilityTests._reply(foods))
        with patch("apps.ai.service.logger"):
            self.api.post("/api/v1/chat/message/", {"message": "almorcé", "mode": "register"}, format="json")
        return ChatMessage.objects.filter(role="assistant").latest("id")

    def test_filter_by_warning(self, mock_groq):
        bad = self._message(mock_groq, [ObservabilityTests.IMPOSSIBLE])
        good = self._message(mock_groq, [InvalidFoodsViewTests.RICE])
        self.client.force_login(self.admin)
        url = "/admin/chat/chatmessage/"
        for query, expected in (("aviso=ai_impossible_per_100g", {bad.id}), ("aviso=any", {bad.id}),
                                ("aviso=ai_energy_mismatch", set())):
            resp = self.client.get(f"{url}?{query}")
            self.assertEqual(resp.status_code, 200)
            ids = {obj.id for obj in resp.context["cl"].result_list}
            self.assertEqual(ids, expected, query)
        self.assertIn(good.id, {o.id for o in self.client.get(url).context["cl"].result_list})

    def test_detail_page_shows_raw_and_events(self, mock_groq):
        bad = self._message(mock_groq, [ObservabilityTests.IMPOSSIBLE])
        self.client.force_login(self.admin)
        resp = self.client.get(f"/admin/chat/chatmessage/{bad.id}/change/")
        self.assertEqual(resp.status_code, 200)
        page = resp.content.decode()
        self.assertIn("ai_impossible_per_100g", page)
        self.assertIn("polvo raro", page)
        self.assertIn("Respuesta de la IA tal cual llegó", page)
