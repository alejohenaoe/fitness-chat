"""Avisos del servidor sobre cada respuesta de la IA (Fase 8.6).

Los avisos ("valores por 100 g imposibles", "respuesta cortada"…) se escriben en el log como siempre, pero el
plan gratuito de Vercel guarda los logs solo 1 hora. Por eso, mientras la vista procesa un mensaje
(`with collect() as events:`), cada aviso también se guarda en esa lista, y la vista la guarda en el mensaje de
la IA (`ChatMessage.ai_events`), en nuestra propia base.
"""
import json
from contextlib import contextmanager
from contextvars import ContextVar

# Los avisos que existen, con su nombre para el panel de administración.
CODES = {
    "ai_impossible_per_100g": "Valores por 100 g imposibles (alimento apartado)",
    "ai_per_100g_within_margin": "Valores por 100 g en el margen de redondeo",
    "user_values_not_in_message": "Números del usuario que no están en su mensaje",
    "user_energy_mismatch": "Calorías del usuario no cuadran con sus macros",
    "ai_energy_mismatch": "Calorías de la IA no cuadran con sus macros",
    "ai_json_recovered": "JSON rescatado de entre texto de más",
    "ai_unreadable_response": "Respuesta de la IA ilegible o cortada",
    "ai_emoji_removed": "Emojis quitados de la respuesta de la IA",
    "chat_change_not_found": "Corrección o borrado de un registro que no existe",
    "voice_transcription_failed": "Nota de voz rechazada o fallida (motivo de Groq)",
}

_current = ContextVar("ai_events", default=None)


@contextmanager
def collect():
    """Junta los avisos de un mensaje del chat. Fuera de este bloque solo se escriben en el log."""
    events = []
    token = _current.set(events)
    try:
        yield events
    finally:
        _current.reset(token)


def record(logger, level: str, code: str, data: dict) -> None:
    """Escribe el aviso en el log (`code {json}`) y lo agrega a los avisos del mensaje en curso, si hay uno."""
    getattr(logger, level)(f"{code} %s", json.dumps(data, ensure_ascii=False))
    events = _current.get()
    if events is not None:
        events.append({"code": code, "level": level, **data})
