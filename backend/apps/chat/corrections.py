"""Correcciones y borrados de registros de hoy pedidos desde el chat (Fase 8.4).

La IA propone, el servidor decide: solo se tocan registros del usuario que son de hoy (los mismos
que la IA vio en "Comidas de hoy" / "Ejercicios de hoy"). Cualquier otro ID se ignora y se registra.
Si solo cambian los gramos, el servidor recalcula con los valores por 100 g del registro existente:
la IA no vuelve a estimar nada.
"""
import logging

from apps.ai.events import record
from apps.ai.service import _number, _per_100g_values
from apps.exercise.models import ExerciseLog
from apps.nutrition.models import MealLog

logger = logging.getLogger(__name__)

_MEAL_TYPES = {choice for choice, _ in MealLog.MEAL_TYPES}
_EXERCISE_TYPES = {choice for choice, _ in ExerciseLog.EXERCISE_TYPES}
_INTENSITIES = {"low", "moderate", "high", "very_high"}  # el campo no tiene choices en el modelo


def _ids(ops):
    out = []
    for op in ops or []:
        if isinstance(op, dict):
            value = _number(op.get("id"))
            if value is not None and value == int(value):
                out.append((int(value), op))
    return out


def _food_card(meal: MealLog) -> dict:
    """Mismo formato que extracted_foods, para que la tarjeta del chat muestre los valores nuevos."""
    return {
        "name": meal.name,
        "quantity_grams": meal.quantity_grams,
        "quantity_description": meal.quantity_description,
        "meal_type": meal.meal_type,
        "calories_estimated": meal.calories,
        "protein_g": meal.protein_g,
        "carbs_g": meal.carbs_g,
        "fat_g": meal.fat_g,
        "confidence": meal.nutrition_confidence,
        "event_date": None,
        "corrected": True,
    }


def _exercise_card(ex: ExerciseLog) -> dict:
    return {
        "name": ex.name,
        "exercise_type": ex.exercise_type,
        "duration_minutes": ex.duration_minutes,
        "intensity": ex.intensity,
        "calories_burned_estimated": ex.calories_burned,
        "notes": ex.notes,
        "event_date": None,
        "corrected": True,
    }


def _update_meal(meal: MealLog, op: dict) -> None:
    per_100g = _per_100g_values(op)
    if per_100g is None and meal.quantity_grams and meal.quantity_grams > 0:
        # Mismo alimento, otra cantidad: los valores por 100 g salen del registro existente.
        factor = 100 / meal.quantity_grams
        per_100g = {
            "calories_per_100g": meal.calories * factor,
            "protein_per_100g": meal.protein_g * factor,
            "carbs_per_100g": meal.carbs_g * factor,
            "fat_per_100g": meal.fat_g * factor,
        }
    grams = _number(op.get("quantity_grams"))
    if grams is not None and grams > 0:
        meal.quantity_grams = grams
    if isinstance(op.get("name"), str) and op["name"].strip():
        meal.name = op["name"].strip()[:120]
    if isinstance(op.get("quantity_description"), str):
        meal.quantity_description = op["quantity_description"][:120]
    if op.get("meal_type") in _MEAL_TYPES:
        meal.meal_type = op["meal_type"]
    if per_100g is not None and meal.quantity_grams > 0:
        scale = meal.quantity_grams / 100
        meal.calories = round(per_100g["calories_per_100g"] * scale, 1)
        meal.protein_g = round(per_100g["protein_per_100g"] * scale, 1)
        meal.carbs_g = round(per_100g["carbs_per_100g"] * scale, 1)
        meal.fat_g = round(per_100g["fat_per_100g"] * scale, 1)
    meal.save()


def _update_exercise(ex: ExerciseLog, op: dict, weight_kg, calculate_calories) -> None:
    changed = False
    minutes = _number(op.get("duration_minutes"))
    if minutes is not None and minutes > 0:
        ex.duration_minutes = int(round(minutes))
        changed = True
    if op.get("intensity") in _INTENSITIES:
        ex.intensity = op["intensity"]
        changed = True
    if op.get("exercise_type") in _EXERCISE_TYPES:
        ex.exercise_type = op["exercise_type"]
        changed = True
    if isinstance(op.get("name"), str) and op["name"].strip():
        ex.name = op["name"].strip()[:120]
    if changed:
        ex.calories_burned = calculate_calories(ex.exercise_type, ex.intensity, ex.duration_minutes, weight_kg)
    ex.save()


def apply_changes(user, result: dict, day_start, day_end, weight_kg, calculate_calories) -> dict:
    """Aplica updated_/deleted_ foods/exercises de la IA a los registros de hoy del usuario."""
    meals = MealLog.objects.filter(user=user, occurred_at__gte=day_start, occurred_at__lt=day_end)
    exercises = ExerciseLog.objects.filter(user=user, occurred_at__gte=day_start, occurred_at__lt=day_end)
    out = {"food_cards": [], "exercise_cards": [], "updated": [], "deleted": [], "not_found": 0}

    def _get(qs, log_id):
        obj = qs.filter(id=log_id).first()
        if obj is None:
            out["not_found"] += 1
            record(logger, "warning", "chat_change_not_found", {"id": log_id, "user": user.pk})
        return obj

    for log_id, op in _ids(result.get("updated_foods")):
        meal = _get(meals, log_id)
        if meal:
            _update_meal(meal, op)
            out["food_cards"].append(_food_card(meal))
            out["updated"].append(f"{meal.name} {meal.quantity_grams:.0f}g")
    for log_id, op in _ids(result.get("updated_exercises")):
        ex = _get(exercises, log_id)
        if ex:
            _update_exercise(ex, op, weight_kg, calculate_calories)
            out["exercise_cards"].append(_exercise_card(ex))
            out["updated"].append(f"{ex.name} {ex.duration_minutes}min")
    for log_id, _ in _ids(result.get("deleted_foods")):
        meal = _get(meals, log_id)
        if meal:
            out["deleted"].append(meal.name)
            meal.delete()
    for log_id, _ in _ids(result.get("deleted_exercises")):
        ex = _get(exercises, log_id)
        if ex:
            out["deleted"].append(ex.name)
            ex.delete()
    # Lo que la IA consideró ya registrado: no se duplica, pero el usuario debe enterarse.
    out["already_logged"] = []
    for log_id, _ in _ids(result.get("already_logged")):
        meal = meals.filter(id=log_id).first()
        if meal and meal.name not in out["already_logged"]:
            out["already_logged"].append(meal.name)
    return out
