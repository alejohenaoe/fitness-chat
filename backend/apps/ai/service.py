import base64
import json
import logging
import re
import time
from datetime import datetime
from io import BytesIO
from pathlib import Path
from string import Template
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from groq import Groq, RateLimitError
from django.conf import settings
from PIL import Image

from apps.ai.events import record

_PROMPTS_DIR = Path(__file__).parent / "prompts"

logger = logging.getLogger(__name__)


def _load_template(filename: str) -> Template:
    return Template((_PROMPTS_DIR / filename).read_text(encoding="utf-8"))


def _format_retry_time(error: RateLimitError) -> str:
    msg = str(error)
    match = re.search(r"Please try again in ([\dhms.]+)", msg)
    if not match:
        return ""
    raw = match.group(1)
    hours = re.search(r"(\d+)h", raw)
    minutes = re.search(r"(\d+)m", raw)
    seconds = re.search(r"(\d+\.?\d*)s", raw)
    parts = []
    if hours:
        parts.append(f"{hours.group(1)}h")
    if minutes:
        parts.append(f"{minutes.group(1)}m")
    if seconds:
        sec = round(float(seconds.group(1)))
        parts.append(f"{sec}s")
    return " ".join(parts)


# Vocabulario que Whisper suele escribir mal sin contexto (p. ej. "agua panela").
_TRANSCRIPTION_PROMPT = (
    "Registro de comidas y ejercicio en Colombia: arepa, buñuelo, changua, bandeja paisa, "
    "ajiaco, sancocho, pandebono, almojábana, aguapanela, calentado, mazamorra, tinto, "
    "kilocalorías, proteína, carbohidratos."
)
TRANSCRIPTION_MODEL = "whisper-large-v3-turbo"
_VISION_MODEL = "qwen/qwen3.8-27b"

# Nivel de razonamiento por modelo (Groq): gpt-oss acepta low/medium/high (por defecto medium);
# qwen3.8 solo none/default. Registrar y responder no necesitan razonar mucho: ahorra tokens y tiempo.
_REASONING_EFFORT = {
    "openai/gpt-oss-120b": "low",
    "openai/gpt-oss-20b": "low",
    "qwen/qwen3.8-27b": "none",
}

# Registrar pide estimaciones consistentes; responder admite más variación en el texto.
_TEMPERATURE = {"register": 0.3, "ask": 0.7}

# La IA ya no genera daily_analysis (ningún cliente lo usa); el servidor lo rellena para no cambiar el formato.
_DEFAULT_DAILY_ANALYSIS = {
    "status": "on_track",
    "short_message": "",
    "recommendations": [],
    "next_meal_suggestion": "",
}


def _default_daily_analysis() -> dict:
    return {**_DEFAULT_DAILY_ANALYSIS, "recommendations": []}


# Calorías frente a macros (4 kcal/g proteína y carbos, 9 kcal/g grasa). Por fibra y redondeo una
# diferencia de ~10-15 % es normal; más de 25 % indica que la IA mezcló valores.
_ENERGY_MISMATCH_RATIO = 0.25
_ENERGY_CHECK_MIN_KCAL = 50

# La IA da los valores por 100 g y el servidor los multiplica por la porción: así la cuenta no la
# hace la IA (antes a veces ponía las calorías de la porción con los macros de 100 g).
_PER_100G_FIELDS = (
    ("calories_per_100g", "calories_estimated"),
    ("protein_per_100g", "protein_g"),
    ("carbs_per_100g", "carbs_g"),
    ("fat_per_100g", "fat_g"),
)
_MAX_KCAL_PER_100G = 900  # grasa pura
_MAX_MACROS_PER_100G = 100  # proteína + carbos + grasa no pueden pasar de 100 g por 100 g
# Margen por redondeo (Fase 8.4b, D2): las etiquetas redondean cada macro por porción a ~0,5 g, y al
# pasar una porción pequeña a 100 g ese error crece (30 g → ±5 g entre los tres). Dentro del margen el
# valor se acepta tal cual, sin corregirlo, pero con confianza baja.
_ROUNDING_G_PER_SERVING = 1.5  # 0,5 g × 3 macros
_MAX_ROUNDING_MARGIN = 15
_PORTION_FIELDS = tuple(dst for _, dst in _PER_100G_FIELDS)
# El usuario dio calorías y macros que no cuadran con 4/4/9: se respetan las suyas, solo se avisa en el log.
_USER_ENERGY_MISMATCH_RATIO = 0.20
_NUMBER_RE = re.compile(r"\d+(?:[.,]\d+)*")
_THOUSANDS_RE = re.compile(r"\d{1,3}(?:\.\d{3})+")


def _number(value):
    """Número de la IA (acepta "150" como texto); None si no es un número."""
    if isinstance(value, bool) or value is None:
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _macro_limit(grams) -> float:
    """Máximo de proteína + carbos + grasa por 100 g para esa porción (100 g más el margen de redondeo)."""
    if grams and grams > 0:
        return _MAX_MACROS_PER_100G + min(_MAX_ROUNDING_MARGIN, _ROUNDING_G_PER_SERVING * 100 / grams)
    return _MAX_MACROS_PER_100G


def _check_per_100g(food: dict):
    """(valores, motivo). Si los 4 valores por 100 g no sirven, valores es None y motivo dice por qué:
    "missing" (falta alguno o es negativo), "kcal" (más de 900 kcal) o "macros" (más nutrientes que peso)."""
    values = {src: _number(food.get(src)) for src, _ in _PER_100G_FIELDS}
    if any(v is None or v < 0 for v in values.values()):
        return None, "missing"
    if values["calories_per_100g"] > _MAX_KCAL_PER_100G:
        return None, "kcal"
    macros = values["protein_per_100g"] + values["carbs_per_100g"] + values["fat_per_100g"]
    if macros > _macro_limit(_number(food.get("quantity_grams"))):
        return None, "macros"
    return values, None


def _per_100g_values(food: dict):
    """Los 4 valores por 100 g si son válidos; si falta alguno o es imposible, None."""
    return _check_per_100g(food)[0]


def _apply_per_100g(foods) -> None:
    """Calcula calorías y macros de la porción a partir de los valores por 100 g.

    Si faltan los gramos o los valores por 100 g (o son imposibles), deja los totales que haya en el
    alimento. En el chat la IA no los manda (salvo values_source "user"), así que ese alimento queda sin
    números y _split_invalid lo aparta. El escaneo manda totales por porción y no se recalcula.
    """
    for food in foods or []:
        if not isinstance(food, dict):
            continue
        grams = _number(food.get("quantity_grams"))
        if not grams or grams <= 0:
            continue
        values, reason = _check_per_100g(food)
        if values is None:
            if reason != "missing":
                record(logger, "warning", "ai_impossible_per_100g",
                       {"food": food.get("name", ""), "grams": grams,
                        **{src: food.get(src) for src, _ in _PER_100G_FIELDS}})
            continue
        for src, dst in _PER_100G_FIELDS:
            food[dst] = round(values[src] * grams / 100, 1)
        if values["protein_per_100g"] + values["carbs_per_100g"] + values["fat_per_100g"] > _MAX_MACROS_PER_100G:
            food["confidence"] = "low"
            record(logger, "info", "ai_per_100g_within_margin", {"food": food.get("name", ""), "grams": grams})


def _numbers_in(text: str) -> set:
    """Números escritos en el mensaje: "30,5" y "30.5" son 30.5; "1.390" también cuenta como 1390."""
    found = set()
    for token in _NUMBER_RE.findall(text or ""):
        if _THOUSANDS_RE.fullmatch(token):
            found.add(float(token.replace(".", "")))
        try:
            found.add(float(token.replace(",", ".")))
        except ValueError:
            pass
    return found


def _apply_user_values(food: dict, user_message: str) -> bool:
    """values_source "user" (Fase 8.4b, D1): el usuario dijo los totales de lo que comió.

    Se registran tal cual si cada número (distinto de 0) aparece en su mensaje. Sin calorías, salen de
    4/4/9; sin macros, quedan en 0. Si un número no aparece, la IA lo inventó: se quitan los totales y
    el alimento vuelve al camino normal (valores por 100 g, o se aparta si no los trae).
    """
    stated = {k: _number(food.get(k)) for k in _PORTION_FIELDS if food.get(k) is not None}
    numbers = _numbers_in(user_message)
    positives = {k: v for k, v in stated.items() if v is not None and v > 0}
    valid = (
        positives
        and all(v is not None and v >= 0 for v in stated.values())
        and all(any(abs(v - n) < 0.05 for n in numbers) for v in positives.values())
    )
    if not valid:
        record(logger, "warning", "user_values_not_in_message",
               {"food": food.get("name", ""), **{k: food.get(k) for k in _PORTION_FIELDS}})
        for k in _PORTION_FIELDS:
            food.pop(k, None)
        food["values_source"] = "estimate"
        return False
    p, c, f = (stated.get(k) or 0 for k in ("protein_g", "carbs_g", "fat_g"))
    from_macros = 4 * p + 4 * c + 9 * f
    kcal = stated.get("calories_estimated")
    if kcal is None:
        kcal = from_macros
    elif from_macros > 0 and abs(kcal - from_macros) / max(min(kcal, from_macros), 1) > _USER_ENERGY_MISMATCH_RATIO:
        record(logger, "warning", "user_energy_mismatch",
               {"food": food.get("name", ""), "kcal": kcal, "kcal_from_macros": round(from_macros)})
    food.update(calories_estimated=round(kcal, 1), protein_g=round(p, 1), carbs_g=round(c, 1), fat_g=round(f, 1))
    for src, _ in _PER_100G_FIELDS:
        food.pop(src, None)
    return True


def _has_portion_values(food: dict) -> bool:
    values = [_number(food.get(k)) for k in _PORTION_FIELDS]
    return all(v is not None and v >= 0 for v in values)


def _rejection_reason(food: dict) -> str:
    grams = _number(food.get("quantity_grams"))
    if not grams or grams <= 0:
        return "missing"
    return _check_per_100g(food)[1] or "missing"


def _split_invalid(foods):
    """(válidos, apartados). Un alimento sin sus 4 números de la porción no se guarda (Fase 8.4b, D3)."""
    valid, rejected = [], []
    for food in foods or []:
        if not isinstance(food, dict):
            continue
        if _has_portion_values(food):
            valid.append(food)
        else:
            rejected.append({**food, "rejected_reason": _rejection_reason(food)})
    return valid, rejected


def _check_energy_consistency(foods) -> None:
    """Solo registra en el log los alimentos cuyas calorías no cuadran con sus macros; no cambia nada.

    Usa los valores por 100 g si están (no dependen del tamaño de la porción); si no, los totales.
    Los números que dio el usuario se revisan en _apply_user_values.
    """
    for food in foods or []:
        if not isinstance(food, dict) or food.get("values_source") == "user":
            continue
        values = _per_100g_values(food)
        if values is not None:
            kcal, p, c, f = (values[src] for src, _ in _PER_100G_FIELDS)
        else:
            kcal, p, c, f = (_number(food.get(dst)) or 0 for _, dst in _PER_100G_FIELDS)
        from_macros = 4 * p + 4 * c + 9 * f
        if max(kcal, from_macros) < _ENERGY_CHECK_MIN_KCAL:
            continue
        # Relativa al menor de los dos: el caso salmón/pollo (309 frente a 235 kcal) da 32 %.
        diff = abs(kcal - from_macros) / max(min(kcal, from_macros), 1)
        if diff > _ENERGY_MISMATCH_RATIO:
            record(logger, "warning", "ai_energy_mismatch", {
                "food": food.get("name", ""), "grams": food.get("quantity_grams"),
                "per_100g": values is not None, "kcal": round(kcal),
                "kcal_from_macros": round(from_macros), "diff_pct": round(diff * 100),
            })


# Correcciones y borrados de registros de hoy (Fase 8.4); los aplica apps/chat/corrections.py.
_CHANGE_LISTS = ("updated_foods", "deleted_foods", "updated_exercises", "deleted_exercises", "already_logged")

# Historial (Fase 8.3): cada mensaje se recorta; el resumen entre corchetes solo lo ve la IA.
_HISTORY_MAX_CHARS = 300
_INTERNAL_NOTE_RE = re.compile(r"\s*\[(?:registró|escaneó|corrigió|borró)[^\]]*\]", re.IGNORECASE)
# Respuestas de error guardadas antes de existir la marca ai_error.
_ERROR_REPLIES = (
    "He alcanzado mi límite de consultas",
    "Ocurrió un error al procesar tu mensaje",
    "No pude leer la etiqueta",
)


def _short(text: str) -> str:
    text = " ".join((text or "").split())
    return text if len(text) <= _HISTORY_MAX_CHARS else text[:_HISTORY_MAX_CHARS - 1] + "…"


def _registered_summary(data: dict) -> str:
    parts = []
    for f in data.get("extracted_foods") or []:
        if isinstance(f, dict) and not f.get("corrected"):
            grams = _number(f.get("quantity_grams"))
            parts.append(f"{f.get('name', '')} {grams:.0f}g" if grams else f"{f.get('name', '')}")
    for e in data.get("extracted_exercises") or []:
        if isinstance(e, dict) and not e.get("corrected"):
            minutes = _number(e.get("duration_minutes"))
            parts.append(f"{e.get('name', '')} {minutes:.0f}min" if minutes else f"{e.get('name', '')}")
    return ", ".join(p for p in parts if p.strip())


def _format_history(history) -> str:
    """Conversación de hoy en texto compacto. Sin errores, sin fotos, sin el mensaje actual."""
    lines = []
    for msg in history or []:
        role = msg.get("role")
        content = msg.get("content") or ""
        data = msg.get("extracted_data") if isinstance(msg.get("extracted_data"), dict) else {}
        if role == "assistant":
            if data.get("ai_error") or content.startswith(_ERROR_REPLIES):
                continue
            # Sin emojis: si la IA ve los de antes, tiende a imitarlos (Fase E).
            line = f"- Asistente: {_short(_strip_emojis(content)[0])}"
            summary = _registered_summary(data)
            if summary:
                line += f" [registró: {summary}]"
            if data.get("updated"):
                line += f" [corrigió: {', '.join(map(str, data['updated']))}]"
            if data.get("deleted"):
                line += f" [borró: {', '.join(map(str, data['deleted']))}]"
        elif role == "user":
            if not content.strip() and data.get("image_data"):
                line = "- Usuario: [escaneó una etiqueta]"
            elif content.strip():
                line = f"- Usuario: {_short(content)}"
            else:
                continue
        else:
            continue
        lines.append(line)
    return "\n".join(lines) or "(todavía no hay mensajes hoy)"


# Fase E: la app no muestra emojis (delatan que se hizo con IA). Los prompts ya los prohíben; esto es la red de
# seguridad. Solo rangos de emojis: nunca tildes, ñ, ¿, ¡, °, flechas ni ✓ (U+2713).
_EMOJI_RE = re.compile(
    "["
    "\U0001F000-\U0001FAFF"  # caras, gestos, comida, animales, banderas, tonos de piel
    "\u2600-\u2712\u2714-\u27BF"  # símbolos y dingbats: ☕ ♂ ✅ ✨ ❤ (menos ✓)
    "\u231A\u231B\u23E9-\u23F3\u23F8-\u23FA"  # ⌚ ⌛ ⏰ ⏳
    "\u2B1B\u2B1C\u2B50\u2B55"  # ⬛ ⬜ ⭐ ⭕
    "\u203C\u2049"  # ‼ ⁉
    "\uFE0F\u200D\u20E3"  # variantes, uniones y teclas de los emojis compuestos
    "\U000E0020-\U000E007F"  # etiquetas de banderas
    "]"
)
_EMPTY_AFTER_EMOJIS = "Listo."


def _strip_emojis(text: str):
    """Quita los emojis de un texto y arregla los espacios. Devuelve (texto, emojis quitados)."""
    removed = "".join(_EMOJI_RE.findall(text))
    if not removed:
        return text, ""
    cleaned = _EMOJI_RE.sub("", text)
    cleaned = re.sub(r"[ \t]{2,}", " ", cleaned)
    cleaned = re.sub(r"[ \t]+([.,;:!?)])", r"\1", cleaned)
    cleaned = "\n".join(line.strip() for line in cleaned.split("\n")).strip()
    return cleaned, removed


def _normalize_result(parsed: dict, user_mode: str, user_message=None) -> dict:
    """Completa los campos que la IA ya no envía, para que la respuesta conserve su formato.

    `user_message` solo llega desde el chat: ahí se revisan los números que dio el usuario y se apartan
    en rejected_foods los alimentos sin números (Fase 8.4b). El escaneo no lo pasa y no cambia.
    """
    if not isinstance(parsed, dict):
        parsed = {"message": str(parsed)}
    parsed.setdefault("message", "")
    if isinstance(parsed["message"], str):
        # La IA podría imitar el resumen interno del historial: el usuario nunca debe verlo.
        parsed["message"] = _INTERNAL_NOTE_RE.sub("", parsed["message"]).strip()
        parsed["message"], removed = _strip_emojis(parsed["message"])
        if removed:
            if not parsed["message"]:
                parsed["message"] = _EMPTY_AFTER_EMOJIS
            record(logger, "info", "ai_emoji_removed", {"emojis": removed, "mode": user_mode})
    parsed.setdefault("message_type", "text")
    parsed.setdefault("extracted_foods", [])
    parsed.setdefault("extracted_exercises", [])
    if not isinstance(parsed.get("daily_analysis"), dict) or not parsed["daily_analysis"]:
        parsed["daily_analysis"] = _default_daily_analysis()
    for key in _CHANGE_LISTS:
        if not isinstance(parsed.get(key), list):
            parsed[key] = []
    if user_mode == "ask":
        # Preguntar nunca registra ni modifica: sin listas no se dibujan tarjetas en el chat.
        parsed["extracted_foods"] = []
        parsed["extracted_exercises"] = []
        for key in _CHANGE_LISTS:
            parsed[key] = []
        if user_message is not None:
            parsed["rejected_foods"] = []
    else:
        foods = parsed["extracted_foods"]
        if user_message is not None:
            for food in foods or []:
                if isinstance(food, dict) and food.get("values_source") == "user":
                    _apply_user_values(food, user_message)
        _apply_per_100g(foods)
        _check_energy_consistency(foods)
        if user_message is not None:
            parsed["extracted_foods"], parsed["rejected_foods"] = _split_invalid(foods)
    return parsed


def _to_user_time(current_time: datetime, profile) -> datetime:
    """La vista pasa la hora en UTC; la IA debe ver la hora y la fecha del usuario (por defecto Bogotá)."""
    if current_time.tzinfo is None:
        return current_time
    try:
        tz = ZoneInfo(getattr(profile, "timezone", "") or "America/Bogota")
    except (ZoneInfoNotFoundError, ValueError):
        tz = ZoneInfo("America/Bogota")
    return current_time.astimezone(tz)


def _format_meals(meals) -> str:
    lines = []
    for m in meals or []:
        grams = m.get("quantity_grams")
        grams_txt = f" {grams:.0f}g" if isinstance(grams, (int, float)) and grams else ""
        log_id = f"#{m['id']} " if m.get("id") is not None else ""
        lines.append(f"  - {log_id}{m.get('name', '')}{grams_txt} {float(m.get('calories') or 0):.0f}kcal ({m.get('meal_type', 'other')})")
    return "\n".join(lines) or "  (ninguna)"


def _format_exercises(exercises) -> str:
    lines = [
        f"  - {'#' + str(e['id']) + ' ' if e.get('id') is not None else ''}{e.get('name', '')} {e.get('duration_minutes', 0)}min {float(e.get('calories_burned') or 0):.0f}kcal"
        f" ({e.get('exercise_type', 'other')}, {e.get('intensity', 'moderate')})"
        for e in exercises or []
    ]
    return "\n".join(lines) or "  (ninguno)"

# Frases que Whisper inventa cuando el audio es silencio o ruido (vienen de subtítulos de videos).
_SILENCE_HALLUCINATIONS = {
    "gracias", "muchas gracias", "gracias por ver", "gracias por ver el video",
    "gracias por ver el vídeo", "suscríbete", "suscríbete al canal", "hasta la próxima",
    "subtítulos realizados por la comunidad de amaraorg", "subtítulos por la comunidad de amaraorg",
    "música", "aplausos", "",
}


def _usage_from_response(response) -> dict:
    """Tokens que Groq reporta en la respuesta. Los campos que no vengan quedan en None."""
    usage = getattr(response, "usage", None)
    if usage is None:
        return {}
    data = usage.to_dict() if hasattr(usage, "to_dict") else usage.model_dump()
    prompt_details = data.get("prompt_tokens_details") or {}
    completion_details = data.get("completion_tokens_details") or {}
    return {
        "prompt_tokens": data.get("prompt_tokens"),
        "completion_tokens": data.get("completion_tokens"),
        "total_tokens": data.get("total_tokens"),
        # Según el proveedor, el caché viene dentro de prompt_tokens_details o en el primer nivel.
        "cached_tokens": prompt_details.get("cached_tokens", data.get("cached_tokens")),
        "reasoning_tokens": completion_details.get("reasoning_tokens"),
    }


# Si la respuesta de la IA no se puede leer, el usuario ve uno de estos textos y nunca el texto crudo (Fase 8.5).
_CHAT_UNREADABLE = {
    "truncated": "Tu mensaje tenía muchas cosas y no alcancé a procesarlo todo. ¿Me lo mandas en dos partes?",
    "invalid_json": "No pude procesar tu mensaje. ¿Me lo repites?",
}
_SCAN_UNREADABLE = {
    "truncated": "No alcancé a leer toda la etiqueta. Intenta de nuevo.",
    "invalid_json": "No pude leer la etiqueta. Intenta tomar una foto más clara.",
}


def _strip_fences(raw: str) -> str:
    raw = (raw or "").strip()
    if raw.startswith("```json"):
        raw = raw[7:]
    if raw.startswith("```"):
        raw = raw[3:]
    if raw.endswith("```"):
        raw = raw[:-3]
    return raw.strip()


def _loads_object(text: str):
    try:
        value = json.loads(text)
    except json.JSONDecodeError:
        return None
    return value if isinstance(value, dict) else None


def _parse_ai_json(raw, finish_reason, unreadable: dict, model: str = ""):
    """Lee el JSON de la IA. Devuelve (resultado, status).

    Si sobra texto alrededor de un JSON completo, se rescata el JSON. Si no se puede leer (p. ej. la respuesta se
    cortó por el límite de tokens: los 7 casos de jul–oct 2026), el mensaje es un texto claro y no se registra nada.
    """
    text = _strip_fences(raw)
    parsed = _loads_object(text)
    if parsed is None and "{" in text:
        parsed = _loads_object(text[text.find("{"):text.rfind("}") + 1])
        if parsed is not None:
            record(logger, "info", "ai_json_recovered", {"model": model, "chars": len(text)})
    if parsed is not None:
        return parsed, "ok"
    status = "truncated" if finish_reason == "length" else "invalid_json"
    # El texto completo queda en ChatMessage.ai_raw; aquí basta el comienzo y el final.
    record(logger, "warning", "ai_unreadable_response",
           {"model": model, "status": status, "finish_reason": finish_reason, "chars": len(text),
            "start": text[:300], "end": text[-200:]})
    return {
        "message": unreadable[status],
        "extracted_foods": [],
        "extracted_exercises": [],
        "message_type": "text",
        "daily_analysis": _default_daily_analysis(),
    }, status


def _is_silence_hallucination(text: str) -> bool:
    normalized = re.sub(r"[^\w\s]", "", text.lower()).strip()
    normalized = re.sub(r"\s+", " ", normalized)
    return normalized in _SILENCE_HALLUCINATIONS

_FALLBACK_MODELS = [
    "openai/gpt-oss-120b",
    "qwen/qwen3.8-27b",
    "openai/gpt-oss-20b",
]


class AIService:
    _register_tpl = _load_template("register_prompt.md")
    _ask_tpl = _load_template("ask_prompt.md")
    _summary_tpl = _load_template("daily_summary_prompt.md")
    _generic_tpl = _load_template("generic_prompt.md")

    def __init__(self):
        self.client = Groq(api_key=settings.GROQ_API_KEY)
        self.model = "openai/gpt-oss-120b"
        # Consumo de la última llamada; la vista lo guarda en AIUsage (apps/ai/usage.py).
        self.last_usage = None
        # Respuesta de la IA tal cual llegó (None si no hubo respuesta); la vista la guarda en ChatMessage.ai_raw.
        self.last_raw = None

    def transcribe_audio(self, filename: str, content: bytes) -> str:
        """Convierte una nota de voz en texto. Deja pasar RateLimitError para que la vista responda 429."""
        result = self.client.audio.transcriptions.create(
            file=(filename, content),
            model=TRANSCRIPTION_MODEL,
            language="es",
            prompt=_TRANSCRIPTION_PROMPT,
            temperature=0,
        )
        text = (result.text or "").strip()
        return "" if _is_silence_hallucination(text) else text

    def generate_generic_response(self, user_message: str) -> str:
        system_prompt = self._generic_tpl.substitute()
        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_message},
                ],
                max_tokens=1000,
                temperature=0.7,
            )
            return response.choices[0].message.content.strip()
        except Exception as exc:
            return f"Lo siento, no pude responder en este momento: {exc}"

    def process_user_message(
        self,
        user_message: str,
        user_profile,
        daily_context: dict,
        current_time: datetime,
        user_mode: str = "food",
        history=None,
    ) -> dict:
        system_prompt = self._build_system_prompt(
            user_profile, daily_context, current_time, user_mode, history
        )

        self.last_raw = None
        last_error = None
        response = None
        used_model = ""
        attempts = 0
        started = time.monotonic()
        temperature = _TEMPERATURE.get(user_mode, 0.3)
        for model in _FALLBACK_MODELS:
            attempts += 1
            used_model = model
            extra = {"reasoning_effort": _REASONING_EFFORT[model]} if model in _REASONING_EFFORT else {}
            try:
                response = self.client.chat.completions.create(
                    model=model,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_message},
                    ],
                    max_tokens=2000,
                    temperature=temperature,
                    **({"extra_body": extra} if extra else {}),
                )
                raw = response.choices[0].message.content
                self.last_raw = raw
                last_error = None
                break
            except RateLimitError as e:
                last_error = e
                continue
            except Exception as e:
                last_error = e
                break

        status = "ok"
        if last_error:
            status = "rate_limited" if isinstance(last_error, RateLimitError) else "error"
            if isinstance(last_error, RateLimitError):
                retry_time = _format_retry_time(last_error)
                if retry_time:
                    message = f"He alcanzado mi límite de consultas por hoy. Vuelve a intentar en {retry_time}."
                else:
                    message = "He alcanzado mi límite de consultas por hoy. Vuelve a intentar más tarde."
            else:
                message = "Ocurrió un error al procesar tu mensaje. Intenta de nuevo."
            raw = json.dumps({
                "message": message,
                "extracted_foods": [],
                "extracted_exercises": [],
                "message_type": "text",
                "daily_analysis": _default_daily_analysis(),
            })

        finish_reason = getattr(response.choices[0], "finish_reason", None) if not last_error else None
        parsed, parse_status = _parse_ai_json(raw, finish_reason, _CHAT_UNREADABLE, used_model)
        if parse_status != "ok":
            status = parse_status
        self.last_usage = {
            "model": used_model,
            "status": status,
            "attempts": attempts,
            "duration_ms": round((time.monotonic() - started) * 1000),
            **(_usage_from_response(response) if not last_error else {}),
        }
        return _normalize_result(parsed, user_mode, user_message)

    def process_image(self, image_bytes: bytes, current_time: datetime) -> dict:
        img = Image.open(BytesIO(image_bytes))
        max_dim = 1200
        if img.width > max_dim or img.height > max_dim:
            ratio = min(max_dim / img.width, max_dim / img.height)
            new_w = int(img.width * ratio)
            new_h = int(img.height * ratio)
            img = img.resize((new_w, new_h), Image.LANCZOS)

        buffer = BytesIO()
        img.convert("RGB").save(buffer, format="JPEG", quality=85)
        base64_image = base64.b64encode(buffer.getvalue()).decode("utf-8")

        prompt = (
            "Eres NutriCoach, un asistente de nutrición experto.\n\n"
            "El usuario tomó una foto de la etiqueta nutricional de un producto.\n\n"
            "Extrae la información nutricional de esta etiqueta. Sigue estas reglas ESTRICTAMENTE:\n\n"
            "1. quantity_grams = el tamaño de la porción en gramos que indica la etiqueta EXACTAMENTE.\n"
            "2. calories_estimated, protein_g, carbs_g, fat_g = los valores PARA ESE quantity_grams, NO por 100g.\n"
            "3. Si la etiqueta muestra dos columnas (por porción y por 100g), usa los valores de la columna 'por porción'.\n"
            "4. Si la etiqueta solo muestra valores por 100g, pon quantity_grams=100 y usa esos valores.\n"
            "5. Verifica que los números sean consistentes: si quantity_grams=40 y el producto tiene 433kcal/100g, "
            "entonces calories_estimated debe ser ~173 (el cálculo 433*40/100 redondeado), NO 433.\n\n"
            "Devuelve SOLO JSON sin markdown, sin backticks, con esta estructura:\n"
            '{\n'
            '  "message": "Resumen en español de lo que se encontró en la etiqueta",\n'
            '  "extracted_foods": [{\n'
            '    "name": "Nombre del producto en español",\n'
            '    "name_en": "Nombre del producto en inglés para búsqueda USDA",\n'
            '    "quantity_grams": SOLO_EL_NUMERO_EJ_40,\n'
            '    "quantity_description": "ej: 1 porción (40g)",\n'
            '    "meal_type": "other",\n'
            '    "calories_estimated": calorías PARA_quantity_grams_NO_para_100g,\n'
            '    "protein_g": proteína_g_PARA_quantity_grams,\n'
            '    "carbs_g": carbohidratos_g_PARA_quantity_grams,\n'
            '    "fat_g": grasa_g_PARA_quantity_grams,\n'
            '    "confidence": "high",\n'
            '    "event_date": null\n'
            '  }],\n'
            '  "extracted_exercises": [],\n'
            '  "message_type": "food_log"\n'
            '}'
        )

        response = None
        status = "ok"
        started = time.monotonic()
        self.last_raw = None
        try:
            response = self.client.chat.completions.create(
                model=_VISION_MODEL,
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": prompt},
                            {
                                "type": "image_url",
                                "image_url": {"url": f"data:image/jpeg;base64,{base64_image}"},
                            },
                        ],
                    }
                ],
                max_tokens=2000,
                temperature=0.3,
                response_format={"type": "json_object"},
                # Sin modo "thinking": ~1.5s en vez de ~24s y menos tokens del límite por minuto de Groq
                extra_body={"reasoning_effort": "none"},
            )
            raw = response.choices[0].message.content
            self.last_raw = raw
        except Exception as exc:
            response = None
            status = "rate_limited" if isinstance(exc, RateLimitError) else "error"
            raw = json.dumps({
                "message": "No pude leer la etiqueta. Intenta tomar una foto más clara.",
                "extracted_foods": [],
                "extracted_exercises": [],
                "message_type": "text",
                "daily_analysis": _default_daily_analysis(),
            })

        finish_reason = getattr(response.choices[0], "finish_reason", None) if response is not None else None
        parsed, parse_status = _parse_ai_json(raw, finish_reason, _SCAN_UNREADABLE, _VISION_MODEL)
        if parse_status != "ok":
            status = parse_status
        self.last_usage = {
            "model": _VISION_MODEL,
            "status": status,
            "attempts": 1,
            "duration_ms": round((time.monotonic() - started) * 1000),
            **_usage_from_response(response),
        }
        return _normalize_result(parsed, "register")

    def generate_daily_summary(
        self, profile, daily_data: dict, current_time: datetime
    ) -> str:
        prompt = self._summary_tpl.substitute(
            calories_consumed=f"{daily_data['calories_consumed']:.0f}",
            calorie_target=profile.daily_calorie_target,
            progress_pct=f"{daily_data['progress_pct']:.0f}",
            protein_g=f"{daily_data['protein_g']:.0f}",
            carbs_g=f"{daily_data['carbs_g']:.0f}",
            fat_g=f"{daily_data['fat_g']:.0f}",
            calories_burned=f"{daily_data['calories_burned']:.0f}",
            net_calories=f"{daily_data['net_calories']:.0f}",
            goal=profile.goal,
            meals_list=daily_data["meals_list"],
            exercises_summary=daily_data["exercises_summary"],
        )
        response = self.client.chat.completions.create(
            model=self.model,
            messages=[{"role": "user", "content": prompt}],
            max_tokens=600,
            temperature=0.7,
        )
        return response.choices[0].message.content

    def _get_meal_period(self, hour: int) -> str:
        if 5 <= hour < 10:
            return "hora de desayuno"
        elif 10 <= hour < 12:
            return "media mañana"
        elif 12 <= hour < 15:
            return "hora de almuerzo"
        elif 15 <= hour < 18:
            return "tarde/merienda"
        elif 18 <= hour < 21:
            return "hora de cena"
        else:
            return "noche"

    def _build_system_prompt(
        self, profile, daily_context: dict, current_time: datetime, user_mode: str = "food",
        history=None,
    ) -> str:
        current_time = _to_user_time(current_time, profile)
        hour = current_time.hour
        calories_consumed = daily_context.get("calories_consumed", 0)
        calories_burned = daily_context.get("calories_burned", 0)
        calorie_target = profile.daily_calorie_target or 2000
        net_calories = calories_consumed - calories_burned
        remaining_calories = calorie_target - net_calories
        progress_pct = (
            min(100, round((net_calories / calorie_target) * 100))
            if calorie_target
            else 0
        )

        goal_labels = {
            "weight_loss": "pérdida de peso",
            "muscle_gain": "aumento de masa muscular",
            "body_recomposition": "recomposición corporal",
            "maintenance": "mantenimiento",
            "athletic_performance": "rendimiento deportivo",
        }

        # Una instrucción por modo; las variables que una plantilla no usa se ignoran.
        template = self._ask_tpl if user_mode == "ask" else self._register_tpl
        return template.substitute(
            first_name=getattr(profile.user, "first_name", "") or "el usuario",
            goal_label=goal_labels.get(profile.goal, profile.goal),
            calorie_target=calorie_target,
            current_date=current_time.strftime("%Y-%m-%d"),
            current_time=current_time.strftime("%H:%M"),
            meal_period=self._get_meal_period(hour),
            calories_consumed=f"{calories_consumed:.0f}",
            calories_burned=f"{calories_burned:.0f}",
            net_calories=f"{net_calories:.0f}",
            remaining_calories=f"{remaining_calories:.0f}",
            progress_pct=progress_pct,
            meals_logged=_format_meals(daily_context.get("meals_logged")),
            exercises_logged=_format_exercises(daily_context.get("exercises_logged")),
            protein_target=profile.protein_target_g or "No definida",
            carbs_target=profile.carbs_target_g or "No definido",
            fat_target=profile.fat_target_g or "No definida",
            protein_consumed=f"{daily_context.get('protein_g', 0):.0f}",
            carbs_consumed=f"{daily_context.get('carbs_g', 0):.0f}",
            fat_consumed=f"{daily_context.get('fat_g', 0):.0f}",
            weight_kg=profile.weight_kg,
            history=_format_history(history),
        )
