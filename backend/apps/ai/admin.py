from django.contrib import admin

from .models import AIUsage


@admin.register(AIUsage)
class AIUsageAdmin(admin.ModelAdmin):
    """Solo lectura: las filas las escribe el servidor en cada llamada a la IA."""

    list_display = (
        "created_at", "user", "kind", "model", "status", "attempts",
        "prompt_tokens", "cached_tokens", "completion_tokens", "reasoning_tokens",
        "total_tokens", "duration_ms",
    )
    list_filter = ("kind", "status", "model")
    search_fields = ("user__email",)
    date_hierarchy = "created_at"
    list_select_related = ("user",)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
