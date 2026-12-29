// Los momentos de Capi después de un registro: versión web de mobile/src/components/capi/CapiMoments.tsx.
// - <CapiLeadAndCelebration>: comer o anotar en el centro, correr cruzando la pantalla y la celebración
//   grande. Va en MainLayout, encima de todo. En computador, comer, anotar y correr van sobre el contenido
//   (a la derecha de la barra lateral); la celebración grande tapa toda la pantalla.
// - <CapiPill>: la celebración pequeña, justo encima del campo del chat (en ChatPage).
// Las animaciones usan solo movimiento y transparencia (Web Animations), con los tiempos de la app.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { selectGordo, useCapi } from '../../stores/useCapi';
import { NOTE_TEXT } from '../../utils/capiCelebration';
import { announce } from '../../utils/announce';
import { CAPI_RUNNER } from './frames';
import { Capi, CapiRunner, CapiSceneView, useReducedMotion } from './Capi';
import { CAPI_BUBBLE } from './CapiCompanion';

/** Tamaños de la app (ancho de Capi en px; las escenas son más anchas por el objeto a su derecha). */
const EAT_W = 120.2;
const CELEBRATION_W = 138.8;
const PILL_CAPI_W = 46.2;
const RUNNER_H = 122;
/** Dónde salen comer y correr: al 40 % del alto (maqueta). */
const LEAD_TOP = 0.4;

/** Colores de la app: la píldora va en el marcador oscuro («night»). */
const NIGHT = { bg: '#16181D', ink: '#F6F5F1', muted: '#A9ABB0', volt: '#C6F432' } as const;

/** Entrada con desvanecido (FadeIn de Reanimated). */
function useFadeIn<T extends HTMLElement>(ms: number) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    ref.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease-out' });
  }, [ms]);
  return ref;
}

/** Ancho y alto del área donde pasan los momentos (la pantalla en celular; el contenido en computador). */
function useAreaSize(ref: React.RefObject<HTMLElement>) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current?.parentElement;
    if (!el) return;
    const update = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

// ── Comer, anotar y correr ─────────────────────────────────────────────────

/** La escena terminó: sigue la celebración (useCapi.finishLead). */
const finishLead = () => useCapi.getState().finishLead();

function Eating({ gordo }: { gordo: boolean }) {
  const ref = useFadeIn<HTMLDivElement>(250);
  return (
    <div
      ref={ref}
      role="img"
      aria-label={gordo ? 'Capi está comiendo pizza: comida registrada' : 'Capi está comiendo: comida registrada'}
      className="pointer-events-none absolute inset-x-0 flex justify-center"
      style={{ top: `${LEAD_TOP * 100}%` }}
    >
      {/* Saca la manzana, la presume, la muerde y mastica, una sola vez (gordito, con pizza). */}
      <CapiSceneView scene="comer" gordo={gordo} width={EAT_W} onDone={finishLead} />
    </div>
  );
}

/** Comida con la meta ya cumplida: Capi lo anota en su libreta. Sin celebración: solo el texto debajo. */
function Noting({ gordo }: { gordo: boolean }) {
  const ref = useFadeIn<HTMLDivElement>(250);
  useEffect(() => {
    announce(NOTE_TEXT);
  }, []);
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 flex flex-col items-center gap-2.5"
      style={{ top: `${LEAD_TOP * 100}%` }}
    >
      <CapiSceneView scene="anota" gordo={gordo} width={EAT_W} onDone={finishLead} />
      <div
        className="rounded-full text-[14px] font-semibold"
        style={{ padding: '7px 16px', background: CAPI_BUBBLE.bg, border: `1px solid ${CAPI_BUBBLE.border}`, color: CAPI_BUBBLE.text }}
      >
        {NOTE_TEXT}
      </div>
    </div>
  );
}

/** Línea punteada del suelo. */
function Ground() {
  return (
    <div
      className="absolute inset-x-0"
      style={{
        bottom: 4,
        height: 2,
        backgroundImage: 'linear-gradient(to right, rgb(var(--line)) 6px, transparent 6px)',
        backgroundSize: '10px 2px',
      }}
    />
  );
}

function Running({ gordo, areaWidth }: { gordo: boolean; areaWidth: number }) {
  const reduceMotion = useReducedMotion();
  const runner = CAPI_RUNNER[gordo ? 'gordo' : 'normal'];
  const runnerW = (RUNNER_H * runner.w) / runner.h;
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !areaWidth) return;
    if (reduceMotion) {
      el.style.transform = `translateX(${(areaWidth - runnerW) / 2}px)`;
      return;
    }
    const a = el.animate(
      [{ transform: `translateX(${-runnerW - 6}px)` }, { transform: `translateX(${areaWidth + 6}px)` }],
      { duration: runner.crossMs, easing: 'linear', fill: 'forwards' },
    );
    return () => a.cancel();
  }, [reduceMotion, areaWidth, runnerW, runner.crossMs]);

  return (
    <div
      role="img"
      aria-label="Capi corriendo: ejercicio registrado"
      className="pointer-events-none absolute inset-x-0 overflow-hidden"
      style={{ top: `${LEAD_TOP * 100}%`, height: 130 }}
    >
      <Ground />
      <div ref={ref} className="absolute left-0" style={{ bottom: 2, transform: `translateX(${-runnerW - 6}px)`, willChange: 'transform' }}>
        <CapiRunner height={RUNNER_H} gordo={gordo} />
      </div>
    </div>
  );
}

// ── Confeti ────────────────────────────────────────────────────────────────

/** Los 22 papelitos de la maqueta: posición (% del ancho), tamaño, color, duración y desfase (s). */
const CONFETTI: [number, number, number, string, number, number][] = [
  [32, 8, 6, '#FFFFFF', 2.0, 0.31], [10, 6, 8, '#237A84', 2.52, 1.6], [9, 8, 8, '#E8664A', 2.38, 1.65],
  [35, 8, 6, '#FFFFFF', 2.41, 1.6], [26, 8, 8, '#E8664A', 2.23, 1.46], [49, 6, 8, '#FFFFFF', 1.99, 0.5],
  [33, 10, 8, '#C6F432', 2.54, 1.64], [72, 8, 6, '#E8664A', 2.17, 1.76], [67, 8, 8, '#E3A21A', 2.2, 0.86],
  [22, 8, 8, '#E8664A', 2.41, 0.09], [7, 10, 8, '#237A84', 2.13, 0.94], [45, 8, 6, '#C6F432', 2.01, 0.41],
  [82, 10, 8, '#9CC41F', 1.96, 1.49], [43, 8, 8, '#C6F432', 2.44, 1.42], [37, 8, 6, '#E8664A', 2.53, 0.58],
  [5, 6, 8, '#FFFFFF', 1.68, 1.93], [38, 8, 6, '#E8664A', 1.89, 1.93], [85, 10, 6, '#E8664A', 2.22, 1.79],
  [39, 8, 8, '#E3A21A', 2.2, 0.32], [75, 6, 8, '#C6F432', 2.05, 0.73], [48, 8, 6, '#E3A21A', 2.58, 0.85],
  [28, 6, 6, '#C6F432', 1.66, 0.34],
];
/** La maqueta cae a saltos (24 pasos), como pixel art. */
const STEPS = 24;

function Piece({ left, w, h, color, dur, lag, fall }: { left: number; w: number; h: number; color: string; dur: number; lag: number; fall: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const ms = dur * 1000;
    // Empieza a mitad de su caída (desfase de la maqueta) y luego se repite desde arriba.
    const a = ref.current?.animate(
      [
        { transform: 'translateY(-40px) rotate(0deg)' },
        { transform: `translateY(${fall - 40}px) rotate(540deg)` },
      ],
      { duration: ms, delay: -((lag % dur) * 1000), iterations: Infinity, easing: `steps(${STEPS}, end)` },
    );
    return () => a?.cancel();
  }, [dur, lag, fall]);
  return <div ref={ref} className="absolute top-0" style={{ left: `${left}%`, width: w, height: h, background: color, willChange: 'transform' }} />;
}

function Confetti({ height }: { height: number }) {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {CONFETTI.map(([left, w, h, color, dur, lag], i) => (
        <Piece key={i} left={left} w={w} h={h} color={color} dur={dur} lag={lag} fall={height + 80} />
      ))}
    </div>
  );
}

// ── Celebración grande ─────────────────────────────────────────────────────

function BigCelebration({ gordo }: { gordo: boolean }) {
  const c = useCapi((s) => s.celebration);
  const reduceMotion = useReducedMotion();
  const rootRef = useFadeIn<HTMLButtonElement>(350);
  const capiRef = useRef<HTMLDivElement>(null);
  const caption = c?.caption ?? '';
  const plus = c?.plus ?? '';
  const rem = c?.rem ?? '';
  const leaving = c?.leaving ?? true;
  const [height, setHeight] = useState(0);

  useLayoutEffect(() => {
    setHeight(rootRef.current?.clientHeight ?? 0);
  }, [rootRef]);

  // Al salir, se anuncia y se cierra el teclado (en el celular taparía la mitad de la celebración).
  useEffect(() => {
    if (!caption) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    announce(`${caption} ${plus}. ${rem}.`);
  }, [caption, plus, rem]);

  // Al irse: se desvanece y Capi sube (maqueta: 0,5 s).
  useEffect(() => {
    if (!leaving) return;
    rootRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: 'forwards' });
    if (!reduceMotion) {
      capiRef.current?.animate([{ transform: 'none' }, { transform: 'translateY(-60px)' }], {
        duration: 500,
        easing: 'cubic-bezier(0.5, 0, 0.75, 0)',
        fill: 'forwards',
      });
    }
  }, [leaving, reduceMotion, rootRef]);

  if (!c) return null;

  return (
    <button
      ref={rootRef}
      type="button"
      onClick={() => useCapi.getState().closeCelebration()}
      aria-label={`${caption} ${plus}. ${rem}. Toca para seguir.`}
      className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-1.5 overflow-hidden text-ink"
      style={{ background: 'rgb(var(--paper) / 0.7)' }}
    >
      {reduceMotion || !height ? null : <Confetti height={height} />}
      <span className="font-num text-[15px] font-bold uppercase" style={{ letterSpacing: 1.8 }}>{c.caption}</span>
      <div ref={capiRef} style={{ marginTop: 6, marginBottom: 2 }}>
        {/* Meta: recibe y sube la copa una vez y luego salta con ella en ciclo; gordito sin saltar. */}
        {c.meta ? (
          <CapiSceneView scene="meta" gordo={gordo} width={CELEBRATION_W} />
        ) : (
          <Capi state="feliz" gordo={gordo} width={CELEBRATION_W} />
        )}
      </div>
      <span className="font-num text-[60px] font-bold leading-[62px]">{c.plus}</span>
      <span className="text-[16px] font-semibold text-ink-2">{c.rem}</span>
      <span className="mt-3.5 text-[12.5px] text-muted">Toca para seguir</span>
    </button>
  );
}

/**
 * Comer, anotar, correr y la celebración grande. La pequeña la pinta <CapiPill /> en el chat.
 * Va dentro del contenedor de MainLayout: la celebración tapa todo y lo demás va sobre el contenido.
 */
export function CapiLeadAndCelebration() {
  const lead = useCapi((s) => s.lead);
  const leadKey = useCapi((s) => s.leadKey);
  const big = useCapi((s) => !!s.celebration?.big);
  const gordo = useCapi(selectGordo);
  const areaRef = useRef<HTMLDivElement>(null);
  const area = useAreaSize(areaRef);
  return (
    <>
      {/* Área del contenido (a la derecha de la barra lateral en computador). */}
      <div className="pointer-events-none absolute inset-0 z-50 lg:left-56">
        <div ref={areaRef} className="hidden" />
        {lead === 'eat' && <Eating key={leadKey} gordo={gordo} />}
        {lead === 'note' && <Noting key={leadKey} gordo={gordo} />}
        {lead === 'run' && <Running key={leadKey} gordo={gordo} areaWidth={area.width} />}
      </div>
      {big && <BigCelebration gordo={gordo} />}
    </>
  );
}

// ── Celebración pequeña ────────────────────────────────────────────────────

/** La píldora «¡Registrado! +500 kcal», encima del campo del chat (maqueta: 2,8 s). */
export function CapiPill() {
  const c = useCapi((s) => (s.celebration && !s.celebration.big ? s.celebration : null));
  const gordo = useCapi(selectGordo);
  const reduceMotion = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const shown = !!c;
  const leaving = !!c?.leaving;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!shown || !el) return;
    if (leaving) {
      // Al irse baja y se desvanece (maqueta: 0,4 s).
      el.animate(
        [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateY(${reduceMotion ? 0 : 90}px)` }],
        { duration: 400, easing: 'ease-in', fill: 'forwards' },
      );
      return;
    }
    el.animate(
      [{ opacity: 0, transform: `translateY(${reduceMotion ? 0 : 24}px)` }, { opacity: 1, transform: 'none' }],
      { duration: 300, easing: 'ease-out', fill: 'forwards' },
    );
  }, [shown, leaving, reduceMotion]);

  useEffect(() => {
    if (c && !c.leaving) announce(`${c.caption} ${c.plus}. ${c.rem}.`);
  }, [c]);

  if (!c) return null;

  return (
    <div className="pointer-events-none absolute inset-x-0 z-30 flex justify-center" style={{ bottom: 'calc(100% + 8px)' }}>
      <div
        ref={ref}
        aria-hidden="true"
        className="flex items-end rounded-[22px]"
        style={{
          gap: 12,
          minWidth: 290,
          padding: '6px 22px 10px 12px',
          background: NIGHT.bg,
          boxShadow: '0 12px 30px rgba(0,0,0,0.35)',
          opacity: 0,
        }}
      >
        <Capi state="feliz" gordo={gordo} width={PILL_CAPI_W} />
        <div style={{ paddingBottom: 6 }}>
          <div className="font-num text-[12px] font-bold uppercase" style={{ letterSpacing: 1.2, color: NIGHT.volt }}>{c.caption}</div>
          <div className="font-num text-[28px] font-bold leading-[28px]" style={{ color: NIGHT.ink }}>{c.plus}</div>
          <div className="text-[12.5px]" style={{ color: NIGHT.muted }}>{c.rem}</div>
        </div>
      </div>
    </div>
  );
}
