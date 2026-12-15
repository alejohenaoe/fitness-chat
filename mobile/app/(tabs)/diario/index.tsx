import { useState } from 'react';
import { View, Text, Pressable, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import api from '../../../src/services/api';
import { useAppStore } from '../../../src/stores/useAppStore';
import { EmptyNote, ScreenTitle } from '../../../src/components/progress/parts';
import { formatKcal } from '../../../src/utils/format';
import { targetsOf } from '../../../src/utils/targets';
import { monthName, relativeDay, shortWeekday, todayIso } from '../../../src/utils/days';
import type { DayHistory } from '../../../src/types';
import { useColors } from '../../../src/context/ThemeContext';
import { OfflineBanner } from '../../../src/components/OfflineBanner';
import { Skeleton, SkeletonBlock } from '../../../src/components/Skeleton';

const PAGE = 30;

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** "3 comidas · trote 5 km" a partir de los tipos de comida y ejercicios del día. */
const describe = (d: DayHistory) => {
  const meals = d.meal_types?.length ?? (d.meals_count ? 1 : 0);
  const parts: string[] = [];
  if (meals) parts.push(`${meals} ${meals === 1 ? 'comida' : 'comidas'}`);
  const names = d.exercise_names ?? [];
  parts.push(names.length ? names.map(lowerFirst).join(', ') : 'sin ejercicio');
  return parts.join(' · ');
};

const hasData = (d: DayHistory) => d.meals_count > 0 || d.exercises_count > 0;

export default function DiarioScreen() {
  const colors = useColors();
  const goal = targetsOf(useAppStore((s) => s.user?.profile)).kcal;
  const [days, setDays] = useState(PAGE);

  const [refreshing, setRefreshing] = useState(false);
  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ['diary', days],
    queryFn: async () => (await api.get<{ days: DayHistory[] }>(`/dashboard/history/?days=${days}`)).data.days,
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });

  const pullRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  // Más reciente primero. Los días vacíos más antiguos que el primer registro no se muestran
  // (para alguien nuevo serían 30 filas vacías); los vacíos entre días con registros sí.
  const list = [...(data ?? [])].reverse();
  const lastWithData = list.map(hasData).lastIndexOf(true);
  const visible = list.slice(0, Math.max(lastWithData + 1, 1));
  const today = todayIso();

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <OfflineBanner />
      <View className="px-[18px] pb-1 pt-2">
        <ScreenTitle>Diario</ScreenTitle>
      </View>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 24, paddingTop: 8 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={pullRefresh} tintColor={colors.muted} />}
      >
        {isPending ? (
          <Skeleton gap={18}>
            {[0, 1, 2, 3].map((i) => <SkeletonBlock key={i} height={44} />)}
          </Skeleton>
        ) : isError ? (
          <EmptyNote>No se pudo cargar el diario. Revisa tu conexión e intenta de nuevo.</EmptyNote>
        ) : lastWithData < 0 ? (
          <EmptyNote>Todavía no hay días registrados. Cuando le cuentes al chat lo que comes, aquí aparecerá cada día.</EmptyNote>
        ) : (
          <>
            <View className="flex-row items-center gap-2">
              <View className="h-2.5 w-[1.5px] rounded-sm bg-ink" />
              <Text className="font-sans text-[12.5px] text-muted">tu meta de {formatKcal(goal)} kcal</Text>
            </View>
            {visible.map((d, i) => {
              const month = monthName(d.date);
              const header = i === 0 || monthName(visible[i - 1].date) !== month ? month : null;
              const rel = relativeDay(d.date);
              const isToday = d.date === today;
              const empty = !hasData(d);
              const width = Math.min(100, (d.net_calories / (goal * 1.25)) * 100);
              return (
                <View key={d.date}>
                  {header && (
                    <Text className="mb-5 mt-6 font-num-semibold text-[12.5px] uppercase tracking-[1.5px] text-muted">{header}</Text>
                  )}
                  <Pressable
                    disabled={empty}
                    onPress={() => (isToday ? router.navigate('/(tabs)/hoy') : router.push(`/diario/${d.date}`))}
                    accessibilityRole="button"
                    accessibilityLabel={
                      empty
                        ? `${rel || shortWeekday(d.date)} ${Number(d.date.slice(8))}: sin registros`
                        : `${rel || shortWeekday(d.date)} ${Number(d.date.slice(8))}: ${describe(d)}, ${formatKcal(d.net_calories)} kilocalorías netas`
                    }
                    className="flex-row items-center gap-3 border-b border-line py-[11px] active:opacity-60"
                  >
                    <View className="w-10">
                      <Text className="font-num-semibold text-[11.5px] uppercase tracking-[1px] text-muted">{rel || shortWeekday(d.date)}</Text>
                      <Text className={`mt-[3px] font-num-bold text-[26px] leading-[26px] ${empty ? 'text-muted' : 'text-ink'}`}>
                        {Number(d.date.slice(8))}
                      </Text>
                    </View>
                    <View className="min-w-0 flex-1 gap-[7px]">
                      <Text numberOfLines={1} className={`font-sans text-sm ${empty ? 'text-muted' : 'text-ink-2'}`}>
                        {empty ? 'Sin registros' : (
                          <>
                            {isToday && <Text className="font-sans-semibold text-ink">En curso · </Text>}
                            {describe(d)}
                          </>
                        )}
                      </Text>
                      {!empty && (
                        <View className="h-1 justify-center">
                          <View className="h-1 overflow-hidden rounded bg-line-2">
                            <View className={`h-full rounded ${isToday ? 'bg-volt' : 'bg-ink'}`} style={{ width: `${width}%` }} />
                          </View>
                          {/* rayita de la meta: al 80 % del ancho (la barra llega hasta 125 % de la meta) */}
                          <View className="absolute w-[1.5px] rounded-sm bg-ink" style={{ left: '80%', top: -3, bottom: -3 }} />
                        </View>
                      )}
                    </View>
                    {!empty && (
                      <View className="min-w-[50px] items-end">
                        <Text className="font-num-bold text-xl leading-[21px] text-ink">{formatKcal(d.net_calories)}</Text>
                        <Text className="font-num-semibold text-[11.5px] text-muted">kcal netas</Text>
                      </View>
                    )}
                    {empty ? <View className="w-4" /> : <Ionicons name="chevron-forward" size={16} color={colors.muted} />}
                  </Pressable>
                </View>
              );
            })}
            {/* Solo si el día más antiguo cargado tiene registros: puede haber más atrás. */}
            {lastWithData === list.length - 1 && (
              <Pressable onPress={() => setDays((n) => n + PAGE)} disabled={isFetching} className="mt-3 self-center py-2" accessibilityRole="button">
                <Text className="font-sans-semibold text-[13px] text-ink-2 underline">
                  {isFetching ? 'Cargando…' : `Ver ${PAGE} días anteriores`}
                </Text>
              </Pressable>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
