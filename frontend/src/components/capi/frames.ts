// GENERADO por scripts/capi-web.mjs desde mobile/assets/capi/v2/manifest.json (y v1/ para el corredor y
// el asomo) — no editar a mano. Es la versión web de mobile/src/components/capi/frames.ts: mismos tiempos,
// tamaños y corrimientos, pero cada animación es una sola tira a 1× (`sheet`) con `count` cuadros.
import sheet_normal_quieto from '../../assets/capi/normal/quieto.png';
import sheet_normal_camina from '../../assets/capi/normal/camina.png';
import sheet_normal_feliz from '../../assets/capi/normal/feliz.png';
import sheet_normal_enmeta from '../../assets/capi/normal/enmeta.png';
import sheet_normal_saluda from '../../assets/capi/normal/saluda.png';
import sheet_normal_escucha from '../../assets/capi/normal/escucha.png';
import sheet_normal_escanea from '../../assets/capi/normal/escanea.png';
import sheet_normal_piensa from '../../assets/capi/normal/piensa.png';
import sheet_normal_duerme from '../../assets/capi/normal/duerme.png';
import sheet_normal_preocupa from '../../assets/capi/normal/preocupa.png';
import sheet_normal_comer from '../../assets/capi/normal/comer.png';
import sheet_normal_anota from '../../assets/capi/normal/anota.png';
import sheet_normal_meta from '../../assets/capi/normal/meta.png';
import sheet_normal_quieto_estira from '../../assets/capi/normal/quieto-estira.png';
import sheet_normal_quieto_bostezo from '../../assets/capi/normal/quieto-bostezo.png';
import sheet_normal_quieto_banda from '../../assets/capi/normal/quieto-banda.png';
import sheet_normal_quieto_salto from '../../assets/capi/normal/quieto-salto.png';
import sheet_normal_quieto_tararea from '../../assets/capi/normal/quieto-tararea.png';
import sheet_normal_quieto_mariposa from '../../assets/capi/normal/quieto-mariposa.png';
import sheet_normal_quieto_blink from '../../assets/capi/normal/quieto-blink.png';
import sheet_normal_quieto_blink2 from '../../assets/capi/normal/quieto-blink2.png';
import sheet_gordo_quieto from '../../assets/capi/gordo/quieto.png';
import sheet_gordo_camina from '../../assets/capi/gordo/camina.png';
import sheet_gordo_feliz from '../../assets/capi/gordo/feliz.png';
import sheet_gordo_enmeta from '../../assets/capi/gordo/enmeta.png';
import sheet_gordo_saluda from '../../assets/capi/gordo/saluda.png';
import sheet_gordo_escucha from '../../assets/capi/gordo/escucha.png';
import sheet_gordo_escanea from '../../assets/capi/gordo/escanea.png';
import sheet_gordo_piensa from '../../assets/capi/gordo/piensa.png';
import sheet_gordo_duerme from '../../assets/capi/gordo/duerme.png';
import sheet_gordo_preocupa from '../../assets/capi/gordo/preocupa.png';
import sheet_gordo_comer from '../../assets/capi/gordo/comer.png';
import sheet_gordo_anota from '../../assets/capi/gordo/anota.png';
import sheet_gordo_meta from '../../assets/capi/gordo/meta.png';
import sheet_gordo_quieto_estira from '../../assets/capi/gordo/quieto-estira.png';
import sheet_gordo_quieto_bostezo from '../../assets/capi/gordo/quieto-bostezo.png';
import sheet_gordo_quieto_banda from '../../assets/capi/gordo/quieto-banda.png';
import sheet_gordo_quieto_salto from '../../assets/capi/gordo/quieto-salto.png';
import sheet_gordo_quieto_tararea from '../../assets/capi/gordo/quieto-tararea.png';
import sheet_gordo_quieto_mariposa from '../../assets/capi/gordo/quieto-mariposa.png';
import sheet_gordo_quieto_blink from '../../assets/capi/gordo/quieto-blink.png';
import sheet_gordo_quieto_blink2 from '../../assets/capi/gordo/quieto-blink2.png';
import sheet_runner_normal from '../../assets/capi/runner-normal.webp';
import sheet_runner_gordo from '../../assets/capi/runner-gordo.webp';

/** Cuadrícula de la caja de Capi (de frente). Las tiras están a 1×: un píxel del archivo por píxel del dibujo. */
export const CAPI_GRID = { w: 37, h: 40 } as const;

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
  /** La tira con todos los cuadros, uno al lado del otro (cada uno de `gridW` × 40). */
  sheet: string;
  /** Cuántos cuadros trae la tira. */
  count: number;
  /** Cuánto dura cada cuadro en ms (uno por cuadro). */
  frameMs: readonly number[];
  /** Duración de un ciclo completo: la suma de frameMs. */
  durationMs: number;
  /** Ancho del cuadro en píxeles del dibujo (37, o más si trae algo al lado, como las ondas). */
  gridW: number;
  /** Cuántos píxeles del dibujo se corre a la izquierda para que Capi quede en su caja. */
  offsetX: number;
  /** Cuánto sube en cada cuadro, en píxeles del dibujo (feliz y el salto de quieto; sin esto, no se mueve). */
  offsetY?: readonly number[];
}

export const CAPI_STATES: Record<CapiBody, Record<CapiState, CapiAnimation>> = {
  normal: {
    quieto: {
      sheet: sheet_normal_quieto,
      count: 4,
      frameMs: [620, 120, 620, 120],
      durationMs: 1480,
      gridW: 37,
      offsetX: 0,
    },
    camina: {
      sheet: sheet_normal_camina,
      count: 8,
      frameMs: [75, 87, 100, 87, 75, 87, 100, 87],
      durationMs: 698,
      gridW: 37,
      offsetX: 0,
    },
    feliz: {
      sheet: sheet_normal_feliz,
      count: 7,
      frameMs: [160, 100, 360, 130, 170, 130, 150],
      durationMs: 1200,
      gridW: 37,
      offsetX: 0,
      offsetY: [0, 1, 2, 1, 0, 0, 0],
    },
    enmeta: {
      sheet: sheet_normal_enmeta,
      count: 12,
      frameMs: [200, 90, 90, 300, 300, 200, 90, 90, 250, 70, 150, 150],
      durationMs: 1980,
      gridW: 37,
      offsetX: 0,
    },
    saluda: {
      sheet: sheet_normal_saluda,
      count: 12,
      frameMs: [125, 66, 66, 125, 66, 66, 60, 66, 66, 125, 66, 66],
      durationMs: 963,
      gridW: 37,
      offsetX: 0,
    },
    escucha: {
      sheet: sheet_normal_escucha,
      count: 16,
      frameMs: [140, 65, 65, 65, 65, 65, 65, 120, 110, 110, 110, 60, 110, 100, 100, 100],
      durationMs: 1450,
      gridW: 50,
      offsetX: 13,
    },
    escanea: {
      sheet: sheet_normal_escanea,
      count: 8,
      frameMs: [520, 110, 80, 80, 520, 110, 80, 80],
      durationMs: 1580,
      gridW: 37,
      offsetX: 0,
    },
    piensa: {
      sheet: sheet_normal_piensa,
      count: 12,
      frameMs: [110, 90, 220, 240, 110, 240, 110, 240, 420, 70, 260, 200],
      durationMs: 2310,
      gridW: 45,
      offsetX: 0,
    },
    duerme: {
      sheet: sheet_normal_duerme,
      count: 8,
      frameMs: [560, 180, 560, 180, 560, 180, 560, 180],
      durationMs: 2960,
      gridW: 37,
      offsetX: 0,
    },
    preocupa: {
      sheet: sheet_normal_preocupa,
      count: 24,
      frameMs: [170, 90, 90, 90, 220, 280, 200, 140, 110, 70, 70, 70, 170, 280, 220, 150, 170, 110, 110, 110, 130, 110, 110, 130],
      durationMs: 3400,
      gridW: 37,
      offsetX: 0,
    },
  },
  gordo: {
    quieto: {
      sheet: sheet_gordo_quieto,
      count: 4,
      frameMs: [620, 120, 620, 120],
      durationMs: 1480,
      gridW: 37,
      offsetX: 0,
    },
    camina: {
      sheet: sheet_gordo_camina,
      count: 8,
      frameMs: [120, 139, 160, 139, 120, 139, 160, 139],
      durationMs: 1116,
      gridW: 37,
      offsetX: 0,
    },
    feliz: {
      sheet: sheet_gordo_feliz,
      count: 6,
      frameMs: [320, 240, 608, 272, 272, 208],
      durationMs: 1920,
      gridW: 37,
      offsetX: 0,
      offsetY: [0, 0, 0, 0, 0, 0],
    },
    enmeta: {
      sheet: sheet_gordo_enmeta,
      count: 12,
      frameMs: [320, 144, 144, 480, 480, 320, 144, 144, 400, 112, 240, 240],
      durationMs: 3168,
      gridW: 37,
      offsetX: 0,
    },
    saluda: {
      sheet: sheet_gordo_saluda,
      count: 12,
      frameMs: [200, 106, 106, 200, 106, 106, 96, 106, 106, 200, 106, 106],
      durationMs: 1544,
      gridW: 37,
      offsetX: 0,
    },
    escucha: {
      sheet: sheet_gordo_escucha,
      count: 16,
      frameMs: [166, 77, 77, 77, 77, 77, 77, 142, 131, 131, 131, 71, 131, 119, 119, 119],
      durationMs: 1722,
      gridW: 50,
      offsetX: 13,
    },
    escanea: {
      sheet: sheet_gordo_escanea,
      count: 8,
      frameMs: [832, 176, 128, 128, 832, 176, 128, 128],
      durationMs: 2528,
      gridW: 37,
      offsetX: 0,
    },
    piensa: {
      sheet: sheet_gordo_piensa,
      count: 12,
      frameMs: [176, 144, 352, 384, 176, 384, 176, 384, 672, 112, 416, 320],
      durationMs: 3696,
      gridW: 45,
      offsetX: 0,
    },
    duerme: {
      sheet: sheet_gordo_duerme,
      count: 8,
      frameMs: [896, 288, 896, 288, 896, 288, 896, 288],
      durationMs: 4736,
      gridW: 37,
      offsetX: 0,
    },
    preocupa: {
      sheet: sheet_gordo_preocupa,
      count: 24,
      frameMs: [272, 144, 144, 144, 352, 448, 320, 224, 176, 112, 112, 112, 272, 448, 352, 240, 272, 176, 176, 176, 208, 176, 176, 208],
      durationMs: 5440,
      gridW: 37,
      offsetX: 0,
    },
  },
};

export interface CapiSceneAnimation extends CapiAnimation {
  /** false: se ve una sola vez y se queda en el último cuadro. */
  loop: boolean;
  /** Con presentación: los primeros introCount cuadros van una vez y el resto en ciclo. */
  introCount: number;
}

export const CAPI_SCENES: Record<CapiBody, Record<CapiScene, CapiSceneAnimation>> = {
  normal: {
    comer: {
      sheet: sheet_normal_comer,
      count: 20,
      frameMs: [160, 90, 70, 70, 90, 110, 300, 110, 80, 80, 90, 150, 220, 110, 150, 150, 150, 150, 110, 480],
      durationMs: 2920,
      gridW: 45,
      offsetX: 0,
      loop: false,
      introCount: 0,
    },
    anota: {
      sheet: sheet_normal_anota,
      count: 10,
      frameMs: [260, 130, 220, 220, 110, 150, 70, 130, 260, 600],
      durationMs: 2150,
      gridW: 45,
      offsetX: 0,
      loop: false,
      introCount: 0,
    },
    meta: {
      sheet: sheet_normal_meta,
      count: 8,
      frameMs: [300, 140, 80, 260, 340, 170, 340, 170],
      durationMs: 1800,
      gridW: 45,
      offsetX: 0,
      loop: true,
      introCount: 4,
    },
  },
  gordo: {
    comer: {
      sheet: sheet_gordo_comer,
      count: 20,
      frameMs: [256, 144, 112, 112, 144, 176, 480, 176, 128, 128, 144, 240, 352, 176, 240, 240, 240, 240, 176, 768],
      durationMs: 4672,
      gridW: 45,
      offsetX: 0,
      loop: false,
      introCount: 0,
    },
    anota: {
      sheet: sheet_gordo_anota,
      count: 10,
      frameMs: [416, 208, 352, 352, 176, 240, 112, 208, 416, 960],
      durationMs: 3440,
      gridW: 45,
      offsetX: 0,
      loop: false,
      introCount: 0,
    },
    meta: {
      sheet: sheet_gordo_meta,
      count: 8,
      frameMs: [480, 224, 128, 416, 544, 272, 544, 272],
      durationMs: 2880,
      gridW: 45,
      offsetX: 0,
      loop: true,
      introCount: 4,
    },
  },
};

export interface CapiRunnerAnimation {
  /** La tira del corredor (WebP, suavizada), con `count` cuadros de `w` × `h`. */
  sheet: string;
  count: number;
  /** Cuánto dura cada cuadro en ms. */
  frameMs: readonly number[];
  /** Duración de un ciclo de las patas. */
  durationMs: number;
  /** Cuánto tarda en cruzar la pantalla. */
  crossMs: number;
  /** Cuánto rebota cada medio ciclo, en píxeles de la hoja (0 = no rebota). */
  bob: number;
  /** Tamaño de cada cuadro de la hoja en píxeles (suavizada, fuera de la cuadrícula de 37 × 40). */
  w: number;
  h: number;
}

/** De perfil, solo al correr: la hoja original y la versión gordita. */
export const CAPI_RUNNER: Record<CapiBody, CapiRunnerAnimation> = {
  normal: {
    sheet: sheet_runner_normal,
    count: 6,
    frameMs: [100, 100, 100, 100, 100, 100],
    durationMs: 600,
    crossMs: 1800,
    bob: 0,
    w: 272,
    h: 268,
  },
  gordo: {
    sheet: sheet_runner_gordo,
    count: 6,
    frameMs: [160, 160, 160, 160, 160, 160],
    durationMs: 960,
    crossMs: 2900,
    bob: 4,
    w: 272,
    h: 268,
  },
};

export interface CapiIdleExtra extends CapiAnimation {
  /** Nombre de la acción (estira, bostezo…). */
  id: string;
  /** Cuánto sale comparada con las otras (por peso). */
  weight: number;
}

/**
 * Lo que hace quieto al azar (V2b): parpadeos y acciones cortas. Todas empiezan y terminan en el
 * cuadro 1 de quieto, así que solo arrancan cuando quieto está en ese cuadro.
 */
export interface CapiIdle {
  /** Cada cuánto parpadea: un tiempo al azar entre [mín, máx] ms. */
  blinkEveryMs: readonly [number, number];
  /** Probabilidad de que el parpadeo sea doble. */
  doubleChance: number;
  blink: CapiAnimation;
  blinkDouble: CapiAnimation;
  /** Cada cuánto hace una acción: al azar entre [mín, máx] ms. */
  extrasWaitMs: readonly [number, number];
  /** No repetir la acción anterior. */
  noRepeat: boolean;
  extras: readonly CapiIdleExtra[];
}

export const CAPI_IDLE: Record<CapiBody, CapiIdle> = {
  normal: {
    blinkEveryMs: [3000, 6000],
    doubleChance: 0.2,
    blink: {
      sheet: sheet_normal_quieto_blink,
      count: 3,
      frameMs: [50, 70, 50],
      durationMs: 170,
      gridW: 37,
      offsetX: 0,
    },
    blinkDouble: {
      sheet: sheet_normal_quieto_blink2,
      count: 7,
      frameMs: [50, 70, 50, 90, 40, 60, 40],
      durationMs: 400,
      gridW: 37,
      offsetX: 0,
    },
    extrasWaitMs: [8000, 15000],
    noRepeat: true,
    extras: [
      {
        id: 'estira',
        weight: 4,
        sheet: sheet_normal_quieto_estira,
        count: 6,
        frameMs: [208, 176, 256, 832, 256, 224],
        durationMs: 1952,
        gridW: 37,
        offsetX: 0,
      },
      {
        id: 'bostezo',
        weight: 3,
        sheet: sheet_normal_quieto_bostezo,
        count: 5,
        frameMs: [256, 288, 1120, 352, 224],
        durationMs: 2240,
        gridW: 37,
        offsetX: 0,
      },
      {
        id: 'banda',
        weight: 3,
        sheet: sheet_normal_quieto_banda,
        count: 7,
        frameMs: [176, 176, 176, 176, 176, 416, 192],
        durationMs: 1488,
        gridW: 37,
        offsetX: 0,
      },
      {
        id: 'salto',
        weight: 3,
        sheet: sheet_normal_quieto_salto,
        count: 6,
        frameMs: [176, 176, 240, 144, 192, 208],
        durationMs: 1136,
        gridW: 37,
        offsetX: 0,
        offsetY: [0, 1, 2, 1, 0, 0],
      },
      {
        id: 'tararea',
        weight: 3,
        sheet: sheet_normal_quieto_tararea,
        count: 7,
        frameMs: [192, 352, 320, 352, 320, 352, 224],
        durationMs: 2112,
        gridW: 37,
        offsetX: 0,
      },
      {
        id: 'mariposa',
        weight: 1,
        sheet: sheet_normal_quieto_mariposa,
        count: 14,
        frameMs: [208, 208, 208, 208, 208, 208, 208, 208, 208, 208, 208, 208, 512, 192],
        durationMs: 3200,
        gridW: 37,
        offsetX: 0,
      },
    ],
  },
  gordo: {
    blinkEveryMs: [3000, 6000],
    doubleChance: 0.2,
    blink: {
      sheet: sheet_gordo_quieto_blink,
      count: 3,
      frameMs: [50, 70, 50],
      durationMs: 170,
      gridW: 37,
      offsetX: 0,
    },
    blinkDouble: {
      sheet: sheet_gordo_quieto_blink2,
      count: 7,
      frameMs: [50, 70, 50, 90, 40, 60, 40],
      durationMs: 400,
      gridW: 37,
      offsetX: 0,
    },
    extrasWaitMs: [8000, 15000],
    noRepeat: true,
    extras: [
      {
        id: 'estira',
        weight: 4,
        sheet: sheet_gordo_quieto_estira,
        count: 6,
        frameMs: [208, 176, 256, 832, 256, 224],
        durationMs: 1952,
        gridW: 37,
        offsetX: 0,
      },
      {
        id: 'bostezo',
        weight: 3,
        sheet: sheet_gordo_quieto_bostezo,
        count: 5,
        frameMs: [256, 288, 1120, 352, 224],
        durationMs: 2240,
        gridW: 37,
        offsetX: 0,
      },
      {
        id: 'banda',
        weight: 3,
        sheet: sheet_gordo_quieto_banda,
        count: 7,
        frameMs: [176, 176, 176, 176, 176, 416, 192],
        durationMs: 1488,
        gridW: 37,
        offsetX: 0,
      },
      {
        id: 'salto',
        weight: 3,
        sheet: sheet_gordo_quieto_salto,
        count: 6,
        frameMs: [176, 176, 240, 144, 192, 208],
        durationMs: 1136,
        gridW: 37,
        offsetX: 0,
        offsetY: [0, 1, 2, 1, 0, 0],
      },
      {
        id: 'tararea',
        weight: 3,
        sheet: sheet_gordo_quieto_tararea,
        count: 7,
        frameMs: [192, 352, 320, 352, 320, 352, 224],
        durationMs: 2112,
        gridW: 37,
        offsetX: 0,
      },
      {
        id: 'mariposa',
        weight: 1,
        sheet: sheet_gordo_quieto_mariposa,
        count: 14,
        frameMs: [208, 208, 208, 208, 208, 208, 208, 208, 208, 208, 208, 208, 512, 192],
        durationMs: 3200,
        gridW: 37,
        offsetX: 0,
      },
    ],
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
