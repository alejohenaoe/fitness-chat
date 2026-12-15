import { vars } from 'nativewind';

/**
 * Paleta del "Marcador" en claro y oscuro (oscuro tomado de las maquetas de la Fase 1).
 * Es la única fuente de colores: las clases de Tailwind leen estas mismas cifras como
 * variables CSS (ver `themeVars` y tailwind.config.js), y lo que no acepta clases
 * (SVG, íconos, barra de pestañas, selectores nativos) las lee con `useColors()`.
 */
export const LIGHT = {
  paper: '#F6F5F1',
  card: '#FFFFFF',
  ink: '#16181D',
  ink2: '#4A4C52',
  muted: '#76756E',
  line: '#E2DFD6',
  line2: '#EDEBE4',
  leader: '#C9C5B9',
  leaderSoft: '#D3D0C6',
  volt: '#C6F432',
  voltInk: '#3D5200',
  voltSoft: '#EEF9C8',
  protein: '#E8664A',
  carbs: '#E3A21A',
  fat: '#237A84',
  danger: '#C2412D',
  dangerSoft: '#FBE3DD',
  dangerInk: '#7A2414',
  // Superficie oscura del marcador, la tarjeta de metas y los avisos breves
  night: '#16181D',
  nightInk: '#F6F5F1',
  nightText: '#C9CACD',
  nightMuted: '#A9ABB0',
  nightIcon: '#8C8E93',
  nightTrack: '#33363D',
  nightRule: '#2A2D33',
  nightLeader: '#4A4D55',
  skel: '#E6E3DA',
  scrim: 'rgba(246,245,241,0.7)',
};

export type Palette = typeof LIGHT;

export const DARK: Palette = {
  paper: '#101113',
  card: '#1A1C20',
  ink: '#EDECE8',
  ink2: '#C2C3BE',
  muted: '#9A9B95',
  line: '#2C2E33',
  line2: '#222428',
  leader: '#4A4C52',
  leaderSoft: '#3A3C41',
  volt: '#C6F432',
  voltInk: '#C6F432',
  voltSoft: '#273010',
  protein: '#F07A5F',
  carbs: '#EDB23A',
  fat: '#3FA2AD',
  danger: '#F0735C',
  dangerSoft: '#3A1F1A',
  dangerInk: '#F6B9AC',
  night: '#1F2125',
  nightInk: '#EDECE8',
  nightText: '#C2C3BE',
  nightMuted: '#A0A2A7',
  nightIcon: '#8A8C92',
  nightTrack: '#363940',
  nightRule: '#2C2F35',
  nightLeader: '#4A4D55',
  skel: '#25272C',
  scrim: 'rgba(0,0,0,0.55)',
};

/** Texto sobre volt: siempre oscuro, en los dos modos (el volt no cambia). */
export const ON_VOLT = '#16181D';

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');

const kebab = (key: string) => key.replace(/[A-Z0-9]/g, (c) => `-${c.toLowerCase()}`);

/** Variables CSS (`--paper: 246 245 241`, `--ink-2: …`) para la vista raíz de la app. */
export const themeVars = (p: Palette) =>
  vars(
    Object.fromEntries(
      Object.entries(p)
        .filter(([, v]) => v.startsWith('#'))
        .map(([k, v]) => [`--${kebab(k)}`, rgb(v)]),
    ),
  );
