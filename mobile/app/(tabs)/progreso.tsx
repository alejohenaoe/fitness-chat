import { useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView, RefreshControl, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { format, parseISO, subDays } from 'date-fns';
import { es } from 'date-fns/locale';
import api from '../../src/services/api';
import { useAppStore } from '../../src/stores/useAppStore';
import { useLogManager } from '../../src/hooks/useLogManager';
import { buildDayRows } from '../../src/utils/dayRows';
import { targetsOf } from '../../src/utils/targets';
import { formatClockTime, formatKcal } from '../../src/utils/format';
import { todayIso } from '../../src/utils/days';
import { CaloriesChart, type ChartDay } from '../../src/components/progress/CaloriesChart';
import { B, EmptyNote, Kpi, Ledger, MacroRows, ScreenTitle, SectionTitle } from '../../src/components/progress/parts';
import type { DayHistory, ExerciseLog, PeriodSummary } from '../../src/types';
import { useColors, useTheme } from '../../src/context/ThemeContext';
import { OfflineBanner } from '../../src/components/OfflineBanner';
import { Skeleton, SkeletonBlock } from '../../src/components/Skeleton';

const PERIODS = [
  { key: 'hoy', label: 'Hoy' },
  { key: 'semana', label: 'Semana' },
  { key: 'mes', label: 'Mes' },
] as const;
type PeriodKey = (typeof PERIODS)[number]['key'];

const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const shortDate = (iso: string) => format(parseISO(iso), 'd MMM', { locale: es }).replace('.', '');
const weekdayName = (iso: string) => format(parseISO(iso), 'EEEE', { locale: es });
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const toIso = (d: Date) => format(d, 'yyyy-MM-dd');

export default function ProgresoScreen() {
  const colors = useColors();
  const [period, setPeriod] = useState<PeriodKey>('hoy');
  const [refreshing, setRefreshing] = useState(false);
  const queryClient = useQueryClient();

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['meals-today'] }),
      queryClient.invalidateQueries({ queryKey: ['exercises-today'] }),
      queryClient.invalidateQueries({ queryKey: ['history'] }),
      queryClient.invalidateQueries({ queryKey: ['exercise-summary'] }),
    ]);
    setRefreshing(false);
  };

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <OfflineBanner />
      <View className="px-[18px] pb-1 pt-2">
        <ScreenTitle>Progreso</ScreenTitle>
        <View className="mb-1 mt-3 flex-row rounded-xl bg-line-2 p-[3px]" accessibilityRole="tablist">
          {PERIODS.map(({ key, label }) => {
            const on = period === key;
            return (
              <Pressable
                key={key}
                onPress={() => setPeriod(key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                className="flex-1 items-center rounded-[9px] py-[7px]"
                style={on ? { backgroundColor: colors.card, shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 } : undefined}
              >
                <Text className="font-sans-semibold text-sm" style={{ color: on ? colors.ink : colors.muted }}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 24, paddingTop: 8, gap: 20 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.muted} />}
      >
        {period === 'hoy' ? <TodayView /> : <PeriodView key={period} days={period === 'semana' ? 7 : 30} />}
      </ScrollView>
    </SafeAreaView>
  );
}

/* ---------------- Hoy ---------------- */

function TodayView() {
  const dailyProgress = useAppStore((s) => s.dailyProgress);
  const user = useAppStore((s) => s.user);
  const { meals, exercises } = useLogManager();
  const goals = targetsOf(user?.profile);
  const rows = useMemo(() => buildDayRows(meals, exercises), [meals, exercises]);
  const mealRows = rows.filter((r) => r.kind === 'meal');
  const exerciseRows = rows.filter((r) => r.kind === 'exercise');
  const remaining = goals.kcal - dailyProgress.caloriesConsumed + dailyProgress.caloriesBurned;

  return (
    <>
      <Kpi
        label={`Comido hoy · ${format(new Date(), "EEEE d 'de' MMMM", { locale: es })}`}
        value={dailyProgress.caloriesConsumed}
        sub={
          <>
            {dailyProgress.caloriesBurned > 0 && `Ejercicio −${formatKcal(dailyProgress.caloriesBurned)} · `}
            {remaining >= 0 ? (
              <>quedan <B>{formatKcal(remaining)} kcal</B></>
            ) : (
              <>te pasaste por <B>{formatKcal(-remaining)} kcal</B></>
            )}{' '}
            de tu meta de {formatKcal(goals.kcal)}.
          </>
        }
      />

      <View>
        <SectionTitle aside="meta de tu perfil">Macros de hoy</SectionTitle>
        <MacroRows
          values={{ protein: dailyProgress.proteinG, carbs: dailyProgress.carbsG, fat: dailyProgress.fatG }}
          goals={{ protein: goals.protein, carbs: goals.carbs, fat: goals.fat }}
        />
      </View>

      <View>
        <SectionTitle
          aside={mealRows.length ? `${plural(mealRows.length, 'registro', 'registros')} · ${formatKcal(dailyProgress.caloriesConsumed)} kcal` : undefined}
        >
          Comidas
        </SectionTitle>
        {mealRows.length ? (
          <Ledger wideLead rows={mealRows.map((r) => ({ key: r.key, lead: formatClockTime(r.time), label: r.label, value: formatKcal(r.kcal) }))} />
        ) : (
          <EmptyNote>Aún no registras comidas hoy. Cuéntaselo al chat en la pestaña Hoy.</EmptyNote>
        )}
      </View>

      <View>
        <SectionTitle
          aside={exerciseRows.length ? `${plural(exerciseRows.length, 'sesión', 'sesiones')} · ${formatKcal(dailyProgress.caloriesBurned)} kcal` : undefined}
        >
          Ejercicio
        </SectionTitle>
        {exerciseRows.length ? (
          <Ledger wideLead rows={exerciseRows.map((r) => ({ key: r.key, lead: formatClockTime(r.time), label: r.label, value: formatKcal(r.kcal) }))} />
        ) : (
          <EmptyNote>Sin ejercicio registrado hoy.</EmptyNote>
        )}
      </View>
    </>
  );
}

/* ---------------- Semana / Mes ---------------- */

type HistoryResponse = { days: DayHistory[]; calorie_target: number; period_summary: PeriodSummary };

function PeriodView({ days }: { days: 7 | 30 }) {
  const user = useAppStore((s) => s.user);
  const goals = targetsOf(user?.profile);
  const [custom, setCustom] = useState(false);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const range = custom && start && end ? { start, end } : null;

  const { data, isPending, isError } = useQuery({
    queryKey: ['history', days, range?.start, range?.end],
    queryFn: async () =>
      (await api.get<HistoryResponse>(range ? `/dashboard/history/?start_date=${range.start}&end_date=${range.end}` : `/dashboard/history/?days=${days}`)).data,
    staleTime: 60_000,
    enabled: !custom || !!range,
  });

  // El detalle de ejercicios solo existe para los últimos 7 días (/exercise/summary/).
  const showExerciseList = days === 7 && !range;
  const { data: exerciseData } = useQuery({
    queryKey: ['exercise-summary'],
    queryFn: async () => (await api.get<{ total_burned: number; logs: ExerciseLog[] }>('/exercise/summary/')).data,
    staleTime: 60_000,
    enabled: showExerciseList,
  });

  const today = todayIso();
  const list = data?.days ?? [];
  const target = data?.calorie_target ?? goals.kcal;
  // El promedio solo cuenta días completos con registros: hoy va en curso.
  const complete = list.filter((d) => d.date !== today && d.meals_count > 0);
  const includesToday = list.some((d) => d.date === today);
  const avg = (key: 'net_calories' | 'protein_g' | 'carbs_g' | 'fat_g') =>
    complete.length ? complete.reduce((s, d) => s + d[key], 0) / complete.length : 0;
  const avgKcal = complete.length ? Math.round(avg('net_calories')) : null;
  const pastDays = list.filter((d) => d.date !== today).length;
  const sessions = list.reduce((s, d) => s + d.exercises_count, 0);
  const burned = list.reduce((s, d) => s + d.calories_burned, 0);
  const streak = data?.period_summary.streak_days ?? 0;

  const chartDays: ChartDay[] = list.map((d) => ({
    date: d.date,
    label: list.length > 10 ? format(parseISO(d.date), 'd') : WEEKDAYS[parseISO(d.date).getDay()],
    value: d.net_calories,
    today: d.date === today,
  }));

  const diff = avgKcal === null ? 0 : avgKcal - target;

  // Al abrir "Elegir fechas" se parte del periodo actual (el selector nativo siempre muestra una fecha).
  const toggleCustom = () => {
    if (!custom) {
      setStart(toIso(subDays(new Date(), days - 1)));
      setEnd(today);
    }
    setCustom((c) => !c);
  };

  return (
    <>
      <View className="-mt-2">
        <Pressable onPress={toggleCustom} className="self-start py-1" accessibilityRole="button">
          <Text className="font-sans-semibold text-[13px] text-ink-2 underline">
            {custom ? `Volver a ${days === 7 ? 'la semana' : 'el mes'}` : 'Elegir fechas'}
          </Text>
        </Pressable>
        {custom && (
          <View className="mt-2 flex-row flex-wrap items-center gap-2">
            <DateField label="Desde" value={start} max={end || today} onChange={setStart} />
            <Text className="font-sans text-sm text-muted">a</Text>
            <DateField label="Hasta" value={end} min={start || undefined} max={today} onChange={setEnd} />
          </View>
        )}
      </View>

      {custom && !range ? (
        <EmptyNote>Elige la fecha de inicio y la de fin.</EmptyNote>
      ) : isPending ? (
        <Skeleton>
          <SkeletonBlock height={14} width="45%" radius={8} />
          <SkeletonBlock height={52} width="55%" />
          <SkeletonBlock height={160} radius={14} />
          <SkeletonBlock height={14} width="80%" radius={8} />
          <SkeletonBlock height={14} width="65%" radius={8} />
        </Skeleton>
      ) : isError ? (
        <EmptyNote>No se pudo cargar el progreso. Revisa tu conexión e intenta de nuevo.</EmptyNote>
      ) : (
        <>
          <Kpi
            label={complete.length ? `Promedio diario · ${shortDate(complete[0].date)} – ${shortDate(complete[complete.length - 1].date)}` : 'Promedio diario'}
            value={avgKcal}
            sub={
              avgKcal === null ? (
                'Aún no hay días completos registrados en este periodo.'
              ) : (
                <>
                  {diff === 0 ? (
                    `Justo en tu meta de ${formatKcal(target)}.`
                  ) : (
                    <>
                      <B>{formatKcal(Math.abs(diff))} kcal</B> {diff < 0 ? 'por debajo' : 'por encima'} de tu meta de {formatKcal(target)}.
                    </>
                  )}
                  {includesToday && ` Hoy (${weekdayName(today)}) va en curso y no cuenta en el promedio.`}
                  {complete.length < pastDays && ` Registraste ${complete.length} de ${pastDays} días.`}
                  {streak > 1 && ` Racha: ${streak} días seguidos.`}
                </>
              )
            }
          />

          <CaloriesChart days={chartDays} target={target} />

          <View>
            <SectionTitle aside="meta de tu perfil">Macros promedio</SectionTitle>
            {complete.length ? (
              <MacroRows
                values={{ protein: avg('protein_g'), carbs: avg('carbs_g'), fat: avg('fat_g') }}
                goals={{ protein: goals.protein, carbs: goals.carbs, fat: goals.fat }}
              />
            ) : (
              <EmptyNote>Sin días completos para promediar.</EmptyNote>
            )}
          </View>

          <View>
            <SectionTitle aside={sessions ? `${plural(sessions, 'sesión', 'sesiones')} · ${formatKcal(burned)} kcal` : undefined}>
              Ejercicio
            </SectionTitle>
            {!sessions ? (
              <EmptyNote>Sin ejercicio registrado en este periodo.</EmptyNote>
            ) : showExerciseList && exerciseData?.logs.length ? (
              <Ledger
                rows={[...exerciseData.logs]
                  .sort((a, b) => (a.occurred_at ?? '').localeCompare(b.occurred_at ?? ''))
                  .map((e) => ({
                    key: String(e.id),
                    lead: e.occurred_at ? WEEKDAYS[new Date(e.occurred_at).getDay()] : '',
                    label: e.duration_minutes ? `${e.name} · ${e.duration_minutes} min` : e.name,
                    value: formatKcal(e.calories_burned),
                  }))}
              />
            ) : !showExerciseList ? (
              <EmptyNote>El detalle de cada sesión está en Semana.</EmptyNote>
            ) : null}
          </View>
        </>
      )}
    </>
  );
}

/**
 * Selector de fecha nativo. En iOS es el botón compacto del sistema (abre el calendario);
 * en Android, un botón que abre el diálogo de calendario del sistema.
 */
function DateField({
  label, value, min, max, onChange,
}: { label: string; value: string; min?: string; max: string; onChange: (iso: string) => void }) {
  const { colors, scheme } = useTheme();
  const current = value ? parseISO(value) : parseISO(max);
  const minimumDate = min ? parseISO(min) : undefined;
  const maximumDate = parseISO(max);

  if (Platform.OS === 'ios') {
    return (
      <View className="flex-row items-center gap-1">
        <Text className="font-sans text-sm text-muted">{label}</Text>
        <DateTimePicker
          value={current}
          mode="date"
          display="compact"
          locale="es-CO"
          accentColor={colors.ink}
          themeVariant={scheme}
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          onValueChange={(_, d) => onChange(toIso(d))}
          accessibilityLabel={label}
        />
      </View>
    );
  }

  return (
    <Pressable
      onPress={() =>
        DateTimePickerAndroid.open({
          value: current,
          mode: 'date',
          minimumDate,
          maximumDate,
          onValueChange: (_, d) => onChange(toIso(d)),
        })
      }
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value ? shortDate(value) : 'sin elegir'}`}
      className="rounded-lg border border-line bg-card px-3 py-1.5"
    >
      <Text className="font-sans text-sm" style={{ color: value ? colors.ink : colors.muted }}>
        {value ? shortDate(value) : label}
      </Text>
    </Pressable>
  );
}
