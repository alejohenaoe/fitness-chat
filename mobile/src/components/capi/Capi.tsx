import { useEffect, useMemo, useState } from 'react';
import { AppState, Image, PixelRatio, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import { CAPI_GRID, CAPI_RUNNER, CAPI_STATES, type CapiState } from './frames';
import { CAPI_PALETTE, CAPI_PIXELS } from './pixels';

/**
 * Cómo se dibuja Capi (elegido en C.1, opción C, probando en iPhone y Android):
 * - `png` cuando el PNG (8×) llega cerca del tamaño pedido: se reduce a un múltiplo exacto
 *   (k divide 8) para no mezclar colores. En el iPhone fue lo más nítido.
 * - `svg` cuando no (lo grande, como comiendo y celebración, y los tamaños que en Android caen
 *   entre dos k del PNG): cada cuadro como cuadritos de color, nítido con cualquier k entero.
 */
type CapiRenderer = 'png' | 'svg';

const PNG_KS = [1, 2, 4, 8];
/** El PNG se usa si queda a un 10 % o menos del tamaño pedido. */
const PNG_TOLERANCE = 0.1;

export interface CapiSize {
  renderer: CapiRenderer;
  /** Píxeles reales de la pantalla por cada píxel del dibujo. */
  k: number;
  width: number;
  height: number;
}

/**
 * Tamaño en puntos más cercano a `targetWidth` en el que cada píxel del dibujo ocupa
 * exactamente k píxeles reales, y con qué se dibuja.
 */
export function capiSize(targetWidth: number): CapiSize {
  const ratio = PixelRatio.get();
  const ideal = (targetWidth * ratio) / CAPI_GRID.w;
  const pngK = PNG_KS.reduce((best, o) => (Math.abs(o - ideal) < Math.abs(best - ideal) ? o : best));
  const renderer: CapiRenderer = Math.abs(pngK - ideal) / ideal <= PNG_TOLERANCE ? 'png' : 'svg';
  const k = renderer === 'png' ? pngK : Math.max(1, Math.round(ideal));
  return { renderer, k, width: (CAPI_GRID.w * k) / ratio, height: (CAPI_GRID.h * k) / ratio };
}

/** Cuadro actual de un ciclo; se detiene con la app en segundo plano. */
function useFrame(count: number, durationMs: number, paused: boolean) {
  const [tick, setTick] = useState(0);
  const [active, setActive] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (paused || !active || count < 2) return;
    const id = setInterval(() => setTick((t) => t + 1), durationMs / count);
    return () => clearInterval(id);
  }, [count, durationMs, paused, active]);

  // Para empezar un estado desde su primer cuadro, quien lo usa le pone `key={state}`.
  return paused || count < 2 ? 0 : tick % count;
}

type Paths = { fill: string; opacity?: number; d: string }[];

/** Un trazo por color: los cuadritos vecinos del mismo color no dejan líneas entre ellos. */
function framePaths(rows: readonly string[]): Paths {
  const byColor = new Map<string, string>();
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === c) end++;
      if (c !== '.') byColor.set(c, `${byColor.get(c) ?? ''}M${x} ${y}h${end - x}v1h${x - end}z`);
      x = end;
    }
  });
  return [...byColor].map(([c, d]) => {
    const hex = CAPI_PALETTE[c];
    return hex.length === 9
      ? { fill: hex.slice(0, 7), opacity: parseInt(hex.slice(7), 16) / 255, d }
      : { fill: hex, d };
  });
}

const pathCache = new Map<CapiState, Paths[]>();
const pathsOf = (state: CapiState) => {
  let p = pathCache.get(state);
  if (!p) {
    p = CAPI_PIXELS[state].map(framePaths);
    pathCache.set(state, p);
  }
  return p;
};

/** Estados que saltan y brillan (manifest: `jump` y `sparkles`). */
const CELEBRATING: readonly CapiState[] = ['feliz', 'meta'];
const SPARKLE = '#9CC41F';
/** Dónde van los dos brillos, en píxeles del dibujo (maqueta, esquina). */
const SPARKLES = [
  { x: -5, y: 5 },
  { x: 35, y: 2 },
];

/**
 * Salto por pasos (maqueta `jump1`): 0 → −2 → −5 → −2 → 0 píxeles del dibujo en 1,2 s.
 * `px` es un píxel del dibujo en puntos, para que el salto caiga en píxeles enteros.
 */
function useJump(on: boolean, px: number) {
  const y = useSharedValue(0);
  useEffect(() => {
    if (!on) {
      cancelAnimation(y);
      y.value = 0;
      return;
    }
    const period = 1200;
    const step = (to: number, after: number) => withDelay(after, withTiming(to, { duration: 0 }));
    y.value = withRepeat(
      withSequence(
        step(0, 0),
        step(-2 * px, period * 0.5),
        step(-5 * px, period * 0.12),
        step(-2 * px, period * 0.12),
        step(0, period * 0.12),
        step(0, period * 0.14),
      ),
      -1,
    );
    return () => cancelAnimation(y);
  }, [on, px, y]);
  return useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
}

/** Cruz verde de 3 × 3 píxeles del dibujo. */
function Sparkle({ x, y, px, visible }: { x: number; y: number; px: number; visible: boolean }) {
  return (
    <View style={{ position: 'absolute', left: x * px, top: y * px, width: 3 * px, height: 3 * px, opacity: visible ? 1 : 0 }}>
      <View style={{ position: 'absolute', left: px, top: 0, width: px, height: 3 * px, backgroundColor: SPARKLE }} />
      <View style={{ position: 'absolute', left: 0, top: px, width: 3 * px, height: px, backgroundColor: SPARKLE }} />
    </View>
  );
}

export interface CapiProps {
  state: CapiState;
  /** Ancho deseado en puntos; se ajusta al múltiplo exacto más cercano (ver `capiSize`). */
  width: number;
  /** Mostrar solo el primer cuadro y no saltar. */
  paused?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Capi de frente. Es decorativo: quien lo use pone la etiqueta para el lector de pantalla.
 * Con «reducir movimiento» no salta (los cuadros y los brillos sí cambian: no se mueven por la pantalla).
 */
export function Capi({ state, width, paused = false, style }: CapiProps) {
  const anim = CAPI_STATES[state];
  const frame = useFrame(anim.frames.length, anim.durationMs, paused);
  const size = capiSize(width);
  const px = size.k / PixelRatio.get();
  const celebrating = CELEBRATING.includes(state);
  const reduceMotion = useReducedMotion();
  const blink = useFrame(celebrating ? 2 : 1, 800, paused);
  const jump = useJump(celebrating && !paused && !reduceMotion, px);
  const paths = useMemo(() => (size.renderer === 'svg' ? pathsOf(state) : null), [size.renderer, state]);

  return (
    <View
      style={[{ width: size.width, height: size.height }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View style={[{ width: size.width, height: size.height }, jump]}>
        {paths ? (
          <Svg width={size.width} height={size.height} viewBox={`0 0 ${CAPI_GRID.w} ${CAPI_GRID.h}`}>
            {paths[frame].map((p) => (
              <Path key={p.fill} d={p.d} fill={p.fill} fillOpacity={p.opacity} />
            ))}
          </Svg>
        ) : (
          // Todos los cuadros cargados y uno encima de otro: al cambiar de cuadro no parpadea.
          anim.frames.map((src, i) => (
            <Image
              key={i}
              source={src}
              fadeDuration={0}
              resizeMethod="scale"
              resizeMode="stretch"
              style={{ position: 'absolute', width: size.width, height: size.height, opacity: i === frame ? 1 : 0 }}
            />
          ))
        )}
      </Animated.View>
      {celebrating &&
        SPARKLES.map((sp, i) => <Sparkle key={i} x={sp.x} y={sp.y} px={px} visible={blink === i} />)}
    </View>
  );
}

/** Capi de perfil corriendo (hoja original, solo PNG). */
export function CapiRunner({ height, paused = false, style }: { height: number; paused?: boolean; style?: StyleProp<ViewStyle> }) {
  const frame = useFrame(CAPI_RUNNER.frames.length, CAPI_RUNNER.durationMs, paused);
  const width = PixelRatio.roundToNearestPixel((height * CAPI_RUNNER.w) / CAPI_RUNNER.h);
  return (
    <View
      style={[{ width, height }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {CAPI_RUNNER.frames.map((src, i) => (
        <Image
          key={i}
          source={src}
          fadeDuration={0}
          resizeMode="stretch"
          style={{ position: 'absolute', width, height, opacity: i === frame ? 1 : 0 }}
        />
      ))}
    </View>
  );
}
