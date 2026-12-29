"""Límite de intentos (Fase L): IP del cliente, registro de intentos y limpieza.

La cuenta va en la base (`LoginAttempt`) y no en la caché, porque en Vercel cada copia del servidor tiene la suya.
"""
from __future__ import annotations

import ipaddress
from datetime import timedelta

from django.conf import settings
from django.utils import timezone

from .models import LoginAttempt

# Los intentos de más de 1 día se borran (L7): ninguna ventana del límite es más larga.
RETENTION = timedelta(days=1)

LOCKOUT_MESSAGE = "Demasiados intentos. Espera 15 minutos e intenta de nuevo."
REGISTER_LIMIT_MESSAGE = "Se crearon demasiadas cuentas desde esta conexión. Intenta de nuevo mañana."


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


# ── Inicio de sesión (L1, L2) ────────────────────────────────────────────────

def _recent_failures(since, **lookup) -> int:
    return LoginAttempt.objects.filter(kind="login_failed", created_at__gte=since, **lookup).count()


def login_blocked(email, ip: str | None, now=None) -> bool:
    """¿Este correo o esta IP llegaron al tope de fallos en la ventana? (5 por correo, 20 por IP en 15 min).

    Cuenta igual exista o no la cuenta, para no revelar qué correos están registrados. Un límite en 0 lo apaga.
    """
    now = now or timezone.now()
    since = now - timedelta(minutes=settings.LOGIN_FAILURE_WINDOW_MINUTES)
    email_limit = settings.LOGIN_FAILURE_LIMIT_EMAIL
    ip_limit = settings.LOGIN_FAILURE_LIMIT_IP
    email = normalize_email(email)
    if email_limit > 0 and email and _recent_failures(since, email=email) >= email_limit:
        return True
    return bool(ip_limit > 0 and ip and _recent_failures(since, ip=ip) >= ip_limit)


def record_login_failure(email, ip: str | None) -> None:
    record_attempt("login_failed", email, ip)


def clear_login_failures(email) -> None:
    """Un acierto borra los fallos de ese correo (L1)."""
    LoginAttempt.objects.filter(kind="login_failed", email=normalize_email(email)).delete()


# ── Registro (L5) ────────────────────────────────────────────────────────────

def register_blocked(ip: str | None, now=None) -> bool:
    """¿Esta IP ya creó el máximo de cuentas en las últimas 24 horas? Así no se saltan los topes diarios de la IA
    creando cuentas en serie. Sin IP o con el límite en 0, no se limita."""
    limit = settings.REGISTER_LIMIT_IP
    if limit <= 0 or not ip:
        return False
    since = (now or timezone.now()) - RETENTION
    return LoginAttempt.objects.filter(kind="register", ip=ip, created_at__gte=since).count() >= limit


def record_registration(email, ip: str | None) -> None:
    record_attempt("register", email, ip)
