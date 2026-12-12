from django.urls import path, include

urlpatterns = [
    path("auth/", include("apps.users.urls_auth")),
    path("profile/", include("apps.users.urls_profile")),
    path("chat/", include("apps.chat.urls")),
    path("nutrition/", include("apps.nutrition.urls")),
    path("exercise/", include("apps.exercise.urls")),
    path("dashboard/", include("apps.users.urls_dashboard")),
]
