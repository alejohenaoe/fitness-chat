import { useEffect, useState } from 'react';
import { AccessibilityInfo, AppState, Keyboard, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import api from '../../services/api';
import { useOnline } from '../../services/network';
import { useAppStore } from '../../stores/useAppStore';
import { selectGordo, useCapi } from '../../stores/useCapi';
import { useToast } from '../../stores/useToast';
import { useColors } from '../../context/ThemeContext';
import { targetsOf } from '../../utils/targets';
import { capiBubble, capiMood, daysOverGoal, isAsleep, isMetaToday } from '../../utils/capiMood';
import type { DayHistory } from '../../types';
import { Capi } from './Capi';
import { openCapiDevMenu } from './capiDevMenu';
import { TAB_BAR_ROW } from '../../constants/layout';

/** Ancho de Capi en la barra de pestañas (pedido; se ajusta a píxeles exactos, ver `capiSize`). */
const CAPI_W = 46;
/** Cada cuánto se revisa si Capi ya se durmió. */
const SLEEP_CHECK_MS = 5000;

/**
 * Días pasados de la meta (D3), guardados en useCapi para la barra, los momentos y Capi grande.
 * Se pide una vez por día; sin conexión espera sola. Va en app/(tabs)/_layout.tsx, que no se
 * desmonta con el teclado.
 */
export function useSyncDaysOver(enabled: boolean) {
  const today = format(new Date(), 'yyyy-MM-dd');
  const { data } = useQuery({
    queryKey: ['capi-days-over', today],
    queryFn: async () =>
      daysOverGoal((await api.get<{ days: DayHistory[] }>('/dashboard/history/?days=8')).data.days),
    enabled,
    staleTime: 30 * 60_000,
  });
  useEffect(() => {
    if (data != null) useCapi.getState().setDaysOver(data);
  }, [data]);
}

/**
 * Capi en el centro de la barra de pestañas (entre Progreso y Diario). Al tocarlo habla
 * (la burbuja la pinta <CapiBubble />) o, si duerme, se despierta y saluda.
 */
export function CapiTabSlot() {
  const online = useOnline();
  const user = useAppStore((s) => s.user);
  const isAiTyping = useAppStore((s) => s.isAiTyping);
  const progress = useAppStore((s) => s.dailyProgress);
  const todayLoading = useAppStore((s) => s.todayLoading);
  const empty = useAppStore((s) => s.todayMeals.length + s.todayExercises.length === 0);
  const recording = useCapi((s) => s.recording);
  const transcribing = useCapi((s) => s.transcribing);
  const scanning = useCapi((s) => s.scanning);
  const worried = useCapi((s) => s.worried);
  const moments = useCapi((s) => s.moments);
  const lastTouch = useCapi((s) => s.lastTouch);
  const bubbleOpen = useCapi((s) => s.bubble !== null);
  const devState = useCapi((s) => s.devState);
  const daysOver = useCapi((s) => s.daysOver);
  const gordoNow = useCapi(selectGordo);
  // Mientras Capi come o corre, o está grande en el centro de Hoy, su hueco queda vacío.
  const away = useCapi((s) => s.lead !== null || s.stageShown);
  const [now, setNow] = useState(() => new Date());

  // Revisar cada pocos segundos si ya se durmió; al volver a la app cuenta como un toque.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), SLEEP_CHECK_MS);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        useCapi.getState().touch();
        setNow(new Date());
      }
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);

  const target = targetsOf(user?.profile).kcal;
  const remaining = target - progress.caloriesConsumed + progress.caloriesBurned;
  const mood = capiMood({
    happy: moments.feliz,
    recording,
    scanning,
    thinking: isAiTyping || transcribing,
    offline: !online,
    worried,
    greeting: moments.saluda,
    walking: moments.camina,
    asleep: isAsleep(now, lastTouch),
    daysOver,
    metaToday: !todayLoading && !empty && isMetaToday(remaining),
  });
  // TEMPORAL (Fase C): el menú de prueba (mantener presionado, solo en desarrollo) puede forzar gordito o un estado.
  const state = devState ?? mood.state;
  const gordo = gordoNow;
  const text = capiBubble(state, { gordo, transcribing, offline: !online, empty, remaining });

  const onPress = () => {
    const capi = useCapi.getState();
    if (state === 'duerme') {
      // Al tocarlo se despierta y saluda (sin burbuja).
      capi.touch();
      capi.play('saluda');
      capi.hideBubble();
      setNow(new Date());
      return;
    }
    if (bubbleOpen) {
      capi.hideBubble();
      return;
    }
    capi.showBubble(text);
    AccessibilityInfo.announceForAccessibility(text);
  };

  return (
    <Pressable
      onPress={onPress}
      onLongPress={__DEV__ ? openCapiDevMenu : undefined}
      accessibilityRole="button"
      accessibilityLabel={`Capi, tu compañero: ${text}`}
      accessibilityHint={state === 'duerme' ? 'Toca para despertarlo' : 'Toca para que te hable'}
      className="flex-1 items-center justify-end"
      style={{ minHeight: TAB_BAR_ROW }}
    >
      {/* key: cada estado empieza en su primer cuadro. */}
      {away ? null : <Capi key={`${state}-${gordo}`} state={state} gordo={gordo} width={CAPI_W} />}
    </Pressable>
  );
}

/** La burbuja de Capi, encima de la barra de pestañas y centrada. */
export function CapiBubble() {
  const text = useCapi((s) => s.bubble);
  const toastOn = useToast((s) => s.toast !== null);
  const colors = useColors();
  const insets = useSafeAreaInsets();

  // En Android la barra se esconde con el teclado: la burbuja se cierra con ella.
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => useCapi.getState().hideBubble());
    return () => sub.remove();
  }, []);

  if (!text || toastOn) return null;

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        // Barra: 6 pt arriba + la fila + el borde inferior (mín. 6 pt); 8 pt de aire.
        bottom: Math.max(insets.bottom, 6) + 6 + TAB_BAR_ROW + 8,
        alignItems: 'center',
      }}
    >
      <View
        style={{
          maxWidth: 240,
          marginHorizontal: 16,
          backgroundColor: colors.card,
          borderColor: colors.line,
          borderWidth: 1,
          borderRadius: 14,
          paddingHorizontal: 11,
          paddingVertical: 8,
          shadowColor: '#000',
          shadowOpacity: 0.18,
          shadowRadius: 9,
          shadowOffset: { width: 0, height: 8 },
          elevation: 4,
        }}
      >
        <Text style={{ color: colors.ink, fontSize: 13, lineHeight: 17.5, fontFamily: 'Barlow_400Regular', textAlign: 'center' }}>
          {text}
        </Text>
      </View>
    </View>
  );
}
