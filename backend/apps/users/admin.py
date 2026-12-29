from django.contrib import admin
from django.contrib.admin.forms import AdminAuthenticationForm
from django.core.exceptions import ValidationError

from .models import LoginAttempt, UserProfile
from .throttle import LOCKOUT_MESSAGE, clear_login_failures, client_ip, login_blocked, record_login_failure

admin.site.register(UserProfile)


class ThrottledAdminAuthenticationForm(AdminAuthenticationForm):
    """Inicio de sesión del admin con el mismo límite de intentos que la API (Fase L, L4)."""

    def clean(self):
        username = self.cleaned_data.get("username")
        ip = client_ip(self.request) if self.request else None
        # Bloqueado: no se revisa la contraseña ni se anota el intento.
        if login_blocked(username, ip):
            raise ValidationError(LOCKOUT_MESSAGE, code="too_many_attempts")
        try:
            cleaned = super().clean()
        except ValidationError:
            # Contraseña mala, o una cuenta que no puede entrar al admin: cuenta como fallo.
            record_login_failure(username, ip)
            raise
        # Solo un inicio de sesión real borra los fallos: con un campo vacío, Django no revisa la contraseña.
        if self.user_cache is not None:
            clear_login_failures(username)
        return cleaned


admin.site.login_form = ThrottledAdminAuthenticationForm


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
