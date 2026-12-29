// Capi en la barra: versión web de mobile/src/components/capi/CapiCompanion.tsx.
// - Celular y tablet (`place="bar"`): en el centro de la barra de abajo, entre Progreso y Diario.
// - Computador (`place="side"`): arriba del menú de la barra lateral, más grande para que se vean sus acciones.
// Las reglas (qué estado, qué dice, cuándo duerme) son las del celular: utils/capiMood.ts.
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import api from '../../services/api';
import { useAppStore } from '../../stores/useAppStore';
import { selectGordo, useCapi } from '../../stores/useCapi';
import { useCapiPrefs } from '../../stores/useCapiPrefs';
import { capiBubble, capiMood, isAsleep, isGordito } from '../../utils/capiMood';
import { announce } from '../../utils/announce';
import { useMetaToday } from '../../hooks/useMetaToday';
import { useOnline } from '../../hooks/useScreen';
import type { DayHistory } from '../../types';
import { Capi } from './Capi';
import type { CapiState } from './frames';

/** Ancho de Capi en la barra de abajo (el del celular; se ajusta a píxeles exactos, ver `capiSize`). */
const BAR_W = 46;
/** Ancho de Capi arriba del menú en computador: el doble de la barra, para que destaque. */
const SIDE_W = 74;
/** Alto de la fila de la barra de abajo: cabe Capi en el centro (TAB_BAR_ROW del celular). */
export const TAB_BAR_ROW = 54;
/** Cada cuánto se revisa si Capi ya se durmió. */
const SLEEP_CHECK_MS = 5000;
/** Los estados que se ven más seguido: quedan listos para no armarse de nuevo. */
const SLOT_WARM: readonly CapiState[] = ['quieto', 'saluda', 'camina'];

/** Colores de lo que dice Capi: los del modo oscuro, para que resalten sobre la app clara (bubbleColors del celular). */
export const CAPI_BUBBLE = { bg: '#1A1C20', border: '#2C2E33', text: '#EDECE8' } as const;

export type CapiPlace = 'bar' | 'side';

/**
 * ¿Capi va gordito? (regla de la V2b, `isGordito`), guardado en useCapi. Se pide una vez por día (hoy y
 * los 7 días terminados antes). Si estaba gordito la última vez (guardado en el navegador) y ya no, da un
 * saltito de feliz. Va en MainLayout.
 */
export function useSyncGordito(enabled: boolean) {
  const today = format(new Date(), 'yyyy-MM-dd');
  const { data } = useQuery({
    queryKey: ['capi-gordito', today],
    queryFn: async () => isGordito((await api.get<{ days: DayHistory[] }>('/dashboard/history/?days=8')).data.days),
    enabled,
    staleTime: 30 * 60_000,
  });
  useEffect(() => {
    if (data == null) return;
    let cancelled = false;
    (async () => {
      await useCapiPrefs.getState().load();
      if (cancelled) return;
      const was = useCapiPrefs.getState().wasGordito;
      const capi = useCapi.getState();
      capi.setGordito(data);
      if (was && !data) capi.play('feliz');
      if (was !== data) useCapiPrefs.getState().setWasGordito(data);
    })();
    return () => {
      cancelled = true;
    };
  }, [data]);
}

/**
 * Capi en su lugar de la barra. Al tocarlo habla (burbuja) o, si duerme, se despierta y saluda.
 * Solo se monta uno a la vez (barra de abajo o lateral, según el tamaño de la pantalla).
 */
export function CapiTabSlot({ place }: { place: CapiPlace }) {
  const online = useOnline();
  const isAiTyping = useAppStore((s) => s.isAiTyping);
  const { remaining, empty, metaToday } = useMetaToday();
  const recording = useCapi((s) => s.recording);
  const transcribing = useCapi((s) => s.transcribing);
  const scanning = useCapi((s) => s.scanning);
  const worried = useCapi((s) => s.worried);
  const moments = useCapi((s) => s.moments);
  const lastTouch = useCapi((s) => s.lastTouch);
  const bubble = useCapi((s) => s.bubble);
  const gordo = useCapi(selectGordo);
  // Mientras Capi come, anota o corre, está grande en el centro de Hoy o sentado sobre el campo de
  // escritura, su lugar queda vacío (nunca hay dos Capis a la vez).
  const away = useCapi((s) => s.lead !== null || s.stageShown || s.peek !== null);
  const [now, setNow] = useState(() => new Date());

  // Revisar cada pocos segundos si ya se durmió; volver a la pestaña cuenta como un toque.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), SLEEP_CHECK_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        useCapi.getState().touch();
        setNow(new Date());
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const { state } = capiMood({
    happy: moments.feliz,
    recording,
    scanning,
    thinking: isAiTyping || transcribing,
    offline: !online,
    worried,
    greeting: moments.saluda,
    walking: moments.camina,
    asleep: isAsleep(now, lastTouch),
    gordito: gordo,
    metaToday,
  });
  const text = capiBubble(state, { gordo, transcribing, offline: !online, empty, remaining });

  const onClick = () => {
    const capi = useCapi.getState();
    if (state === 'duerme') {
      // Al tocarlo se despierta y saluda (sin burbuja).
      capi.touch();
      capi.play('saluda');
      capi.hideBubble();
      setNow(new Date());
      return;
    }
    if (bubble !== null) {
      capi.hideBubble();
      return;
    }
    capi.showBubble(text);
    announce(text);
  };

  const side = place === 'side';
  return (
    <div className={`relative flex ${side ? 'justify-center' : 'items-end justify-center'}`} style={side ? undefined : { minHeight: TAB_BAR_ROW }}>
      <button
        type="button"
        onClick={onClick}
        aria-label={`Capi, tu compañero: ${text}`}
        title={state === 'duerme' ? 'Toca para despertarlo' : 'Toca para que te hable'}
        className="flex items-end justify-center rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        style={{ minHeight: side ? undefined : TAB_BAR_ROW }}
      >
        {/*
          Un solo Capi que no se arma de nuevo al cambiar de estado: quieto, saluda y camina quedan montados
          y escondidos. Mientras está en el centro (comer, anotar, cargando) se esconde y espera.
        */}
        <Capi
          key={gordo ? 'gordo' : 'normal'}
          state={state}
          gordo={gordo}
          width={side ? SIDE_W : BAR_W}
          warm={SLOT_WARM}
          paused={away}
          style={away ? { opacity: 0 } : undefined}
        />
      </button>
      <CapiBubble place={place} />
    </div>
  );
}

/**
 * La burbuja de Capi. En la barra de abajo, encima y centrada (como en el celular); en la barra lateral,
 * a la derecha de Capi, sobre el contenido. No recibe clics.
 */
function CapiBubble({ place }: { place: CapiPlace }) {
  const text = useCapi((s) => s.bubble);

  // Al escribir (en el celular se cierra con el teclado): la burbuja se cierra.
  useEffect(() => {
    const onFocus = (e: FocusEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT')) useCapi.getState().hideBubble();
    };
    document.addEventListener('focusin', onFocus);
    return () => document.removeEventListener('focusin', onFocus);
  }, []);

  if (!text) return null;

  const side = place === 'side';
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-40"
      style={
        side
          ? { left: 'calc(100% + 14px)', top: '50%', transform: 'translateY(-50%)', width: 'max-content', maxWidth: 240 }
          : { bottom: 'calc(100% + 8px)', left: '50%', transform: 'translateX(-50%)', width: 'max-content', maxWidth: 'min(240px, calc(100vw - 32px))' }
      }
    >
      {/* La entrada va en el de adentro: el de afuera ya usa transform para centrarse. */}
      <div
        className="animate-[fadeSlideIn_.2s_ease-out]"
        style={{
          background: CAPI_BUBBLE.bg,
          border: `1px solid ${CAPI_BUBBLE.border}`,
          borderRadius: 14,
          padding: '8px 11px',
          boxShadow: '0 8px 18px rgba(0,0,0,0.18)',
          color: CAPI_BUBBLE.text,
          fontSize: 13,
          lineHeight: '17.5px',
          textAlign: side ? 'left' : 'center',
        }}
      >
        {text}
      </div>
    </div>
  );
}
