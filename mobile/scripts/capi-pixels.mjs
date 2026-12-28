// Genera src/components/capi/frames.ts y src/components/capi/pixels.ts desde assets/capi/v2/manifest.json
// (Capi V2, aprobada el 2026-12-26). Lo que la V2 no trae (corredor, asomo) sale de v1/manifest.json
// (V1 bloqueada el 2026-12-21: no se edita).
// Uso (desde mobile/): node scripts/capi-pixels.mjs
//
// - frames.ts: los require() de los PNG de cada estado (la barra) y de cada escena (comer, anotar, meta),
//   para los dos cuerpos (normal y gordo), con la duración de cada cuadro (frameMs), ancho de cuadrícula,
//   offsetX y, en feliz, cuánto sube en cada cuadro (offsetY); el corredor; y lo que quieto hace al azar
//   (CAPI_IDLE: parpadeos sueltos o dobles y acciones cortas, con su peso y cada cuánto salen).
//   Metro necesita cada require() escrito tal cual.
// - pixels.ts: cada cuadro de frente como filas de letras (una por color, '.' = transparente) para
//   dibujarlo en SVG cuando el PNG no llega al tamaño pedido (ver Capi.tsx).
// Comprueba que cada PNG sea 8× exacto: cada píxel del dibujo debe ser un bloque de 8 × 8 de un color.
//
// Tiempos: cada cuadro dura lo que diga `frameMs`; si una animación no lo trae, `duration_ms` se reparte
// por igual. Gordito usa sus propios tiempos de la V2, más lentos (decidido el 2026-12-26; reemplaza la
// regla de la V1 de «misma velocidad que el normal»).
import { readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import { inflateSync } from 'node:zlib';

const ROOT = new URL('..', import.meta.url).pathname;
const DIR = 'assets/capi/v2/';
const V1_DIR = 'assets/capi/v1/';
const manifest = JSON.parse(readFileSync(`${ROOT}${DIR}manifest.json`, 'utf8'));
const v1 = JSON.parse(readFileSync(`${ROOT}${V1_DIR}manifest.json`, 'utf8'));
/** Ruta desde mobile/ de un archivo del manifest («../runner/…» sale de v1/). */
const pathOf = (rel, dir = DIR) => posix.normalize(dir + rel);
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

/** Los dos cuerpos deben tener las mismas animaciones (el número de cuadros puede cambiar: feliz 7 y 6). */
function sameKeys(kind, normal, gordo) {
  for (const k of Object.keys(gordo)) if (!normal[k]) errors.push(`gordito.${kind}.${k} no existe en ${kind}`);
  for (const k of Object.keys(normal)) if (!gordo[k]) errors.push(`falta gordito.${kind}.${k}`);
}

const sum = (list) => list.reduce((a, b) => a + b, 0);

/** Duración de cada cuadro: `frameMs` si viene (y suma `duration_ms`); si no, `duration_ms` repartido. */
function frameMsOf(name, def) {
  const n = def.frames.length;
  if (!def.frameMs) {
    if (!(def.duration_ms > 0)) errors.push(`${name}: no trae frameMs ni duration_ms`);
    return Array(n).fill(def.duration_ms / n);
  }
  if (def.frameMs.length !== n) errors.push(`${name}: frameMs tiene ${def.frameMs.length} valores y hay ${n} cuadros`);
  if (def.frameMs.some((ms) => !(ms > 0))) errors.push(`${name}: frameMs tiene valores que no son positivos`);
  if (def.duration_ms != null && Math.abs(sum(def.frameMs) - def.duration_ms) > 1) {
    errors.push(`${name}: frameMs suma ${sum(def.frameMs)} y duration_ms dice ${def.duration_ms}`);
  }
  return def.frameMs;
}

/** Cuánto sube en cada cuadro, en píxeles del dibujo (el manifest lo da en px a 8×). */
function offsetYOf(name, def) {
  if (!def.frameOffsetY) return null;
  if (def.frameOffsetY.length !== def.frames.length) errors.push(`${name}: frameOffsetY no tiene un valor por cuadro`);
  if (def.frameOffsetY.some((v) => v % S)) errors.push(`${name}: frameOffsetY no son múltiplos de ${S}`);
  return def.frameOffsetY.map((v) => v / S);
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
    // Cada cuerpo con sus propios tiempos (gordito más lento, ver arriba).
    const frameMs = frameMsOf(`${body}.${state}`, def);
    const offsetY = offsetYOf(`${body}.${state}`, def);
    anims.states[body][state] = { frames: def.frames.map((f) => pathOf(f)), frameMs, durationMs: sum(frameMs), gridW, offsetX, offsetY };
    frameCount += def.frames.length;
  }
  pixels.scenes[body] = {};
  anims.scenes[body] = {};
  for (const [scene, def] of Object.entries(src.scenes)) {
    const { gridW, offsetX } = geometry(`${body}.${scene}`, def);
    const name = `${body}.${scene}`;
    pixels.scenes[body][scene] = def.frames.map((rel) => readFrame(rel, gridW));
    const frameMs = frameMsOf(name, def);
    // Con presentación (meta): primero `intro` cuadros una vez y luego `loopFrames` en ciclo (en la V2 son
    // números; introMs y loopMs deben ser la suma de sus frameMs).
    const intro = def.intro ?? 0;
    if (intro) {
      if (!def.loop) errors.push(`${name}: trae intro pero no es en ciclo`);
      if (def.loopFrames !== def.frames.length - intro) errors.push(`${name}: intro + loopFrames no dan ${def.frames.length} cuadros`);
      const introMs = sum(frameMs.slice(0, intro));
      if (def.introMs != null && Math.abs(def.introMs - introMs) > 1) errors.push(`${name}: introMs dice ${def.introMs} y sus frameMs suman ${introMs}`);
      if (def.loopMs != null && Math.abs(def.loopMs - (sum(frameMs) - introMs)) > 1) errors.push(`${name}: loopMs no es la suma de sus frameMs`);
    }
    anims.scenes[body][scene] = {
      frames: def.frames.map((f) => pathOf(f)), frameMs, durationMs: sum(frameMs), gridW, offsetX, offsetY: null,
      loop: !!def.loop, introCount: intro,
    };
    frameCount += def.frames.length;
  }
}

// Quieto al azar (V2b, 2026-12-27): parpadeos cada 3–6 s (a veces doble) y acciones cortas cada 8–15 s,
// elegidas por peso y sin repetir la anterior. Empiezan y terminan en el cuadro 1 de quieto.
const pairOf = (name, v) => {
  if (!Array.isArray(v) || v.length !== 2 || !(v[0] > 0) || !(v[1] >= v[0])) errors.push(`${name}: debe ser [mín, máx] en ms`);
  return v;
};
function clipOf(name, def) {
  const { gridW, offsetX } = geometry(name, def);
  const frameMs = frameMsOf(name, def);
  return { anim: { frames: def.frames.map((f) => pathOf(f)), frameMs, durationMs: sum(frameMs), gridW, offsetX, offsetY: offsetYOf(name, def) }, rows: def.frames.map((rel) => readFrame(rel, gridW)) };
}
const idle = {};
pixels.idle = {};
for (const [body, src] of [['normal', manifest], ['gordo', manifest.gordito]]) {
  const q = src.states.quieto;
  if (!q?.blinks || !q?.extras) { errors.push(`${body}.quieto: falta blinks o extras`); continue; }
  const name = `${body}.quieto`;
  const single = clipOf(`${name}.blinks.single`, q.blinks.single);
  const double = clipOf(`${name}.blinks.double`, q.blinks.double);
  if (!(q.blinks.doubleChance >= 0 && q.blinks.doubleChance <= 1)) errors.push(`${name}.blinks.doubleChance: debe ir de 0 a 1`);
  const extras = q.extras.items.map((e) => {
    if (!e.id || !(e.weight > 0)) errors.push(`${name}.extras: cada acción necesita id y weight positivo`);
    return { id: e.id, weight: e.weight, ...clipOf(`${name}.extras.${e.id}`, e) };
  });
  const ids = extras.map((e) => e.id);
  if (new Set(ids).size !== ids.length) errors.push(`${name}.extras: hay ids repetidos`);
  idle[body] = {
    blinkEveryMs: pairOf(`${name}.blinks.everyMs`, q.blinks.everyMs),
    doubleChance: q.blinks.doubleChance,
    blink: single.anim,
    blinkDouble: double.anim,
    extrasWaitMs: pairOf(`${name}.extras.waitMs`, q.extras.waitMs),
    noRepeat: !!q.extras.noRepeat,
    extras: extras.map((e) => ({ id: e.id, weight: e.weight, ...e.anim })),
  };
  pixels.idle[body] = { blink: single.rows, blinkDouble: double.rows, ...Object.fromEntries(extras.map((e) => [e.id, e.rows])) };
  frameCount += q.blinks.single.frames.length + q.blinks.double.frames.length + extras.reduce((n, e) => n + e.anim.frames.length, 0);
}
if (idle.normal && idle.gordo) {
  const a = idle.normal.extras.map((e) => e.id).join(), b = idle.gordo.extras.map((e) => e.id).join();
  if (a !== b) errors.push(`quieto.extras: normal (${a}) y gordito (${b}) no traen las mismas acciones`);
}

if (errors.length) {
  console.error(`No se generó nada:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}

// ── frames.ts ──────────────────────────────────────────────────────────────
/** `path`: ruta desde mobile/ (ya resuelta con pathOf). */
const req = (path) => `require('../../../${path}')`;
const list = (nums) => `[${nums.map((n) => +n.toFixed(3)).join(', ')}]`;
const animTs = (a, indent) => {
  const i = ' '.repeat(indent);
  const offsetY = a.offsetY ? `\n${i}  offsetY: ${list(a.offsetY)},` : '';
  const extra = 'loop' in a ? `\n${i}  loop: ${a.loop},\n${i}  introCount: ${a.introCount},` : '';
  return `{\n${i}  frames: [\n${a.frames.map((f) => `${i}    ${req(f)},`).join('\n')}\n${i}  ],\n${i}  frameMs: ${list(a.frameMs)},\n${i}  durationMs: ${+a.durationMs.toFixed(3)},\n${i}  gridW: ${a.gridW},\n${i}  offsetX: ${a.offsetX},${offsetY}${extra}\n${i}}`;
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
  const frames = def.frames.map((rel) => pathOf(rel, V1_DIR));
  const sizes = frames.map((path) => { const { w, h } = decodePng(`${ROOT}${path}`); return `${w}×${h}`; });
  if (new Set(sizes).size !== 1) errors.push(`corredor ${body}: los cuadros no miden lo mismo (${[...new Set(sizes)].join(', ')})`);
  const [w, h] = sizes[0].split('×').map(Number);
  // "bob": "Sube 4 px (en 268) cada medio ciclo" → 4 px de la hoja original.
  const bob = def.bob ? Number(/(\d+)\s*px/.exec(def.bob)?.[1]) : 0;
  if (Number.isNaN(bob)) errors.push(`corredor ${body}: no se entiende "bob": ${def.bob}`);
  return { frames, frameMs: frameMsOf(`corredor ${body}`, def), durationMs: def.duration_ms, crossMs: def.crossMs ?? crossDefault, bob, w, h };
}
// Del manifest de la V1 (la V2 no lo cambia). Los dos traen su crossMs (1,8 s y 2,9 s).
const runners = { normal: runnerOf('normal', v1.runner, 1800), gordo: runnerOf('gordo', v1.runnerGordito, 2900) };
if (errors.length) {
  console.error(`No se generó nada:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
const peek = manifest.peek ?? v1.peek;
if (!peek || !stateNames.includes(peek.state)) {
  console.error('No se generó nada:\n- falta peek o su estado no existe');
  process.exit(1);
}
const runnerTs = (r) => `{
    frames: [
${r.frames.map((f) => `      ${req(f)},`).join('\n')}
    ],
    frameMs: ${list(r.frameMs)},
    durationMs: ${r.durationMs},
    crossMs: ${r.crossMs},
    bob: ${r.bob},
    w: ${r.w},
    h: ${r.h},
  }`;
const framesTs = `// GENERADO por scripts/capi-pixels.mjs desde assets/capi/v2/manifest.json (y v1/ para el corredor y el
// asomo) — no editar a mano.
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
  /** Cuánto dura cada cuadro en ms (uno por cuadro). */
  frameMs: readonly number[];
  /** Duración de un ciclo completo: la suma de frameMs. */
  durationMs: number;
  /** Ancho del cuadro en píxeles del dibujo (${GW}, o más si trae algo al lado, como las ondas). */
  gridW: number;
  /** Cuántos píxeles del dibujo se corre a la izquierda para que Capi quede en su caja. */
  offsetX: number;
  /** Cuánto sube en cada cuadro, en píxeles del dibujo (feliz y el salto de quieto; sin esto, no se mueve). */
  offsetY?: readonly number[];
}

export const CAPI_STATES: Record<CapiBody, Record<CapiState, CapiAnimation>> = {
${bodiesTs(anims.states)}
};

export interface CapiSceneAnimation extends CapiAnimation {
  /** false: se ve una sola vez y se queda en el último cuadro. */
  loop: boolean;
  /** Con presentación: los primeros introCount cuadros van una vez y el resto en ciclo. */
  introCount: number;
}

export const CAPI_SCENES: Record<CapiBody, Record<CapiScene, CapiSceneAnimation>> = {
${bodiesTs(anims.scenes)}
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
  normal: ${runnerTs(runners.normal)},
  gordo: ${runnerTs(runners.gordo)},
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
${Object.entries(idle).map(([body, q]) => `  ${body}: {
    blinkEveryMs: ${list(q.blinkEveryMs)},
    doubleChance: ${q.doubleChance},
    blink: ${animTs(q.blink, 4)},
    blinkDouble: ${animTs(q.blinkDouble, 4)},
    extrasWaitMs: ${list(q.extrasWaitMs)},
    noRepeat: ${q.noRepeat},
    extras: [
${q.extras.map((e) => `      ${animTs(e, 6).replace('{', `{\n        id: '${e.id}',\n        weight: ${e.weight},`)},`).join('\n')}
    ],
  },`).join('\n')}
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

/** Quieto al azar: \`blink\`, \`blinkDouble\` y cada acción por su id (ver CAPI_IDLE en frames.ts). */
export const CAPI_IDLE_PIXELS: Record<CapiBody, Readonly<Record<string, readonly (readonly string[])[]>>> = {
${pixelsOfTs(pixels.idle)}
};
`;

writeFileSync(`${ROOT}src/components/capi/frames.ts`, framesTs);
writeFileSync(`${ROOT}src/components/capi/pixels.ts`, pixelsTs);
console.log(`cuerpos 2, estados ${stateNames.length}, escenas ${sceneNames.length}, cuadros ${frameCount}, colores ${palette.length}, todos 8× exactos`);
