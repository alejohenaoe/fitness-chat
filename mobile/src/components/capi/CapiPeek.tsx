// Capi V1: con la meta cumplida, al empezar a escribir en Registrar (una vez al día y si el
// interruptor de Perfil está encendido), Capi «en la meta» se sienta sobre el borde del campo,
// junto a enviar, y dice su frase 7 s (useCapi: PEEK_BUBBLE_MS). Se baja al enviar o al borrar el texto. No frena el envío:
// no recibe toques. Lo controla ChatInput (useCapi.showPeek / hidePeek).
import { useEffect } from 'react';
import { AccessibilityInfo, Text, View } from 'react-native';
import Animated, {
  Easing, FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { selectGordo, useCapi } from '../../stores/useCapi';
import { CAPI_PEEK } from './frames';
import { Capi, capiSize } from './Capi';
import { useCapiBubbleColors } from './bubbleColors';

/** Ancho de Capi sentado (pedido; se ajusta a píxeles exactos), el mismo que en la barra. */
const PEEK_W = 46;
/** Cuántos puntos de Capi bajan del borde del campo (se ve sentado sobre él). */
const SEAT = 6;
/** Centro del botón de enviar desde el borde derecho del campo: relleno 5 + medio botón de 40 (ChatInput). */
const SEND_CENTER = 5 + 20;

export function CapiPeek() {
  const peek = useCapi((s) => s.peek);
  const bubble = useCapi((s) => s.peekBubble);
  const gordo = useCapi(selectGordo);
  const colors = useCapiBubbleColors();
  const reduceMotion = useReducedMotion();
  // El tamaño exacto cambia con la densidad de cada pantalla (iPhone ~49 pt, otros ~37 pt): se centra
  // sobre enviar con su ancho real, no pegado al borde.
  const size = capiSize(PEEK_W);
  const drop = size.height * 0.6;
  const y = useSharedValue(drop);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (peek === 'in') {
      // Sube desde el borde (0,55 s).
      y.value = reduceMotion ? 0 : drop;
      opacity.value = 0;
      y.value = withTiming(0, { duration: CAPI_PEEK.enterMs, easing: Easing.out(Easing.back(1.4)) });
      opacity.value = withTiming(1, { duration: CAPI_PEEK.enterMs / 2 });
      AccessibilityInfo.announceForAccessibility(CAPI_PEEK.text);
    } else if (peek === 'out') {
      // Se baja (0,4 s).
      if (!reduceMotion) y.value = withTiming(drop, { duration: CAPI_PEEK.exitMs, easing: Easing.in(Easing.ease) });
      opacity.value = withTiming(0, { duration: CAPI_PEEK.exitMs });
    }
  }, [peek, drop, reduceMotion, y, opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateY: y.value }] }));
  if (!peek) return null;

  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', right: SEND_CENTER - size.width / 2, bottom: '100%', marginBottom: -SEAT, flexDirection: 'row', alignItems: 'center', gap: 6 }}
    >
      {bubble && peek === 'in' && (
        <Animated.View
          entering={FadeIn.delay(CAPI_PEEK.enterMs / 2).duration(250)}
          exiting={FadeOut.duration(250)}
          style={{
            maxWidth: 230,
            marginBottom: SEAT,
            backgroundColor: colors.bg,
            borderColor: colors.border,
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
          <Text style={{ color: colors.text, fontSize: 13, lineHeight: 17.5, fontFamily: 'Barlow_400Regular' }}>{CAPI_PEEK.text}</Text>
        </Animated.View>
      )}
      <Animated.View style={style}>
        <Capi state={CAPI_PEEK.state} gordo={gordo} width={PEEK_W} />
      </Animated.View>
    </View>
  );
}
