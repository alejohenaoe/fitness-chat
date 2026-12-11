from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken
from apps.users.models import UserProfile


def make_user(email="test@example.com", password="testpass123", **profile_kwargs):
    user = User.objects.create_user(
        username=email, email=email, first_name="Test", password=password
    )
    defaults = dict(age=30, gender="male", weight_kg=75, height_cm=175,
                    goal="maintenance", activity_level="moderate")
    defaults.update(profile_kwargs)
    profile = UserProfile.objects.create(user=user, **defaults)
    profile.recalculate_targets()
    profile.save()
    return user


def authed_client(user):
    """Devuelve (client, refresh_token_str, access_token_str)."""
    client = APIClient()
    refresh = RefreshToken.for_user(user)
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {str(refresh.access_token)}")
    return client, str(refresh), str(refresh.access_token)
