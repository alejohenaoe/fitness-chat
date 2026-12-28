"""El escaneo ya no consulta USDA (2026-12-28) y `usda_service.py`, que queda sin uso, no cambia un 0 de la etiqueta."""
from unittest.mock import patch

from django.test import TestCase, override_settings

from apps.nutrition.models import FoodItem, MealLog
from apps.nutrition.usda_service import USDAService
from .helpers import authed_client, make_user
from .test_chat import _make_jpeg_file

# Etiqueta real del 2026-10-04: proteína en polvo con 0 g de carbohidratos (USDA lo cambiaba por 1,9 g).
_PROTEIN_LABEL = {"name": "Suplemento de proteína", "quantity_grams": 30, "quantity_description": "1 porción (30g)",
                  "meal_type": "other", "calories_estimated": 130, "protein_g": 26, "carbs_g": 0, "fat_g": 1,
                  "confidence": "high", "event_date": None}
_USDA_WHEY = {"fdc_id": 173180, "calories_per_100g": 352, "protein_per_100g": 78, "carbs_per_100g": 6.3,
              "fat_per_100g": 1.5}


@patch("apps.nutrition.usda_service.httpx.get")
@patch("apps.chat.views.AIService")
class ScanWithoutUSDATests(TestCase):
    def setUp(self):
        self.user = make_user()
        self.client, _, _ = authed_client(self.user)

    def _scan(self, mock_ai, foods):
        mock_ai.return_value.process_image.return_value = {
            "message": "Etiqueta leída.", "extracted_foods": foods, "extracted_exercises": [],
            "message_type": "food_log", "daily_analysis": {}}
        resp = self.client.post("/api/v1/chat/scan/", {"image": _make_jpeg_file()}, format="multipart")
        self.assertEqual(resp.status_code, 200)
        return resp.json()

    @override_settings(USDA_API_KEY="clave-de-prueba")
    def test_scan_does_not_call_usda(self, mock_ai, mock_get):
        self._scan(mock_ai, [_PROTEIN_LABEL])
        mock_get.assert_not_called()

    def test_label_values_are_saved_as_they_are_including_zero(self, mock_ai, mock_get):
        data = self._scan(mock_ai, [_PROTEIN_LABEL])
        meal = MealLog.objects.get(user=self.user)
        self.assertEqual((meal.calories, meal.protein_g, meal.carbs_g, meal.fat_g), (130, 26, 0, 1))
        self.assertEqual((meal.nutrition_source, meal.nutrition_confidence, meal.usda_fdc_id), ("label", "high", None))
        food = data["foods_logged"][0]
        self.assertEqual((food["carbs_g"], food["nutrition_source"], food["usda_fdc_id"]), (0, "label", None))

    def test_several_products(self, mock_ai, mock_get):
        other = {**_PROTEIN_LABEL, "name": "Granola de almendras", "quantity_grams": 40, "calories_estimated": 180,
                 "protein_g": 5, "carbs_g": 26, "fat_g": 7}
        self._scan(mock_ai, [_PROTEIN_LABEL, other])
        self.assertEqual(MealLog.objects.filter(user=self.user, nutrition_source="label").count(), 2)


class USDAServiceZeroTests(TestCase):
    """El código de USDA se conserva: si se vuelve a usar, solo rellena lo que falta."""

    def test_usda_keeps_a_zero_from_the_label(self):
        with patch.object(USDAService, "search_food", return_value=_USDA_WHEY):
            food = USDAService().enrich_food(_PROTEIN_LABEL, source="scan")
        self.assertEqual((food["carbs_g"], food["protein_g"], food["fat_g"]), (0, 26, 1))

    def test_usda_fills_only_missing_values(self):
        label = {**_PROTEIN_LABEL, "carbs_g": None}
        with patch.object(USDAService, "search_food", return_value=_USDA_WHEY):
            food = USDAService().enrich_food(label, source="scan")
        self.assertEqual(food["carbs_g"], 1.9)  # 6,3 g por 100 g × 30 g
        self.assertEqual(food["protein_g"], 26)

    def test_local_table_keeps_a_zero_from_the_label(self):
        FoodItem.objects.create(name="Suplemento de proteína", calories_per_100g=352, protein_per_100g=78,
                                carbs_per_100g=6.3, fat_per_100g=1.5)
        with patch.object(USDAService, "search_food", return_value=None):
            food = USDAService().enrich_food(_PROTEIN_LABEL, source="scan")
        self.assertEqual((food["carbs_g"], food["nutrition_source"]), (0, "label"))
