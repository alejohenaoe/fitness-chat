from django.db import models
from django.contrib.auth.models import User


class ChatSession(models.Model):
    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="chat_sessions"
    )
    date = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("user", "date")
        ordering = ["-date"]


class ChatMessage(models.Model):
    ROLE_CHOICES = [("user", "User"), ("assistant", "Assistant")]
    MESSAGE_TYPE_CHOICES = [
        ("food_log", "Food Log"),
        ("exercise_log", "Exercise Log"),
        ("both", "Both"),
        ("analysis", "Analysis"),
        ("text", "Text"),
        ("summary", "Summary"),
    ]
    session = models.ForeignKey(
        ChatSession, on_delete=models.CASCADE, related_name="messages"
    )
    role = models.CharField(max_length=10, choices=ROLE_CHOICES)
    content = models.TextField()
    message_type = models.CharField(
        max_length=20, choices=MESSAGE_TYPE_CHOICES, default="text"
    )
    extracted_data = models.JSONField(default=dict, blank=True)
    nlp_processed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    # Fase 8.6, solo en los mensajes de la IA: su respuesta tal cual llegó y los avisos del servidor
    # (apps/ai/events.py), para revisar después qué pasó. Nunca se envían a los clientes (serializers.py).
    ai_raw = models.TextField(blank=True, default="")
    ai_events = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ["created_at"]
