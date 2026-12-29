from pathlib import Path
from datetime import timedelta
from decouple import Csv, config
import dj_database_url

BASE_DIR = Path(__file__).resolve().parent.parent
SECRET_KEY = config("SECRET_KEY", default="django-insecure-dev")
DEBUG = config("DEBUG", cast=bool, default=True)
ALLOWED_HOSTS = config("ALLOWED_HOSTS", cast=Csv(), default="*")
CSRF_TRUSTED_ORIGINS = config("CSRF_TRUSTED_ORIGINS", cast=Csv(), default="")
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "apps.users",
    "apps.chat",
    "apps.nutrition",
    "apps.exercise",
    "apps.ai",
]
MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
ROOT_URLCONF = "fitnesschat.urls"
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        },
    }
]
WSGI_APPLICATION = "fitnesschat.wsgi.application"
ASGI_APPLICATION = "fitnesschat.asgi.application"
DATABASE_URL = config("DATABASE_URL", default="")
if DATABASE_URL:
    # Supabase transaction pooler (Vercel): sin conexiones persistentes ni cursores de servidor
    DATABASES = {"default": dj_database_url.parse(DATABASE_URL, conn_max_age=0, ssl_require=True)}
    DATABASES["default"]["DISABLE_SERVER_SIDE_CURSORS"] = True
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": config("POSTGRES_DB", default="FitnessChat_db"),
            "USER": config("POSTGRES_USER", default="FitnessChat"),
            "PASSWORD": config("POSTGRES_PASSWORD", default="FitnessChat"),
            "HOST": config("POSTGRES_HOST", default="localhost"),
            "PORT": config("POSTGRES_PORT", default="5432"),
        }
    }
LANGUAGE_CODE = "es-co"
TIME_ZONE = "America/Bogota"
USE_I18N = True
USE_TZ = True
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
# Sirve los estáticos del admin directamente desde las apps (no hay collectstatic en Vercel)
WHITENOISE_USE_FINDERS = True
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.IsAuthenticated",),
}
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(
        minutes=config("JWT_ACCESS_TOKEN_LIFETIME_MINUTES", cast=int, default=60)
    ),
    "REFRESH_TOKEN_LIFETIME": timedelta(
        days=config("JWT_REFRESH_TOKEN_LIFETIME_DAYS", cast=int, default=365)
    ),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
}
CORS_ALLOWED_ORIGINS = config("CORS_ALLOWED_ORIGINS", cast=Csv(), default="")
CORS_ALLOW_ALL_ORIGINS = not CORS_ALLOWED_ORIGINS

GROQ_API_KEY = config("GROQ_API_KEY", default="")
USDA_API_KEY = config("USDA_API_KEY", default="")

# Topes diarios de la IA por usuario (apps/ai/limits.py). Pensados para la beta de 10 usuarios:
# 10 × 20 mensajes ≈ lo que aguanta Groq al día; 10 × 10 notas = el tope diario de Whisper. 0 = sin tope.
AI_DAILY_CHAT_LIMIT = config("AI_DAILY_CHAT_LIMIT", cast=int, default=20)
AI_DAILY_VOICE_LIMIT = config("AI_DAILY_VOICE_LIMIT", cast=int, default=10)
# Ids de usuario sin tope, separados por comas (p. ej. la cuenta de desarrollo).
AI_LIMIT_EXEMPT_USER_IDS = config("AI_LIMIT_EXEMPT_USER_IDS", cast=Csv(int), default="")
# Límite de intentos de inicio de sesión (Fase L, apps/users/throttle.py). 0 = sin límite.
LOGIN_FAILURE_LIMIT_EMAIL = config("LOGIN_FAILURE_LIMIT_EMAIL", cast=int, default=5)
LOGIN_FAILURE_LIMIT_IP = config("LOGIN_FAILURE_LIMIT_IP", cast=int, default=20)
LOGIN_FAILURE_WINDOW_MINUTES = config("LOGIN_FAILURE_WINDOW_MINUTES", cast=int, default=15)
# Cuentas nuevas por IP en 24 horas (para que no se salten los topes de la IA). 0 = sin límite.
REGISTER_LIMIT_IP = config("REGISTER_LIMIT_IP", cast=int, default=5)
# Largo máximo de un mensaje del chat (el más largo real: 427 caracteres).
CHAT_MESSAGE_MAX_CHARS = config("CHAT_MESSAGE_MAX_CHARS", cast=int, default=1000)

# Solo agrega la salida de apps.ai (una línea de consumo por llamada a la IA, sin el texto del
# mensaje); el resto del logging sigue con los valores por defecto de Django.
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "loggers": {
        "apps.ai": {"handlers": ["console"], "level": "INFO", "propagate": False},
    },
}
