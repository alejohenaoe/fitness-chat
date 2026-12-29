"""Límite de intentos (Fase L): IP del cliente, registro de intentos y limpieza.

La cuenta va en la base (`LoginAttempt`) y no en la caché, porque en Vercel cada copia del servidor tiene la suya.
"""
from __future__ import annotations

import ipaddress
from datetime import timedelta

from django.utils import timezone

from .models import LoginAttempt

# Los intentos de más de 1 día se borran (L7): ninguna ventana del límite es más larga.
RETENTION = timedelta(days=1)


def client_ip(request) -> str | None:
    """IP del usuario.

    En Vercel llega en `x-vercel-forwarded-for`, que Vercel reemplaza si el cliente la manda falsificada (comprobado
    en producción el 2026-12-28, también a través del reenvío de la web). Sin esa cabecera (local, pruebas), se usa
    `REMOTE_ADDR`. Si el valor no es una IP válida, se devuelve None.
    """
    raw = request.META.get("HTTP_X_VERCEL_FORWARDED_FOR") or request.META.get("REMOTE_ADDR") or ""
    candidate = raw.split(",")[0].strip()
    try:
        return str(ipaddress.ip_address(candidate))
    except ValueError:
        return None


def normalize_email(value) -> str:
    """El mismo correo cuenta igual con mayúsculas o espacios alrededor."""
    return str(value or "").strip().lower()[:254]


def prune(now=None) -> None:
    """Borra los intentos de más de 1 día, para que la tabla no crezca (L7)."""
    now = now or timezone.now()
    LoginAttempt.objects.filter(created_at__lt=now - RETENTION).delete()


def record_attempt(kind: str, email: str, ip: str | None) -> LoginAttempt:
    """Anota un intento y, de paso, limpia los viejos."""
    prune()
    return LoginAttempt.objects.create(kind=kind, email=normalize_email(email), ip=ip)
