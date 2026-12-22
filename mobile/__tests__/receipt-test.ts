import { foodKcal, foodsKcal } from '../src/utils/receipt';
import { formatKcal } from '../src/utils/format';
import type { ExtractedFood } from '../src/types';

// Tarjeta guardada en producción el 2026-12-21 (mensaje 572): el alimento llegó sin calorías.
const withoutKcal = { name: 'batido de proteína', quantity_grams: 30 } as unknown as ExtractedFood;
const rice = { name: 'arroz', calories_estimated: 234, protein_g: 4.3, carbs_g: 50.4, fat_g: 0.4 } as ExtractedFood;

describe('receipt', () => {
  it('cuenta como 0 un alimento sin calorías, sin NaN', () => {
    expect(foodKcal(withoutKcal)).toBe(0);
    expect(formatKcal(foodKcal(withoutKcal))).toBe('0');
  });

  it('suma la tarjeta aunque un alimento no traiga calorías', () => {
    expect(foodsKcal([rice, withoutKcal])).toBe(234);
  });

  it('ignora valores que no son números', () => {
    const bad = [{ calories_estimated: 'x' }, { calories_estimated: null }, { calories_estimated: NaN }] as unknown as ExtractedFood[];
    expect(foodsKcal(bad)).toBe(0);
  });

  it('sin el arreglo, la suma daba NaN', () => {
    // La expresión que tenía Receipt.tsx antes de la Fase 8.4b.
    const before = [rice, withoutKcal].reduce((s, f) => s + f.calories_estimated, 0);
    expect(Number.isNaN(before)).toBe(true);
  });
});
