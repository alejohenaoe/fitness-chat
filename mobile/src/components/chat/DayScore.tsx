import { useState, useRef, useEffect, useMemo } from 'react';
import { View, Text, Pressable, Modal, ScrollView, Platform, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppStore } from '../../stores/useAppStore';
import { useColors } from '../../context/ThemeContext';
import { showToast } from '../../stores/useToast';
import { Toaster } from '../Toaster';
import { SwipeRow, TrashIcon } from './LogRow';
import { useLogManager } from '../../hooks/useLogManager';
import { buildDayRows } from '../../utils/dayRows';
import { targetsOf } from '../../utils/targets';
import { formatClockTime, formatKcal } from '../../utils/format';

const MACROS = [
  { key: 'proteinG' as const, target: 'protein' as const, label: 'Proteína', color: 'bg-protein' },
  { key: 'carbsG' as const, target: 'carbs' as const, label: 'Carbos', color: 'bg-carbs' },
  { key: 'fatG' as const, target: 'fat' as const, label: 'Grasas', color: 'bg-fat' },
];

export function DayScore() {
  const dailyProgress = useAppStore((s) => s.dailyProgress);
  const user = useAppStore((s) => s.user);
  const isAiTyping = useAppStore((s) => s.isAiTyping);
  const { meals, exercises, deleteMeal, deleteExercise } = useLogManager();

  const [open, setOpen] = useState(false);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [flashText, setFlashText] = useState('');
  const [flashBurn, setFlashBurn] = useState(false);
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  // Con letra grande del sistema el detalle se apila (si no, los textos se montan unos sobre otros).
  const bigText = useWindowDimensions().fontScale >= 1.2;

  const goals = targetsOf(user?.profile);
  const target = goals.kcal;
  const remaining = target - dailyProgress.caloriesConsumed + dailyProgress.caloriesBurned;
  const over = remaining < 0;
  const rows = useMemo(() => buildDayRows(meals, exercises), [meals, exercises]);
  const macros = MACROS.map((m) => ({ ...m, value: dailyProgress[m.key], goal: goals[m.target] }));

  // Flash badge: show briefly when AI registers food/exercise
  const before = useRef<{ eaten: number; burned: number } | null>(null);
  useEffect(() => {
    if (isAiTyping) {
      before.current = { eaten: dailyProgress.caloriesConsumed, burned: dailyProgress.caloriesBurned };
    }
  }, [isAiTyping]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const b = before.current;
    if (!b) return;
    const ate = dailyProgress.caloriesConsumed - b.eaten;
    const burned = dailyProgress.caloriesBurned - b.burned;
    if (ate <= 0 && burned <= 0) return;
    before.current = null;
    setFlashText(ate > 0 ? `+${formatKcal(ate)}` : `−${formatKcal(burned)}`);
    setFlashBurn(ate <= 0);
  }, [dailyProgress.caloriesConsumed, dailyProgress.caloriesBurned]);

  useEffect(() => {
    if (!flashText) return;
    const timer = setTimeout(() => setFlashText(''), 2000);
    return () => clearTimeout(timer);
  }, [flashText]);

  const remove = async (id: string, action: () => Promise<void>, done: string) => {
    setDeleting(id);
    try {
      await action();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      showToast(done);
    } catch {
      showToast('No se pudo borrar. Intenta de nuevo.');
    } finally {
      setDeleting(null);
    }
  };

  return (
    <>
      {/* Compact bar */}
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${over ? 'Te pasaste por' : 'Quedan'} ${formatKcal(Math.abs(remaining))} kilocalorías hoy`}
        accessibilityHint="Abre el detalle del día y tus registros"
        className="mx-2.5 mt-1 h-12 rounded-[14px] bg-night flex-row items-center pl-3.5 pr-3 gap-2.5"
      >
        <Text className="font-num-semibold text-[11px] uppercase text-night-muted">
          {over ? 'Te pasaste' : 'Quedan'}
        </Text>
        <View className="flex-row items-baseline gap-1">
          <Text className="font-num-bold text-[26px] leading-none text-night-ink">
            {formatKcal(Math.abs(remaining))}
          </Text>
          <Text className="font-num-semibold text-[13px] text-night-muted">kcal</Text>
          {flashText ? (
            <View className={`ml-1 rounded-full px-[7px] py-[2px] ${flashBurn ? 'bg-volt' : 'bg-night-rule'}`}>
              <Text className={`font-num-bold text-[12px] ${flashBurn ? 'text-on-volt' : 'text-night-ink'}`}>
                {flashText}
              </Text>
            </View>
          ) : null}
        </View>
        <View className="flex-1 flex-row gap-[5px]">
          {macros.map((m) => (
            <View key={m.key} className="h-1 flex-1 rounded bg-night-track overflow-hidden">
              <View
                className={`h-full rounded ${m.color}`}
                style={{ width: `${Math.min(100, m.goal > 0 ? (m.value / m.goal) * 100 : 0)}%` }}
              />
            </View>
          ))}
        </View>
        <Text className="text-night-muted text-base">▾</Text>
      </Pressable>

      {/* Expanded detail panel */}
      <Modal
        visible={open}
        transparent
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => setOpen(false)}
      >
        {/* Los gestos (deslizar para borrar) necesitan su propia raíz dentro de un Modal. */}
        <GestureHandlerRootView style={{ flex: 1 }}>
          {/* Backdrop */}
          <Pressable
            style={{
              position: 'absolute',
              top: 0, left: 0, right: 0, bottom: 0,
              backgroundColor: colors.scrim,
            }}
            onPress={() => setOpen(false)}
            accessibilityLabel="Cerrar"
          />
          {/* Panel */}
          <View style={{ paddingTop: insets.top }}>
            <View className="mx-2.5 mt-1 bg-night rounded-[20px] px-[18px] pb-3 pt-3.5">
              {/* Header (tap to close) */}
              <Pressable onPress={() => setOpen(false)} accessibilityRole="button" accessibilityLabel="Ocultar detalle del día">
                <View className={bigText ? 'gap-2' : 'flex-row items-end justify-between gap-3'}>
                  <View>
                    <Text className="font-num-semibold text-[12px] uppercase text-night-muted">
                      {over ? 'Te pasaste por' : 'Quedan hoy'}
                    </Text>
                    <View className="flex-row items-baseline gap-1">
                      <Text className={`font-num-bold text-[60px] text-night-ink ${bigText ? '' : 'leading-[0.9]'}`}>
                        {formatKcal(Math.abs(remaining))}
                      </Text>
                      <Text className="font-num-semibold text-[18px] text-night-muted"> kcal</Text>
                    </View>
                  </View>
                  <View className={bigText ? 'flex-row flex-wrap gap-x-4 gap-y-1' : 'items-end gap-[3px] pb-1'}>
                    {[
                      ['Meta', formatKcal(target)],
                      ['Comido', formatKcal(dailyProgress.caloriesConsumed)],
                      ['Ejercicio', dailyProgress.caloriesBurned > 0 ? `−${formatKcal(dailyProgress.caloriesBurned)}` : '0'],
                    ].map(([label, value]) => (
                      <Text key={label} className="text-[12px] text-night-muted">
                        {label}{' '}
                        <Text className="font-num-semibold text-[15px] text-night-ink">{value}</Text>
                      </Text>
                    ))}
                  </View>
                </View>

                {/* Macro bars */}
                <View className="mt-3.5 flex-row gap-3">
                  {macros.map(({ value, goal, ...m }) => (
                    <View key={m.key} className="flex-1">
                      <View className={bigText ? 'mb-1' : 'flex-row justify-between mb-1'}>
                        <Text className="text-xs text-night-text">{m.label}</Text>
                        <Text className="text-xs text-night-text">
                          <Text className="font-num-semibold text-sm text-night-ink">{Math.round(value)}</Text>
                          {` / ${goal} g`}
                        </Text>
                      </View>
                      <View className="h-1 rounded bg-night-track overflow-hidden">
                        <View
                          className={`h-full rounded ${m.color}`}
                          style={{ width: `${Math.min(100, goal > 0 ? (value / goal) * 100 : 0)}%` }}
                        />
                      </View>
                    </View>
                  ))}
                </View>

                <View className="mt-2.5 flex-row items-center justify-center gap-1.5">
                  <Text className="text-[12px] text-night-muted">
                    {rows.length ? 'Ocultar registros' : 'Aún no hay registros hoy'}
                  </Text>
                  <Text className="text-night-muted text-xs">▴</Text>
                </View>
              </Pressable>

              {/* Entry list */}
              {rows.length > 0 && (
                <>
                  <Text className="mt-2 text-center text-[12px] text-night-muted">
                    {Platform.OS === 'ios'
                      ? 'Desliza un registro a la izquierda para borrarlo'
                      : 'Desliza un registro hacia un lado para borrarlo'}
                  </Text>
                  <ScrollView
                    className="mt-1.5 border-t border-night-track"
                    style={{ maxHeight: 300 }}
                    showsVerticalScrollIndicator={false}
                  >
                    {rows.map((row) => {
                      const expandable = row.kind === 'meal' && row.items.length > 1;
                      const expanded = openRow === row.key;
                      const kcal = `${row.kind === 'exercise' ? '−' : ''}${formatKcal(row.kcal)}`;
                      const time = formatClockTime(row.time);
                      const deleteRow = () =>
                        row.kind === 'meal'
                          ? remove(row.key, async () => {
                              for (const item of row.items) await deleteMeal(item.id!);
                            }, 'Registro borrado')
                          : remove(row.key, () => deleteExercise(row.item.id!), 'Registro borrado');
                      return (
                        <View key={row.key} className="border-b border-night-rule">
                          <View className="flex-row items-center bg-night">
                            <View className="flex-1 overflow-hidden">
                              <SwipeRow
                                label={row.label}
                                a11yLabel={`${time}, ${row.label}, ${kcal} kilocalorías`}
                                disabled={deleting !== null}
                                onDelete={deleteRow}
                              >
                                <Text className="font-num w-[36px] text-sm text-night-muted">{time}</Text>
                                <Text className="flex-1 text-sm text-night-ink" numberOfLines={1}>
                                  {row.label}
                                </Text>
                                <Text
                                  className={`font-num text-base font-semibold ${row.kind === 'exercise' ? 'text-volt' : 'text-night-ink'}`}
                                >
                                  {kcal}
                                </Text>
                              </SwipeRow>
                            </View>
                            {expandable && (
                              <Pressable
                                onPress={() => setOpenRow(expanded ? null : row.key)}
                                accessibilityRole="button"
                                accessibilityLabel="Ver ingredientes"
                                accessibilityState={{ expanded }}
                                hitSlop={6}
                                className="ml-1 h-8 w-8 items-center justify-center rounded-lg"
                              >
                                <Text className="text-night-icon text-sm">{expanded ? '▴' : '▾'}</Text>
                              </Pressable>
                            )}
                          </View>
                          {expandable && expanded && (
                            <View className="pb-2 pl-12">
                              {row.items.map((item) => (
                                <View key={item.id} className="flex-row items-center gap-2.5">
                                  <Text className="flex-1 text-[13px] text-night-text" numberOfLines={1}>
                                    {item.name}
                                  </Text>
                                  <Text className="font-num text-sm text-night-ink">{formatKcal(item.calories)}</Text>
                                  <Pressable
                                    disabled={deleting !== null}
                                    onPress={() => remove(`m-${item.id}`, () => deleteMeal(item.id!), `${item.name} borrado`)}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Borrar ${item.name}`}
                                    className="h-8 w-8 items-center justify-center rounded-lg"
                                    style={{ opacity: deleting !== null ? 0.4 : 1 }}
                                  >
                                    <TrashIcon color={colors.nightIcon} />
                                  </Pressable>
                                </View>
                              ))}
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </ScrollView>
                </>
              )}
            </View>
          </View>
          <Toaster mirror />
        </GestureHandlerRootView>
      </Modal>
    </>
  );
}
