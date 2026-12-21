import { useAppStore } from '../stores/useAppStore';
import { targetsOf } from '../utils/targets';
import { isMetaToday } from '../utils/capiMood';

/**
 * Lo que necesita Capi del día: cuántas kcal quedan, si no hay registros y si la meta ya está
 * cumplida (quedan 150 kcal o menos, incluido pasarse; V1-3). Sin datos todavía, no está cumplida.
 */
export function useMetaToday() {
  const user = useAppStore((s) => s.user);
  const progress = useAppStore((s) => s.dailyProgress);
  const todayLoading = useAppStore((s) => s.todayLoading);
  const empty = useAppStore((s) => s.todayMeals.length + s.todayExercises.length === 0);
  const remaining = targetsOf(user?.profile).kcal - progress.caloriesConsumed + progress.caloriesBurned;
  return { remaining, empty, todayLoading, metaToday: !todayLoading && !empty && isMetaToday(remaining) };
}
