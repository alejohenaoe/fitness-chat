import { create } from 'zustand';
import type { CapiState } from '../components/capi/frames';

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
/** Cuánto se ve la burbuja al tocar a Capi (maqueta). */
const BUBBLE_MS = 3200;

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
  /** TEMPORAL (Fase C, solo desarrollo): forzar gordito o un estado desde el menú de desarrollo. */
  devGordo: boolean | null;
  devState: CapiState | null;

  setRecording: (on: boolean) => void;
  setTranscribing: (on: boolean) => void;
  setScanning: (on: boolean) => void;
  reportError: () => void;
  play: (moment: CapiMoment) => void;
  touch: () => void;
  showBubble: (text: string) => void;
  hideBubble: () => void;
  setDev: (dev: { devGordo?: boolean | null; devState?: CapiState | null }) => void;
}

const timers: Partial<Record<CapiMoment | 'worried' | 'bubble', ReturnType<typeof setTimeout>>> = {};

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
}));
