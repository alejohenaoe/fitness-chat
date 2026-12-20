// GENERADO por scripts/capi-pixels.mjs desde assets/capi/manifest.json — no editar a mano.
// Metro necesita cada require() escrito tal cual, por eso no se leen del manifest en tiempo de ejecución.
import type { ImageSourcePropType } from 'react-native';

/** Cuadrícula de la caja de Capi (de frente) y escala de los PNG. */
export const CAPI_GRID = { w: 37, h: 40, pngScale: 8 } as const;

export type CapiState =
  | 'quieto'
  | 'camina'
  | 'feliz'
  | 'lleno'
  | 'saluda'
  | 'escucha'
  | 'escanea'
  | 'piensa'
  | 'come'
  | 'duerme'
  | 'preocupa'
  | 'meta';

/** Forma del cuerpo: gordo si lleva varios días pasado de la meta (no es un estado). */
export type CapiBody = 'normal' | 'gordo';

export interface CapiAnimation {
  frames: ImageSourcePropType[];
  /** Duración de un ciclo completo; cada cuadro dura durationMs / frames.length. */
  durationMs: number;
  /** Ancho del cuadro en píxeles del dibujo (37, o más si trae algo al lado, como las ondas). */
  gridW: number;
  /** Cuántos píxeles del dibujo se corre a la izquierda para que Capi quede en su caja. */
  offsetX: number;
}

export const CAPI_STATES: Record<CapiBody, Record<CapiState, CapiAnimation>> = {
  normal: {
    quieto: {
      frames: [
        require('../../../assets/capi/quieto/quieto-1.png'),
        require('../../../assets/capi/quieto/quieto-2.png'),
      ],
      durationMs: 1300,
      gridW: 37,
      offsetX: 0,
    },
    camina: {
      frames: [
        require('../../../assets/capi/camina/camina-1.png'),
        require('../../../assets/capi/camina/camina-2.png'),
        require('../../../assets/capi/camina/camina-3.png'),
        require('../../../assets/capi/camina/camina-4.png'),
      ],
      durationMs: 700,
      gridW: 37,
      offsetX: 0,
    },
    feliz: {
      frames: [
        require('../../../assets/capi/feliz/feliz-1.png'),
        require('../../../assets/capi/feliz/feliz-2.png'),
      ],
      durationMs: 600,
      gridW: 37,
      offsetX: 0,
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
      gridW: 37,
      offsetX: 0,
    },
    saluda: {
      frames: [
        require('../../../assets/capi/saluda/saluda-1.png'),
        require('../../../assets/capi/saluda/saluda-2.png'),
        require('../../../assets/capi/saluda/saluda-3.png'),
        require('../../../assets/capi/saluda/saluda-4.png'),
      ],
      durationMs: 1000,
      gridW: 37,
      offsetX: 0,
    },
    escucha: {
      frames: [
        require('../../../assets/capi/escucha-ondas/escucha-1.png'),
        require('../../../assets/capi/escucha-ondas/escucha-2.png'),
        require('../../../assets/capi/escucha-ondas/escucha-3.png'),
        require('../../../assets/capi/escucha-ondas/escucha-4.png'),
      ],
      durationMs: 1600,
      gridW: 50,
      offsetX: 13,
    },
    escanea: {
      frames: [
        require('../../../assets/capi/escanea/escanea-1.png'),
        require('../../../assets/capi/escanea/escanea-2.png'),
        require('../../../assets/capi/escanea/escanea-3.png'),
        require('../../../assets/capi/escanea/escanea-4.png'),
      ],
      durationMs: 2400,
      gridW: 37,
      offsetX: 0,
    },
    piensa: {
      frames: [
        require('../../../assets/capi/piensa/piensa-1.png'),
        require('../../../assets/capi/piensa/piensa-2.png'),
        require('../../../assets/capi/piensa/piensa-3.png'),
        require('../../../assets/capi/piensa/piensa-4.png'),
      ],
      durationMs: 2000,
      gridW: 37,
      offsetX: 0,
    },
    come: {
      frames: [
        require('../../../assets/capi/come/come-1.png'),
        require('../../../assets/capi/come/come-2.png'),
        require('../../../assets/capi/come/come-3.png'),
        require('../../../assets/capi/come/come-4.png'),
      ],
      durationMs: 1800,
      gridW: 37,
      offsetX: 0,
    },
    duerme: {
      frames: [
        require('../../../assets/capi/duerme/duerme-1.png'),
        require('../../../assets/capi/duerme/duerme-2.png'),
        require('../../../assets/capi/duerme/duerme-3.png'),
        require('../../../assets/capi/duerme/duerme-4.png'),
      ],
      durationMs: 3200,
      gridW: 37,
      offsetX: 0,
    },
    preocupa: {
      frames: [
        require('../../../assets/capi/preocupa/preocupa-1.png'),
        require('../../../assets/capi/preocupa/preocupa-2.png'),
        require('../../../assets/capi/preocupa/preocupa-3.png'),
        require('../../../assets/capi/preocupa/preocupa-4.png'),
      ],
      durationMs: 1200,
      gridW: 37,
      offsetX: 0,
    },
    meta: {
      frames: [
        require('../../../assets/capi/meta/meta-1.png'),
        require('../../../assets/capi/meta/meta-2.png'),
      ],
      durationMs: 600,
      gridW: 37,
      offsetX: 0,
    },
  },
  gordo: {
    quieto: {
      frames: [
        require('../../../assets/capi/gordito/quieto/quieto-1.png'),
        require('../../../assets/capi/gordito/quieto/quieto-2.png'),
      ],
      durationMs: 1300,
      gridW: 37,
      offsetX: 0,
    },
    camina: {
      frames: [
        require('../../../assets/capi/gordito/camina/camina-1.png'),
        require('../../../assets/capi/gordito/camina/camina-2.png'),
        require('../../../assets/capi/gordito/camina/camina-3.png'),
        require('../../../assets/capi/gordito/camina/camina-4.png'),
      ],
      durationMs: 700,
      gridW: 37,
      offsetX: 0,
    },
    feliz: {
      frames: [
        require('../../../assets/capi/gordito/feliz/feliz-1.png'),
        require('../../../assets/capi/gordito/feliz/feliz-2.png'),
      ],
      durationMs: 600,
      gridW: 37,
      offsetX: 0,
    },
    lleno: {
      frames: [
        require('../../../assets/capi/gordito/lleno/lleno-1.png'),
        require('../../../assets/capi/gordito/lleno/lleno-2.png'),
        require('../../../assets/capi/gordito/lleno/lleno-3.png'),
        require('../../../assets/capi/gordito/lleno/lleno-4.png'),
      ],
      durationMs: 1000,
      gridW: 37,
      offsetX: 0,
    },
    saluda: {
      frames: [
        require('../../../assets/capi/gordito/saluda/saluda-1.png'),
        require('../../../assets/capi/gordito/saluda/saluda-2.png'),
        require('../../../assets/capi/gordito/saluda/saluda-3.png'),
        require('../../../assets/capi/gordito/saluda/saluda-4.png'),
      ],
      durationMs: 1000,
      gridW: 37,
      offsetX: 0,
    },
    escucha: {
      frames: [
        require('../../../assets/capi/gordito/escucha/escucha-1.png'),
        require('../../../assets/capi/gordito/escucha/escucha-2.png'),
        require('../../../assets/capi/gordito/escucha/escucha-3.png'),
        require('../../../assets/capi/gordito/escucha/escucha-4.png'),
      ],
      durationMs: 1600,
      gridW: 50,
      offsetX: 13,
    },
    escanea: {
      frames: [
        require('../../../assets/capi/gordito/escanea/escanea-1.png'),
        require('../../../assets/capi/gordito/escanea/escanea-2.png'),
        require('../../../assets/capi/gordito/escanea/escanea-3.png'),
        require('../../../assets/capi/gordito/escanea/escanea-4.png'),
      ],
      durationMs: 2400,
      gridW: 37,
      offsetX: 0,
    },
    piensa: {
      frames: [
        require('../../../assets/capi/gordito/piensa/piensa-1.png'),
        require('../../../assets/capi/gordito/piensa/piensa-2.png'),
        require('../../../assets/capi/gordito/piensa/piensa-3.png'),
        require('../../../assets/capi/gordito/piensa/piensa-4.png'),
      ],
      durationMs: 2000,
      gridW: 37,
      offsetX: 0,
    },
    come: {
      frames: [
        require('../../../assets/capi/gordito/come/come-1.png'),
        require('../../../assets/capi/gordito/come/come-2.png'),
        require('../../../assets/capi/gordito/come/come-3.png'),
        require('../../../assets/capi/gordito/come/come-4.png'),
      ],
      durationMs: 1800,
      gridW: 37,
      offsetX: 0,
    },
    duerme: {
      frames: [
        require('../../../assets/capi/gordito/duerme/duerme-1.png'),
        require('../../../assets/capi/gordito/duerme/duerme-2.png'),
        require('../../../assets/capi/gordito/duerme/duerme-3.png'),
        require('../../../assets/capi/gordito/duerme/duerme-4.png'),
      ],
      durationMs: 3200,
      gridW: 37,
      offsetX: 0,
    },
    preocupa: {
      frames: [
        require('../../../assets/capi/gordito/preocupa/preocupa-1.png'),
        require('../../../assets/capi/gordito/preocupa/preocupa-2.png'),
        require('../../../assets/capi/gordito/preocupa/preocupa-3.png'),
        require('../../../assets/capi/gordito/preocupa/preocupa-4.png'),
      ],
      durationMs: 1200,
      gridW: 37,
      offsetX: 0,
    },
    meta: {
      frames: [
        require('../../../assets/capi/gordito/meta/meta-1.png'),
        require('../../../assets/capi/gordito/meta/meta-2.png'),
      ],
      durationMs: 600,
      gridW: 37,
      offsetX: 0,
    },
  },
};

export interface CapiRunnerAnimation {
  frames: ImageSourcePropType[];
  /** Duración de un ciclo de las patas. */
  durationMs: number;
  /** Cuánto tarda en cruzar la pantalla. */
  crossMs: number;
  /** Cuánto rebota cada medio ciclo, en píxeles de la hoja (0 = no rebota). */
  bob: number;
  /** Tamaño de la hoja en píxeles (suavizada, fuera de la cuadrícula de 37 × 40). */
  w: number;
  h: number;
}

/** De perfil, solo al correr: la hoja original y la versión gordita. */
export const CAPI_RUNNER: Record<CapiBody, CapiRunnerAnimation> = {
  normal: {
    frames: [
      require('../../../assets/capi/runner/runner-1.png'),
      require('../../../assets/capi/runner/runner-2.png'),
      require('../../../assets/capi/runner/runner-3.png'),
      require('../../../assets/capi/runner/runner-4.png'),
      require('../../../assets/capi/runner/runner-5.png'),
      require('../../../assets/capi/runner/runner-6.png'),
    ],
    durationMs: 600,
    crossMs: 1800,
    bob: 0,
    w: 272,
    h: 268,
  },
  gordo: {
    frames: [
      require('../../../assets/capi/runner-gordito/runner-1.png'),
      require('../../../assets/capi/runner-gordito/runner-2.png'),
      require('../../../assets/capi/runner-gordito/runner-3.png'),
      require('../../../assets/capi/runner-gordito/runner-4.png'),
      require('../../../assets/capi/runner-gordito/runner-5.png'),
      require('../../../assets/capi/runner-gordito/runner-6.png'),
    ],
    durationMs: 960,
    crossMs: 2900,
    bob: 4,
    w: 272,
    h: 268,
  },
};
