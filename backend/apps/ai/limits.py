"""Topes diarios de uso de la IA por usuario.

Todos los usuarios comparten la misma cuenta gratuita de Groq (100 llamadas y ~200K tokens al día por
modelo). El tope evita que una persona gaste la cuota de todos. Se cuenta en la tabla AIUsage, no en
caché: en Vercel cada copia del servidor tendría su propia caché.

Los números se cambian con variables de entorno (settings.AI_DAILY_*_LIMIT); 0 quita el tope.
"""
from datetime import datetime, time
from zoneinfo import ZoneInfo

from django.conf import settings

from .models import AIUsage

# Solo cuentan las llamadas que llegaron a la IA; los errores y límites de Groq no.
COUNTED_STATUSES = ("ok", "invalid_json", "truncated")
CHAT_KINDS = ("register", "ask", "scan")
VOICE_KINDS = ("transcribe",)

CHAT_LIMIT_MESSAGE = "Por hoy llegaste al límite de mensajes. Mañana continuamos con tu registro."
VOICE_LIMIT_MESSAGE = "Por hoy llegaste al límite de notas de voz. Puedes seguir escribiendo tu mensaje."
MESSAGE_TOO_LONG = "Tu mensaje es muy largo. ¿Me lo mandas en partes más cortas?"


def _limit_reached(user, kinds, limit: int, tz_name: str) -> bool:
    if limit <= 0 or user.pk in settings.AI_LIMIT_EXEMPT_USER_IDS:
        return False
    tz = ZoneInfo(tz_name)
    start = datetime.combine(datetime.now(tz).date(), time.min, tzinfo=tz)
    used = AIUsage.objects.filter(
        user=user, kind__in=kinds, status__in=COUNTED_STATUSES, created_at__gte=start
    ).count()
    return used >= limit


def chat_limit_reached(user, tz_name: str) -> bool:
    """Mensajes del chat (registrar y preguntar) y escaneos de hoy, juntos."""
    return _limit_reached(user, CHAT_KINDS, settings.AI_DAILY_CHAT_LIMIT, tz_name)


def voice_limit_reached(user, tz_name: str) -> bool:
    return _limit_reached(user, VOICE_KINDS, settings.AI_DAILY_VOICE_LIMIT, tz_name)
