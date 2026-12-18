from .settings import *  # noqa: F401, F403

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": ":memory:",
    }
}

# Sin la línea de consumo de la IA en la salida de las pruebas.
LOGGING["loggers"]["apps.ai"]["level"] = "WARNING"  # noqa: F405
