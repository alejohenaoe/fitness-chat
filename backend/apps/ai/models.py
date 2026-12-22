from django.db import models


class TrainingExample(models.Model):
    message_text = models.TextField()
    intent_label = models.CharField(max_length=50)
    confidence = models.FloatField(default=0.0)
    source = models.CharField(
        max_length=20,
        choices=[("predicted", "Predicted"), ("confirmed", "Confirmed")],
        default="predicted",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        indexes = [
            models.Index(fields=["is_active", "source"]),
        ]


class AIUsage(models.Model):
    """Una fila por cada llamada a la IA. Solo números: nunca el texto del mensaje."""

    KIND_CHOICES = [
        ("register", "Registrar"),
        ("ask", "Preguntar"),
        ("scan", "Escaneo"),
        ("transcribe", "Nota de voz"),
    ]
    STATUS_CHOICES = [
        ("ok", "OK"),
        ("rate_limited", "Límite alcanzado"),
        ("error", "Error"),
        ("invalid_json", "JSON inválido"),
        ("truncated", "Respuesta cortada"),
    ]

    user = models.ForeignKey(
        "auth.User", on_delete=models.CASCADE, related_name="ai_usage"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    kind = models.CharField(max_length=20, choices=KIND_CHOICES)
    model = models.CharField(max_length=100, blank=True, default="")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="ok")
    attempts = models.PositiveSmallIntegerField(default=1)
    prompt_tokens = models.PositiveIntegerField(default=0)
    completion_tokens = models.PositiveIntegerField(default=0)
    total_tokens = models.PositiveIntegerField(default=0)
    cached_tokens = models.PositiveIntegerField(null=True, blank=True)
    reasoning_tokens = models.PositiveIntegerField(null=True, blank=True)
    duration_ms = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=["user", "created_at"])]
        ordering = ["-created_at"]
