import type { ExtractedFood } from '../types';

// Mismo archivo en frontend/src/utils/ y mobile/src/utils/ (docs/phase3-mobile-code-map.md).

/** Calorías de un alimento de la tarjeta del chat. Si falta el número cuenta como 0, nunca NaN (Fase 8.4b). */
export const foodKcal = (food: Pick<ExtractedFood, 'calories_estimated'>): number => {
  const kcal: unknown = food.calories_estimated;
  return typeof kcal === 'number' && Number.isFinite(kcal) ? kcal : 0;
};

/** Total de calorías de los alimentos de una tarjeta. */
export const foodsKcal = (foods: Pick<ExtractedFood, 'calories_estimated'>[]): number =>
  foods.reduce((sum, food) => sum + foodKcal(food), 0);
