import base64
import logging
import os
import unicodedata
import uuid
from io import BytesIO

from PIL import Image
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo
from django.conf import settings
from django.db.models import Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from .models import ChatSession, ChatMessage
from .serializers import ChatSessionSerializer, ChatMessageSerializer
from .date_utils import resolve_event_date
from .corrections import apply_changes
from groq import RateLimitError
from apps.ai.service import AIService, TRANSCRIPTION_MODEL
from apps.ai.events import collect, record
from apps.ai.limits import (CHAT_LIMIT_MESSAGE, MESSAGE_TOO_LONG, VOICE_LIMIT_MESSAGE,
                             chat_limit_reached, voice_limit_reached)
from apps.ai.usage import record_usage
from apps.ai.models import TrainingExample
from apps.nutrition.models import MealLog
from apps.exercise.models import ExerciseLog

# Bajo apps.ai para salir por el mismo log que el consumo de la IA (settings.LOGGING).
logger = logging.getLogger("apps.ai.voice")

MET_VALUES = {
    "cardio": {"low": 6, "moderate": 8, "high": 10, "very_high": 12},
    "strength": {"low": 3, "moderate": 5, "high": 6, "very_high": 8},
    "hiit": {"low": 8, "moderate": 10, "high": 12, "very_high": 15},
    "yoga": {"low": 2, "moderate": 3, "high": 4, "very_high": 5},
    "walking": {"low": 2.5, "moderate": 3.5, "high": 4.5, "very_high": 5},
    "cycling": {"low": 4, "moderate": 6, "high": 8, "very_high": 10},
    "swimming": {"low": 5, "moderate": 7, "high": 9, "very_high": 11},
    "sports": {"low": 4, "moderate": 6, "high": 8, "very_high": 10},
    "flexibility": {"low": 2, "moderate": 2.5, "high": 3, "very_high": 4},
    "other": {"low": 3, "moderate": 4, "high": 5, "very_high": 6},
}

# Mensajes de la conversación de hoy que se le envían a la IA (Fase 8.3).
HISTORY_MESSAGES = 10
# Registros de hoy (con su ID) que ve la IA para poder corregirlos o borrarlos (Fase 8.4).
TODAY_LOGS_IN_CONTEXT = 20
_NOT_FOUND_ONLY = "No encontré ese registro para modificarlo."
_NOT_FOUND_NOTE = " (No encontré uno de los registros para modificarlo.)"


def _already_logged_note(names) -> str:
    """Aviso del servidor cuando la IA no duplicó algo que ya estaba registrado hoy."""
    if len(names) == 1:
        name = names[0]
        return f"{name[:1].upper()}{name[1:]} ya estaba registrado hoy, así que no lo dupliqué. " \
               f"Si fue otra porción, dime \"otro {name}\"."
    listed = ", ".join(names[:-1]) + " y " + names[-1]
    return f"{listed[:1].upper()}{listed[1:]} ya estaban registrados hoy, así que no los dupliqué. " \
           "Si fue otra porción, dime \"otro\" y el alimento."


def _join_names(names) -> str:
    return names[0] if len(names) == 1 else ", ".join(names[:-1]) + " y " + names[-1]


# Aviso del servidor por cada motivo de _rejection_reason (apps/ai/service.py). Fase 8.4b, D3.
_REJECTED_NOTES = {
    "macros": "No registré {names} porque sus valores no cuadran: tendría más nutrientes que peso. "
              "¿Me dices los datos de la etiqueta (por porción)?",
    "kcal": "No registré {names} porque sus calorías no son posibles para esa cantidad. "
            "¿Me dices los datos de la etiqueta (por porción)?",
    "missing": "No registré {names} porque me faltaron datos para calcularlo. "
               "¿Me dices cuántos gramos fueron o los datos de la etiqueta?",
}


def _rejected_note(rejected) -> str:
    by_reason = {}
    for food in rejected:
        reason = food.get("rejected_reason") if food.get("rejected_reason") in _REJECTED_NOTES else "missing"
        by_reason.setdefault(reason, []).append(str(food.get("name") or "un alimento"))
    return " ".join(_REJECTED_NOTES[r].format(names=_join_names(names)) for r, names in by_reason.items())


def _food_key(name) -> str:
    """Nombre para comparar alimentos: sin mayúsculas, tildes ni espacios de más."""
    text = unicodedata.normalize("NFKD", str(name or "").casefold())
    return " ".join("".join(ch for ch in text if not unicodedata.combining(ch)).split())


def _reuse_today_values(user, today, rejected):
    """D4 (Fase 8.4b): un alimento apartado toma los valores por 100 g del mismo alimento registrado hoy.

    Solo sirven registros de hoy con calorías y gramos (nunca uno guardado en 0). Devuelve
    (recuperados, apartados).
    """
    if not rejected:
        return [], []
    start, end = _day_range(today)
    latest = {}
    for meal in MealLog.objects.filter(user=user, occurred_at__gte=start, occurred_at__lt=end,
                                       calories__gt=0, quantity_grams__gt=0).order_by("occurred_at"):
        latest[_food_key(meal.name)] = meal  # el más reciente gana
    reused, still = [], []
    for food in rejected:
        meal = latest.get(_food_key(food.get("name")))
        if meal is None:
            still.append(food)
            continue
        grams = food.get("quantity_grams")
        grams = grams if isinstance(grams, (int, float)) and not isinstance(grams, bool) and grams > 0 \
            else meal.quantity_grams
        scale = grams / meal.quantity_grams
        food = {k: v for k, v in food.items() if k != "rejected_reason"}
        food.update(
            quantity_grams=grams,
            calories_estimated=round(meal.calories * scale, 1),
            protein_g=round(meal.protein_g * scale, 1),
            carbs_g=round(meal.carbs_g * scale, 1),
            fat_g=round(meal.fat_g * scale, 1),
            reused_from=meal.id,
        )
        reused.append(food)
    return reused, still


def _day_range(day):
    """Inicio y fin del día en Bogotá (el mismo rango que usa el contexto de la IA)."""
    start = datetime.combine(day, time.min, tzinfo=ZoneInfo("America/Bogota"))
    return start, start + timedelta(days=1)


def _error_flag(usage) -> dict:
    """Marca las respuestas que fallaron (límite de Groq o error) para dejarlas fuera del historial."""
    if isinstance(usage, dict) and usage.get("status") in ("rate_limited", "error"):
        return {"ai_error": True}
    return {}


def _reply_without_ai(view, user, session, today, user_message, text):
    """Responde en el chat sin llamar a la IA (tope diario o mensaje muy largo).

    Va como un mensaje normal del asistente, con la misma forma de respuesta: las apps ya instaladas
    lo muestran sin cambios. La marca ai_error lo deja fuera del historial que ve la IA.
    """
    assistant_message = ChatMessage.objects.create(
        session=session, role="assistant", content=text, message_type="text",
        extracted_data={"ai_error": True},
    )
    totals = view._daily_context(user, today)
    target = user.profile.daily_calorie_target or 1
    net = totals["calories_consumed"] - totals["calories_burned"]
    return Response({
        "user_message": ChatMessageSerializer(user_message).data,
        "assistant_message": ChatMessageSerializer(assistant_message).data,
        "daily_update": {
            **totals,
            "net_calories": net,
            "calorie_target": target,
            "progress_pct": min(100, round((net / target) * 100)),
        },
        "foods_logged": [],
        "exercises_logged": [],
    })


def calculate_calories_burned(exercise_type, intensity, duration_minutes, weight_kg):
    met = MET_VALUES.get(exercise_type, MET_VALUES["other"]).get(intensity, 4)
    hours = duration_minutes / 60
    return round(met * weight_kg * hours)


class ChatSessionsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(
            ChatSessionSerializer(
                ChatSession.objects.filter(user=request.user), many=True
            ).data
        )


class ChatSessionTodayView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user_tz = getattr(request.user.profile, "timezone", "America/Bogota") or "America/Bogota"
        today = datetime.now(ZoneInfo(user_tz)).date()
        session, _ = ChatSession.objects.get_or_create(
            user=request.user, date=today
        )
        return Response(ChatSessionSerializer(session).data)


class ChatSessionByDateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, session_date):
        session = get_object_or_404(ChatSession, user=request.user, date=session_date)
        return Response(ChatSessionSerializer(session).data)


class ChatSessionMessagesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, session_id):
        session = get_object_or_404(ChatSession, id=session_id, user=request.user)
        return Response(ChatMessageSerializer(session.messages.all(), many=True).data)


def _raw(ai) -> str:
    raw = getattr(ai, "last_raw", None)
    return raw if isinstance(raw, str) else ""


class ChatMessageView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        # Los avisos del servidor de este mensaje se guardan con la respuesta de la IA (Fase 8.6).
        with collect() as events:
            self._events = events
            return self._post(request)

    def _post(self, request):
        message_content = request.data.get("message", "").strip()
        if not message_content:
            return Response({"error": "El mensaje no puede estar vacio"}, status=400)

        forced_mode = request.data.get("mode")
        if forced_mode not in ("register", "ask"):
            return Response(
                {"error": "mode es requerido: register o ask"},
                status=400,
            )

        intent_map = {
            "register": "food_log",
            "ask": "text",
        }
        intent = intent_map[forced_mode]

        user = request.user
        user_tz = getattr(user.profile, "timezone", "America/Bogota") or "America/Bogota"
        today = datetime.now(ZoneInfo(user_tz)).date()
        session, _ = ChatSession.objects.get_or_create(user=user, date=today)
        user_message = ChatMessage.objects.create(
            session=session, role="user", content=message_content
        )
        if len(message_content) > settings.CHAT_MESSAGE_MAX_CHARS:
            return _reply_without_ai(self, user, session, today, user_message, MESSAGE_TOO_LONG)
        if chat_limit_reached(user, user_tz):
            return _reply_without_ai(self, user, session, today, user_message, CHAT_LIMIT_MESSAGE)

        daily_context = self._daily_context(user, today)
        # Historial: los últimos mensajes de hoy (sin el actual), para entender "eso" o "2 más de esos".
        history = list(
            session.messages.exclude(id=user_message.id)
            .order_by("-created_at")
            .values("role", "content", "extracted_data")[:HISTORY_MESSAGES]
        )[::-1]
        now = timezone.now()
        ai = AIService()
        result = ai.process_user_message(
            message_content, user.profile, daily_context, now, forced_mode, history=history
        )
        record_usage(user, forced_mode, ai.last_usage)
        ai_text = result.get("message", "")
        reused = []
        if forced_mode == "register" and result.get("rejected_foods"):
            reused, result["rejected_foods"] = _reuse_today_values(user, today, result["rejected_foods"])
            result["extracted_foods"] = result.get("extracted_foods", []) + reused
        if forced_mode == "register" and result.get("extracted_foods"):
            for food in result["extracted_foods"]:
                event_date = resolve_event_date(food.get("event_date"), now, user_tz)
                event_session, _ = ChatSession.objects.get_or_create(user=user, date=event_date)
                occurred_at = timezone.make_aware(
                    datetime.combine(event_date, datetime.min.time()),
                    timezone=ZoneInfo(user_tz),
                ) if event_date != today else now
                MealLog.objects.create(
                    user=user,
                    session=event_session,
                    source_message=user_message,
                    name=food.get("name", "Alimento"),
                    quantity_grams=food.get("quantity_grams", 0),
                    quantity_description=food.get("quantity_description", ""),
                    meal_type=food.get("meal_type", "other"),
                    calories=food.get("calories_estimated", 0),
                    protein_g=food.get("protein_g", 0),
                    carbs_g=food.get("carbs_g", 0),
                    fat_g=food.get("fat_g", 0),
                    occurred_at=occurred_at,
                    nutrition_source="llm",
                    nutrition_confidence=food.get("confidence", "medium"),
                    usda_fdc_id=None,
                )
        saved_exercises = []
        if forced_mode == "register" and result.get("extracted_exercises"):
            for ex in result["extracted_exercises"]:
                calories_from_ai = ex.get("calories_burned_estimated", 0)
                if not calories_from_ai or calories_from_ai == 0:
                    calories_from_ai = calculate_calories_burned(
                        ex.get("exercise_type", "other"),
                        ex.get("intensity", "moderate"),
                        ex.get("duration_minutes", 0),
                        user.profile.weight_kg
                    )
                event_date = resolve_event_date(ex.get("event_date"), now, user_tz)
                event_session, _ = ChatSession.objects.get_or_create(user=user, date=event_date)
                occurred_at = timezone.make_aware(
                    datetime.combine(event_date, datetime.min.time()),
                    timezone=ZoneInfo(user_tz),
                ) if event_date != today else now
                exercise = ExerciseLog.objects.create(
                    user=user,
                    session=event_session,
                    source_message=user_message,
                    name=ex.get("name", "Ejercicio"),
                    exercise_type=ex.get("exercise_type", "other"),
                    duration_minutes=ex.get("duration_minutes", 0),
                    intensity=ex.get("intensity", "moderate"),
                    calories_burned=calories_from_ai,
                    notes=ex.get("notes", ""),
                    occurred_at=occurred_at,
                )
                saved_exercises.append(exercise)

        changes = None
        if forced_mode == "register" and any(
            result.get(k) for k in ("updated_foods", "deleted_foods", "updated_exercises", "deleted_exercises",
                                    "already_logged")
        ):
            day_start, day_end = _day_range(today)
            changes = apply_changes(user, result, day_start, day_end, user.profile.weight_kg,
                                    calculate_calories_burned)
            if changes["not_found"]:
                # No confirmar algo que no pasó.
                did_something = (changes["updated"] or changes["deleted"]
                                 or result.get("extracted_foods") or result.get("extracted_exercises"))
                result["message"] = (result.get("message", "") + _NOT_FOUND_NOTE).strip() if did_something \
                    else _NOT_FOUND_ONLY
            if changes["already_logged"]:
                result["message"] = (result.get("message", "") + " " + _already_logged_note(changes["already_logged"])).strip()

        if forced_mode == "register" and (reused or result.get("rejected_foods")):
            # El servidor avisa lo que la IA no puede saber: qué valores copió y qué no registró (Fase 8.4b).
            notes = []
            if reused:
                notes.append(f"Para {_join_names([str(f.get('name', '')) for f in reused])} usé los mismos "
                             "valores que registraste hoy.")
            if result.get("rejected_foods"):
                notes.append(_rejected_note(result["rejected_foods"]))
            message = result.get("message", "")
            did_something = (result.get("extracted_foods") or result.get("extracted_exercises")
                             or (changes and (changes["updated"] or changes["deleted"])))
            if not did_something:
                # La IA confirmó algo que no se guardó: se quita su texto y quedan los avisos del servidor.
                message = message[len(ai_text):] if ai_text and message.startswith(ai_text) else message
                result["message_type"] = "text"
            result["message"] = " ".join(p for p in (message.strip(), *notes) if p)

        confirmed_type = result.get("message_type", "text")
        user_message.message_type = confirmed_type
        user_message.extracted_data = result
        user_message.nlp_processed = True
        user_message.save()
        TrainingExample.objects.filter(
            message_text=message_content, source="predicted"
        ).update(
            intent_label=confirmed_type,
            source="confirmed",
        )
        assistant_extracted = {
            # Los corregidos se agregan aquí, después de crear los nuevos: así no se duplican.
            "extracted_foods": result.get("extracted_foods", []) + (changes["food_cards"] if changes else []),
            "extracted_exercises": result.get("extracted_exercises", []) + (changes["exercise_cards"] if changes else []),
            "daily_analysis": result.get("daily_analysis", {}),
            **_error_flag(ai.last_usage),
            **({"updated": changes["updated"]} if changes and changes["updated"] else {}),
            **({"deleted": changes["deleted"]} if changes and changes["deleted"] else {}),
        }
        assistant_message = ChatMessage.objects.create(
            session=session,
            role="assistant",
            content=result.get("message", "No pude procesar esa informacion."),
            message_type=result.get("message_type", "text"),
            extracted_data=assistant_extracted,
            ai_raw=_raw(ai),
            ai_events=list(self._events),
        )
        totals = self._daily_context(user, today)
        target = user.profile.daily_calorie_target or 1
        net = totals["calories_consumed"] - totals["calories_burned"]
        exercises_logged = [
            {
                "name": e.name,
                "duration_minutes": e.duration_minutes,
                "calories_burned": e.calories_burned,
                "exercise_type": e.exercise_type,
                "intensity": e.intensity,
                "notes": e.notes,
                "calories_burned_estimated": e.calories_burned,
            }
            for e in saved_exercises
        ]
        return Response({
            "user_message": ChatMessageSerializer(user_message).data,
            "assistant_message": ChatMessageSerializer(assistant_message).data,
            "daily_update": {
                **totals,
                "net_calories": net,
                "calorie_target": target,
                "progress_pct": min(100, round((net / target) * 100)),
            },
            "foods_logged": result.get("extracted_foods", []),
            "exercises_logged": exercises_logged,
        })

    def _daily_context(self, user, day):
        start, end = _day_range(day)
        meals = MealLog.objects.filter(user=user, occurred_at__gte=start, occurred_at__lt=end)
        exercises = ExerciseLog.objects.filter(user=user, occurred_at__gte=start, occurred_at__lt=end)
        meals_list = list(
            meals.order_by("-occurred_at").values(
                "id", "name", "meal_type", "calories", "quantity_grams"
            )[:TODAY_LOGS_IN_CONTEXT]
        )
        exercises_list = list(
            exercises.order_by("-occurred_at").values(
                "id", "name", "duration_minutes", "calories_burned", "exercise_type", "intensity"
            )[:TODAY_LOGS_IN_CONTEXT]
        )
        return {
            "calories_consumed": meals.aggregate(v=Sum("calories"))["v"] or 0,
            "calories_burned": exercises.aggregate(v=Sum("calories_burned"))["v"] or 0,
            "protein_g": meals.aggregate(v=Sum("protein_g"))["v"] or 0,
            "carbs_g": meals.aggregate(v=Sum("carbs_g"))["v"] or 0,
            "fat_g": meals.aggregate(v=Sum("fat_g"))["v"] or 0,
            "meals_logged": meals_list[::-1],
            "exercises_logged": exercises_list[::-1],
        }


# 60 s de audio pesan menos de 1 MB; el límite deja margen y queda bajo los 4,5 MB de Vercel.
MAX_AUDIO_BYTES = 4 * 1024 * 1024
AUDIO_EXTENSIONS = {"audio/webm": "webm", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/mpeg": "mp3",
                    "audio/ogg": "ogg", "audio/wav": "wav", "audio/aac": "m4a"}


def _groq_error_detail(exc) -> dict:
    """Quién rechazó la llamada y por qué (nunca el audio). Groq responde JSON; su protección, una página HTML."""
    detail = {"error": type(exc).__name__}
    response = getattr(exc, "response", None)
    if response is None:
        detail["message"] = str(exc)[:300]
        return detail
    headers = getattr(response, "headers", None) or {}
    detail.update(
        status=getattr(response, "status_code", None),
        server=headers.get("server", ""),
        cloudflare=bool(headers.get("cf-ray")),
        body=" ".join((getattr(response, "text", "") or "").split())[:300],
    )
    return detail


class ChatTranscribeView(APIView):
    """Transcribe una nota de voz. No guarda nada: el texto vuelve al campo para revisarlo antes de enviar."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        audio = request.FILES.get("audio")
        if not audio:
            return Response({"error": "Se requiere un audio"}, status=400)
        if audio.size > MAX_AUDIO_BYTES:
            return Response({"error": "El audio es demasiado largo"}, status=413)
        mime = (audio.content_type or "").split(";")[0].strip().lower()
        ext = AUDIO_EXTENSIONS.get(mime)
        if not ext:
            return Response({"error": "Formato de audio no soportado"}, status=415)

        user_tz = getattr(request.user.profile, "timezone", "America/Bogota") or "America/Bogota"
        if voice_limit_reached(request.user, user_tz):
            return Response({"error": VOICE_LIMIT_MESSAGE}, status=429)

        # Whisper no se mide en tokens: solo se registra la solicitud y su resultado.
        try:
            text = AIService().transcribe_audio(f"nota.{ext}", audio.read())
        except RateLimitError:
            record_usage(request.user, "transcribe", {"model": TRANSCRIPTION_MODEL, "status": "rate_limited"})
            return Response({"error": "Límite de transcripciones alcanzado"}, status=429)
        except Exception as exc:
            record(logger, "warning", "voice_transcription_failed", _groq_error_detail(exc))
            record_usage(request.user, "transcribe", {"model": TRANSCRIPTION_MODEL, "status": "error"})
            return Response({"error": "No se pudo transcribir el audio"}, status=502)
        record_usage(request.user, "transcribe", {"model": TRANSCRIPTION_MODEL, "status": "ok"})

        if not text:
            return Response({"error": "No se escuchó nada"}, status=422)
        return Response({"text": text})


class ChatScanView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        with collect() as events:
            self._events = events
            return self._post(request)

    def _post(self, request):
        image_file = request.FILES.get("image")
        if not image_file:
            return Response({"error": "Se requiere una imagen"}, status=400)

        user = request.user
        user_tz = getattr(user.profile, "timezone", "America/Bogota") or "America/Bogota"
        today = datetime.now(ZoneInfo(user_tz)).date()
        session_id = request.data.get("session_id")

        if session_id:
            session = get_object_or_404(ChatSession, id=session_id, user=user)
        else:
            session, _ = ChatSession.objects.get_or_create(user=user, date=today)

        user_message = ChatMessage.objects.create(
            session=session, role="user", content=""
        )

        now = timezone.now()

        image_bytes = image_file.read()
        img = Image.open(BytesIO(image_bytes))
        thumb_w = thumb_h = 600
        if img.width > thumb_w or img.height > thumb_h:
            ratio = min(thumb_w / img.width, thumb_h / img.height)
            img = img.resize((int(img.width * ratio), int(img.height * ratio)), Image.LANCZOS)
        buf = BytesIO()
        img.convert("RGB").save(buf, format="JPEG", quality=80)
        image_data = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()

        if chat_limit_reached(user, user_tz):
            user_message.extracted_data = {"image_data": image_data}
            user_message.save()
            return _reply_without_ai(self, user, session, today, user_message, CHAT_LIMIT_MESSAGE)

        ai = AIService()
        result = ai.process_image(
            image_bytes=image_bytes,
            current_time=now,
        )
        record_usage(user, "scan", ai.last_usage)

        # Los valores de la etiqueta se guardan tal cual (también un 0). USDA ya no se consulta: en los escaneos
        # reales no rellenaba nada útil y a veces cambiaba un 0 de la etiqueta (usda_service.py queda sin uso).
        enriched_foods = []
        if result.get("extracted_foods"):
            for food in result["extracted_foods"]:
                food = {**food, "nutrition_source": "label", "nutrition_confidence": "high", "usda_fdc_id": None}
                enriched_foods.append(food)
                event_date = resolve_event_date(food.get("event_date"), now, user_tz)
                event_session, _ = ChatSession.objects.get_or_create(user=user, date=event_date)
                occurred_at = (
                    timezone.make_aware(
                        datetime.combine(event_date, datetime.min.time()),
                        timezone=ZoneInfo(user_tz),
                    )
                    if event_date != today
                    else now
                )
                MealLog.objects.create(
                    user=user,
                    session=event_session,
                    source_message=user_message,
                    name=food.get("name", "Producto"),
                    quantity_grams=food.get("quantity_grams", 0),
                    quantity_description=food.get("quantity_description", ""),
                    meal_type=food.get("meal_type", "other"),
                    calories=food.get("calories_estimated", 0),
                    protein_g=food.get("protein_g", 0),
                    carbs_g=food.get("carbs_g", 0),
                    fat_g=food.get("fat_g", 0),
                    occurred_at=occurred_at,
                    nutrition_source=food.get("nutrition_source", "llm"),
                    nutrition_confidence=food.get("nutrition_confidence", "medium"),
                    usda_fdc_id=food.get("usda_fdc_id"),
                )

        user_message.extracted_data = {**result, "image_data": image_data}
        user_message.nlp_processed = True
        user_message.save()

        assistant_extracted = {
            "extracted_foods": result.get("extracted_foods", []),
            "extracted_exercises": result.get("extracted_exercises", []),
            "daily_analysis": result.get("daily_analysis", {}),
            **_error_flag(ai.last_usage),
        }
        assistant_message = ChatMessage.objects.create(
            session=session,
            role="assistant",
            content=result.get("message", "Etiqueta escaneada correctamente."),
            message_type=result.get("message_type", "food_log"),
            extracted_data=assistant_extracted,
            ai_raw=_raw(ai),
            ai_events=list(self._events),
        )

        totals = self._daily_context(user, today)
        target = user.profile.daily_calorie_target or 1
        net = totals["calories_consumed"] - totals["calories_burned"]

        return Response({
            "user_message": ChatMessageSerializer(user_message).data,
            "assistant_message": ChatMessageSerializer(assistant_message).data,
            "daily_update": {
                **totals,
                "net_calories": net,
                "calorie_target": target,
                "progress_pct": min(100, round((net / target) * 100)),
            },
            "foods_logged": enriched_foods,
            "exercises_logged": [],
        })

    def _daily_context(self, user, day):
        meals = MealLog.objects.filter(user=user, occurred_at__date=day)
        exercises = ExerciseLog.objects.filter(user=user, occurred_at__date=day)
        meals_list = list(
            meals.order_by("-occurred_at").values("name", "meal_type", "calories")[:7]
        )
        exercises_list = list(
            exercises.order_by("-occurred_at").values(
                "name", "duration_minutes", "calories_burned", "exercise_type", "intensity"
            )[:3]
        )
        return {
            "calories_consumed": meals.aggregate(v=Sum("calories"))["v"] or 0,
            "calories_burned": exercises.aggregate(v=Sum("calories_burned"))["v"] or 0,
            "protein_g": meals.aggregate(v=Sum("protein_g"))["v"] or 0,
            "carbs_g": meals.aggregate(v=Sum("carbs_g"))["v"] or 0,
            "fat_g": meals.aggregate(v=Sum("fat_g"))["v"] or 0,
            "meals_logged": meals_list[::-1],
            "exercises_logged": exercises_list[::-1],
        }
