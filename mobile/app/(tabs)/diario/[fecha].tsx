import { useEffect, useMemo } from 'react';
import { View, Text, Pressable, ScrollView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import api from '../../../src/services/api';
import { useAppStore } from '../../../src/stores/useAppStore';
import { ChatMessage } from '../../../src/components/chat/ChatMessage';
import { B, EmptyNote, Kpi, MacroRows, SectionTitle } from '../../../src/components/progress/parts';
import { formatKcal } from '../../../src/utils/format';
import { targetsOf } from '../../../src/utils/targets';
import { remainingByMessage } from '../../../src/utils/remaining';
import { longDay, relativeDay, todayIso } from '../../../src/utils/days';
import type { ChatSession, DayHistory, ExerciseLog, MealLog } from '../../../src/types';
import { useColors } from '../../../src/context/ThemeContext';
import { OfflineBanner } from '../../../src/components/OfflineBanner';
import { Skeleton, SkeletonBlock } from '../../../src/components/Skeleton';

/** Un día del Diario: resumen, macros y su conversación (solo lectura). */
export default function DiaDetalle() {
  const colors = useColors();
  const { fecha = '' } = useLocalSearchParams<{ fecha: string }>();
  const goals = targetsOf(useAppStore((s) => s.user?.profile));
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(fecha);
  const isToday = fecha === todayIso();
  const enabled = valid && !isToday;

  // Hoy no tiene detalle aquí: se ve en la pestaña Hoy. Una fecha inválida vuelve al Diario.
  useEffect(() => {
    if (!valid) router.replace('/diario');
    else if (isToday) router.navigate('/(tabs)/hoy');
  }, [valid, isToday]);

  const day = useQuery({
    queryKey: ['day', fecha],
    queryFn: async () => (await api.get<{ days: DayHistory[] }>(`/dashboard/history/?start_date=${fecha}&end_date=${fecha}`)).data.days[0],
    enabled,
  });
  const session = useQuery({
    queryKey: ['day-session', fecha],
    queryFn: async () => {
      try {
        return (await api.get<ChatSession>(`/chat/sessions/${fecha}/`)).data;
      } catch (e) {
        if ((e as AxiosError)?.response?.status === 404) return null; // ese día no hubo conversación
        throw e;
      }
    },
    enabled,
  });
  const meals = useQuery({
    queryKey: ['day-meals', fecha],
    queryFn: async () => (await api.get<{ logs: MealLog[] }>(`/nutrition/date/${fecha}/`)).data.logs,
    enabled,
  });
  const exercises = useQuery({
    queryKey: ['day-exercises', fecha],
    queryFn: async () => (await api.get<{ logs: ExerciseLog[] }>(`/exercise/date/${fecha}/`)).data.logs,
    enabled,
  });

  const messages = useMemo(() => session.data?.messages ?? [], [session.data]);
  const remaining = useMemo(
    () => remainingByMessage(messages, meals.data ?? [], exercises.data ?? [], goals.kcal),
    [messages, meals.data, exercises.data, goals.kcal],
  );

  if (!enabled) return null;

  const d = day.data;
  const rel = relativeDay(fecha);
  const diff = d ? d.net_calories - goals.kcal : 0;

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <OfflineBanner />
      <View className="px-[14px] pb-1 pt-2">
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/diario'))}
          accessibilityRole="button"
          accessibilityLabel="Volver al Diario"
          hitSlop={8}
          className="flex-row items-center self-start py-1 active:opacity-60"
        >
          <Ionicons name={Platform.OS === 'ios' ? 'chevron-back' : 'arrow-back'} size={20} color={colors.ink2} />
          <Text className="ml-0.5 font-sans-semibold text-sm text-ink-2">Diario</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 24, paddingTop: 8, gap: 20 }}>
        <Text className="font-num-bold text-[26px] uppercase leading-[28px] text-ink" accessibilityRole="header">
          {rel ? `${rel} · ` : ''}{longDay(fecha)}
        </Text>

        {day.isPending ? (
          <Skeleton>
            <SkeletonBlock height={52} width="55%" />
            <SkeletonBlock height={90} radius={14} />
          </Skeleton>
        ) : day.isError || !d ? (
          <EmptyNote>No se pudo cargar este día. Revisa tu conexión e intenta de nuevo.</EmptyNote>
        ) : (
          <>
            <Kpi
              label="Calorías netas"
              value={d.net_calories}
              sub={
                <>
                  <B>{formatKcal(Math.abs(diff))} kcal</B> {diff <= 0 ? 'por debajo' : 'por encima'} de tu meta de {formatKcal(goals.kcal)}.
                  {` Comiste ${formatKcal(d.calories_consumed)}${d.calories_burned > 0 ? ` y quemaste ${formatKcal(d.calories_burned)}` : ''}.`}
                </>
              }
            />
            <View>
              <SectionTitle aside="meta de tu perfil">Macros del día</SectionTitle>
              <MacroRows
                values={{ protein: d.protein_g, carbs: d.carbs_g, fat: d.fat_g }}
                goals={{ protein: goals.protein, carbs: goals.carbs, fat: goals.fat }}
              />
            </View>
          </>
        )}

        <View>
          <SectionTitle>Conversación</SectionTitle>
          {session.isPending ? (
            <Skeleton>
              <SkeletonBlock height={90} radius={14} />
            </Skeleton>
          ) : messages.length ? (
            <View className="gap-3">
              {messages.map((m, i) => (
                <ChatMessage key={m.id ?? i} message={m} remaining={m.id != null ? remaining.get(m.id) : undefined} />
              ))}
            </View>
          ) : (
            <EmptyNote>Ese día no hubo conversación en el chat.</EmptyNote>
          )}
        </View>

        <Text className="border-t border-line pt-3 font-sans text-[13px] leading-[18px] text-muted">
          ¿Olvidaste algo? Cuéntaselo al chat en Hoy, por ejemplo: «el {longDay(fecha).split(' ')[0].toLowerCase()} en la noche cené salmón al horno con espárragos».
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
