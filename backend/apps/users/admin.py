from django.contrib import admin
from .models import LoginAttempt, UserProfile

admin.site.register(UserProfile)


@admin.register(LoginAttempt)
class LoginAttemptAdmin(admin.ModelAdmin):
    """Solo lectura: los intentos los escribe el servidor (Fase L)."""

    list_display = ("created_at", "kind", "email", "ip")
    list_filter = ("kind",)
    search_fields = ("email", "ip")
    ordering = ("-created_at",)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False
