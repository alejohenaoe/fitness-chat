// GENERADO por scripts/capi-pixels.mjs desde assets/capi/v1/manifest.json — no editar a mano.
// Metro necesita cada require() escrito tal cual, por eso no se leen del manifest en tiempo de ejecución.
import type { ImageSourcePropType } from 'react-native';

/** Cuadrícula de la caja de Capi (de frente) y escala de los PNG. */
export const CAPI_GRID = { w: 37, h: 40, pngScale: 8 } as const;

/** Estados de Capi en la barra (y donde se le ve quieto, como Entrar o las cargas). */
export type CapiState =
  | 'quieto'
  | 'camina'
  | 'feliz'
  | 'enmeta'
  | 'saluda'
  | 'escucha'
  | 'escanea'
  | 'piensa'
  | 'duerme'
  | 'preocupa';

/** Momentos en el centro de la pantalla, más anchos: Capi a la izquierda y el objeto a la derecha. */
export type CapiScene =
  | 'comer'
  | 'anota'
  | 'meta';

/** Si se cumplen varios estados a la vez, gana el primero (manifest: priority). */
export const CAPI_PRIORITY: readonly CapiState[] = ['duerme', 'feliz', 'escucha', 'escanea', 'piensa', 'preocupa', 'saluda', 'camina', 'enmeta', 'quieto'];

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
        require('../../../assets/capi/v1/normal/quieto/quieto-1.png'),
        require('../../../assets/capi/v1/normal/quieto/quieto-2.png'),
      ],
      durationMs: 1300,
      gridW: 37,
      offsetX: 0,
    },
    camina: {
      frames: [
        require('../../../assets/capi/v1/normal/camina/camina-1.png'),
        require('../../../assets/capi/v1/normal/camina/camina-2.png'),
        require('../../../assets/capi/v1/normal/camina/camina-3.png'),
        require('../../../assets/capi/v1/normal/camina/camina-4.png'),
      ],
      durationMs: 700,
      gridW: 37,
      offsetX: 0,
    },
    feliz: {
      frames: [
        require('../../../assets/capi/v1/normal/feliz/feliz-1.png'),
        require('../../../assets/capi/v1/normal/feliz/feliz-2.png'),
      ],
      durationMs: 600,
      gridW: 37,
      offsetX: 0,
    },
    enmeta: {
      frames: [
        require('../../../assets/capi/v1/normal/enmeta/enmeta-1.png'),
        require('../../../assets/capi/v1/normal/enmeta/enmeta-2.png'),
        require('../../../assets/capi/v1/normal/enmeta/enmeta-3.png'),
        require('../../../assets/capi/v1/normal/enmeta/enmeta-4.png'),
      ],
      durationMs: 2400,
      gridW: 37,
      offsetX: 0,
    },
    saluda: {
      frames: [
        require('../../../assets/capi/v1/normal/saluda/saluda-1.png'),
        require('../../../assets/capi/v1/normal/saluda/saluda-2.png'),
        require('../../../assets/capi/v1/normal/saluda/saluda-3.png'),
        require('../../../assets/capi/v1/normal/saluda/saluda-4.png'),
      ],
      durationMs: 1000,
      gridW: 37,
      offsetX: 0,
    },
    escucha: {
      frames: [
        require('../../../assets/capi/v1/normal/escucha/escucha-1.png'),
        require('../../../assets/capi/v1/normal/escucha/escucha-2.png'),
        require('../../../assets/capi/v1/normal/escucha/escucha-3.png'),
        require('../../../assets/capi/v1/normal/escucha/escucha-4.png'),
      ],
      durationMs: 1600,
      gridW: 50,
      offsetX: 13,
    },
    escanea: {
      frames: [
        require('../../../assets/capi/v1/normal/escanea/escanea-1.png'),
        require('../../../assets/capi/v1/normal/escanea/escanea-2.png'),
        require('../../../assets/capi/v1/normal/escanea/escanea-3.png'),
        require('../../../assets/capi/v1/normal/escanea/escanea-4.png'),
      ],
      durationMs: 2400,
      gridW: 37,
      offsetX: 0,
    },
    piensa: {
      frames: [
        require('../../../assets/capi/v1/normal/piensa/piensa-1.png'),
        require('../../../assets/capi/v1/normal/piensa/piensa-2.png'),
        require('../../../assets/capi/v1/normal/piensa/piensa-3.png'),
        require('../../../assets/capi/v1/normal/piensa/piensa-4.png'),
      ],
      durationMs: 2000,
      gridW: 37,
      offsetX: 0,
    },
    duerme: {
      frames: [
        require('../../../assets/capi/v1/normal/duerme/duerme-1.png'),
        require('../../../assets/capi/v1/normal/duerme/duerme-2.png'),
        require('../../../assets/capi/v1/normal/duerme/duerme-3.png'),
        require('../../../assets/capi/v1/normal/duerme/duerme-4.png'),
      ],
      durationMs: 3200,
      gridW: 37,
      offsetX: 0,
    },
    preocupa: {
      frames: [
        require('../../../assets/capi/v1/normal/preocupa/preocupa-1.png'),
        require('../../../assets/capi/v1/normal/preocupa/preocupa-2.png'),
        require('../../../assets/capi/v1/normal/preocupa/preocupa-3.png'),
        require('../../../assets/capi/v1/normal/preocupa/preocupa-4.png'),
      ],
      durationMs: 1200,
      gridW: 37,
      offsetX: 0,
    },
  },
  gordo: {
    quieto: {
      frames: [
        require('../../../assets/capi/v1/gordito/quieto/quieto-1.png'),
        require('../../../assets/capi/v1/gordito/quieto/quieto-2.png'),
      ],
      durationMs: 1300,
      gridW: 37,
      offsetX: 0,
    },
    camina: {
      frames: [
        require('../../../assets/capi/v1/gordito/camina/camina-1.png'),
        require('../../../assets/capi/v1/gordito/camina/camina-2.png'),
        require('../../../assets/capi/v1/gordito/camina/camina-3.png'),
        require('../../../assets/capi/v1/gordito/camina/camina-4.png'),
      ],
      durationMs: 700,
      gridW: 37,
      offsetX: 0,
    },
    feliz: {
      frames: [
        require('../../../assets/capi/v1/gordito/feliz/feliz-1.png'),
        require('../../../assets/capi/v1/gordito/feliz/feliz-2.png'),
      ],
      durationMs: 600,
      gridW: 37,
      offsetX: 0,
    },
    enmeta: {
      frames: [
        require('../../../assets/capi/v1/gordito/enmeta/enmeta-1.png'),
        require('../../../assets/capi/v1/gordito/enmeta/enmeta-2.png'),
        require('../../../assets/capi/v1/gordito/enmeta/enmeta-3.png'),
        require('../../../assets/capi/v1/gordito/enmeta/enmeta-4.png'),
      ],
      durationMs: 2400,
      gridW: 37,
      offsetX: 0,
    },
    saluda: {
      frames: [
        require('../../../assets/capi/v1/gordito/saluda/saluda-1.png'),
        require('../../../assets/capi/v1/gordito/saluda/saluda-2.png'),
        require('../../../assets/capi/v1/gordito/saluda/saluda-3.png'),
        require('../../../assets/capi/v1/gordito/saluda/saluda-4.png'),
      ],
      durationMs: 1000,
      gridW: 37,
      offsetX: 0,
    },
    escucha: {
      frames: [
        require('../../../assets/capi/v1/gordito/escucha/escucha-1.png'),
        require('../../../assets/capi/v1/gordito/escucha/escucha-2.png'),
        require('../../../assets/capi/v1/gordito/escucha/escucha-3.png'),
        require('../../../assets/capi/v1/gordito/escucha/escucha-4.png'),
      ],
      durationMs: 1600,
      gridW: 50,
      offsetX: 13,
    },
    escanea: {
      frames: [
        require('../../../assets/capi/v1/gordito/escanea/escanea-1.png'),
        require('../../../assets/capi/v1/gordito/escanea/escanea-2.png'),
        require('../../../assets/capi/v1/gordito/escanea/escanea-3.png'),
        require('../../../assets/capi/v1/gordito/escanea/escanea-4.png'),
      ],
      durationMs: 2400,
      gridW: 37,
      offsetX: 0,
    },
    piensa: {
      frames: [
        require('../../../assets/capi/v1/gordito/piensa/piensa-1.png'),
        require('../../../assets/capi/v1/gordito/piensa/piensa-2.png'),
        require('../../../assets/capi/v1/gordito/piensa/piensa-3.png'),
        require('../../../assets/capi/v1/gordito/piensa/piensa-4.png'),
      ],
      durationMs: 2000,
      gridW: 37,
      offsetX: 0,
    },
    duerme: {
      frames: [
        require('../../../assets/capi/v1/gordito/duerme/duerme-1.png'),
        require('../../../assets/capi/v1/gordito/duerme/duerme-2.png'),
        require('../../../assets/capi/v1/gordito/duerme/duerme-3.png'),
        require('../../../assets/capi/v1/gordito/duerme/duerme-4.png'),
      ],
      durationMs: 3200,
      gridW: 37,
      offsetX: 0,
    },
    preocupa: {
      frames: [
        require('../../../assets/capi/v1/gordito/preocupa/preocupa-1.png'),
        require('../../../assets/capi/v1/gordito/preocupa/preocupa-2.png'),
        require('../../../assets/capi/v1/gordito/preocupa/preocupa-3.png'),
        require('../../../assets/capi/v1/gordito/preocupa/preocupa-4.png'),
      ],
      durationMs: 1200,
      gridW: 37,
      offsetX: 0,
    },
  },
};

export interface CapiSceneAnimation extends CapiAnimation {
  /** false: se ve una sola vez y se queda en el último cuadro. */
  loop: boolean;
  /** Con presentación: los primeros introCount cuadros van una vez en introMs, y el resto en ciclo en loopMs. */
  introCount: number;
  introMs: number;
  loopMs: number;
}

export const CAPI_SCENES: Record<CapiBody, Record<CapiScene, CapiSceneAnimation>> = {
  normal: {
    comer: {
      frames: [
        require('../../../assets/capi/v1/normal/comer/comer-1.png'),
        require('../../../assets/capi/v1/normal/comer/comer-2.png'),
        require('../../../assets/capi/v1/normal/comer/comer-3.png'),
        require('../../../assets/capi/v1/normal/comer/comer-4.png'),
        require('../../../assets/capi/v1/normal/comer/comer-5.png'),
        require('../../../assets/capi/v1/normal/comer/comer-6.png'),
        require('../../../assets/capi/v1/normal/comer/comer-7.png'),
        require('../../../assets/capi/v1/normal/comer/comer-8.png'),
      ],
      durationMs: 2600,
      gridW: 45,
      offsetX: 0,
      loop: false,
      introCount: 0,
      introMs: 0,
      loopMs: 2600,
    },
    anota: {
      frames: [
        require('../../../assets/capi/v1/normal/anota/anota-1.png'),
        require('../../../assets/capi/v1/normal/anota/anota-2.png'),
        require('../../../assets/capi/v1/normal/anota/anota-3.png'),
        require('../../../assets/capi/v1/normal/anota/anota-4.png'),
        require('../../../assets/capi/v1/normal/anota/anota-5.png'),
        require('../../../assets/capi/v1/normal/anota/anota-6.png'),
        require('../../../assets/capi/v1/normal/anota/anota-7.png'),
        require('../../../assets/capi/v1/normal/anota/anota-8.png'),
      ],
      durationMs: 2400,
      gridW: 45,
      offsetX: 0,
      loop: false,
      introCount: 0,
      introMs: 0,
      loopMs: 2400,
    },
    meta: {
      frames: [
        require('../../../assets/capi/v1/normal/meta/meta-1.png'),
        require('../../../assets/capi/v1/normal/meta/meta-2.png'),
        require('../../../assets/capi/v1/normal/meta/meta-3.png'),
        require('../../../assets/capi/v1/normal/meta/meta-4.png'),
        require('../../../assets/capi/v1/normal/meta/meta-5.png'),
        require('../../../assets/capi/v1/normal/meta/meta-6.png'),
        require('../../../assets/capi/v1/normal/meta/meta-7.png'),
      ],
      durationMs: 2100,
      gridW: 45,
      offsetX: 0,
      loop: true,
      introCount: 3,
      introMs: 900,
      loopMs: 1200,
    },
  },
  gordo: {
    comer: {
      frames: [
        require('../../../assets/capi/v1/gordito/comer/comer-1.png'),
        require('../../../assets/capi/v1/gordito/comer/comer-2.png'),
        require('../../../assets/capi/v1/gordito/comer/comer-3.png'),
        require('../../../assets/capi/v1/gordito/comer/comer-4.png'),
        require('../../../assets/capi/v1/gordito/comer/comer-5.png'),
        require('../../../assets/capi/v1/gordito/comer/comer-6.png'),
        require('../../../assets/capi/v1/gordito/comer/comer-7.png'),
        require('../../../assets/capi/v1/gordito/comer/comer-8.png'),
      ],
      durationMs: 2600,
      gridW: 45,
      offsetX: 0,
      loop: false,
      introCount: 0,
      introMs: 0,
      loopMs: 2600,
    },
    anota: {
      frames: [
        require('../../../assets/capi/v1/gordito/anota/anota-1.png'),
        require('../../../assets/capi/v1/gordito/anota/anota-2.png'),
        require('../../../assets/capi/v1/gordito/anota/anota-3.png'),
        require('../../../assets/capi/v1/gordito/anota/anota-4.png'),
        require('../../../assets/capi/v1/gordito/anota/anota-5.png'),
        require('../../../assets/capi/v1/gordito/anota/anota-6.png'),
        require('../../../assets/capi/v1/gordito/anota/anota-7.png'),
        require('../../../assets/capi/v1/gordito/anota/anota-8.png'),
      ],
      durationMs: 2400,
      gridW: 45,
      offsetX: 0,
      loop: false,
      introCount: 0,
      introMs: 0,
      loopMs: 2400,
    },
    meta: {
      frames: [
        require('../../../assets/capi/v1/gordito/meta/meta-1.png'),
        require('../../../assets/capi/v1/gordito/meta/meta-2.png'),
        require('../../../assets/capi/v1/gordito/meta/meta-3.png'),
        require('../../../assets/capi/v1/gordito/meta/meta-4.png'),
        require('../../../assets/capi/v1/gordito/meta/meta-5.png'),
        require('../../../assets/capi/v1/gordito/meta/meta-6.png'),
        require('../../../assets/capi/v1/gordito/meta/meta-7.png'),
      ],
      durationMs: 2100,
      gridW: 45,
      offsetX: 0,
      loop: true,
      introCount: 3,
      introMs: 900,
      loopMs: 1200,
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

/** Capi sentado sobre el campo de escritura con la meta cumplida (manifest: peek). */
export const CAPI_PEEK = {
  state: 'enmeta' as CapiState,
  text: "Meta de hoy cumplida. Si comes algo más, que sea liviano.",
  bubbleMs: 5000,
  enterMs: 550,
  exitMs: 400,
} as const;
