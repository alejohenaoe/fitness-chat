import { create } from 'zustand';
import { CAPI_PEEK, type CapiState } from '../components/capi/frames';
import type { Celebration, CelebrationPlan } from '../utils/capiCelebration';
import { CELEBRATION_MS } from '../utils/capiCelebration';
import { GORDITO_DAYS } from '../utils/capiMood';

/** Momentos cortos de Capi y cuánto duran (maqueta). */
export const CAPI_MOMENTS = {
  /** Tras registrar algo: salta. */
  feliz: 2600,
  /** Al entrar con sesión o al despertar. */
  saluda: 2600,
  /** Al cambiar de pestaña. */
  camina: 700,
} as const;

export type CapiMoment = keyof typeof CAPI_MOMENTS;

/** Cuánto se queda preocupado tras un fallo (la falta de conexión dura lo que dure). */
const WORRIED_MS = 6000;
/** Cuánto se ve la burbuja al tocar a Capi (maqueta: 3,2 s; 5 s desde el 2026-12-21, se leía muy rápido). */
const BUBBLE_MS = 5000;
/** Cuánto se ve la burbuja del aviso sobre el campo (manifest: 5 s; 7 s desde el 2026-12-21, por lo mismo). */
const PEEK_BUBBLE_MS = 7000;
/** Cuánto tarda en irse la celebración (maqueta). */
const LEAVE_MS = 520;

/** Fecha local (yyyy-mm-dd) para recordar si el trofeo ya salió hoy. */
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

interface CapiStore {
  /** Grabando una nota de voz. */
  recording: boolean;
  /** Pasando la nota de voz a texto. */
  transcribing: boolean;
  /** Leyendo una etiqueta. */
  scanning: boolean;
  /** Algo falló hace poco (envío, escaneo, transcripción o la IA). */
  worried: boolean;
  moments: Record<CapiMoment, boolean>;
  /** Último toque o tecla (para saber cuándo se duerme). */
  lastTouch: number;
  /** Lo que dice Capi en su burbuja, o null si está cerrada. */
  bubble: string | null;
  /** TEMPORAL (Fase C, solo desarrollo): forzar gordito o un estado desde el menú de prueba. */
  devGordo: boolean | null;
  devState: CapiState | null;
  /** TEMPORAL: simular la meta cumplida para probar el aviso sobre el campo. */
  devMeta: boolean;
  /** Días seguidos pasado de la meta antes de hoy (D3); lo actualiza app/(tabs)/_layout.tsx. */
  daysOver: number;
  /** Capi está comiendo o anotando en el centro, o corriendo por la pantalla (antes de celebrar). */
  lead: 'eat' | 'run' | 'note' | null;
  celebration: (Celebration & { leaving: boolean }) | null;
  /** Día en que ya salió el trofeo (D7). */
  metaShownOn: string | null;
  /** Capi grande del estado vacío de Hoy está a la vista (o volando a la barra). */
  stageShown: boolean;
  /** Capi sentado sobre el campo de escritura con la meta cumplida: entrando/quieto o bajándose. */
  peek: 'in' | 'out' | null;
  /** Su burbuja (los primeros 5 s). */
  peekBubble: boolean;

  setRecording: (on: boolean) => void;
  setTranscribing: (on: boolean) => void;
  setScanning: (on: boolean) => void;
  reportError: () => void;
  play: (moment: CapiMoment) => void;
  touch: () => void;
  showBubble: (text: string) => void;
  hideBubble: () => void;
  setDev: (dev: { devGordo?: boolean | null; devState?: CapiState | null; devMeta?: boolean }) => void;
  setDaysOver: (n: number) => void;
  setStageShown: (on: boolean) => void;
  /** Después de un registro: comer o correr y luego la celebración (ver capiCelebration.ts). */
  celebrate: (plan: CelebrationPlan, runMs: number) => void;
  closeCelebration: () => void;
  showPeek: () => void;
  hidePeek: () => void;
}

/** ¿El trofeo ya salió hoy? (D7) */
export const selectMetaShownToday = (s: CapiStore) => s.metaShownOn === todayKey();

/** ¿Capi va gordito? Lo forzado en el menú de prueba gana. */
export const selectGordo = (s: CapiStore) => s.devGordo ?? s.daysOver >= GORDITO_DAYS;

const timers: Partial<Record<
  CapiMoment | 'worried' | 'bubble' | 'lead' | 'celebration' | 'leave' | 'peekBubble' | 'peekOut',
  ReturnType<typeof setTimeout>
>> = {};

/**
 * Lo que está pasando en la app y le interesa a Capi. Lo avisan el chat, la voz y el escaneo;
 * el estado que se ve lo decide `capiMood` (utils/capiMood.ts).
 */
export const useCapi = create<CapiStore>((set) => ({
  recording: false,
  transcribing: false,
  scanning: false,
  worried: false,
  moments: { feliz: false, saluda: false, camina: false },
  lastTouch: Date.now(),
  bubble: null,
  devGordo: null,
  devState: null,
  devMeta: false,
  daysOver: 0,
  lead: null,
  celebration: null,
  metaShownOn: null,
  stageShown: false,
  peek: null,
  peekBubble: false,

  setRecording: (recording) => set({ recording }),
  setTranscribing: (transcribing) => set({ transcribing }),
  setScanning: (scanning) => set({ scanning }),

  reportError: () => {
    clearTimeout(timers.worried);
    set({ worried: true });
    timers.worried = setTimeout(() => set({ worried: false }), WORRIED_MS);
  },

  play: (moment) => {
    clearTimeout(timers[moment]);
    // Al cambiar de pestaña (camina) la burbuja se cierra, como en la maqueta.
    if (moment === 'camina') {
      clearTimeout(timers.bubble);
      set({ bubble: null });
    }
    set((s) => ({ moments: { ...s.moments, [moment]: true } }));
    timers[moment] = setTimeout(
      () => set((s) => ({ moments: { ...s.moments, [moment]: false } })),
      CAPI_MOMENTS[moment],
    );
  },

  touch: () => set({ lastTouch: Date.now() }),

  showBubble: (text) => {
    clearTimeout(timers.bubble);
    set({ bubble: text });
    timers.bubble = setTimeout(() => set({ bubble: null }), BUBBLE_MS);
  },
  hideBubble: () => {
    clearTimeout(timers.bubble);
    set({ bubble: null });
  },
  setDev: (dev) => set(dev),
  setDaysOver: (daysOver) => set({ daysOver }),
  setStageShown: (stageShown) => set({ stageShown }),

  celebrate: (plan, runMs) => {
    // Nada que mostrar (p. ej. un registro de otro día): no cortar lo que esté en pantalla.
    if (!plan.lead && !plan.celebration) return;
    clearTimeout(timers.lead);
    clearTimeout(timers.celebration);
    clearTimeout(timers.leave);
    const show = () => {
      const c = plan.celebration;
      set({ lead: null, celebration: c ? { ...c, leaving: false } : null });
      if (c?.meta) set({ metaShownOn: todayKey() });
      if (c) timers.celebration = setTimeout(() => useCapi.getState().closeCelebration(), c.durationMs);
    };
    if (!plan.lead) {
      show();
      return;
    }
    set({ lead: plan.lead, celebration: null });
    // Maqueta: la celebración sale justo cuando Capi termina de comer o de cruzar (un poco antes).
    // Al anotar no hay celebración: solo se va cuando termina la escena.
    const leadMs = plan.lead === 'eat' ? CELEBRATION_MS.eat : plan.lead === 'note' ? CELEBRATION_MS.note : runMs - 100;
    timers.lead = setTimeout(show, leadMs);
  },

  closeCelebration: () => {
    clearTimeout(timers.celebration);
    const c = useCapi.getState().celebration;
    if (!c || c.leaving) return;
    set({ celebration: { ...c, leaving: true } });
    timers.leave = setTimeout(() => set({ celebration: null }), LEAVE_MS);
  },

  showPeek: () => {
    clearTimeout(timers.peekOut);
    clearTimeout(timers.peekBubble);
    set({ peek: 'in', peekBubble: true });
    timers.peekBubble = setTimeout(() => set({ peekBubble: false }), PEEK_BUBBLE_MS);
  },
  hidePeek: () => {
    if (useCapi.getState().peek !== 'in') return;
    clearTimeout(timers.peekBubble);
    set({ peek: 'out', peekBubble: false });
    timers.peekOut = setTimeout(() => set({ peek: null }), CAPI_PEEK.exitMs);
  },
}));
