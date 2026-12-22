import { View, Text } from 'react-native';
import { RECEIPT_TITLES, INTENSITY_LABELS } from '../../constants/meals';
import { formatKcal } from '../../utils/format';
import { foodKcal, foodsKcal } from '../../utils/receipt';
import type { ExtractedExercise, ExtractedFood } from '../../types';

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const foodDetail = (f: ExtractedFood) => {
  const grams = f.quantity_grams ? `${Math.round(f.quantity_grams)} g` : '';
  if (f.quantity_description) return `· ${f.quantity_description}${grams ? ` (${grams})` : ''}`;
  return grams ? `(${grams})` : undefined;
};

const exerciseDetail = (e: ExtractedExercise) => {
  const parts = [
    e.duration_minutes ? `${e.duration_minutes} min` : '',
    e.intensity ? INTENSITY_LABELS[e.intensity] ?? '' : '',
  ].filter(Boolean);
  return parts.length ? `· ${parts.join(', ')}` : undefined;
};

const burnedOf = (e: ExtractedExercise) => e.calories_burned_estimated ?? e.calories_burned ?? 0;

const titleFor = (foods: ExtractedFood[], exercises: ExtractedExercise[]) => {
  if (foods.length && exercises.length) return 'Comida y ejercicio registrados';
  if (exercises.length) return 'Ejercicio registrado';
  const types = new Set(foods.map((f) => f.meal_type ?? 'other'));
  return types.size === 1 ? RECEIPT_TITLES[[...types][0]] ?? RECEIPT_TITLES.other : RECEIPT_TITLES.other;
};

function Line({ name, detail, kcal }: { name: string; detail?: string; kcal: string }) {
  return (
    <View className="flex-row items-end gap-1.5 py-[2px]">
      <View className="flex-shrink">
        <Text className="text-sm text-ink-2">
          {capitalize(name)}
          {detail ? <Text className="text-muted"> {detail}</Text> : null}
        </Text>
      </View>
      <View className="flex-1 h-[1px] mb-[7px] bg-leader-soft" />
      <Text className="font-num text-base font-semibold text-ink">{kcal}</Text>
    </View>
  );
}

export function Receipt({
  foods,
  exercises,
  remaining,
}: {
  foods: ExtractedFood[];
  exercises: ExtractedExercise[];
  remaining?: number;
}) {
  const eaten = foodsKcal(foods);
  const burned = exercises.reduce((s, e) => s + burnedOf(e), 0);
  const macro = (k: 'protein_g' | 'carbs_g' | 'fat_g') =>
    Math.round(foods.reduce((s, f) => s + (f[k] ?? 0), 0));

  return (
    <View className="rounded-[14px] border border-line bg-card px-3.5 pb-2.5 pt-3">
      {/* Title */}
      <View className="flex-row items-center gap-2">
        <View className="h-5 w-5 rounded-full bg-volt items-center justify-center">
          <Text className="text-on-volt text-xs font-bold">✓</Text>
        </View>
        <Text className="text-[15px] font-semibold text-ink flex-1">{titleFor(foods, exercises)}</Text>
      </View>

      {/* Line items */}
      <View className="mt-2 gap-[2px]">
        {foods.map((f, i) => (
          <Line key={`f${i}`} name={f.name} detail={foodDetail(f)} kcal={formatKcal(foodKcal(f))} />
        ))}
        {exercises.map((e, i) => (
          <Line key={`e${i}`} name={e.name} detail={exerciseDetail(e)} kcal={formatKcal(burnedOf(e))} />
        ))}
      </View>

      {/* Macro badges */}
      {foods.length > 0 && (
        <View className="mt-2 flex-row flex-wrap gap-1.5">
          {(
            [
              ['protein_g', 'bg-protein', 'Proteína'],
              ['carbs_g', 'bg-carbs', 'Carbohidratos'],
              ['fat_g', 'bg-fat', 'Grasas'],
            ] as const
          ).map(([k, color, label]) => (
            <View key={k} className="flex-row items-center gap-[5px] rounded-full bg-line-2 px-2 py-0.5">
              <View className={`h-[7px] w-[7px] rounded-full ${color}`} />
              <Text className="text-xs font-semibold text-ink-2">
                {macro(k)} g
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Footer */}
      <View className="mt-[9px] flex-row items-baseline justify-between gap-3 border-t border-line pt-[7px]">
        <View className="flex-row items-baseline gap-2">
          {foods.length > 0 && (
            <Text className="font-num text-xl font-bold text-ink">+{formatKcal(eaten)} kcal</Text>
          )}
          {exercises.length > 0 && (
            <View className="rounded-full bg-volt px-2 py-0.5">
              <Text className="text-xs font-semibold text-on-volt">−{formatKcal(burned)} kcal</Text>
            </View>
          )}
        </View>
        {remaining !== undefined && (
          <Text className="text-[13px] text-muted">
            {remaining >= 0 ? 'quedan' : 'te pasaste por'}{' '}
            <Text className="font-num text-base font-semibold text-ink">
              {formatKcal(Math.abs(remaining))}
            </Text>
          </Text>
        )}
      </View>
    </View>
  );
}
