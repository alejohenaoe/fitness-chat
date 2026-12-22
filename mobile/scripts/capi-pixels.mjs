// Genera src/components/capi/frames.ts y src/components/capi/pixels.ts desde assets/capi/v1/manifest.json
// (Capi V1, bloqueada el 2026-12-21: no se edita, los cambios van a una V2).
// Uso (desde mobile/): node scripts/capi-pixels.mjs
//
// - frames.ts: los require() de los PNG de cada estado (la barra) y de cada escena (comer, anotar, meta),
//   para los dos cuerpos (normal y gordo), con su duración, ancho de cuadrícula y offsetX; y el corredor.
//   Metro necesita cada require() escrito tal cual.
// - pixels.ts: cada cuadro de frente como filas de letras (una por color, '.' = transparente) para
//   dibujarlo en SVG cuando el PNG no llega al tamaño pedido (ver Capi.tsx).
// Comprueba que cada PNG sea 8× exacto: cada píxel del dibujo debe ser un bloque de 8 × 8 de un color.
//
// Velocidad de gordito (decidido el 2026-12-19 y confirmado para la V1): el manifest dice «1,6 veces más
// lento», pero en el teléfono se veía mal. Cada cuadro de gordito dura lo mismo que en el normal, también
// en las escenas. Solo el corredor gordito (runnerGordito) y el salto de feliz gordito (Capi.tsx) van más lentos.
import { readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import { inflateSync } from 'node:zlib';

const ROOT = new URL('..', import.meta.url).pathname;
const DIR = 'assets/capi/v1/';
const manifest = JSON.parse(readFileSync(`${ROOT}${DIR}manifest.json`, 'utf8'));
/** Ruta desde mobile/ de un archivo del manifest («../runner/…» sale de v1/). */
const pathOf = (rel) => posix.normalize(DIR + rel);
const [GW, GH] = manifest.pixelGrid;
const S = manifest.scale;

function decodePng(path) {
  const buf = readFileSync(path);
  let off = 8, w, h, depth, type, plte, trns;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const kind = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (kind === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; type = data[9]; if (data[12]) throw new Error('interlaced'); }
    else if (kind === 'PLTE') plte = data;
    else if (kind === 'tRNS') trns = data;
    else if (kind === 'IDAT') idat.push(data);
    off += 12 + len;
  }
  if (depth !== 8) throw new Error(`${path}: bit depth ${depth}`);
  const ch = { 6: 4, 2: 3, 3: 1, 4: 2, 0: 1 }[type];
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * ch;
  const out = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? out[y * stride + x - ch] : 0;
      const b = y > 0 ? out[(y - 1) * stride + x] : 0;
      const c = x >= ch && y > 0 ? out[(y - 1) * stride + x - ch] : 0;
      let v = line[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[y * stride + x] = v & 255;
    }
  }
  const px = (x, y) => {
    const i = y * stride + x * ch;
    if (type === 6) return [out[i], out[i + 1], out[i + 2], out[i + 3]];
    if (type === 2) return [out[i], out[i + 1], out[i + 2], 255];
    if (type === 3) { const p = out[i]; return [plte[p * 3], plte[p * 3 + 1], plte[p * 3 + 2], trns && p < trns.length ? trns[p] : 255]; }
    if (type === 4) return [out[i], out[i], out[i], out[i + 1]];
    return [out[i], out[i], out[i], 255];
  };
  return { w, h, px };
}

const hex = (n) => n.toString(16).padStart(2, '0').toUpperCase();
const key = ([r, g, b, a]) => (a === 0 ? null : `#${hex(r)}${hex(g)}${hex(b)}${a === 255 ? '' : hex(a)}`);

const palette = [];
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const letterOf = (k) => {
  if (k === null) return '.';
  let i = palette.indexOf(k);
  if (i < 0) { i = palette.push(k) - 1; if (i >= LETTERS.length) throw new Error('paleta demasiado grande'); }
  return LETTERS[i];
};

const errors = [];

/** Lee un cuadro y lo pasa a filas de letras; comprueba tamaño y bloques de 8 × 8. */
function readFrame(rel, gridW) {
  const img = decodePng(`${ROOT}${pathOf(rel)}`);
  if (img.w !== gridW * S || img.h !== GH * S) {
    errors.push(`${rel}: mide ${img.w}×${img.h}, se esperaba ${gridW * S}×${GH * S}`);
    return [];
  }
  let bad = 0;
  const rows = [];
  for (let gy = 0; gy < GH; gy++) {
    let row = '';
    for (let gx = 0; gx < gridW; gx++) {
      const k = key(img.px(gx * S, gy * S));
      for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) {
        if (key(img.px(gx * S + dx, gy * S + dy)) !== k) { bad++; dy = dx = S; }
      }
      row += letterOf(k);
    }
    rows.push(row);
  }
  if (bad) errors.push(`${rel}: ${bad} bloques de 8 × 8 mezclan colores (no es 8× exacto)`);
  return rows;
}

/** Ancho de cuadrícula y corrimiento (en píxeles del dibujo) de un estado o escena. */
function geometry(name, def) {
  const width = def.frameSize ? def.frameSize[0] : GW * S;
  // anchorLeft: Capi a la izquierda y el objeto a la derecha, así que no se corre.
  const offset = def.anchorLeft ? 0 : def.offsetX ?? 0;
  if (width % S || offset % S) errors.push(`${name}: frameSize/offsetX no son múltiplos de ${S}`);
  return { gridW: width / S, offsetX: offset / S };
}

/** Los dos cuerpos deben tener los mismos nombres y el mismo número de cuadros. */
function sameKeys(kind, normal, gordo) {
  for (const k of Object.keys(gordo)) if (!normal[k]) errors.push(`gordito.${kind}.${k} no existe en ${kind}`);
  for (const [k, def] of Object.entries(normal)) {
    if (!gordo[k]) errors.push(`falta gordito.${kind}.${k}`);
    else if (gordo[k].frames.length !== def.frames.length) errors.push(`${kind}.${k}: gordito tiene otro número de cuadros`);
  }
}
sameKeys('states', manifest.states, manifest.gordito.states);
sameKeys('scenes', manifest.scenes, manifest.gordito.scenes);
const stateNames = Object.keys(manifest.states);
const sceneNames = Object.keys(manifest.scenes);
for (const s of manifest.priority) if (!stateNames.includes(s)) errors.push(`priority: ${s} no es un estado`);

const pixels = { states: {}, scenes: {} };
const anims = { states: {}, scenes: {} };
let frameCount = 0;
for (const [body, src] of [['normal', manifest], ['gordo', manifest.gordito]]) {
  pixels.states[body] = {};
  anims.states[body] = {};
  for (const [state, def] of Object.entries(src.states)) {
    const { gridW, offsetX } = geometry(`${body}.${state}`, def);
    pixels.states[body][state] = def.frames.map((rel) => readFrame(rel, gridW));
    // Gordito: la duración del normal (ver arriba).
    anims.states[body][state] = { frames: def.frames, durationMs: manifest.states[state].duration_ms, gridW, offsetX };
    frameCount += def.frames.length;
  }
  pixels.scenes[body] = {};
  anims.scenes[body] = {};
  for (const [scene, def] of Object.entries(src.scenes)) {
    const { gridW, offsetX } = geometry(`${body}.${scene}`, def);
    const base = manifest.scenes[scene];
    pixels.scenes[body][scene] = def.frames.map((rel) => readFrame(rel, gridW));
    // Con presentación (meta): primero los cuadros de `intro` una vez y luego `loopFrames` en ciclo.
    const intro = def.intro?.length ?? 0;
    if (intro && (def.intro.join() !== def.frames.slice(0, intro).join() || def.loopFrames.join() !== def.frames.slice(intro).join())) {
      errors.push(`${body}.${scene}: intro + loopFrames no son los cuadros en orden`);
    }
    anims.scenes[body][scene] = {
      frames: def.frames, durationMs: base.duration_ms, gridW, offsetX, loop: !!def.loop,
      introCount: intro, introMs: intro ? base.introMs : 0, loopMs: intro ? base.loopMs : base.duration_ms,
    };
    frameCount += def.frames.length;
  }
}

if (errors.length) {
  console.error(`No se generó nada:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}

// ── frames.ts ──────────────────────────────────────────────────────────────
const req = (rel) => `require('../../../${pathOf(rel)}')`;
const animTs = (a, indent) => {
  const i = ' '.repeat(indent);
  const extra = 'loop' in a
    ? `\n${i}  loop: ${a.loop},\n${i}  introCount: ${a.introCount},\n${i}  introMs: ${a.introMs},\n${i}  loopMs: ${a.loopMs},`
    : '';
  return `{\n${i}  frames: [\n${a.frames.map((f) => `${i}    ${req(f)},`).join('\n')}\n${i}  ],\n${i}  durationMs: ${a.durationMs},\n${i}  gridW: ${a.gridW},\n${i}  offsetX: ${a.offsetX},${extra}\n${i}}`;
};
const bodiesTs = (byBody) => Object.entries(byBody)
  .map(([body, items]) => `  ${body}: {\n${Object.entries(items).map(([s, a]) => `    ${s}: ${animTs(a, 4)},`).join('\n')}\n  },`)
  .join('\n');
const pixelsOfTs = (byBody) => Object.entries(byBody)
  .map(([body, items]) => `  ${body}: {\n${Object.entries(items).map(([s, frames]) => `    ${s}: [\n${frames.map((rows) => `      ${JSON.stringify(rows)},`).join('\n')}\n    ],`).join('\n')}\n  },`)
  .join('\n');
/** El corredor de perfil (hoja original, suavizada): cuadros, ciclo, cruce y rebote, por cuerpo. */
function runnerOf(body, def, crossDefault) {
  if (!def) { errors.push(`falta el corredor de ${body}`); return null; }
  const sizes = def.frames.map((rel) => { const { w, h } = decodePng(`${ROOT}${pathOf(rel)}`); return `${w}×${h}`; });
  if (new Set(sizes).size !== 1) errors.push(`corredor ${body}: los cuadros no miden lo mismo (${[...new Set(sizes)].join(', ')})`);
  const [w, h] = sizes[0].split('×').map(Number);
  // "bob": "Sube 4 px (en 268) cada medio ciclo" → 4 px de la hoja original.
  const bob = def.bob ? Number(/(\d+)\s*px/.exec(def.bob)?.[1]) : 0;
  if (Number.isNaN(bob)) errors.push(`corredor ${body}: no se entiende "bob": ${def.bob}`);
  return { frames: def.frames, durationMs: def.duration_ms, crossMs: def.crossMs ?? crossDefault, bob, w, h };
}
// Los dos traen su crossMs (1,8 s y 2,9 s).
const runners = { normal: runnerOf('normal', manifest.runner, 1800), gordo: runnerOf('gordo', manifest.runnerGordito, 2900) };
if (errors.length) {
  console.error(`No se generó nada:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
const peek = manifest.peek;
if (!peek || !stateNames.includes(peek.state)) {
  console.error('No se generó nada:\n- falta peek o su estado no existe');
  process.exit(1);
}
const runnerTs = (r) => `{
    frames: [
${r.frames.map((f) => `      ${req(f)},`).join('\n')}
    ],
    durationMs: ${r.durationMs},
    crossMs: ${r.crossMs},
    bob: ${r.bob},
    w: ${r.w},
    h: ${r.h},
  }`;
const framesTs = `// GENERADO por scripts/capi-pixels.mjs desde assets/capi/v1/manifest.json — no editar a mano.
// Metro necesita cada require() escrito tal cual, por eso no se leen del manifest en tiempo de ejecución.
import type { ImageSourcePropType } from 'react-native';

/** Cuadrícula de la caja de Capi (de frente) y escala de los PNG. */
export const CAPI_GRID = { w: ${GW}, h: ${GH}, pngScale: ${S} } as const;

/** Estados de Capi en la barra (y donde se le ve quieto, como Entrar o las cargas). */
export type CapiState =
${stateNames.map((s) => `  | '${s}'`).join('\n')};

/** Momentos en el centro de la pantalla, más anchos: Capi a la izquierda y el objeto a la derecha. */
export type CapiScene =
${sceneNames.map((s) => `  | '${s}'`).join('\n')};

/** Si se cumplen varios estados a la vez, gana el primero (manifest: priority). */
export const CAPI_PRIORITY: readonly CapiState[] = ${JSON.stringify(manifest.priority).replace(/"/g, "'").replace(/,/g, ', ')};

/** Forma del cuerpo: gordo si lleva varios días pasado de la meta (no es un estado). */
export type CapiBody = 'normal' | 'gordo';

export interface CapiAnimation {
  frames: ImageSourcePropType[];
  /** Duración de un ciclo completo; cada cuadro dura durationMs / frames.length. */
  durationMs: number;
  /** Ancho del cuadro en píxeles del dibujo (${GW}, o más si trae algo al lado, como las ondas). */
  gridW: number;
  /** Cuántos píxeles del dibujo se corre a la izquierda para que Capi quede en su caja. */
  offsetX: number;
}

export const CAPI_STATES: Record<CapiBody, Record<CapiState, CapiAnimation>> = {
${bodiesTs(anims.states)}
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
${bodiesTs(anims.scenes)}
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
  normal: ${runnerTs(runners.normal)},
  gordo: ${runnerTs(runners.gordo)},
};

/** Capi sentado sobre el campo de escritura con la meta cumplida (manifest: peek). */
export const CAPI_PEEK = {
  state: '${peek.state}' as CapiState,
  text: ${JSON.stringify(peek.text)},
  bubbleMs: ${peek.bubbleMs},
  enterMs: ${peek.enterMs},
  exitMs: ${peek.exitMs},
} as const;
`;

// ── pixels.ts ──────────────────────────────────────────────────────────────
const pixelsTs = `// GENERADO por scripts/capi-pixels.mjs desde assets/capi — no editar a mano.
// Cada cuadro: ${GH} filas; cada letra es una clave de CAPI_PALETTE y '.' es transparente.
import type { CapiBody, CapiScene, CapiState } from './frames';

export const CAPI_PALETTE: Readonly<Record<string, string>> = ${JSON.stringify(Object.fromEntries(palette.map((c, i) => [LETTERS[i], c])))};

export const CAPI_PIXELS: Record<CapiBody, Record<CapiState, readonly (readonly string[])[]>> = {
${pixelsOfTs(pixels.states)}
};

export const CAPI_SCENE_PIXELS: Record<CapiBody, Record<CapiScene, readonly (readonly string[])[]>> = {
${pixelsOfTs(pixels.scenes)}
};
`;

writeFileSync(`${ROOT}src/components/capi/frames.ts`, framesTs);
writeFileSync(`${ROOT}src/components/capi/pixels.ts`, pixelsTs);
console.log(`cuerpos 2, estados ${stateNames.length}, escenas ${sceneNames.length}, cuadros ${frameCount}, colores ${palette.length}, todos 8× exactos`);
