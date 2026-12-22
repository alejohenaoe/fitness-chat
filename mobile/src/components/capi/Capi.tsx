import { useEffect, useMemo, useState } from 'react';
import { AppState, Image, PixelRatio, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import {
  CAPI_GRID, CAPI_RUNNER, CAPI_SCENES, CAPI_STATES, type CapiAnimation, type CapiBody, type CapiScene,
  type CapiSceneAnimation, type CapiState,
} from './frames';
import { CAPI_PALETTE, CAPI_PIXELS, CAPI_SCENE_PIXELS } from './pixels';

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

const pathCache = new Map<string, Paths[]>();
const pathsOf = (body: CapiBody, what: { state: CapiState } | { scene: CapiScene }) => {
  const key = 'state' in what ? `${body}:${what.state}` : `${body}:scene:${what.scene}`;
  let p = pathCache.get(key);
  if (!p) {
    p = ('state' in what ? CAPI_PIXELS[body][what.state] : CAPI_SCENE_PIXELS[body][what.scene]).map(framePaths);
    pathCache.set(key, p);
  }
  return p;
};

/** Estados que brillan al celebrar (manifest: `sparkles`); gordito también (V3). La copa ya brilla en sus cuadros. */
const SPARKLING: readonly CapiState[] = ['feliz'];
const SPARKLE = '#9CC41F';
/** Dónde van los dos brillos, en píxeles del dibujo (maqueta, esquina). */
const SPARKLES = [
  { x: -5, y: 5 },
  { x: 35, y: 2 },
];

/** Un salto por pasos: en cada fracción del periodo, a qué altura (píxeles del dibujo, hacia arriba). */
interface JumpSpec {
  periodMs: number;
  steps: readonly { at: number; up: number }[];
}

/** Maqueta `jump1` (esquina): 0 → 2 → 5 → 2 → 0 en 1,2 s. */
const JUMP_NORMAL: JumpSpec = {
  periodMs: 1200,
  steps: [
    { at: 0.5, up: 2 },
    { at: 0.62, up: 5 },
    { at: 0.74, up: 2 },
    { at: 0.86, up: 0 },
  ],
};
/** Gordito feliz apenas salta: 3 de 40 entre el 55 % y el 70 % de 1,9 s (manifest). */
const JUMP_GORDO: JumpSpec = {
  periodMs: 1900,
  steps: [
    { at: 0.55, up: 3 },
    { at: 0.7, up: 0 },
  ],
};

/** Quién salta: feliz (gordito, apenas). En la escena de la meta el salto ya viene dibujado. */
function jumpOf(body: CapiBody, state: CapiState): JumpSpec | null {
  if (state !== 'feliz') return null;
  return body === 'gordo' ? JUMP_GORDO : JUMP_NORMAL;
}

/** Salto por pasos; `px` es un píxel del dibujo en puntos, para que caiga en píxeles enteros. */
function useJump(spec: JumpSpec | null, px: number) {
  const y = useSharedValue(0);
  useEffect(() => {
    if (!spec) {
      cancelAnimation(y);
      y.value = 0;
      return;
    }
    const step = (to: number, after: number) => withDelay(after, withTiming(to, { duration: 0 }));
    let prev = 0;
    const seq = spec.steps.map(({ at, up }) => {
      const s = step(-up * px, (at - prev) * spec.periodMs);
      prev = at;
      return s;
    });
    // Mantener el último paso hasta completar el periodo.
    seq.push(step(-spec.steps[spec.steps.length - 1].up * px, (1 - prev) * spec.periodMs));
    y.value = withRepeat(withSequence(step(0, 0), ...seq), -1);
    return () => cancelAnimation(y);
  }, [spec, px, y]);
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
  /** Ancho deseado de la caja en puntos; se ajusta al múltiplo exacto más cercano (ver `capiSize`). */
  width: number;
  /** Capi gordito: lleva varios días pasado de la meta (otra forma del cuerpo). */
  gordo?: boolean;
  /** Mostrar solo el primer cuadro y no saltar. */
  paused?: boolean;
  /** Brillos verdes aunque el estado no celebre (p. ej. el saludo de la pantalla de entrada). */
  sparkles?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Capi de frente. Es decorativo: quien lo use pone la etiqueta para el lector de pantalla.
 * La caja mide siempre 37 × 40 píxeles del dibujo; si el cuadro es más ancho (escuchar, con las
 * ondas), se dibuja corrido `offsetX` a la izquierda y sobresale de la caja sin recortarse.
 * Con «reducir movimiento» no salta (los cuadros y los brillos sí cambian: no se mueven por la pantalla).
 */
export function Capi({ state, width, gordo = false, paused = false, sparkles, style }: CapiProps) {
  const body: CapiBody = gordo ? 'gordo' : 'normal';
  const anim = CAPI_STATES[body][state];
  const frame = useFrame(anim.frames.length, anim.durationMs, paused);
  const size = capiSize(width);
  const px = size.k / PixelRatio.get();
  const sparkling = sparkles ?? SPARKLING.includes(state);
  const reduceMotion = useReducedMotion();
  const blink = useFrame(sparkling ? 2 : 1, 800, paused);
  const jump = useJump(paused || reduceMotion ? null : jumpOf(body, state), px);
  const paths = useMemo(() => (size.renderer === 'svg' ? pathsOf(body, { state }) : null), [size.renderer, body, state]);

  return (
    <View
      style={[{ width: size.width, height: size.height, overflow: 'visible' }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Drawing anim={anim} frame={frame} px={px} height={size.height} paths={paths} jump={jump} />
      {sparkling &&
        SPARKLES.map((sp, i) => <Sparkle key={i} x={sp.x} y={sp.y} px={px} visible={blink === i} />)}
    </View>
  );
}

/** El cuadro actual, en PNG (todos cargados, uno encima de otro) o en SVG; corrido `offsetX` a la izquierda. */
function Drawing({
  anim, frame, px, height, paths, jump,
}: {
  anim: CapiAnimation;
  frame: number;
  px: number;
  height: number;
  paths: Paths[] | null;
  jump?: ReturnType<typeof useJump>;
}) {
  const drawW = anim.gridW * px;
  return (
    <Animated.View style={[{ position: 'absolute', top: 0, left: -anim.offsetX * px, width: drawW, height }, jump]}>
      {paths ? (
        <Svg width={drawW} height={height} viewBox={`0 0 ${anim.gridW} ${CAPI_GRID.h}`}>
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
            style={{ position: 'absolute', width: drawW, height, opacity: i === frame ? 1 : 0 }}
          />
        ))
      )}
    </Animated.View>
  );
}

/**
 * Cuadro actual de una escena: sin ciclo se ve una vez y se queda en el último; con presentación
 * (meta), los primeros cuadros van una vez y el resto en ciclo. Para empezar de nuevo, `key` distinto.
 */
function useSceneFrame(anim: CapiSceneAnimation, paused: boolean) {
  const [tick, setTick] = useState(0);
  const n = anim.frames.length;
  const intro = anim.introCount;
  const loopCount = n - intro;
  const inIntro = tick < intro;
  const finished = !anim.loop && tick >= n - 1;

  useEffect(() => {
    if (paused || finished || n < 2) return;
    const ms = inIntro ? anim.introMs / intro : anim.loopMs / loopCount;
    const t = setTimeout(() => setTick((v) => v + 1), ms);
    return () => clearTimeout(t);
  }, [tick, paused, finished, n, inIntro, intro, loopCount, anim.introMs, anim.loopMs]);

  if (paused) return 0;
  if (!anim.loop) return Math.min(tick, n - 1);
  return tick < intro ? tick : intro + ((tick - intro) % loopCount);
}

/**
 * Un momento en el centro (comer, anotar, la meta). El cuadro es más ancho que Capi: Capi a la
 * izquierda y el objeto a la derecha, y la caja mide el cuadro entero para centrarlo completo (V1-7).
 * `width` es el ancho de Capi (37 píxeles del dibujo), igual que en <Capi>, para que tenga el mismo tamaño.
 */
export function CapiSceneView({
  scene, width, gordo = false, paused = false, style,
}: {
  scene: CapiScene;
  width: number;
  gordo?: boolean;
  paused?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const body: CapiBody = gordo ? 'gordo' : 'normal';
  const anim = CAPI_SCENES[body][scene];
  const frame = useSceneFrame(anim, paused);
  const size = capiSize(width);
  const px = size.k / PixelRatio.get();
  const paths = useMemo(() => (size.renderer === 'svg' ? pathsOf(body, { scene }) : null), [size.renderer, body, scene]);
  return (
    <View
      style={[{ width: (anim.gridW - anim.offsetX) * px, height: size.height }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Drawing anim={anim} frame={frame} px={px} height={size.height} paths={paths} />
    </View>
  );
}

/** Rebote del corredor: sube `up` puntos la primera mitad de cada medio ciclo (gordito). */
function useBob(up: number, cycleMs: number, on: boolean) {
  const y = useSharedValue(0);
  useEffect(() => {
    if (!on || up === 0) {
      cancelAnimation(y);
      y.value = 0;
      return;
    }
    const quarter = cycleMs / 4;
    y.value = withRepeat(
      withSequence(withTiming(-up, { duration: 0 }), withDelay(quarter, withTiming(0, { duration: 0 })), withDelay(quarter, withTiming(0, { duration: 0 }))),
      -1,
    );
    return () => cancelAnimation(y);
  }, [up, cycleMs, on, y]);
  return useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
}

/**
 * Capi de perfil corriendo (hoja original, solo PNG). Gordito usa `runner-gordito/`: ciclo más
 * lento y un rebote de 4 px de la hoja cada medio ciclo. Cuánto tarda en cruzar la pantalla está
 * en `CAPI_RUNNER[body].crossMs` (lo usa la animación de C.3).
 */
export function CapiRunner({
  height,
  gordo = false,
  paused = false,
  style,
}: {
  height: number;
  gordo?: boolean;
  paused?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const runner = CAPI_RUNNER[gordo ? 'gordo' : 'normal'];
  const frame = useFrame(runner.frames.length, runner.durationMs, paused);
  const reduceMotion = useReducedMotion();
  const width = PixelRatio.roundToNearestPixel((height * runner.w) / runner.h);
  const bob = useBob(PixelRatio.roundToNearestPixel((height * runner.bob) / runner.h), runner.durationMs, !paused && !reduceMotion);
  return (
    <View
      style={[{ width, height }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View style={[{ width, height }, bob]}>
        {runner.frames.map((src, i) => (
          <Image
            key={`${gordo}-${i}`}
            source={src}
            fadeDuration={0}
            resizeMode="stretch"
            style={{ position: 'absolute', width, height, opacity: i === frame ? 1 : 0 }}
          />
        ))}
      </Animated.View>
    </View>
  );
}
