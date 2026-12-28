// GENERADO por scripts/capi-pixels.mjs desde assets/capi/v2/manifest.json (y v1/ para el corredor y el
// asomo) — no editar a mano.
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
      frames: [
        require('../../../assets/capi/v2/normal/quieto/quieto-1.png'),
        require('../../../assets/capi/v2/normal/quieto/quieto-2.png'),
        require('../../../assets/capi/v2/normal/quieto/quieto-3.png'),
        require('../../../assets/capi/v2/normal/quieto/quieto-4.png'),
      ],
      frameMs: [620, 120, 620, 120],
      durationMs: 1480,
      gridW: 37,
      offsetX: 0,
    },
    camina: {
      frames: [
        require('../../../assets/capi/v2/normal/camina/camina-1.png'),
        require('../../../assets/capi/v2/normal/camina/camina-2.png'),
        require('../../../assets/capi/v2/normal/camina/camina-3.png'),
        require('../../../assets/capi/v2/normal/camina/camina-4.png'),
        require('../../../assets/capi/v2/normal/camina/camina-5.png'),
        require('../../../assets/capi/v2/normal/camina/camina-6.png'),
        require('../../../assets/capi/v2/normal/camina/camina-7.png'),
        require('../../../assets/capi/v2/normal/camina/camina-8.png'),
      ],
      frameMs: [75, 87, 100, 87, 75, 87, 100, 87],
      durationMs: 698,
      gridW: 37,
      offsetX: 0,
    },
    feliz: {
      frames: [
        require('../../../assets/capi/v2/normal/feliz/feliz-1.png'),
        require('../../../assets/capi/v2/normal/feliz/feliz-2.png'),
        require('../../../assets/capi/v2/normal/feliz/feliz-3.png'),
        require('../../../assets/capi/v2/normal/feliz/feliz-4.png'),
        require('../../../assets/capi/v2/normal/feliz/feliz-5.png'),
        require('../../../assets/capi/v2/normal/feliz/feliz-6.png'),
        require('../../../assets/capi/v2/normal/feliz/feliz-7.png'),
      ],
      frameMs: [160, 100, 360, 130, 170, 130, 150],
      durationMs: 1200,
      gridW: 37,
      offsetX: 0,
      offsetY: [0, 1, 2, 1, 0, 0, 0],
    },
    enmeta: {
      frames: [
        require('../../../assets/capi/v2/normal/enmeta/enmeta-1.png'),
        require('../../../assets/capi/v2/normal/enmeta/enmeta-2.png'),
        require('../../../assets/capi/v2/normal/enmeta/enmeta-3.png'),
        require('../../../assets/capi/v2/normal/enmeta/enmeta-4.png'),
        require('../../../assets/capi/v2/normal/enmeta/enmeta-5.png'),
        require('../../../assets/capi/v2/normal/enmeta/enmeta-6.png'),
        require('../../../assets/capi/v2/normal/enmeta/enmeta-7.png'),
        require('../../../assets/capi/v2/normal/enmeta/enmeta-8.png'),
        require('../../../assets/capi/v2/normal/enmeta/enmeta-9.png'),
        require('../../../assets/capi/v2/normal/enmeta/enmeta-10.png'),
        require('../../../assets/capi/v2/normal/enmeta/enmeta-11.png'),
        require('../../../assets/capi/v2/normal/enmeta/enmeta-12.png'),
      ],
      frameMs: [200, 90, 90, 300, 300, 200, 90, 90, 250, 70, 150, 150],
      durationMs: 1980,
      gridW: 37,
      offsetX: 0,
    },
    saluda: {
      frames: [
        require('../../../assets/capi/v2/normal/saluda/saluda-1.png'),
        require('../../../assets/capi/v2/normal/saluda/saluda-2.png'),
        require('../../../assets/capi/v2/normal/saluda/saluda-3.png'),
        require('../../../assets/capi/v2/normal/saluda/saluda-4.png'),
        require('../../../assets/capi/v2/normal/saluda/saluda-5.png'),
        require('../../../assets/capi/v2/normal/saluda/saluda-6.png'),
        require('../../../assets/capi/v2/normal/saluda/saluda-7.png'),
        require('../../../assets/capi/v2/normal/saluda/saluda-8.png'),
        require('../../../assets/capi/v2/normal/saluda/saluda-9.png'),
        require('../../../assets/capi/v2/normal/saluda/saluda-10.png'),
        require('../../../assets/capi/v2/normal/saluda/saluda-11.png'),
        require('../../../assets/capi/v2/normal/saluda/saluda-12.png'),
      ],
      frameMs: [125, 66, 66, 125, 66, 66, 60, 66, 66, 125, 66, 66],
      durationMs: 963,
      gridW: 37,
      offsetX: 0,
    },
    escucha: {
      frames: [
        require('../../../assets/capi/v2/normal/escucha/escucha-1.png'),
        require('../../../assets/capi/v2/normal/escucha/escucha-2.png'),
        require('../../../assets/capi/v2/normal/escucha/escucha-3.png'),
        require('../../../assets/capi/v2/normal/escucha/escucha-4.png'),
        require('../../../assets/capi/v2/normal/escucha/escucha-5.png'),
        require('../../../assets/capi/v2/normal/escucha/escucha-6.png'),
        require('../../../assets/capi/v2/normal/escucha/escucha-7.png'),
        require('../../../assets/capi/v2/normal/escucha/escucha-8.png'),
        require('../../../assets/capi/v2/normal/escucha/escucha-9.png'),
        require('../../../assets/capi/v2/normal/escucha/escucha-10.png'),
        require('../../../assets/capi/v2/normal/escucha/escucha-11.png'),
        require('../../../assets/capi/v2/normal/escucha/escucha-12.png'),
        require('../../../assets/capi/v2/normal/escucha/escucha-13.png'),
        require('../../../assets/capi/v2/normal/escucha/escucha-14.png'),
        require('../../../assets/capi/v2/normal/escucha/escucha-15.png'),
        require('../../../assets/capi/v2/normal/escucha/escucha-16.png'),
      ],
      frameMs: [140, 65, 65, 65, 65, 65, 65, 120, 110, 110, 110, 60, 110, 100, 100, 100],
      durationMs: 1450,
      gridW: 50,
      offsetX: 13,
    },
    escanea: {
      frames: [
        require('../../../assets/capi/v2/normal/escanea/escanea-1.png'),
        require('../../../assets/capi/v2/normal/escanea/escanea-2.png'),
        require('../../../assets/capi/v2/normal/escanea/escanea-3.png'),
        require('../../../assets/capi/v2/normal/escanea/escanea-4.png'),
        require('../../../assets/capi/v2/normal/escanea/escanea-5.png'),
        require('../../../assets/capi/v2/normal/escanea/escanea-6.png'),
        require('../../../assets/capi/v2/normal/escanea/escanea-7.png'),
        require('../../../assets/capi/v2/normal/escanea/escanea-8.png'),
      ],
      frameMs: [520, 110, 80, 80, 520, 110, 80, 80],
      durationMs: 1580,
      gridW: 37,
      offsetX: 0,
    },
    piensa: {
      frames: [
        require('../../../assets/capi/v2/normal/piensa/piensa-1.png'),
        require('../../../assets/capi/v2/normal/piensa/piensa-2.png'),
        require('../../../assets/capi/v2/normal/piensa/piensa-3.png'),
        require('../../../assets/capi/v2/normal/piensa/piensa-4.png'),
        require('../../../assets/capi/v2/normal/piensa/piensa-5.png'),
        require('../../../assets/capi/v2/normal/piensa/piensa-6.png'),
        require('../../../assets/capi/v2/normal/piensa/piensa-7.png'),
        require('../../../assets/capi/v2/normal/piensa/piensa-8.png'),
        require('../../../assets/capi/v2/normal/piensa/piensa-9.png'),
        require('../../../assets/capi/v2/normal/piensa/piensa-10.png'),
        require('../../../assets/capi/v2/normal/piensa/piensa-11.png'),
        require('../../../assets/capi/v2/normal/piensa/piensa-12.png'),
      ],
      frameMs: [110, 90, 220, 240, 110, 240, 110, 240, 420, 70, 260, 200],
      durationMs: 2310,
      gridW: 45,
      offsetX: 0,
    },
    duerme: {
      frames: [
        require('../../../assets/capi/v2/normal/duerme/duerme-1.png'),
        require('../../../assets/capi/v2/normal/duerme/duerme-2.png'),
        require('../../../assets/capi/v2/normal/duerme/duerme-3.png'),
        require('../../../assets/capi/v2/normal/duerme/duerme-4.png'),
        require('../../../assets/capi/v2/normal/duerme/duerme-5.png'),
        require('../../../assets/capi/v2/normal/duerme/duerme-6.png'),
        require('../../../assets/capi/v2/normal/duerme/duerme-7.png'),
        require('../../../assets/capi/v2/normal/duerme/duerme-8.png'),
      ],
      frameMs: [560, 180, 560, 180, 560, 180, 560, 180],
      durationMs: 2960,
      gridW: 37,
      offsetX: 0,
    },
    preocupa: {
      frames: [
        require('../../../assets/capi/v2/normal/preocupa/preocupa-1.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-2.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-3.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-4.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-5.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-6.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-7.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-8.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-9.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-10.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-11.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-12.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-13.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-14.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-15.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-16.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-17.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-18.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-19.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-20.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-21.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-22.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-23.png'),
        require('../../../assets/capi/v2/normal/preocupa/preocupa-24.png'),
      ],
      frameMs: [170, 90, 90, 90, 220, 280, 200, 140, 110, 70, 70, 70, 170, 280, 220, 150, 170, 110, 110, 110, 130, 110, 110, 130],
      durationMs: 3400,
      gridW: 37,
      offsetX: 0,
    },
  },
  gordo: {
    quieto: {
      frames: [
        require('../../../assets/capi/v2/gordito/quieto/quieto-1.png'),
        require('../../../assets/capi/v2/gordito/quieto/quieto-2.png'),
        require('../../../assets/capi/v2/gordito/quieto/quieto-3.png'),
        require('../../../assets/capi/v2/gordito/quieto/quieto-4.png'),
      ],
      frameMs: [620, 120, 620, 120],
      durationMs: 1480,
      gridW: 37,
      offsetX: 0,
    },
    camina: {
      frames: [
        require('../../../assets/capi/v2/gordito/camina/camina-1.png'),
        require('../../../assets/capi/v2/gordito/camina/camina-2.png'),
        require('../../../assets/capi/v2/gordito/camina/camina-3.png'),
        require('../../../assets/capi/v2/gordito/camina/camina-4.png'),
        require('../../../assets/capi/v2/gordito/camina/camina-5.png'),
        require('../../../assets/capi/v2/gordito/camina/camina-6.png'),
        require('../../../assets/capi/v2/gordito/camina/camina-7.png'),
        require('../../../assets/capi/v2/gordito/camina/camina-8.png'),
      ],
      frameMs: [120, 139, 160, 139, 120, 139, 160, 139],
      durationMs: 1116,
      gridW: 37,
      offsetX: 0,
    },
    feliz: {
      frames: [
        require('../../../assets/capi/v2/gordito/feliz/feliz-1.png'),
        require('../../../assets/capi/v2/gordito/feliz/feliz-2.png'),
        require('../../../assets/capi/v2/gordito/feliz/feliz-3.png'),
        require('../../../assets/capi/v2/gordito/feliz/feliz-4.png'),
        require('../../../assets/capi/v2/gordito/feliz/feliz-5.png'),
        require('../../../assets/capi/v2/gordito/feliz/feliz-6.png'),
      ],
      frameMs: [320, 240, 608, 272, 272, 208],
      durationMs: 1920,
      gridW: 37,
      offsetX: 0,
      offsetY: [0, 0, 0, 0, 0, 0],
    },
    enmeta: {
      frames: [
        require('../../../assets/capi/v2/gordito/enmeta/enmeta-1.png'),
        require('../../../assets/capi/v2/gordito/enmeta/enmeta-2.png'),
        require('../../../assets/capi/v2/gordito/enmeta/enmeta-3.png'),
        require('../../../assets/capi/v2/gordito/enmeta/enmeta-4.png'),
        require('../../../assets/capi/v2/gordito/enmeta/enmeta-5.png'),
        require('../../../assets/capi/v2/gordito/enmeta/enmeta-6.png'),
        require('../../../assets/capi/v2/gordito/enmeta/enmeta-7.png'),
        require('../../../assets/capi/v2/gordito/enmeta/enmeta-8.png'),
        require('../../../assets/capi/v2/gordito/enmeta/enmeta-9.png'),
        require('../../../assets/capi/v2/gordito/enmeta/enmeta-10.png'),
        require('../../../assets/capi/v2/gordito/enmeta/enmeta-11.png'),
        require('../../../assets/capi/v2/gordito/enmeta/enmeta-12.png'),
      ],
      frameMs: [320, 144, 144, 480, 480, 320, 144, 144, 400, 112, 240, 240],
      durationMs: 3168,
      gridW: 37,
      offsetX: 0,
    },
    saluda: {
      frames: [
        require('../../../assets/capi/v2/gordito/saluda/saluda-1.png'),
        require('../../../assets/capi/v2/gordito/saluda/saluda-2.png'),
        require('../../../assets/capi/v2/gordito/saluda/saluda-3.png'),
        require('../../../assets/capi/v2/gordito/saluda/saluda-4.png'),
        require('../../../assets/capi/v2/gordito/saluda/saluda-5.png'),
        require('../../../assets/capi/v2/gordito/saluda/saluda-6.png'),
        require('../../../assets/capi/v2/gordito/saluda/saluda-7.png'),
        require('../../../assets/capi/v2/gordito/saluda/saluda-8.png'),
        require('../../../assets/capi/v2/gordito/saluda/saluda-9.png'),
        require('../../../assets/capi/v2/gordito/saluda/saluda-10.png'),
        require('../../../assets/capi/v2/gordito/saluda/saluda-11.png'),
        require('../../../assets/capi/v2/gordito/saluda/saluda-12.png'),
      ],
      frameMs: [200, 106, 106, 200, 106, 106, 96, 106, 106, 200, 106, 106],
      durationMs: 1544,
      gridW: 37,
      offsetX: 0,
    },
    escucha: {
      frames: [
        require('../../../assets/capi/v2/gordito/escucha/escucha-1.png'),
        require('../../../assets/capi/v2/gordito/escucha/escucha-2.png'),
        require('../../../assets/capi/v2/gordito/escucha/escucha-3.png'),
        require('../../../assets/capi/v2/gordito/escucha/escucha-4.png'),
        require('../../../assets/capi/v2/gordito/escucha/escucha-5.png'),
        require('../../../assets/capi/v2/gordito/escucha/escucha-6.png'),
        require('../../../assets/capi/v2/gordito/escucha/escucha-7.png'),
        require('../../../assets/capi/v2/gordito/escucha/escucha-8.png'),
        require('../../../assets/capi/v2/gordito/escucha/escucha-9.png'),
        require('../../../assets/capi/v2/gordito/escucha/escucha-10.png'),
        require('../../../assets/capi/v2/gordito/escucha/escucha-11.png'),
        require('../../../assets/capi/v2/gordito/escucha/escucha-12.png'),
        require('../../../assets/capi/v2/gordito/escucha/escucha-13.png'),
        require('../../../assets/capi/v2/gordito/escucha/escucha-14.png'),
        require('../../../assets/capi/v2/gordito/escucha/escucha-15.png'),
        require('../../../assets/capi/v2/gordito/escucha/escucha-16.png'),
      ],
      frameMs: [166, 77, 77, 77, 77, 77, 77, 142, 131, 131, 131, 71, 131, 119, 119, 119],
      durationMs: 1722,
      gridW: 50,
      offsetX: 13,
    },
    escanea: {
      frames: [
        require('../../../assets/capi/v2/gordito/escanea/escanea-1.png'),
        require('../../../assets/capi/v2/gordito/escanea/escanea-2.png'),
        require('../../../assets/capi/v2/gordito/escanea/escanea-3.png'),
        require('../../../assets/capi/v2/gordito/escanea/escanea-4.png'),
        require('../../../assets/capi/v2/gordito/escanea/escanea-5.png'),
        require('../../../assets/capi/v2/gordito/escanea/escanea-6.png'),
        require('../../../assets/capi/v2/gordito/escanea/escanea-7.png'),
        require('../../../assets/capi/v2/gordito/escanea/escanea-8.png'),
      ],
      frameMs: [832, 176, 128, 128, 832, 176, 128, 128],
      durationMs: 2528,
      gridW: 37,
      offsetX: 0,
    },
    piensa: {
      frames: [
        require('../../../assets/capi/v2/gordito/piensa/piensa-1.png'),
        require('../../../assets/capi/v2/gordito/piensa/piensa-2.png'),
        require('../../../assets/capi/v2/gordito/piensa/piensa-3.png'),
        require('../../../assets/capi/v2/gordito/piensa/piensa-4.png'),
        require('../../../assets/capi/v2/gordito/piensa/piensa-5.png'),
        require('../../../assets/capi/v2/gordito/piensa/piensa-6.png'),
        require('../../../assets/capi/v2/gordito/piensa/piensa-7.png'),
        require('../../../assets/capi/v2/gordito/piensa/piensa-8.png'),
        require('../../../assets/capi/v2/gordito/piensa/piensa-9.png'),
        require('../../../assets/capi/v2/gordito/piensa/piensa-10.png'),
        require('../../../assets/capi/v2/gordito/piensa/piensa-11.png'),
        require('../../../assets/capi/v2/gordito/piensa/piensa-12.png'),
      ],
      frameMs: [176, 144, 352, 384, 176, 384, 176, 384, 672, 112, 416, 320],
      durationMs: 3696,
      gridW: 45,
      offsetX: 0,
    },
    duerme: {
      frames: [
        require('../../../assets/capi/v2/gordito/duerme/duerme-1.png'),
        require('../../../assets/capi/v2/gordito/duerme/duerme-2.png'),
        require('../../../assets/capi/v2/gordito/duerme/duerme-3.png'),
        require('../../../assets/capi/v2/gordito/duerme/duerme-4.png'),
        require('../../../assets/capi/v2/gordito/duerme/duerme-5.png'),
        require('../../../assets/capi/v2/gordito/duerme/duerme-6.png'),
        require('../../../assets/capi/v2/gordito/duerme/duerme-7.png'),
        require('../../../assets/capi/v2/gordito/duerme/duerme-8.png'),
      ],
      frameMs: [896, 288, 896, 288, 896, 288, 896, 288],
      durationMs: 4736,
      gridW: 37,
      offsetX: 0,
    },
    preocupa: {
      frames: [
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-1.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-2.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-3.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-4.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-5.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-6.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-7.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-8.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-9.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-10.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-11.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-12.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-13.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-14.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-15.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-16.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-17.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-18.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-19.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-20.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-21.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-22.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-23.png'),
        require('../../../assets/capi/v2/gordito/preocupa/preocupa-24.png'),
      ],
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
      frames: [
        require('../../../assets/capi/v2/normal/comer/comer-1.png'),
        require('../../../assets/capi/v2/normal/comer/comer-2.png'),
        require('../../../assets/capi/v2/normal/comer/comer-3.png'),
        require('../../../assets/capi/v2/normal/comer/comer-4.png'),
        require('../../../assets/capi/v2/normal/comer/comer-5.png'),
        require('../../../assets/capi/v2/normal/comer/comer-6.png'),
        require('../../../assets/capi/v2/normal/comer/comer-7.png'),
        require('../../../assets/capi/v2/normal/comer/comer-8.png'),
        require('../../../assets/capi/v2/normal/comer/comer-9.png'),
        require('../../../assets/capi/v2/normal/comer/comer-10.png'),
        require('../../../assets/capi/v2/normal/comer/comer-11.png'),
        require('../../../assets/capi/v2/normal/comer/comer-12.png'),
        require('../../../assets/capi/v2/normal/comer/comer-13.png'),
        require('../../../assets/capi/v2/normal/comer/comer-14.png'),
        require('../../../assets/capi/v2/normal/comer/comer-15.png'),
        require('../../../assets/capi/v2/normal/comer/comer-16.png'),
        require('../../../assets/capi/v2/normal/comer/comer-17.png'),
        require('../../../assets/capi/v2/normal/comer/comer-18.png'),
        require('../../../assets/capi/v2/normal/comer/comer-19.png'),
        require('../../../assets/capi/v2/normal/comer/comer-20.png'),
      ],
      frameMs: [160, 90, 70, 70, 90, 110, 300, 110, 80, 80, 90, 150, 220, 110, 150, 150, 150, 150, 110, 480],
      durationMs: 2920,
      gridW: 45,
      offsetX: 0,
      loop: false,
      introCount: 0,
    },
    anota: {
      frames: [
        require('../../../assets/capi/v2/normal/anota/anota-1.png'),
        require('../../../assets/capi/v2/normal/anota/anota-2.png'),
        require('../../../assets/capi/v2/normal/anota/anota-3.png'),
        require('../../../assets/capi/v2/normal/anota/anota-4.png'),
        require('../../../assets/capi/v2/normal/anota/anota-5.png'),
        require('../../../assets/capi/v2/normal/anota/anota-6.png'),
        require('../../../assets/capi/v2/normal/anota/anota-7.png'),
        require('../../../assets/capi/v2/normal/anota/anota-8.png'),
        require('../../../assets/capi/v2/normal/anota/anota-9.png'),
        require('../../../assets/capi/v2/normal/anota/anota-10.png'),
      ],
      frameMs: [260, 130, 220, 220, 110, 150, 70, 130, 260, 600],
      durationMs: 2150,
      gridW: 45,
      offsetX: 0,
      loop: false,
      introCount: 0,
    },
    meta: {
      frames: [
        require('../../../assets/capi/v2/normal/meta/meta-1.png'),
        require('../../../assets/capi/v2/normal/meta/meta-2.png'),
        require('../../../assets/capi/v2/normal/meta/meta-3.png'),
        require('../../../assets/capi/v2/normal/meta/meta-4.png'),
        require('../../../assets/capi/v2/normal/meta/meta-5.png'),
        require('../../../assets/capi/v2/normal/meta/meta-6.png'),
        require('../../../assets/capi/v2/normal/meta/meta-7.png'),
        require('../../../assets/capi/v2/normal/meta/meta-8.png'),
      ],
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
      frames: [
        require('../../../assets/capi/v2/gordito/comer/comer-1.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-2.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-3.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-4.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-5.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-6.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-7.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-8.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-9.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-10.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-11.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-12.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-13.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-14.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-15.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-16.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-17.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-18.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-19.png'),
        require('../../../assets/capi/v2/gordito/comer/comer-20.png'),
      ],
      frameMs: [256, 144, 112, 112, 144, 176, 480, 176, 128, 128, 144, 240, 352, 176, 240, 240, 240, 240, 176, 768],
      durationMs: 4672,
      gridW: 45,
      offsetX: 0,
      loop: false,
      introCount: 0,
    },
    anota: {
      frames: [
        require('../../../assets/capi/v2/gordito/anota/anota-1.png'),
        require('../../../assets/capi/v2/gordito/anota/anota-2.png'),
        require('../../../assets/capi/v2/gordito/anota/anota-3.png'),
        require('../../../assets/capi/v2/gordito/anota/anota-4.png'),
        require('../../../assets/capi/v2/gordito/anota/anota-5.png'),
        require('../../../assets/capi/v2/gordito/anota/anota-6.png'),
        require('../../../assets/capi/v2/gordito/anota/anota-7.png'),
        require('../../../assets/capi/v2/gordito/anota/anota-8.png'),
        require('../../../assets/capi/v2/gordito/anota/anota-9.png'),
        require('../../../assets/capi/v2/gordito/anota/anota-10.png'),
      ],
      frameMs: [416, 208, 352, 352, 176, 240, 112, 208, 416, 960],
      durationMs: 3440,
      gridW: 45,
      offsetX: 0,
      loop: false,
      introCount: 0,
    },
    meta: {
      frames: [
        require('../../../assets/capi/v2/gordito/meta/meta-1.png'),
        require('../../../assets/capi/v2/gordito/meta/meta-2.png'),
        require('../../../assets/capi/v2/gordito/meta/meta-3.png'),
        require('../../../assets/capi/v2/gordito/meta/meta-4.png'),
        require('../../../assets/capi/v2/gordito/meta/meta-5.png'),
        require('../../../assets/capi/v2/gordito/meta/meta-6.png'),
        require('../../../assets/capi/v2/gordito/meta/meta-7.png'),
        require('../../../assets/capi/v2/gordito/meta/meta-8.png'),
      ],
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
  frames: ImageSourcePropType[];
  /** Cuánto dura cada cuadro en ms. */
  frameMs: readonly number[];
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
    frameMs: [100, 100, 100, 100, 100, 100],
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
    frameMs: [160, 160, 160, 160, 160, 160],
    durationMs: 960,
    crossMs: 2900,
    bob: 4,
    w: 272,
    h: 268,
  },
};

export interface CapiIdleExtra extends CapiAnimation {
  /** Nombre de la acción (estira, bostezo…): también es su clave en CAPI_IDLE_PIXELS. */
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
      frames: [
        require('../../../assets/capi/v2/normal/quieto/blink/blink-1.png'),
        require('../../../assets/capi/v2/normal/quieto/blink/blink-2.png'),
        require('../../../assets/capi/v2/normal/quieto/blink/blink-3.png'),
      ],
      frameMs: [50, 70, 50],
      durationMs: 170,
      gridW: 37,
      offsetX: 0,
    },
    blinkDouble: {
      frames: [
        require('../../../assets/capi/v2/normal/quieto/blink2/blink2-1.png'),
        require('../../../assets/capi/v2/normal/quieto/blink2/blink2-2.png'),
        require('../../../assets/capi/v2/normal/quieto/blink2/blink2-3.png'),
        require('../../../assets/capi/v2/normal/quieto/blink2/blink2-4.png'),
        require('../../../assets/capi/v2/normal/quieto/blink2/blink2-5.png'),
        require('../../../assets/capi/v2/normal/quieto/blink2/blink2-6.png'),
        require('../../../assets/capi/v2/normal/quieto/blink2/blink2-7.png'),
      ],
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
        frames: [
          require('../../../assets/capi/v2/normal/quieto/extras/estira/estira-1.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/estira/estira-2.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/estira/estira-3.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/estira/estira-4.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/estira/estira-5.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/estira/estira-6.png'),
        ],
        frameMs: [208, 176, 256, 832, 256, 224],
        durationMs: 1952,
        gridW: 37,
        offsetX: 0,
      },
      {
        id: 'bostezo',
        weight: 3,
        frames: [
          require('../../../assets/capi/v2/normal/quieto/extras/bostezo/bostezo-1.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/bostezo/bostezo-2.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/bostezo/bostezo-3.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/bostezo/bostezo-4.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/bostezo/bostezo-5.png'),
        ],
        frameMs: [256, 288, 1120, 352, 224],
        durationMs: 2240,
        gridW: 37,
        offsetX: 0,
      },
      {
        id: 'banda',
        weight: 3,
        frames: [
          require('../../../assets/capi/v2/normal/quieto/extras/banda/banda-1.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/banda/banda-2.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/banda/banda-3.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/banda/banda-4.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/banda/banda-5.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/banda/banda-6.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/banda/banda-7.png'),
        ],
        frameMs: [176, 176, 176, 176, 176, 416, 192],
        durationMs: 1488,
        gridW: 37,
        offsetX: 0,
      },
      {
        id: 'salto',
        weight: 3,
        frames: [
          require('../../../assets/capi/v2/normal/quieto/extras/salto/salto-1.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/salto/salto-2.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/salto/salto-3.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/salto/salto-4.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/salto/salto-5.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/salto/salto-6.png'),
        ],
        frameMs: [176, 176, 240, 144, 192, 208],
        durationMs: 1136,
        gridW: 37,
        offsetX: 0,
        offsetY: [0, 1, 2, 1, 0, 0],
      },
      {
        id: 'tararea',
        weight: 3,
        frames: [
          require('../../../assets/capi/v2/normal/quieto/extras/tararea/tararea-1.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/tararea/tararea-2.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/tararea/tararea-3.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/tararea/tararea-4.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/tararea/tararea-5.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/tararea/tararea-6.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/tararea/tararea-7.png'),
        ],
        frameMs: [192, 352, 320, 352, 320, 352, 224],
        durationMs: 2112,
        gridW: 37,
        offsetX: 0,
      },
      {
        id: 'mariposa',
        weight: 1,
        frames: [
          require('../../../assets/capi/v2/normal/quieto/extras/mariposa/mariposa-1.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/mariposa/mariposa-2.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/mariposa/mariposa-3.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/mariposa/mariposa-4.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/mariposa/mariposa-5.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/mariposa/mariposa-6.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/mariposa/mariposa-7.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/mariposa/mariposa-8.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/mariposa/mariposa-9.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/mariposa/mariposa-10.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/mariposa/mariposa-11.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/mariposa/mariposa-12.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/mariposa/mariposa-13.png'),
          require('../../../assets/capi/v2/normal/quieto/extras/mariposa/mariposa-14.png'),
        ],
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
      frames: [
        require('../../../assets/capi/v2/gordito/quieto/blink/blink-1.png'),
        require('../../../assets/capi/v2/gordito/quieto/blink/blink-2.png'),
        require('../../../assets/capi/v2/gordito/quieto/blink/blink-3.png'),
      ],
      frameMs: [50, 70, 50],
      durationMs: 170,
      gridW: 37,
      offsetX: 0,
    },
    blinkDouble: {
      frames: [
        require('../../../assets/capi/v2/gordito/quieto/blink2/blink2-1.png'),
        require('../../../assets/capi/v2/gordito/quieto/blink2/blink2-2.png'),
        require('../../../assets/capi/v2/gordito/quieto/blink2/blink2-3.png'),
        require('../../../assets/capi/v2/gordito/quieto/blink2/blink2-4.png'),
        require('../../../assets/capi/v2/gordito/quieto/blink2/blink2-5.png'),
        require('../../../assets/capi/v2/gordito/quieto/blink2/blink2-6.png'),
        require('../../../assets/capi/v2/gordito/quieto/blink2/blink2-7.png'),
      ],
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
        frames: [
          require('../../../assets/capi/v2/gordito/quieto/extras/estira/estira-1.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/estira/estira-2.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/estira/estira-3.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/estira/estira-4.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/estira/estira-5.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/estira/estira-6.png'),
        ],
        frameMs: [208, 176, 256, 832, 256, 224],
        durationMs: 1952,
        gridW: 37,
        offsetX: 0,
      },
      {
        id: 'bostezo',
        weight: 3,
        frames: [
          require('../../../assets/capi/v2/gordito/quieto/extras/bostezo/bostezo-1.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/bostezo/bostezo-2.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/bostezo/bostezo-3.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/bostezo/bostezo-4.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/bostezo/bostezo-5.png'),
        ],
        frameMs: [256, 288, 1120, 352, 224],
        durationMs: 2240,
        gridW: 37,
        offsetX: 0,
      },
      {
        id: 'banda',
        weight: 3,
        frames: [
          require('../../../assets/capi/v2/gordito/quieto/extras/banda/banda-1.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/banda/banda-2.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/banda/banda-3.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/banda/banda-4.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/banda/banda-5.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/banda/banda-6.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/banda/banda-7.png'),
        ],
        frameMs: [176, 176, 176, 176, 176, 416, 192],
        durationMs: 1488,
        gridW: 37,
        offsetX: 0,
      },
      {
        id: 'salto',
        weight: 3,
        frames: [
          require('../../../assets/capi/v2/gordito/quieto/extras/salto/salto-1.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/salto/salto-2.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/salto/salto-3.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/salto/salto-4.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/salto/salto-5.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/salto/salto-6.png'),
        ],
        frameMs: [176, 176, 240, 144, 192, 208],
        durationMs: 1136,
        gridW: 37,
        offsetX: 0,
        offsetY: [0, 1, 2, 1, 0, 0],
      },
      {
        id: 'tararea',
        weight: 3,
        frames: [
          require('../../../assets/capi/v2/gordito/quieto/extras/tararea/tararea-1.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/tararea/tararea-2.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/tararea/tararea-3.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/tararea/tararea-4.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/tararea/tararea-5.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/tararea/tararea-6.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/tararea/tararea-7.png'),
        ],
        frameMs: [192, 352, 320, 352, 320, 352, 224],
        durationMs: 2112,
        gridW: 37,
        offsetX: 0,
      },
      {
        id: 'mariposa',
        weight: 1,
        frames: [
          require('../../../assets/capi/v2/gordito/quieto/extras/mariposa/mariposa-1.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/mariposa/mariposa-2.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/mariposa/mariposa-3.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/mariposa/mariposa-4.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/mariposa/mariposa-5.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/mariposa/mariposa-6.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/mariposa/mariposa-7.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/mariposa/mariposa-8.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/mariposa/mariposa-9.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/mariposa/mariposa-10.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/mariposa/mariposa-11.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/mariposa/mariposa-12.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/mariposa/mariposa-13.png'),
          require('../../../assets/capi/v2/gordito/quieto/extras/mariposa/mariposa-14.png'),
        ],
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
