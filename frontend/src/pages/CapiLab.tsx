// Página de prueba de Capi, SOLO en desarrollo (npm run dev → /capi-lab). No llega a producción: App.tsx
// la importa detrás de import.meta.env.DEV. Sirve para comparar cada estado, escena y acción de quieto con
// la app del celular (Fase W1 de docs/capi-web-plan.md). Se quita en la Fase W6.
import { useEffect, useState } from 'react';
import { Capi, CapiRunner, CapiSceneView, Drawing, useCapiSize, useDevicePixelRatio, useReducedMotion } from '../components/capi/Capi';
import { CAPI_IDLE, CAPI_PRIORITY, CAPI_SCENES, type CapiAnimation, type CapiScene } from '../components/capi/frames';
import { useCapi } from '../stores/useCapi';

/** Tamaños de la app del celular (ancho de Capi en px). */
const SIZES = { barra: 46, carga: 92.5, entrar: 115.6, celebracion: 138.8 } as const;

/** Una acción de quieto en ciclo, para revisarla sin esperar a que salga al azar. */
function ClipLoop({ anim, width }: { anim: CapiAnimation; width: number }) {
  const size = useCapiSize(width);
  const [frame, setFrame] = useState(0);
  // Avance simple por cuadro: solo para mirar la acción (el motor real está en Capi.tsx).
  useEffect(() => {
    let i = 0;
    let t: ReturnType<typeof setTimeout>;
    const step = () => {
      i = (i + 1) % anim.count;
      setFrame(i);
      t = setTimeout(step, anim.frameMs[i]);
    };
    t = setTimeout(step, anim.frameMs[0]);
    return () => clearTimeout(t);
  }, [anim]);
  return (
    <div style={{ position: 'relative', width: size.width, height: size.height }}>
      <Drawing anim={anim} frame={frame} px={size.px} up={anim.offsetY?.[frame] ?? 0} />
    </div>
  );
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-end gap-2 rounded-xl border border-line bg-card p-3">
      <div className="flex min-h-[60px] items-end justify-center">{children}</div>
      <span className="font-num text-[12px] uppercase tracking-[.08em] text-muted">{label}</span>
    </div>
  );
}

export default function CapiLab() {
  const [gordo, setGordo] = useState(false);
  const [width, setWidth] = useState<number>(SIZES.barra);
  const [paused, setPaused] = useState(false);
  const [run, setRun] = useState(0);
  const ratio = useDevicePixelRatio();
  const size = useCapiSize(width);
  const reduce = useReducedMotion();
  const body = gordo ? 'gordo' : 'normal';

  return (
    <div className="min-h-dvh bg-paper p-6 text-ink" onPointerDown={() => useCapi.getState().touch()}>
      <h1 className="font-num text-3xl font-bold uppercase">Capi · prueba (solo desarrollo)</h1>
      <p className="mt-1 text-[13px] text-muted">
        Densidad {ratio} · ancho pedido {width} px → {size.width.toFixed(2)} px (k = {size.k} píxeles reales por píxel del dibujo)
        {reduce ? ' · reducir movimiento activo' : ''}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-[14px]">
        <button className="rounded-full border border-line px-3 py-1" onClick={() => setGordo((g) => !g)}>
          {gordo ? 'Gordito' : 'Normal'}
        </button>
        {Object.entries(SIZES).map(([name, w]) => (
          <button
            key={name}
            className={`rounded-full px-3 py-1 ${width === w ? 'bg-volt' : 'border border-line'}`}
            onClick={() => setWidth(w)}
          >
            {name} ({w})
          </button>
        ))}
        <button className="rounded-full border border-line px-3 py-1" onClick={() => setPaused((p) => !p)}>
          {paused ? 'Seguir' : 'Pausar'}
        </button>
        <button className="rounded-full border border-line px-3 py-1" onClick={() => setRun((r) => r + 1)}>
          Repetir escenas
        </button>
      </div>

      <h2 className="mt-8 font-num text-lg font-bold uppercase">Estados</h2>
      <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
        {[...CAPI_PRIORITY].reverse().map((s) => (
          <Cell key={`${body}-${s}`} label={s}>
            <Capi state={s} gordo={gordo} width={width} paused={paused} />
          </Cell>
        ))}
        <Cell label="saluda + brillos (entrar)">
          <Capi state="saluda" gordo={gordo} width={width} paused={paused} sparkles />
        </Cell>
      </div>

      <h2 className="mt-8 font-num text-lg font-bold uppercase">Escenas</h2>
      <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
        {(Object.keys(CAPI_SCENES[body]) as CapiScene[]).map((sc) => (
          <Cell key={`${body}-${sc}-${run}`} label={`${sc} · ${CAPI_SCENES[body][sc].loop ? 'ciclo' : 'una vez'}`}>
            <CapiSceneView scene={sc} gordo={gordo} width={width === SIZES.barra ? 120.2 : width} paused={paused} />
          </Cell>
        ))}
      </div>

      <h2 className="mt-8 font-num text-lg font-bold uppercase">Quieto: parpadeos y acciones (en ciclo)</h2>
      <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
        {[
          ['parpadeo', CAPI_IDLE[body].blink] as const,
          ['parpadeo doble', CAPI_IDLE[body].blinkDouble] as const,
          ...CAPI_IDLE[body].extras.map((e) => [e.id, e] as const),
        ].map(([name, anim]) => (
          <Cell key={`${body}-${name}`} label={name}>
            <ClipLoop anim={anim} width={width} />
          </Cell>
        ))}
      </div>

      <h2 className="mt-8 font-num text-lg font-bold uppercase">Corredor</h2>
      <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
        <Cell label={`corredor ${body} (122 px)`}>
          <CapiRunner key={body} height={122} gordo={gordo} paused={paused} />
        </Cell>
      </div>
    </div>
  );
}
