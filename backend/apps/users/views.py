from collections import defaultdict
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo
from django.db import models
from django.db.models import Avg, Sum
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from .models import UserProfile
from .throttle import (
    LOCKOUT_MESSAGE, REGISTER_LIMIT_MESSAGE, clear_login_failures, client_ip, login_blocked, record_login_failure,
    record_registration, register_blocked,
)
from .serializers import RegisterSerializer, UserSerializer, UserProfileSerializer
from apps.nutrition.models import MealLog
from apps.exercise.models import ExerciseLog
from apps.chat.date_utils import user_today


def _tz_day_range(day):
    tz = ZoneInfo("America/Bogota")
    start = datetime.combine(day, time.min, tzinfo=tz)
    return start, start + timedelta(days=1)


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        ip = client_ip(request)
        if register_blocked(ip):
            return Response({"detail": REGISTER_LIMIT_MESSAGE}, status=429)
        s = RegisterSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = s.save()
        record_registration(user.email, ip)
        refresh = RefreshToken.for_user(user)  # type: ignore
        return Response({
            "user": UserSerializer(user).data,
            "access": str(refresh.access_token),
            "refresh": str(refresh),
        })


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        from django.contrib.auth import authenticate

        email = request.data.get("email")
        ip = client_ip(request)
        # Bloqueado: ni se revisa la contraseña ni se anota el intento (así no se alarga la espera).
        if login_blocked(email, ip):
            return Response({"detail": LOCKOUT_MESSAGE}, status=429)
        user = authenticate(username=email, password=request.data.get("password"))
        if not user:
            record_login_failure(email, ip)
            return Response({"error": "Credenciales invalidas"}, status=401)
        clear_login_failures(email)
        refresh = RefreshToken.for_user(user)
        return Response({
            "user": UserSerializer(user).data,
            "access": str(refresh.access_token),
            "refresh": str(refresh),
        })


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            RefreshToken(request.data.get("refresh")).blacklist()
        except Exception:
            pass
        return Response({"detail": "Logout OK"})


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)


class ProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserProfileSerializer(request.user.profile).data)

    def put(self, request):
        s = UserProfileSerializer(request.user.profile, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        profile: UserProfile = s.save()

        profile.recalculate_targets()
        profile.save()
        return Response(UserProfileSerializer(profile).data)


class ProfileStatsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        week_ago = user_today(request.user) - timedelta(days=7)
        start, _ = _tz_day_range(week_ago)
        avg_cal = (
            MealLog.objects
            .filter(user=request.user, occurred_at__gte=start)
            .values("occurred_at__date")
            .annotate(total=Sum("calories"))
            .aggregate(v=Avg("total"))["v"]
            or 0
        )
        return Response({
            "streak_days": request.user.profile.streak_days,
            "weekly_avg_calories": round(avg_cal, 1),
        })


class UserDeleteView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request):
        user = request.user
        # La app pide la contraseña para confirmar; antes no se verificaba.
        if not user.check_password(request.data.get("password") or ""):
            return Response({"error": "Contraseña incorrecta"}, status=400)
        user.delete()
        return Response({"detail": "Cuenta eliminada"})


class DashboardTodayView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user_tz = getattr(request.user.profile, "timezone", "America/Bogota") or "America/Bogota"
        today = datetime.now(ZoneInfo(user_tz)).date()
        start, end = _tz_day_range(today)
        meals = MealLog.objects.filter(user=request.user, occurred_at__gte=start, occurred_at__lt=end).order_by('occurred_at')
        exercises = ExerciseLog.objects.filter(
            user=request.user, occurred_at__gte=start, occurred_at__lt=end
        ).order_by('occurred_at')
        consumed = meals.aggregate(v=Sum("calories"))["v"] or 0
        burned = exercises.aggregate(v=Sum("calories_burned"))["v"] or 0
        target = request.user.profile.daily_calorie_target or 1
        net = consumed - burned
        return Response({
            "calories_consumed": consumed,
            "calories_burned": burned,
            "net_calories": net,
            "calorie_target": target,
            "progress_pct": min(100, round((net / target) * 100)),
            "protein_g": meals.aggregate(v=Sum("protein_g"))["v"] or 0,
            "carbs_g": meals.aggregate(v=Sum("carbs_g"))["v"] or 0,
            "fat_g": meals.aggregate(v=Sum("fat_g"))["v"] or 0,
            "meals": list(meals.values("id", "name", "meal_type", "calories")),
            "exercises": list(
                exercises.values("id", "name", "duration_minutes", "calories_burned")
            ),
        })


class HistoryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        target = user.profile.daily_calorie_target or 1

        start_date_str = request.query_params.get("start_date")
        end_date_str = request.query_params.get("end_date")

        if start_date_str and end_date_str:
            try:
                start = date.fromisoformat(start_date_str)
                end = date.fromisoformat(end_date_str)
            except (ValueError, TypeError):
                return Response({"error": "Formato de fecha inválido. Use YYYY-MM-DD."}, status=400)
            if start > end:
                return Response({"error": "start_date debe ser anterior a end_date."}, status=400)
        else:
            try:
                days = max(1, min(365, int(request.query_params.get("days", 30))))
            except (ValueError, TypeError):
                days = 30
            end = user_today(request.user)
            start = end - timedelta(days=days - 1)

        total_days = (end - start).days + 1
        all_dates = [start + timedelta(days=i) for i in range(total_days)]

        tz = ZoneInfo("America/Bogota")
        range_start = datetime.combine(start, time.min, tzinfo=tz)
        range_end = datetime.combine(end, time.min, tzinfo=tz) + timedelta(days=1)

        meals_qs = (
            MealLog.objects
            .filter(user=user, occurred_at__gte=range_start, occurred_at__lt=range_end)
            .values("occurred_at__date")
            .annotate(
                calories_consumed=Sum("calories"),
                protein_g=Sum("protein_g"),
                carbs_g=Sum("carbs_g"),
                fat_g=Sum("fat_g"),
                meals_count=models.Count("id"),
            )
        )
        exercises_qs = (
            ExerciseLog.objects
            .filter(user=user, occurred_at__gte=range_start, occurred_at__lt=range_end)
            .values("occurred_at__date")
            .annotate(
                calories_burned=Sum("calories_burned"),
                exercises_count=models.Count("id"),
            )
        )

        meal_map = {r["occurred_at__date"]: r for r in meals_qs}
        ex_map = {r["occurred_at__date"]: r for r in exercises_qs}

        # Para el Diario: qué comidas (desayuno, almuerzo…) y qué ejercicios hubo cada día.
        meal_types = defaultdict(list)
        for day, meal_type in (
            MealLog.objects.filter(user=user, occurred_at__gte=range_start, occurred_at__lt=range_end)
            .order_by().values_list("occurred_at__date", "meal_type").distinct()
        ):
            meal_types[day].append(meal_type)
        exercise_names = defaultdict(list)
        for day, name in (
            ExerciseLog.objects.filter(user=user, occurred_at__gte=range_start, occurred_at__lt=range_end)
            .order_by("occurred_at").values_list("occurred_at__date", "name")
        ):
            exercise_names[day].append(name)

        result = []
        registered_days = 0
        total_net_calories = 0

        for d in all_dates:
            m = meal_map.get(d, {})
            e = ex_map.get(d, {})
            consumed = m.get("calories_consumed") or 0
            burned = e.get("calories_burned") or 0
            net = consumed - burned
            meals_count = m.get("meals_count") or 0

            if meals_count > 0:
                registered_days += 1
            total_net_calories += net

            result.append({
                "date": d.isoformat(),
                "calories_consumed": round(consumed),
                "calories_burned": round(burned),
                "net_calories": round(net),
                "calorie_target": target,
                "progress_pct": min(100, round((net / target) * 100)) if target > 0 else 0,
                "protein_g": round(m.get("protein_g") or 0, 1),
                "carbs_g": round(m.get("carbs_g") or 0, 1),
                "fat_g": round(m.get("fat_g") or 0, 1),
                "meals_count": meals_count,
                "exercises_count": e.get("exercises_count") or 0,
                "meal_types": meal_types.get(d, []),
                "exercise_names": exercise_names.get(d, []),
            })

        avg_calories = round(total_net_calories / total_days) if total_days > 0 else 0

        # Previous period average
        period_len = total_days
        prev_end = start - timedelta(days=1)
        prev_start = prev_end - timedelta(days=period_len - 1)

        prev_range_start = datetime.combine(prev_start, time.min, tzinfo=tz)
        prev_range_end = datetime.combine(prev_end, time.min, tzinfo=tz) + timedelta(days=1)

        prev_meals_qs = (
            MealLog.objects
            .filter(user=user, occurred_at__gte=prev_range_start, occurred_at__lt=prev_range_end)
            .values("occurred_at__date")
            .annotate(calories_consumed=Sum("calories"))
        )
        prev_exercises_qs = (
            ExerciseLog.objects
            .filter(user=user, occurred_at__gte=prev_range_start, occurred_at__lt=prev_range_end)
            .values("occurred_at__date")
            .annotate(calories_burned=Sum("calories_burned"))
        )

        prev_meal_map = {r["occurred_at__date"]: r for r in prev_meals_qs}
        prev_ex_map = {r["occurred_at__date"]: r for r in prev_exercises_qs}
        prev_all_dates = [prev_start + timedelta(days=i) for i in range(period_len)]

        prev_total_net = 0
        for d in prev_all_dates:
            m = prev_meal_map.get(d, {})
            e = prev_ex_map.get(d, {})
            consumed = m.get("calories_consumed") or 0
            burned = e.get("calories_burned") or 0
            prev_total_net += consumed - burned

        previous_avg_calories = round(prev_total_net / period_len) if period_len > 0 else 0

        return Response({
            "days": result,
            "calorie_target": target,
            "period_summary": {
                "avg_calories": avg_calories,
                "registered_days": registered_days,
                "total_days": total_days,
                "streak_days": user.profile.streak_days,
            },
            "previous_avg_calories": previous_avg_calories,
        })
