"""Registro del consumo de la IA por usuario (tabla AIUsage).

Guardar el consumo nunca debe romper la respuesta al usuario: cualquier falla queda en el log.
"""
import json
import logging

from django.db import transaction

from .models import AIUsage

logger = logging.getLogger(__name__)

_INT_FIELDS = (
    "attempts", "prompt_tokens", "completion_tokens", "total_tokens",
    "cached_tokens", "reasoning_tokens", "duration_ms",
)
_STATUSES = {choice for choice, _ in AIUsage.STATUS_CHOICES}


def _as_int(value):
    # bool es subclase de int: no es un conteo válido.
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return max(0, int(value))


def record_usage(user, kind: str, usage) -> None:
    """Guarda una fila de AIUsage. Si `usage` no es un dict (p. ej. un mock en pruebas), no hace nada."""
    if not isinstance(usage, dict):
        return
    try:
        fields = {name: _as_int(usage.get(name)) for name in _INT_FIELDS}
        status = usage.get("status")
        model = usage.get("model")
        # Savepoint: si falla, no deja inutilizable una transacción externa.
        with transaction.atomic():
            row = AIUsage.objects.create(
                user=user,
                kind=kind,
                model=model if isinstance(model, str) else "",
                status=status if status in _STATUSES else "ok",
                attempts=fields["attempts"] or 1,
                prompt_tokens=fields["prompt_tokens"] or 0,
                completion_tokens=fields["completion_tokens"] or 0,
                total_tokens=fields["total_tokens"] or 0,
                cached_tokens=fields["cached_tokens"],
                reasoning_tokens=fields["reasoning_tokens"],
                duration_ms=fields["duration_ms"],
            )
        logger.info("ai_usage %s", json.dumps({
            "user_id": user.pk, "kind": kind, "model": row.model, "status": row.status,
            "attempts": row.attempts, "prompt": row.prompt_tokens, "cached": row.cached_tokens,
            "completion": row.completion_tokens, "reasoning": row.reasoning_tokens,
            "total": row.total_tokens, "ms": row.duration_ms,
        }))
    except Exception:
        logger.exception("No se pudo guardar el consumo de la IA (kind=%s)", kind)
