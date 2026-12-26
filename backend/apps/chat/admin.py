import json

from django.contrib import admin
from django.db.models import TextField
from django.db.models.functions import Cast
from django.utils.html import format_html

from apps.ai.events import CODES

from .models import ChatMessage, ChatSession

admin.site.register(ChatSession)


class AIEventFilter(admin.SimpleListFilter):
    """Mensajes de la IA con un aviso del servidor (Fase 8.6)."""

    title = "aviso del servidor"
    parameter_name = "aviso"

    def lookups(self, request, model_admin):
        return [("any", "Con algún aviso"), *CODES.items()]

    def queryset(self, request, queryset):
        if self.value() == "any":
            return queryset.exclude(ai_events=[])
        if self.value() in CODES:
            # Igual en Postgres y en SQLite (pruebas): el JSON guardado como texto contiene "code": "<aviso>".
            return queryset.annotate(_events=Cast("ai_events", TextField())).filter(
                _events__contains=f'"code": "{self.value()}"')
        return queryset


def _pretty(value) -> str:
    return format_html("<pre style='white-space:pre-wrap;max-width:900px'>{}</pre>", value)


@admin.register(ChatMessage)
class ChatMessageAdmin(admin.ModelAdmin):
    """Solo lectura: para revisar qué respondió la IA y qué avisó el servidor en cada mensaje."""

    list_display = ("id", "created_at", "user", "role", "message_type", "short_content", "event_codes")
    list_filter = ("role", "message_type", AIEventFilter)
    search_fields = ("content", "session__user__email")
    date_hierarchy = "created_at"
    list_select_related = ("session__user",)
    exclude = ("ai_raw", "ai_events", "extracted_data")
    readonly_fields = ("session", "role", "content", "message_type", "nlp_processed", "created_at",
                       "events_view", "raw_view", "extracted_view")

    @admin.display(description="usuario")
    def user(self, obj):
        return obj.session.user

    @admin.display(description="mensaje")
    def short_content(self, obj):
        return obj.content[:80]

    @admin.display(description="avisos")
    def event_codes(self, obj):
        return ", ".join(e.get("code", "") for e in obj.ai_events or []) or "—"

    @admin.display(description="avisos del servidor")
    def events_view(self, obj):
        return _pretty(json.dumps(obj.ai_events, ensure_ascii=False, indent=2))

    @admin.display(description="respuesta de la IA tal cual llegó")
    def raw_view(self, obj):
        return _pretty(obj.ai_raw or "—")

    @admin.display(description="resultado guardado (extracted_data)")
    def extracted_view(self, obj):
        return _pretty(json.dumps(obj.extracted_data, ensure_ascii=False, indent=2))

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
