import { useEffect, type ReactNode } from 'react';
import { View, type DimensionValue } from 'react-native';
import Animated, {
  useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, cancelAnimation,
} from 'react-native-reanimated';
import { useColors } from '../context/ThemeContext';

/** Bloque gris que late mientras carga (como en las maquetas). Quieto con "reducir movimiento". */
export function SkeletonBlock({ height, width = '100%', radius = 10 }: { height: number; width?: DimensionValue; radius?: number }) {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) return;
    opacity.value = withRepeat(withTiming(0.45, { duration: 700 }), -1, true);
    return () => cancelAnimation(opacity);
  }, [reduceMotion, opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[{ height, width, borderRadius: radius, backgroundColor: colors.skel }, style]} />;
}

/** Contenedor de los bloques: el lector de pantalla lo anuncia como "Cargando". */
export function Skeleton({ gap = 14, children }: { gap?: number; children: ReactNode }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Cargando" style={{ gap }}>
      {children}
    </View>
  );
}
