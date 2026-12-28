import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Image, PixelRatio, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import {
  CAPI_GRID, CAPI_IDLE, CAPI_RUNNER, CAPI_SCENES, CAPI_STATES, type CapiAnimation, type CapiBody, type CapiScene,
  type CapiState,
} from './frames';
import { CAPI_IDLE_PIXELS, CAPI_PALETTE, CAPI_PIXELS, CAPI_SCENE_PIXELS } from './pixels';
import { frameAt, pickExtra, randomBetween, type FrameLoop } from '../../utils/capiFrames';
import { CAPI_IDLE_PACE, idlePool, yawnAfterMs } from '../../utils/capiMood';
import { useCapi } from '../../stores/useCapi';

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

/**
 * Cuadro actual: cada cuadro se queda lo que diga `frameMs` (Capi V2: pausas en los momentos clave).
 * El cuadro sale del tiempo que lleva la animación (`frameAt`), así que si el teléfono tarda en dibujar
 * uno, el atraso no se suma a los siguientes. En ciclo por defecto; con `loop: false` se queda en el
 * último y avisa con `onDone`; con `introCount` la presentación va una sola vez. Se detiene con la app
 * en segundo plano y sigue donde iba al volver. `frameMs` debe ser una lista fija (las de frames.ts).
 * Con `run`, cada vez que cambia vuelve a empezar desde el primer cuadro sin desmontar la vista.
 */
function useFrame(
  frameMs: readonly number[],
  paused: boolean,
  { loop, introCount, onDone, onFrame, run }: FrameLoop & { onDone?: () => void; onFrame?: (frame: number) => void; run?: number } = {},
) {
  /** El cuadro y de qué vuelta es (con otra vuelta, todavía no hay cuadro: va el primero). */
  const [shown, setShown] = useState({ frame: 0, run });
  const runRef = useRef(run);
  const [active, setActive] = useState(AppState.currentState === 'active');
  /** Cuánto lleva la animación (sin contar el tiempo en pausa o en segundo plano). */
  const elapsed = useRef(0);
  const fired = useRef(false);
  const doneRef = useRef(onDone);
  const frameRef = useRef(onFrame);
  useEffect(() => {
    doneRef.current = onDone;
    frameRef.current = onFrame;
  });

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (paused || !active) return;
    if (runRef.current !== run) {
      runRef.current = run;
      elapsed.current = 0;
      fired.current = false;
    }
    const start = Date.now() - elapsed.current;
    let t: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      if (fired.current) return;
      fired.current = true;
      doneRef.current?.();
    };
    const tick = () => {
      elapsed.current = Date.now() - start;
      const at = frameAt(elapsed.current, frameMs, { loop, introCount });
      setShown({ frame: at.frame, run });
      frameRef.current?.(at.frame);
      if (at.done) finish();
      else if (at.waitMs != null) t = setTimeout(tick, at.waitMs);
    };
    // El cuadro de ahora ya está puesto: solo se programa el próximo cambio.
    const first = frameAt(elapsed.current, frameMs, { loop, introCount });
    if (first.done) t = setTimeout(finish, 0);
    else if (first.waitMs != null) t = setTimeout(tick, first.waitMs);
    return () => {
      clearTimeout(t);
      elapsed.current = Date.now() - start;
    };
  }, [frameMs, paused, active, loop, introCount, run]);

  // Para empezar un estado desde su primer cuadro, quien lo usa le pone `key={state}` (o cambia `run`).
  return paused || frameMs.length < 2 || shown.run !== run ? 0 : Math.min(shown.frame, frameMs.length - 1);
}

/** Brillos: dos cruces que se turnan cada 400 ms (o una quieta). */
const BLINK_MS: readonly number[] = [400, 400];
const NO_BLINK_MS: readonly number[] = [800];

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
const pathsOf = (body: CapiBody, what: { state: CapiState } | { scene: CapiScene } | { idle: string }) => {
  const key = 'state' in what ? `${body}:${what.state}` : 'scene' in what ? `${body}:scene:${what.scene}` : `${body}:idle:${what.idle}`;
  let p = pathCache.get(key);
  if (!p) {
    const rows =
      'state' in what ? CAPI_PIXELS[body][what.state] : 'scene' in what ? CAPI_SCENE_PIXELS[body][what.scene] : CAPI_IDLE_PIXELS[body][what.idle];
    p = rows.map(framePaths);
    pathCache.set(key, p);
  }
  return p;
};

/** Un parpadeo o una acción de quieto en curso. `id`: `blink`, `blinkDouble` o el de la acción. */
interface IdleClip {
  id: string;
  anim: CapiAnimation;
  /** Sube con cada una: la vista vuelve a empezar desde su primer cuadro. */
  n: number;
}

const noop = () => {};

/**
 * Quieto al azar (V2b, ritmo del 2026-12-28 en CAPI_IDLE_PACE): parpadea cada 4–8 s (a veces doble), hace
 * una acción a los 20–30 s y luego cada 35–60 s (por peso y sin repetir la anterior), y bosteza 30 s antes
 * de dormirse. Cada toque de la pantalla vuelve a empezar la cuenta de las acciones y del bostezo.
 * Cuando toca algo, espera a que quieto esté en su cuadro 1 (`onFrame`): las acciones empiezan ahí.
 *
 * Para que el cambio no se note, lo que puede salir ya está montado y escondido (`staged`): los dos
 * parpadeos, la próxima acción (se elige con tiempo) y el bostezo. Así sus imágenes ya están listas
 * y al cambiar solo se muestra una vista y se esconde la otra, sin armar nada nuevo.
 */
function useIdleClip(body: CapiBody, on: boolean) {
  const idle = CAPI_IDLE[body];
  const pool = useMemo(() => idlePool(idle.extras), [idle]);
  const yawn = useMemo(() => idle.extras.find((e) => e.id === CAPI_IDLE_PACE.yawnId) ?? null, [idle]);
  const byId = useMemo(
    () => new Map<string, CapiAnimation>([['blink', idle.blink], ['blinkDouble', idle.blinkDouble], ...idle.extras.map((e) => [e.id, e] as const)]),
    [idle],
  );
  const [first] = useState(() => pickExtra(pool, null, idle.noRepeat));
  const [clip, setClip] = useState<IdleClip | null>(null);
  const [nextId, setNextId] = useState(first?.id ?? null);
  const lastTouch = useCapi((s) => s.lastTouch);
  /** Lo que solo se lee en los temporizadores (no hace falta dibujar de nuevo al cambiarlo). */
  const m = useRef({
    blinkDue: false, extraDue: false, yawnDue: false, atStart: true, playing: false,
    last: null as string | null, next: first, n: 0,
  });
  const api = useRef({ start: noop, pace: (_touchedAt: number) => {} });

  useEffect(() => {
    if (!on) return;
    const s = m.current;
    s.blinkDue = false;
    s.extraDue = false;
    s.yawnDue = false;
    s.atStart = true;
    let blinkT: ReturnType<typeof setTimeout> | undefined;
    let extraT: ReturnType<typeof setTimeout> | undefined;
    let yawnT: ReturnType<typeof setTimeout> | undefined;
    let yawnAt = Infinity;
    const armBlink = () => {
      blinkT = setTimeout(() => {
        s.blinkDue = true;
        start();
      }, randomBetween(CAPI_IDLE_PACE.blinkEveryMs));
    };
    const armExtra = (range: readonly [number, number]) => {
      clearTimeout(extraT);
      extraT = setTimeout(() => {
        // Cerca del bostezo (o después) ya no hace acciones: se está quedando dormido.
        if (Date.now() >= yawnAt - CAPI_IDLE_PACE.quietBeforeYawnMs) return;
        s.extraDue = true;
        start();
      }, randomBetween(range));
    };
    const start = () => {
      if (s.playing || !s.atStart) return;
      let id: string | null = null;
      if (s.yawnDue && yawn) {
        s.yawnDue = false;
        id = yawn.id;
      } else if (s.extraDue) {
        s.extraDue = false;
        armExtra(CAPI_IDLE_PACE.extraEveryMs);
        if (s.next) {
          id = s.next.id;
          s.last = id;
          // La siguiente se elige ya, para montarla escondida mientras espera.
          s.next = pickExtra(pool, s.last, idle.noRepeat);
          setNextId(s.next?.id ?? null);
        }
      } else if (s.blinkDue) {
        s.blinkDue = false;
        armBlink();
        id = Math.random() < idle.doubleChance ? 'blinkDouble' : 'blink';
      }
      const anim = id ? byId.get(id) : undefined;
      if (!id || !anim) return;
      s.playing = true;
      setClip({ id, anim, n: ++s.n });
    };
    api.current = {
      start,
      // Con cada toque: la cuenta de las acciones y del bostezo empieza otra vez.
      pace: (touchedAt) => {
        clearTimeout(yawnT);
        s.extraDue = false;
        s.yawnDue = false;
        yawnAt = touchedAt + yawnAfterMs(new Date());
        armExtra(CAPI_IDLE_PACE.firstExtraMs);
        const wait = yawnAt - Date.now();
        if (yawn && wait > 0) {
          yawnT = setTimeout(() => {
            s.yawnDue = true;
            start();
          }, wait);
        }
      },
    };
    armBlink();
    return () => {
      clearTimeout(blinkT);
      clearTimeout(extraT);
      clearTimeout(yawnT);
      api.current = { start: noop, pace: () => {} };
      s.playing = false;
      setClip(null);
    };
  }, [on, idle, pool, yawn, byId]);

  useEffect(() => {
    if (on) api.current.pace(lastTouch);
  }, [on, lastTouch]);

  const staged = on ? [...new Set(['blink', 'blinkDouble', nextId, yawn?.id, clip?.id])].filter((id): id is string => !!id) : [];

  return {
    clip,
    staged,
    animOf: (id: string) => byId.get(id),
    /** Cada cuadro de quieto: en el cuadro 1 puede arrancar lo que toque. */
    onFrame: (frame: number) => {
      m.current.atStart = frame === 0;
      if (frame === 0) api.current.start();
    },
    done: () => {
      m.current.playing = false;
      setClip(null);
    },
  };
}

/** Estados que brillan al celebrar (manifest: `sparkles`); gordito también (V3). La copa ya brilla en sus cuadros. */
const SPARKLING: readonly CapiState[] = ['feliz'];
const SPARKLE = '#9CC41F';
/** Dónde van los dos brillos, en píxeles del dibujo (maqueta, esquina). */
const SPARKLES = [
  { x: -5, y: 5 },
  { x: 35, y: 2 },
];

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
  /**
   * Estados que quedan montados y escondidos aunque no se vean (Capi de la barra: quieto, saluda,
   * camina). Al pasar a uno de ellos solo se muestra, con sus imágenes ya listas: no se arma de nuevo
   * (en Android eso se veía como un parpadeo vacío). Cada estado empieza igual en su primer cuadro.
   */
  warm?: readonly CapiState[];
  style?: StyleProp<ViewStyle>;
}

/**
 * Capi de frente. Es decorativo: quien lo use pone la etiqueta para el lector de pantalla.
 * La caja mide siempre 37 × 40 píxeles del dibujo; si el cuadro es más ancho (escuchar, con las
 * ondas), se dibuja corrido `offsetX` a la izquierda y sobresale de la caja sin recortarse.
 * Con «reducir movimiento» no salta (los cuadros y los brillos sí cambian: no se mueven por la pantalla).
 */
export function Capi({ state, width, gordo = false, paused = false, sparkles, warm, style }: CapiProps) {
  const body: CapiBody = gordo ? 'gordo' : 'normal';
  // Cada vez que cambia el estado sube la vuelta: el que se muestra empieza desde su primer cuadro.
  const [shown, setShown] = useState({ state, run: 0 });
  if (shown.state !== state) setShown({ state, run: shown.run + 1 });
  // Quieto al azar: mientras va un parpadeo o una acción, la respiración espera escondida en su cuadro 1.
  const idle = useIdleClip(body, state === 'quieto' && !paused);
  const size = capiSize(width);
  const px = size.k / PixelRatio.get();
  const sparkling = sparkles ?? SPARKLING.includes(state);
  const reduceMotion = useReducedMotion();
  const blink = useFrame(sparkling ? BLINK_MS : NO_BLINK_MS, paused);
  const mounted = warm?.includes(state) ? warm : [state, ...(warm ?? [])];

  return (
    <View
      style={[{ width: size.width, height: size.height, overflow: 'visible' }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {mounted.map((s) => (
        <StateView
          key={s}
          body={body}
          state={s}
          run={s === state ? shown.run : undefined}
          paused={paused || (s === 'quieto' && idle.clip !== null)}
          hidden={s !== state || (s === 'quieto' && idle.clip !== null)}
          onFrame={s === 'quieto' && s === state ? idle.onFrame : undefined}
          px={px}
          height={size.height}
          svg={size.renderer === 'svg'}
          still={paused || reduceMotion}
        />
      ))}
      {idle.staged.map((id) => {
        const clipAnim = idle.animOf(id);
        const playing = idle.clip?.id === id;
        return clipAnim ? (
          <IdleClipView
            key={id}
            body={body}
            id={id}
            anim={clipAnim}
            run={playing ? idle.clip?.n : undefined}
            px={px}
            height={size.height}
            svg={size.renderer === 'svg'}
            still={reduceMotion}
            onDone={idle.done}
          />
        ) : null;
      })}
      {sparkling &&
        SPARKLES.map((sp, i) => <Sparkle key={i} x={sp.x} y={sp.y} px={px} visible={blink === i} />)}
    </View>
  );
}

/**
 * Un estado de Capi. Con `run` es el que se ve: va desde su primer cuadro (cada `run` nuevo vuelve a
 * empezar) y en pausa espera donde iba; sin `run`, montado y escondido en su primer cuadro.
 */
function StateView({
  body, state, run, paused, hidden, onFrame, px, height, svg, still,
}: {
  body: CapiBody;
  state: CapiState;
  run: number | undefined;
  paused: boolean;
  hidden: boolean;
  onFrame?: (frame: number) => void;
  px: number;
  height: number;
  svg: boolean;
  /** No sube (en pausa o con «reducir movimiento»). */
  still: boolean;
}) {
  const anim = CAPI_STATES[body][state];
  const frame = useFrame(anim.frameMs, paused || run === undefined, { onFrame, run });
  // Feliz sube según el cuadro (V2: offsetY, en píxeles del dibujo; gordito no salta en feliz).
  const up = still ? 0 : anim.offsetY?.[frame] ?? 0;
  const paths = useMemo(() => (svg ? pathsOf(body, { state }) : null), [svg, body, state]);
  return <Drawing anim={anim} frame={frame} px={px} height={height} paths={paths} up={up} hidden={hidden} />;
}

/**
 * Un parpadeo o una acción de quieto. Está montado y escondido mientras espera (con las imágenes ya
 * listas); con `run` se muestra y va una sola vez desde el primer cuadro, y al terminar avisa (`onDone`).
 */
function IdleClipView({
  body, id, anim, run, px, height, svg, still, onDone,
}: {
  body: CapiBody;
  id: string;
  anim: CapiAnimation;
  /** La vuelta en curso; sin ella, escondido en su primer cuadro. */
  run: number | undefined;
  px: number;
  height: number;
  svg: boolean;
  /** «Reducir movimiento»: el salto se hace sin despegarse del piso. */
  still: boolean;
  onDone: () => void;
}) {
  const playing = run !== undefined;
  const frame = useFrame(anim.frameMs, !playing, { loop: false, onDone, run });
  const paths = useMemo(() => (svg ? pathsOf(body, { idle: id }) : null), [svg, body, id]);
  const up = still || !playing ? 0 : anim.offsetY?.[frame] ?? 0;
  return <Drawing anim={anim} frame={frame} px={px} height={height} paths={paths} up={up} hidden={!playing} />;
}

/** El cuadro actual, en PNG (todos cargados, uno encima de otro) o en SVG; corrido `offsetX` a la izquierda. */
function Drawing({
  anim, frame, px, height, paths, up = 0, hidden = false,
}: {
  anim: CapiAnimation;
  frame: number;
  px: number;
  height: number;
  paths: Paths[] | null;
  /** Cuánto sube en este cuadro, en píxeles del dibujo (va con el cuadro: no se desfasa). */
  up?: number;
  /** Montado pero sin verse (quieto mientras va una acción, o una acción que espera su turno). */
  hidden?: boolean;
}) {
  const drawW = anim.gridW * px;
  return (
    <View style={{ position: 'absolute', top: -up * px, left: -anim.offsetX * px, width: drawW, height, opacity: hidden ? 0 : 1 }}>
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
    </View>
  );
}

/**
 * Un momento en el centro (comer, anotar, la meta). El cuadro es más ancho que Capi: Capi a la
 * izquierda y el objeto a la derecha, y la caja mide el cuadro entero para centrarlo completo (V1-7).
 * `width` es el ancho de Capi (37 píxeles del dibujo), igual que en <Capi>, para que tenga el mismo tamaño.
 */
export function CapiSceneView({
  scene, width, gordo = false, paused = false, onDone, style,
}: {
  scene: CapiScene;
  width: number;
  gordo?: boolean;
  paused?: boolean;
  /** Escenas sin ciclo (comer, anotar): cuando termina el último cuadro. */
  onDone?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const body: CapiBody = gordo ? 'gordo' : 'normal';
  const anim = CAPI_SCENES[body][scene];
  // Sin ciclo se ve una vez y se queda en el último; la meta: presentación una vez y luego el ciclo.
  // Para empezar de nuevo, `key` distinto.
  const frame = useFrame(anim.frameMs, paused, { loop: anim.loop, introCount: anim.introCount, onDone });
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
  const frame = useFrame(runner.frameMs, paused);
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
