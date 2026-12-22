import { useEffect } from 'react';
import { AccessibilityInfo, Platform, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSegments } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { useToast } from '../stores/useToast';
import { ON_VOLT } from '../theme/colors';

const DURATION = 2400;
// En Android el aviso va abajo, encima de la barra de pestañas y del campo del chat (maquetas).
const TAB_BAR = 68; // incluye el hueco de Capi (TabBar.tsx)
const ABOVE_INPUT = 76;

/**
 * Avisos breves como en las maquetas: arriba con un check volt en iOS; abajo, tipo
 * snackbar, en Android. Las animaciones respetan "reducir movimiento" del sistema.
 * El de la raíz anuncia y cierra el aviso; una ventana Modal (que tapa la raíz) pinta
 * su propia copia con `mirror`, que solo lo muestra.
 */
export function Toaster({ mirror = false }: { mirror?: boolean }) {
  const toast = useToast((s) => s.toast);
  const hide = useToast((s) => s.hide);
  const insets = useSafeAreaInsets();
  const inApp = useSegments()[0] === '(tabs)';

  useEffect(() => {
    if (!toast || mirror) return;
    AccessibilityInfo.announceForAccessibility(toast.text);
    const timer = setTimeout(() => hide(toast.id), DURATION);
    return () => clearTimeout(timer);
  }, [toast, hide, mirror]);

  if (!toast) return null;

  if (Platform.OS === 'ios') {
    return (
      <Animated.View
        key={toast.id}
        entering={FadeInUp.duration(220)}
        exiting={FadeOut.duration(180)}
        pointerEvents="none"
        style={[{ position: 'absolute', left: 16, right: 16, top: insets.top + 6 }, SHADOW]}
      >
        <View accessibilityRole="alert" className="flex-row items-center gap-2.5 rounded-2xl bg-night px-4 py-3">
          <View className="h-5 w-5 items-center justify-center rounded-full bg-volt">
            <Svg width={12} height={12} viewBox="0 0 24 24">
              <Path d="m5 12 5 5 9-10" stroke={ON_VOLT} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
          </View>
          <Text className="flex-1 font-sans-semibold text-sm text-night-ink">{toast.text}</Text>
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      key={toast.id}
      entering={FadeInUp.duration(220)}
      exiting={FadeOut.duration(180)}
      pointerEvents="none"
      style={[
        { position: 'absolute', left: 12, right: 12, bottom: insets.bottom + (inApp ? TAB_BAR + ABOVE_INPUT : 16) },
        SHADOW,
      ]}
    >
      <View accessibilityLiveRegion="polite" className="rounded-md bg-night px-4 py-3.5">
        <Text className="font-sans text-sm text-night-ink">{toast.text}</Text>
      </View>
    </Animated.View>
  );
}

const SHADOW = { shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 8 };
