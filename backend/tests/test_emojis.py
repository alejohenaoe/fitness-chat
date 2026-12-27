"""Fase E: la app no muestra emojis. Los prompts los prohíben y el servidor quita los que se cuelen."""
import json
from pathlib import Path
from unittest.mock import patch

from django.test import TestCase

from apps.ai.service import _format_history, _normalize_result, _strip_emojis
from apps.chat.models import ChatMessage
from apps.nutrition.models import MealLog
from .helpers import authed_client, make_user
from .test_chat import _FOOD_AI_RESPONSE, _groq_response, _make_jpeg_file

_PROMPTS = Path(__file__).resolve().parent.parent / "apps" / "ai" / "prompts"


class StripEmojisTests(TestCase):
    def test_removes_emojis_and_fixes_spaces(self):
        cases = {
            "Listo, Alejandro, registré tu café ☕.": "Listo, Alejandro, registré tu café.",
            "¡Buen trabajo! 💪🏽": "¡Buen trabajo!",
            "Corrí 5 km 🏃‍♂️ hoy.": "Corrí 5 km hoy.",
            "¡Meta cumplida! 🎉 Sigue así 😊": "¡Meta cumplida! Sigue así",
            "❤️ Gracias": "Gracias",
            "Vamos 🇨🇴 Colombia": "Vamos Colombia",
            "Línea uno 😊\nLínea dos": "Línea uno\nLínea dos",
            "Registré el pan 🍞 y el queso 🧀.": "Registré el pan y el queso.",
            "Listo ✅ ⭐ ⏰": "Listo",
        }
        for text, expected in cases.items():
            self.assertEqual(_strip_emojis(text)[0], expected, text)

    def test_reports_what_it_removed(self):
        self.assertEqual(_strip_emojis("Bien 👍 y 😊")[1], "👍😊")

    def test_keeps_spanish_text_and_symbols(self):
        text = "Año: ñandú, ¿qué tal? ¡Sí! 30 °C, 1.547 kcal → ✓ (½ taza) «pan» — 20 % de 100 g"
        self.assertEqual(_strip_emojis(text), (text, ""))

    def test_text_without_emojis_is_untouched(self):
        # Ni siquiera los espacios: sin emojis no se toca nada.
        text = "Registré  tu desayuno ."
        self.assertEqual(_strip_emojis(text), (text, ""))


class NormalizeResultTests(TestCase):
    def test_message_loses_its_emojis(self):
        with patch("apps.ai.service.logger"):
            result = _normalize_result({"message": "¡Listo! Registré tu avena 😊"}, "register")
        self.assertEqual(result["message"], "¡Listo! Registré tu avena")

    def test_only_emojis_becomes_a_neutral_text(self):
        with patch("apps.ai.service.logger"):
            self.assertEqual(_normalize_result({"message": "👍"}, "ask")["message"], "Listo.")

    def test_warning_is_logged(self):
        with patch("apps.ai.service.logger") as log:
            _normalize_result({"message": "Bien 💪"}, "register")
        log.info.assert_called_once()
        self.assertIn("ai_emoji_removed", log.info.call_args[0][0])

    def test_no_warning_without_emojis(self):
        with patch("apps.ai.service.logger") as log:
            _normalize_result({"message": "Registré tu avena."}, "register")
        log.info.assert_not_called()


class HistoryTests(TestCase):
    def test_previous_replies_reach_the_ai_without_emojis(self):
        history = [
            {"role": "user", "content": "almorcé salmón", "extracted_data": {}},
            {"role": "assistant", "content": "Registré tu salmón 🐟 😊", "extracted_data": {}},
        ]
        text = _format_history(history)
        self.assertIn("Registré tu salmón", text)
        self.assertNotIn("🐟", text)
        self.assertNotIn("😊", text)


class PromptTests(TestCase):
    def test_prompts_forbid_emojis(self):
        for name in ("register_prompt.md", "ask_prompt.md"):
            text = (_PROMPTS / name).read_text(encoding="utf-8")
            self.assertIn("No uses emojis ni emoticonos.", text, name)
            self.assertNotIn("máximo 1 emoji", text, name)
            self.assertNotIn("1-2 emojis", text, name)


@patch("apps.ai.service.Groq")
class EmojiViewTests(TestCase):
    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    def _send(self, mock_groq, reply, mode="register"):
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(json.dumps(reply, ensure_ascii=False))
        with patch("apps.ai.service.logger"):
            data = self.client.post("/api/v1/chat/message/", {"message": "Desayuné avena", "mode": mode},
                                    format="json").json()
        return data, ChatMessage.objects.filter(role="assistant").latest("id")

    def test_register_reply_is_saved_and_returned_without_emojis(self, mock_groq):
        reply = {**_FOOD_AI_RESPONSE, "message": "¡Listo! Registré tu desayuno 🥣💪"}
        data, saved = self._send(mock_groq, reply)
        self.assertEqual(data["assistant_message"]["content"], "¡Listo! Registré tu desayuno")
        self.assertEqual(saved.content, "¡Listo! Registré tu desayuno")
        # La comida se registra igual.
        self.assertEqual(MealLog.objects.filter(user=self.user).count(), 1)
        # La respuesta original queda tal cual en el admin, y el aviso dice qué se quitó.
        self.assertIn("🥣", saved.ai_raw)
        self.assertEqual(saved.ai_events, [{"code": "ai_emoji_removed", "level": "info", "emojis": "🥣💪",
                                            "mode": "register"}])

    def test_ask_reply_without_emojis(self, mock_groq):
        reply = {"message": "Te faltan 52 g de proteína 💪", "message_type": "analysis"}
        data, saved = self._send(mock_groq, reply, mode="ask")
        self.assertEqual(saved.content, "Te faltan 52 g de proteína")

    def test_scan_reply_without_emojis(self, mock_groq):
        reply = {"message": "Avena: 150 kcal por porción 🌾", "message_type": "food_log", "extracted_exercises": [],
                 "extracted_foods": [{"name": "Avena", "quantity_grams": 40, "meal_type": "breakfast",
                                      "calories_estimated": 150, "protein_g": 5, "carbs_g": 27, "fat_g": 3}]}
        mock_groq.return_value.chat.completions.create.return_value = _groq_response(json.dumps(reply))
        with patch("apps.ai.service.logger"), patch("apps.chat.views.USDAService") as usda:
            usda.return_value.enrich_food.side_effect = lambda food, **kw: food
            data = self.client.post("/api/v1/chat/scan/", {"image": _make_jpeg_file()}, format="multipart").json()
        self.assertEqual(data["assistant_message"]["content"], "Avena: 150 kcal por porción")

    def test_reply_without_emojis_has_no_warning(self, mock_groq):
        _, saved = self._send(mock_groq, _FOOD_AI_RESPONSE)
        self.assertEqual(saved.ai_events, [])
