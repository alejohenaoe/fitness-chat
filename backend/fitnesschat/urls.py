from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import path, include

_api_patterns = [
    path("auth/", include("apps.users.urls_auth")),
    path("profile/", include("apps.users.urls_profile")),
    path("chat/", include("apps.chat.urls")),
    path("nutrition/", include("apps.nutrition.urls")),
    path("exercise/", include("apps.exercise.urls")),
    path("dashboard/", include("apps.users.urls_dashboard")),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include(_api_patterns)),
    path("api/v1/", include(_api_patterns)),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
