"""Topes diarios de uso de la IA por usuario (apps/ai/limits.py)."""
from datetime import datetime, timedelta
from unittest.mock import patch
from zoneinfo import ZoneInfo

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.utils import timezone

from apps.ai.limits import CHAT_LIMIT_MESSAGE, MESSAGE_TOO_LONG, VOICE_LIMIT_MESSAGE
from apps.ai.models import AIUsage
from apps.ai.service import _format_history
from apps.chat.models import ChatMessage
from apps.nutrition.models import MealLog
from .helpers import authed_client, make_user
from .test_chat import _ASK_AI_RESPONSE, _FOOD_AI_RESULT, _make_jpeg_file

_BOGOTA = ZoneInfo("America/Bogota")


def _use(user, kind="register", n=1, status="ok", at=None):
    rows = [AIUsage.objects.create(user=user, kind=kind, status=status) for _ in range(n)]
    if at is not None:
        AIUsage.objects.filter(pk__in=[r.pk for r in rows]).update(created_at=at)


def _audio():
    return SimpleUploadedFile("nota.m4a", b"fake audio bytes", content_type="audio/mp4")


@override_settings(AI_DAILY_CHAT_LIMIT=20, AI_DAILY_VOICE_LIMIT=10, AI_LIMIT_EXEMPT_USER_IDS=[],
                   CHAT_MESSAGE_MAX_CHARS=1000)
class ChatLimitTests(TestCase):
    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    def _send(self, message="Desayuné un bowl de avena con frutas", mode="register"):
        return self.client.post("/api/v1/chat/message/", {"message": message, "mode": mode}, format="json")

    @patch("apps.chat.views.AIService")
    def test_below_limit_calls_the_ai(self, mock_ai):
        mock_ai.return_value.process_user_message.return_value = _FOOD_AI_RESULT
        _use(self.user, n=19)
        resp = self._send()
        self.assertEqual(resp.status_code, 200)
        mock_ai.return_value.process_user_message.assert_called_once()
        self.assertEqual(MealLog.objects.filter(user=self.user).count(), 1)

    @patch("apps.chat.views.AIService")
    def test_at_limit_replies_without_the_ai(self, mock_ai):
        _use(self.user, n=20)
        resp = self._send()
        self.assertEqual(resp.status_code, 200)
        mock_ai.return_value.process_user_message.assert_not_called()
        data = resp.json()
        self.assertEqual(data["assistant_message"]["content"], CHAT_LIMIT_MESSAGE)
        self.assertEqual(data["assistant_message"]["role"], "assistant")
        self.assertEqual(data["user_message"]["content"], "Desayuné un bowl de avena con frutas")
        # La misma forma de siempre: las apps instaladas lo muestran sin cambios.
        for field in ("daily_update", "foods_logged", "exercises_logged"):
            self.assertIn(field, data)
        self.assertEqual(data["foods_logged"], [])
        self.assertEqual(MealLog.objects.filter(user=self.user).count(), 0)
        # Ambos mensajes quedan en el chat; la respuesta se marca para quedar fuera del historial.
        reply = ChatMessage.objects.get(role="assistant")
        self.assertTrue(reply.extracted_data.get("ai_error"))
        self.assertEqual(ChatMessage.objects.filter(role="user").count(), 1)

    @patch("apps.chat.views.AIService")
    def test_ask_mode_is_capped_too(self, mock_ai):
        _use(self.user, kind="ask", n=20)
        resp = self._send("¿Cuánta proteína necesito?", mode="ask")
        self.assertEqual(resp.json()["assistant_message"]["content"], CHAT_LIMIT_MESSAGE)
        mock_ai.return_value.process_user_message.assert_not_called()

    @patch("apps.chat.views.AIService")
    def test_register_ask_and_scan_share_the_limit(self, mock_ai):
        _use(self.user, kind="register", n=8)
        _use(self.user, kind="ask", n=6)
        _use(self.user, kind="scan", n=6)
        self.assertEqual(self._send().json()["assistant_message"]["content"], CHAT_LIMIT_MESSAGE)

    @patch("apps.chat.views.AIService")
    def test_failed_calls_do_not_count(self, mock_ai):
        mock_ai.return_value.process_user_message.return_value = _ASK_AI_RESPONSE
        _use(self.user, n=19)
        _use(self.user, n=5, status="rate_limited")
        _use(self.user, n=5, status="error")
        self._send()
        mock_ai.return_value.process_user_message.assert_called_once()

    @patch("apps.chat.views.AIService")
    def test_unreadable_replies_count(self, mock_ai):
        # invalid_json y truncated sí gastaron la llamada a Groq.
        _use(self.user, n=10, status="invalid_json")
        _use(self.user, n=10, status="truncated")
        self.assertEqual(self._send().json()["assistant_message"]["content"], CHAT_LIMIT_MESSAGE)

    @patch("apps.chat.views.AIService")
    def test_voice_notes_do_not_count_for_the_chat(self, mock_ai):
        mock_ai.return_value.process_user_message.return_value = _FOOD_AI_RESULT
        _use(self.user, kind="transcribe", n=30)
        self._send()
        mock_ai.return_value.process_user_message.assert_called_once()

    @patch("apps.chat.views.AIService")
    def test_other_users_usage_does_not_count(self, mock_ai):
        mock_ai.return_value.process_user_message.return_value = _FOOD_AI_RESULT
        _use(make_user(email="otra@example.com"), n=25)
        self._send()
        mock_ai.return_value.process_user_message.assert_called_once()

    @patch("apps.chat.views.AIService")
    def test_resets_at_midnight_of_the_user_timezone(self, mock_ai):
        mock_ai.return_value.process_user_message.return_value = _FOOD_AI_RESULT
        today = timezone.now().astimezone(_BOGOTA).date()
        # 23:30 de ayer en Bogotá ya es hoy en UTC: no debe contar.
        late_yesterday = datetime.combine(today - timedelta(days=1), datetime.min.time(), tzinfo=_BOGOTA) \
            + timedelta(hours=23, minutes=30)
        _use(self.user, n=20, at=late_yesterday)
        self._send()
        mock_ai.return_value.process_user_message.assert_called_once()

    @patch("apps.chat.views.AIService")
    def test_exempt_user_has_no_limit(self, mock_ai):
        mock_ai.return_value.process_user_message.return_value = _FOOD_AI_RESULT
        _use(self.user, n=50)
        with self.settings(AI_LIMIT_EXEMPT_USER_IDS=[self.user.pk]):
            self._send()
        mock_ai.return_value.process_user_message.assert_called_once()

    @patch("apps.chat.views.AIService")
    def test_zero_turns_the_limit_off(self, mock_ai):
        mock_ai.return_value.process_user_message.return_value = _FOOD_AI_RESULT
        _use(self.user, n=50)
        with self.settings(AI_DAILY_CHAT_LIMIT=0):
            self._send()
        mock_ai.return_value.process_user_message.assert_called_once()

    @patch("apps.chat.views.AIService")
    def test_limit_reply_is_left_out_of_the_ai_history(self, mock_ai):
        _use(self.user, n=20)
        self._send()
        history = list(ChatMessage.objects.order_by("created_at").values("role", "content", "extracted_data"))
        text = _format_history(history)
        self.assertNotIn(CHAT_LIMIT_MESSAGE, text)

    def test_limit_messages_have_no_emojis(self):
        for text in (CHAT_LIMIT_MESSAGE, VOICE_LIMIT_MESSAGE, MESSAGE_TOO_LONG):
            self.assertTrue(all(ord(ch) < 0x2190 for ch in text), text)


@override_settings(AI_DAILY_CHAT_LIMIT=20, AI_LIMIT_EXEMPT_USER_IDS=[], CHAT_MESSAGE_MAX_CHARS=1000)
class MessageLengthTests(TestCase):
    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    def _send(self, message):
        return self.client.post("/api/v1/chat/message/", {"message": message, "mode": "register"}, format="json")

    @patch("apps.chat.views.AIService")
    def test_too_long_replies_without_the_ai(self, mock_ai):
        resp = self._send("a" * 1001)
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["assistant_message"]["content"], MESSAGE_TOO_LONG)
        mock_ai.return_value.process_user_message.assert_not_called()
        self.assertEqual(AIUsage.objects.count(), 0)

    @patch("apps.chat.views.AIService")
    def test_max_length_still_goes_to_the_ai(self, mock_ai):
        mock_ai.return_value.process_user_message.return_value = _FOOD_AI_RESULT
        self._send("a" * 1000)
        mock_ai.return_value.process_user_message.assert_called_once()

    @patch("apps.chat.views.AIService")
    def test_length_is_checked_after_trimming_spaces(self, mock_ai):
        mock_ai.return_value.process_user_message.return_value = _FOOD_AI_RESULT
        self._send("   " + "a" * 1000 + "   ")
        mock_ai.return_value.process_user_message.assert_called_once()


@override_settings(AI_DAILY_CHAT_LIMIT=20, AI_LIMIT_EXEMPT_USER_IDS=[])
class ScanLimitTests(TestCase):
    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    @patch("apps.chat.views.USDAService")
    @patch("apps.chat.views.AIService")
    def test_scan_at_limit_replies_without_the_ai(self, mock_ai, mock_usda):
        _use(self.user, kind="register", n=20)
        resp = self.client.post("/api/v1/chat/scan/", {"image": _make_jpeg_file()}, format="multipart")
        self.assertEqual(resp.status_code, 200)
        mock_ai.return_value.process_image.assert_not_called()
        data = resp.json()
        self.assertEqual(data["assistant_message"]["content"], CHAT_LIMIT_MESSAGE)
        # La foto sigue en el chat, como en un escaneo normal.
        self.assertTrue(data["user_message"]["extracted_data"]["image_data"].startswith("data:image/jpeg;base64,"))
        self.assertEqual(MealLog.objects.count(), 0)


@override_settings(AI_DAILY_VOICE_LIMIT=10, AI_LIMIT_EXEMPT_USER_IDS=[])
class VoiceLimitTests(TestCase):
    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    def _post(self):
        return self.client.post("/api/v1/chat/transcribe/", {"audio": _audio()}, format="multipart")

    @patch("apps.chat.views.AIService")
    def test_below_limit_transcribes(self, mock_ai):
        mock_ai.return_value.transcribe_audio.return_value = "Almorcé salmón con quinoa"
        _use(self.user, kind="transcribe", n=9)
        self.assertEqual(self._post().status_code, 200)

    @patch("apps.chat.views.AIService")
    def test_at_limit_returns_429_without_calling_whisper(self, mock_ai):
        mock_ai.return_value.transcribe_audio.return_value = "Almorcé salmón con quinoa"
        _use(self.user, kind="transcribe", n=10)
        resp = self._post()
        # 429: las apps ya muestran su aviso de límite de notas de voz.
        self.assertEqual(resp.status_code, 429)
        self.assertEqual(resp.json()["error"], VOICE_LIMIT_MESSAGE)
        mock_ai.return_value.transcribe_audio.assert_not_called()
        self.assertEqual(AIUsage.objects.filter(kind="transcribe").count(), 10)

    @patch("apps.chat.views.AIService")
    def test_chat_messages_do_not_count_for_voice(self, mock_ai):
        mock_ai.return_value.transcribe_audio.return_value = "Almorcé salmón con quinoa"
        _use(self.user, kind="register", n=30)
        self.assertEqual(self._post().status_code, 200)


class VoiceErrorLogTests(TestCase):
    """Cuando Groq rechaza una nota de voz, el log guarda quién y por qué (nunca el audio)."""

    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    def _post(self):
        return self.client.post("/api/v1/chat/transcribe/", {"audio": _audio()}, format="multipart")

    @patch("apps.chat.views.AIService")
    def test_cloudflare_block_is_logged(self, mock_ai):
        import httpx
        from groq import PermissionDeniedError
        request = httpx.Request("POST", "https://api.groq.com/openai/v1/audio/transcriptions")
        response = httpx.Response(
            403, request=request, headers={"server": "cloudflare", "cf-ray": "abc123"},
            text="<html>\n  <title>Attention Required! | Cloudflare</title></html>",
        )
        mock_ai.return_value.transcribe_audio.side_effect = PermissionDeniedError(
            "Forbidden", response=response, body=None)
        with self.assertLogs("apps.ai.voice", level="WARNING") as logs:
            resp = self._post()
        self.assertEqual(resp.status_code, 502)
        line = logs.output[0]
        self.assertIn("voice_transcription_failed", line)
        self.assertIn('"status": 403', line)
        self.assertIn('"server": "cloudflare"', line)
        self.assertIn('"cloudflare": true', line)
        self.assertIn("Attention Required! | Cloudflare", line)
        self.assertNotIn("fake audio bytes", line)
        self.assertEqual(AIUsage.objects.get(kind="transcribe").status, "error")

    @patch("apps.chat.views.AIService")
    def test_error_without_response_is_logged(self, mock_ai):
        mock_ai.return_value.transcribe_audio.side_effect = ConnectionError("sin red")
        with self.assertLogs("apps.ai.voice", level="WARNING") as logs:
            self.assertEqual(self._post().status_code, 502)
        self.assertIn('"error": "ConnectionError"', logs.output[0])
        self.assertIn("sin red", logs.output[0])

    def test_long_bodies_are_cut(self):
        from apps.chat.views import _groq_error_detail
        from types import SimpleNamespace
        exc = Exception("x")
        exc.response = SimpleNamespace(status_code=403, headers={}, text="a" * 5000)
        self.assertEqual(len(_groq_error_detail(exc)["body"]), 300)
