// Capi en la web: versión DOM de mobile/src/components/capi/Capi.tsx (Capi V2). Mismo motor de cuadros
// (`useFrame`), mismo quieto al azar (`useIdleClip`), mismos brillos, escenas y corredor. Cambia solo cómo se
// dibuja: cada animación es una tira a 1× (frames.ts) que se agranda un número entero de veces sin suavizado.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import {
  CAPI_GRID, CAPI_IDLE, CAPI_RUNNER, CAPI_SCENES, CAPI_STATES, type CapiAnimation, type CapiBody, type CapiScene,
  type CapiState,
} from './frames';
import { frameAt, pickExtra, randomBetween, type FrameLoop } from '../../utils/capiFrames';
import { CAPI_IDLE_PACE, idlePool, yawnAfterMs } from '../../utils/capiMood';
import { useCapi } from '../../stores/useCapi';

// ── Pantalla: densidad, pestaña visible y «reducir movimiento» ─────────────

/** Se entera de cambios de densidad (otra pantalla o zoom del navegador). */
function subscribeRatio(onChange: () => void) {
  let mq: MediaQueryList | null = null;
  const listen = () => {
    mq?.removeEventListener('change', onRatioChange);
    mq = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    mq.addEventListener('change', onRatioChange);
  };
  const onRatioChange = () => {
    listen();
    onChange();
  };
  listen();
  return () => mq?.removeEventListener('change', onRatioChange);
}
/** Píxeles reales de la pantalla por cada píxel CSS (como PixelRatio.get() en el celular). */
export function useDevicePixelRatio() {
  return useSyncExternalStore(subscribeRatio, () => window.devicePixelRatio || 1);
}

function subscribeVisibility(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}
/** La pestaña se ve (como AppState «active» en el celular). */
function usePageVisible() {
  return useSyncExternalStore(subscribeVisibility, () => document.visibilityState === 'visible');
}

const REDUCE = '(prefers-reduced-motion: reduce)';
function subscribeReduce(onChange: () => void) {
  const mq = window.matchMedia(REDUCE);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}
/** «Reducir movimiento» del sistema (como useReducedMotion de Reanimated). */
export function useReducedMotion() {
  return useSyncExternalStore(subscribeReduce, () => window.matchMedia(REDUCE).matches);
}

// ── Tamaño exacto ──────────────────────────────────────────────────────────

export interface CapiSize {
  /** Píxeles reales de la pantalla por cada píxel del dibujo. */
  k: number;
  /** Tamaño de la caja en px CSS. */
  width: number;
  height: number;
  /** Un píxel del dibujo, en px CSS. */
  px: number;
}

/**
 * Tamaño en px CSS más cercano a `targetWidth` en el que cada píxel del dibujo ocupa exactamente k píxeles
 * reales (k entero), como en el celular: si la densidad o el zoom no dejan el tamaño pedido, sale el exacto
 * más cercano, un poco más grande o más pequeño, nunca borroso.
 */
export function capiSize(targetWidth: number, ratio: number): CapiSize {
  const k = Math.max(1, Math.round((targetWidth * ratio) / CAPI_GRID.w));
  const px = k / ratio;
  return { k, px, width: CAPI_GRID.w * px, height: CAPI_GRID.h * px };
}

export function useCapiSize(targetWidth: number) {
  return capiSize(targetWidth, useDevicePixelRatio());
}

// ── Motor de cuadros ───────────────────────────────────────────────────────

/**
 * Cuadro actual: cada cuadro se queda lo que diga `frameMs`. El cuadro sale del tiempo que lleva la
 * animación (`frameAt`), así que si el navegador tarda en dibujar uno, el atraso no se suma a los
 * siguientes. En ciclo por defecto; con `loop: false` se queda en el último y avisa con `onDone`; con
 * `introCount` la presentación va una sola vez. Se detiene con la pestaña escondida y sigue donde iba al
 * volver. Con `run`, cada vez que cambia vuelve a empezar desde el primer cuadro sin desmontar la vista.
 */
function useFrame(
  frameMs: readonly number[],
  paused: boolean,
  { loop, introCount, onDone, onFrame, run }: FrameLoop & { onDone?: () => void; onFrame?: (frame: number) => void; run?: number } = {},
) {
  const [shown, setShown] = useState({ frame: 0, run });
  const runRef = useRef(run);
  const active = usePageVisible();
  const elapsed = useRef(0);
  const fired = useRef(false);
  const doneRef = useRef(onDone);
  const frameRef = useRef(onFrame);
  useEffect(() => {
    doneRef.current = onDone;
    frameRef.current = onFrame;
  });

  useEffect(() => {
    if (paused || !active) return;
    if (runRef.current !== run) {
      runRef.current = run;
      elapsed.current = 0;
      fired.current = false;
    }
    const start = performance.now() - elapsed.current;
    let t: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      if (fired.current) return;
      fired.current = true;
      doneRef.current?.();
    };
    const tick = () => {
      elapsed.current = performance.now() - start;
      const at = frameAt(elapsed.current, frameMs, { loop, introCount });
      setShown({ frame: at.frame, run });
      frameRef.current?.(at.frame);
      if (at.done) finish();
      else if (at.waitMs != null) t = setTimeout(tick, at.waitMs);
    };
    const first = frameAt(elapsed.current, frameMs, { loop, introCount });
    if (first.done) t = setTimeout(finish, 0);
    else if (first.waitMs != null) t = setTimeout(tick, first.waitMs);
    return () => {
      clearTimeout(t);
      elapsed.current = performance.now() - start;
    };
  }, [frameMs, paused, active, loop, introCount, run]);

  return paused || frameMs.length < 2 || shown.run !== run ? 0 : Math.min(shown.frame, frameMs.length - 1);
}

/** Brillos: dos cruces que se turnan cada 400 ms (o una quieta). */
const BLINK_MS: readonly number[] = [400, 400];
const NO_BLINK_MS: readonly number[] = [800];

// ── Quieto al azar ─────────────────────────────────────────────────────────

interface IdleClip {
  id: string;
  anim: CapiAnimation;
  n: number;
}

const noop = () => {};

/**
 * Quieto al azar (V2b, ritmo del 2026-12-28 en CAPI_IDLE_PACE): parpadea cada 4–8 s (a veces doble), hace
 * una acción a los 20–30 s y luego cada 35–60 s (por peso y sin repetir la anterior), y bosteza 30 s antes
 * de dormirse. Cada toque vuelve a empezar la cuenta de las acciones y del bostezo. Cuando toca algo,
 * espera a que quieto esté en su cuadro 1 (`onFrame`): las acciones empiezan ahí. Lo que puede salir ya
 * está montado y escondido (`staged`), con su imagen lista, para que el cambio no se note.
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

// ── Capi de frente ─────────────────────────────────────────────────────────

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
    <div style={{ position: 'absolute', left: x * px, top: y * px, width: 3 * px, height: 3 * px, opacity: visible ? 1 : 0 }}>
      <div style={{ position: 'absolute', left: px, top: 0, width: px, height: 3 * px, background: SPARKLE }} />
      <div style={{ position: 'absolute', left: 0, top: px, width: 3 * px, height: px, background: SPARKLE }} />
    </div>
  );
}

export interface CapiProps {
  state: CapiState;
  /** Ancho deseado de la caja en px CSS; se ajusta al tamaño exacto más cercano (ver `capiSize`). */
  width: number;
  /** Capi gordito: lleva varios días pasado de la meta (otra forma del cuerpo). */
  gordo?: boolean;
  /** Mostrar solo el primer cuadro y no saltar. */
  paused?: boolean;
  /** Brillos verdes aunque el estado no celebre (p. ej. el saludo de la pantalla de entrar). */
  sparkles?: boolean;
  /**
   * Estados que quedan montados y escondidos aunque no se vean (Capi de la barra: quieto, saluda,
   * camina). Al pasar a uno de ellos solo se muestra, con su imagen ya lista.
   */
  warm?: readonly CapiState[];
  className?: string;
  style?: CSSProperties;
}

/**
 * Capi de frente. Es decorativo (`aria-hidden`): quien lo use pone la etiqueta para el lector de pantalla.
 * La caja mide siempre 37 × 40 píxeles del dibujo; si el cuadro es más ancho (escuchar, con las ondas),
 * se dibuja corrido `offsetX` a la izquierda y sobresale de la caja sin recortarse.
 * Con «reducir movimiento» no salta (los cuadros y los brillos sí cambian: no se mueven por la pantalla).
 */
export function Capi({ state, width, gordo = false, paused = false, sparkles, warm, className, style }: CapiProps) {
  const body: CapiBody = gordo ? 'gordo' : 'normal';
  const [shown, setShown] = useState({ state, run: 0 });
  if (shown.state !== state) setShown({ state, run: shown.run + 1 });
  const idle = useIdleClip(body, state === 'quieto' && !paused);
  const size = useCapiSize(width);
  const sparkling = sparkles ?? SPARKLING.includes(state);
  const reduceMotion = useReducedMotion();
  const blink = useFrame(sparkling ? BLINK_MS : NO_BLINK_MS, paused);
  const mounted = warm?.includes(state) ? warm : [state, ...(warm ?? [])];

  return (
    <div
      aria-hidden="true"
      className={className}
      style={{ position: 'relative', width: size.width, height: size.height, flex: 'none', ...style }}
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
          px={size.px}
          still={paused || reduceMotion}
        />
      ))}
      {idle.staged.map((id) => {
        const clipAnim = idle.animOf(id);
        const playing = idle.clip?.id === id;
        return clipAnim ? (
          <IdleClipView
            key={id}
            anim={clipAnim}
            run={playing ? idle.clip?.n : undefined}
            px={size.px}
            still={reduceMotion}
            onDone={idle.done}
          />
        ) : null;
      })}
      {sparkling && SPARKLES.map((sp, i) => <Sparkle key={i} x={sp.x} y={sp.y} px={size.px} visible={blink === i} />)}
    </div>
  );
}

function StateView({
  body, state, run, paused, hidden, onFrame, px, still,
}: {
  body: CapiBody;
  state: CapiState;
  run: number | undefined;
  paused: boolean;
  hidden: boolean;
  onFrame?: (frame: number) => void;
  px: number;
  still: boolean;
}) {
  const anim = CAPI_STATES[body][state];
  const frame = useFrame(anim.frameMs, paused || run === undefined, { onFrame, run });
  const up = still ? 0 : anim.offsetY?.[frame] ?? 0;
  return <Drawing anim={anim} frame={frame} px={px} up={up} hidden={hidden} />;
}

function IdleClipView({
  anim, run, px, still, onDone,
}: {
  anim: CapiAnimation;
  run: number | undefined;
  px: number;
  still: boolean;
  onDone: () => void;
}) {
  const playing = run !== undefined;
  const frame = useFrame(anim.frameMs, !playing, { loop: false, onDone, run });
  const up = still || !playing ? 0 : anim.offsetY?.[frame] ?? 0;
  return <Drawing anim={anim} frame={frame} px={px} up={up} hidden={!playing} />;
}

/**
 * El cuadro actual: la tira de fondo, agrandada sin suavizado y corrida al cuadro que toca. Cambiar de
 * cuadro solo mueve el fondo (no carga ni arma nada). Corrido `offsetX` a la izquierda y `up` hacia arriba.
 */
export function Drawing({
  anim, frame, px, up = 0, hidden = false,
}: {
  anim: CapiAnimation;
  frame: number;
  px: number;
  up?: number;
  hidden?: boolean;
}) {
  const w = anim.gridW * px;
  return (
    <div
      style={{
        position: 'absolute',
        top: -up * px,
        left: -anim.offsetX * px,
        width: w,
        height: CAPI_GRID.h * px,
        opacity: hidden ? 0 : 1,
        backgroundImage: `url(${anim.sheet})`,
        backgroundRepeat: 'no-repeat',
        backgroundSize: `${anim.count * w}px ${CAPI_GRID.h * px}px`,
        backgroundPosition: `${-frame * w}px 0`,
        imageRendering: 'pixelated',
      }}
    />
  );
}

/**
 * Un momento en el centro (comer, anotar, la meta). El cuadro es más ancho que Capi: Capi a la
 * izquierda y el objeto a la derecha, y la caja mide el cuadro entero para centrarlo completo.
 * `width` es el ancho de Capi (37 píxeles del dibujo), igual que en <Capi>, para que tenga el mismo tamaño.
 */
export function CapiSceneView({
  scene, width, gordo = false, paused = false, onDone, className, style,
}: {
  scene: CapiScene;
  width: number;
  gordo?: boolean;
  paused?: boolean;
  /** Escenas sin ciclo (comer, anotar): cuando termina el último cuadro. */
  onDone?: () => void;
  className?: string;
  style?: CSSProperties;
}) {
  const body: CapiBody = gordo ? 'gordo' : 'normal';
  const anim = CAPI_SCENES[body][scene];
  const frame = useFrame(anim.frameMs, paused, { loop: anim.loop, introCount: anim.introCount, onDone });
  const size = useCapiSize(width);
  return (
    <div
      aria-hidden="true"
      className={className}
      style={{ position: 'relative', width: (anim.gridW - anim.offsetX) * size.px, height: size.height, flex: 'none', ...style }}
    >
      <Drawing anim={anim} frame={frame} px={size.px} />
    </div>
  );
}

/**
 * Capi de perfil corriendo (hoja original, suavizada: no va en la cuadrícula). Gordito: ciclo más lento y
 * un rebote de la hoja cada medio ciclo (animación `capi-bob` de index.css, que se apaga con «reducir
 * movimiento»). Cuánto tarda en cruzar la pantalla está en `CAPI_RUNNER[body].crossMs`.
 */
export function CapiRunner({
  height, gordo = false, paused = false, className, style,
}: {
  height: number;
  gordo?: boolean;
  paused?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const runner = CAPI_RUNNER[gordo ? 'gordo' : 'normal'];
  const frame = useFrame(runner.frameMs, paused);
  const ratio = useDevicePixelRatio();
  const round = (v: number) => Math.round(v * ratio) / ratio;
  const width = round((height * runner.w) / runner.h);
  const bob = round((height * runner.bob) / runner.h);
  return (
    <div aria-hidden="true" className={className} style={{ width, height, flex: 'none', ...style }}>
      <div
        style={{
          width,
          height,
          backgroundImage: `url(${runner.sheet})`,
          backgroundRepeat: 'no-repeat',
          backgroundSize: `${runner.count * width}px ${height}px`,
          backgroundPosition: `${-frame * width}px 0`,
          ...(bob && !paused
            ? { ['--capi-bob' as string]: `${-bob}px`, animation: `capi-bob ${runner.durationMs / 2}ms step-end infinite` }
            : null),
        }}
      />
    </div>
  );
}
