// Cuadros de Capi y su duración, tomados de assets/capi/manifest.json.
// Metro necesita cada require() escrito tal cual, por eso no se leen del manifest en tiempo de ejecución.
import type { ImageSourcePropType } from 'react-native';

/** Cuadrícula nativa del dibujo de frente y escala de los PNG. */
export const CAPI_GRID = { w: 37, h: 40, pngScale: 8 } as const;

export type CapiState =
  | 'quieto'
  | 'camina'
  | 'feliz'
  | 'lleno'
  | 'gordito'
  | 'saluda'
  | 'escucha'
  | 'escanea'
  | 'piensa'
  | 'come'
  | 'duerme'
  | 'preocupa'
  | 'meta';

export interface CapiAnimation {
  frames: ImageSourcePropType[];
  /** Duración de un ciclo completo; cada cuadro dura durationMs / frames.length. */
  durationMs: number;
}

export const CAPI_STATES: Record<CapiState, CapiAnimation> = {
  quieto: {
    frames: [
      require('../../../assets/capi/quieto/quieto-1.png'),
      require('../../../assets/capi/quieto/quieto-2.png'),
    ],
    durationMs: 1300,
  },
  camina: {
    frames: [
      require('../../../assets/capi/camina/camina-1.png'),
      require('../../../assets/capi/camina/camina-2.png'),
      require('../../../assets/capi/camina/camina-3.png'),
      require('../../../assets/capi/camina/camina-4.png'),
    ],
    durationMs: 700,
  },
  feliz: {
    frames: [
      require('../../../assets/capi/feliz/feliz-1.png'),
      require('../../../assets/capi/feliz/feliz-2.png'),
    ],
    durationMs: 600,
  },
  lleno: {
    frames: [
      require('../../../assets/capi/lleno/lleno-1.png'),
      require('../../../assets/capi/lleno/lleno-2.png'),
      require('../../../assets/capi/lleno/lleno-3.png'),
      require('../../../assets/capi/lleno/lleno-4.png'),
      require('../../../assets/capi/lleno/lleno-5.png'),
      require('../../../assets/capi/lleno/lleno-6.png'),
    ],
    durationMs: 1500,
  },
  gordito: {
    frames: [
      require('../../../assets/capi/gordito/gordito-1.png'),
      require('../../../assets/capi/gordito/gordito-2.png'),
    ],
    durationMs: 1900,
  },
  saluda: {
    frames: [
      require('../../../assets/capi/saluda/saluda-1.png'),
      require('../../../assets/capi/saluda/saluda-2.png'),
      require('../../../assets/capi/saluda/saluda-3.png'),
      require('../../../assets/capi/saluda/saluda-4.png'),
    ],
    durationMs: 1000,
  },
  escucha: {
    frames: [
      require('../../../assets/capi/escucha/escucha-1.png'),
      require('../../../assets/capi/escucha/escucha-2.png'),
      require('../../../assets/capi/escucha/escucha-3.png'),
      require('../../../assets/capi/escucha/escucha-4.png'),
    ],
    durationMs: 1600,
  },
  escanea: {
    frames: [
      require('../../../assets/capi/escanea/escanea-1.png'),
      require('../../../assets/capi/escanea/escanea-2.png'),
      require('../../../assets/capi/escanea/escanea-3.png'),
      require('../../../assets/capi/escanea/escanea-4.png'),
    ],
    durationMs: 2400,
  },
  piensa: {
    frames: [
      require('../../../assets/capi/piensa/piensa-1.png'),
      require('../../../assets/capi/piensa/piensa-2.png'),
      require('../../../assets/capi/piensa/piensa-3.png'),
      require('../../../assets/capi/piensa/piensa-4.png'),
    ],
    durationMs: 2000,
  },
  come: {
    frames: [
      require('../../../assets/capi/come/come-1.png'),
      require('../../../assets/capi/come/come-2.png'),
      require('../../../assets/capi/come/come-3.png'),
      require('../../../assets/capi/come/come-4.png'),
    ],
    durationMs: 1800,
  },
  duerme: {
    frames: [
      require('../../../assets/capi/duerme/duerme-1.png'),
      require('../../../assets/capi/duerme/duerme-2.png'),
      require('../../../assets/capi/duerme/duerme-3.png'),
      require('../../../assets/capi/duerme/duerme-4.png'),
    ],
    durationMs: 3200,
  },
  preocupa: {
    frames: [
      require('../../../assets/capi/preocupa/preocupa-1.png'),
      require('../../../assets/capi/preocupa/preocupa-2.png'),
      require('../../../assets/capi/preocupa/preocupa-3.png'),
      require('../../../assets/capi/preocupa/preocupa-4.png'),
    ],
    durationMs: 1200,
  },
  meta: {
    frames: [
      require('../../../assets/capi/meta/meta-1.png'),
      require('../../../assets/capi/meta/meta-2.png'),
    ],
    durationMs: 600,
  },
};

/** De perfil, solo al correr: la hoja original (272 × 268, con bordes suavizados, fuera de la cuadrícula). */
export const CAPI_RUNNER: CapiAnimation & { w: number; h: number } = {
  frames: [
    require('../../../assets/capi/runner/runner-1.png'),
    require('../../../assets/capi/runner/runner-2.png'),
    require('../../../assets/capi/runner/runner-3.png'),
    require('../../../assets/capi/runner/runner-4.png'),
    require('../../../assets/capi/runner/runner-5.png'),
    require('../../../assets/capi/runner/runner-6.png'),
  ],
  durationMs: 600,
  w: 272,
  h: 268,
};
