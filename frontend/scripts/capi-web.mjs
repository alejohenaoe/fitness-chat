// Genera el Capi de la web desde el arte del celular (mobile/assets/capi, Capi V2; lo que la V2 no trae,
// como el corredor y el asomo, sale de v1/). Mismas reglas y comprobaciones que
// mobile/scripts/capi-pixels.mjs: si algo no cuadra, no genera nada.
// Uso (desde frontend/): node scripts/capi-web.mjs
//
// - src/assets/capi/<cuerpo>/<animación>.png: cada animación de frente en UNA tira, a 1× (un píxel del
//   archivo = un píxel del dibujo), con los cuadros uno al lado del otro. En pantalla se agranda un número
//   entero de veces sin suavizado (`image-rendering: pixelated`), así que se ve nítida y pesa muy poco.
//   Se comprueba que cada PNG de 8× sea exacto: cada píxel del dibujo, un bloque de 8 × 8 de un color.
// - src/assets/capi/runner-<cuerpo>.webp: el corredor de perfil (hoja original suavizada, no va en la
//   cuadrícula), en una tira.
// - src/components/capi/frames.ts: los import de cada tira y los tiempos, tamaños y corrimientos.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import sharp from 'sharp';

const ROOT = new URL('..', import.meta.url).pathname;
const ART = `${ROOT}../mobile/assets/capi/`;
const OUT = `${ROOT}src/assets/capi/`;
const DIR = 'v2/';
const V1_DIR = 'v1/';
const manifest = JSON.parse(readFileSync(`${ART}${DIR}manifest.json`, 'utf8'));
const v1 = JSON.parse(readFileSync(`${ART}${V1_DIR}manifest.json`, 'utf8'));
/** Ruta dentro de mobile/assets/capi de un archivo del manifest («../runner/…» sale de v1/). */
const pathOf = (rel, dir = DIR) => posix.normalize(dir + rel);
const [GW, GH] = manifest.pixelGrid;
const S = manifest.scale;

const errors = [];
const sum = (list) => list.reduce((a, b) => a + b, 0);

/** Lee un cuadro de 8×, comprueba tamaño y bloques, y lo devuelve a 1× (RGBA, gridW × GH). */
async function readFrame(rel, gridW) {
  const { data, info } = await sharp(`${ART}${pathOf(rel)}`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.width !== gridW * S || info.height !== GH * S) {
    errors.push(`${rel}: mide ${info.width}×${info.height}, se esperaba ${gridW * S}×${GH * S}`);
    return null;
  }
  const at = (x, y) => {
    const i = (y * info.width + x) * 4;
    // Transparente: el color no importa.
    return data[i + 3] === 0 ? 0 : data.readUInt32BE(i);
  };
  const out = Buffer.alloc(gridW * GH * 4);
  let bad = 0;
  for (let gy = 0; gy < GH; gy++) {
    for (let gx = 0; gx < gridW; gx++) {
      const k = at(gx * S, gy * S);
      for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) {
        if (at(gx * S + dx, gy * S + dy) !== k) { bad++; dy = dx = S; }
      }
      out.writeUInt32BE(k, (gy * gridW + gx) * 4);
    }
  }
  if (bad) errors.push(`${rel}: ${bad} bloques de 8 × 8 mezclan colores (no es 8× exacto)`);
  return out;
}

function geometry(name, def) {
  const width = def.frameSize ? def.frameSize[0] : GW * S;
  const offset = def.anchorLeft ? 0 : def.offsetX ?? 0;
  if (width % S || offset % S) errors.push(`${name}: frameSize/offsetX no son múltiplos de ${S}`);
  return { gridW: width / S, offsetX: offset / S };
}

function sameKeys(kind, normal, gordo) {
  for (const k of Object.keys(gordo)) if (!normal[k]) errors.push(`gordito.${kind}.${k} no existe en ${kind}`);
  for (const k of Object.keys(normal)) if (!gordo[k]) errors.push(`falta gordito.${kind}.${k}`);
}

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

function offsetYOf(name, def) {
  if (!def.frameOffsetY) return null;
  if (def.frameOffsetY.length !== def.frames.length) errors.push(`${name}: frameOffsetY no tiene un valor por cuadro`);
  if (def.frameOffsetY.some((v) => v % S)) errors.push(`${name}: frameOffsetY no son múltiplos de ${S}`);
  return def.frameOffsetY.map((v) => v / S);
}

/** Tiras por escribir: archivo (desde src/assets/capi/) → cuadros a 1×. */
const sheets = new Map();
/** Nombre de la variable del import de cada tira. */
const importName = (file) => `sheet_${file.replace(/\.png$/, '').replace(/[^a-zA-Z0-9]/g, '_')}`;

async function animOf(name, def, file) {
  const { gridW, offsetX } = geometry(name, def);
  const frames = await Promise.all(def.frames.map((rel) => readFrame(rel, gridW)));
  sheets.set(file, { frames, gridW });
  const frameMs = frameMsOf(name, def);
  return { file, count: def.frames.length, frameMs, durationMs: sum(frameMs), gridW, offsetX, offsetY: offsetYOf(name, def) };
}

sameKeys('states', manifest.states, manifest.gordito.states);
sameKeys('scenes', manifest.scenes, manifest.gordito.scenes);
const stateNames = Object.keys(manifest.states);
const sceneNames = Object.keys(manifest.scenes);
for (const s of manifest.priority) if (!stateNames.includes(s)) errors.push(`priority: ${s} no es un estado`);

const anims = { states: {}, scenes: {} };
const idle = {};
const pairOf = (name, v) => {
  if (!Array.isArray(v) || v.length !== 2 || !(v[0] > 0) || !(v[1] >= v[0])) errors.push(`${name}: debe ser [mín, máx] en ms`);
  return v;
};
let frameCount = 0;
for (const [body, src] of [['normal', manifest], ['gordo', manifest.gordito]]) {
  anims.states[body] = {};
  for (const [state, def] of Object.entries(src.states)) {
    anims.states[body][state] = await animOf(`${body}.${state}`, def, `${body}/${state}.png`);
    frameCount += def.frames.length;
  }
  anims.scenes[body] = {};
  for (const [scene, def] of Object.entries(src.scenes)) {
    const name = `${body}.${scene}`;
    const a = await animOf(name, def, `${body}/${scene}.png`);
    const intro = def.intro ?? 0;
    if (intro) {
      if (!def.loop) errors.push(`${name}: trae intro pero no es en ciclo`);
      if (def.loopFrames !== def.frames.length - intro) errors.push(`${name}: intro + loopFrames no dan ${def.frames.length} cuadros`);
      const introMs = sum(a.frameMs.slice(0, intro));
      if (def.introMs != null && Math.abs(def.introMs - introMs) > 1) errors.push(`${name}: introMs dice ${def.introMs} y sus frameMs suman ${introMs}`);
      if (def.loopMs != null && Math.abs(def.loopMs - (sum(a.frameMs) - introMs)) > 1) errors.push(`${name}: loopMs no es la suma de sus frameMs`);
    }
    anims.scenes[body][scene] = { ...a, offsetY: null, loop: !!def.loop, introCount: intro };
    frameCount += def.frames.length;
  }

  const q = src.states.quieto;
  if (!q?.blinks || !q?.extras) { errors.push(`${body}.quieto: falta blinks o extras`); continue; }
  const name = `${body}.quieto`;
  if (!(q.blinks.doubleChance >= 0 && q.blinks.doubleChance <= 1)) errors.push(`${name}.blinks.doubleChance: debe ir de 0 a 1`);
  const extras = [];
  for (const e of q.extras.items) {
    if (!e.id || !(e.weight > 0)) errors.push(`${name}.extras: cada acción necesita id y weight positivo`);
    extras.push({ id: e.id, weight: e.weight, ...(await animOf(`${name}.extras.${e.id}`, e, `${body}/quieto-${e.id}.png`)) });
  }
  const ids = extras.map((e) => e.id);
  if (new Set(ids).size !== ids.length) errors.push(`${name}.extras: hay ids repetidos`);
  idle[body] = {
    blinkEveryMs: pairOf(`${name}.blinks.everyMs`, q.blinks.everyMs),
    doubleChance: q.blinks.doubleChance,
    blink: await animOf(`${name}.blinks.single`, q.blinks.single, `${body}/quieto-blink.png`),
    blinkDouble: await animOf(`${name}.blinks.double`, q.blinks.double, `${body}/quieto-blink2.png`),
    extrasWaitMs: pairOf(`${name}.extras.waitMs`, q.extras.waitMs),
    noRepeat: !!q.extras.noRepeat,
    extras,
  };
  frameCount += q.blinks.single.frames.length + q.blinks.double.frames.length + extras.reduce((n, e) => n + e.count, 0);
}
if (idle.normal && idle.gordo) {
  const a = idle.normal.extras.map((e) => e.id).join(), b = idle.gordo.extras.map((e) => e.id).join();
  if (a !== b) errors.push(`quieto.extras: normal (${a}) y gordito (${b}) no traen las mismas acciones`);
}

/** El corredor de perfil: cuadros, ciclo, cruce y rebote. Su tira se escribe aparte (WebP). */
async function runnerOf(body, def, crossDefault) {
  if (!def) { errors.push(`falta el corredor de ${body}`); return null; }
  const paths = def.frames.map((rel) => `${ART}${pathOf(rel, V1_DIR)}`);
  const metas = await Promise.all(paths.map((p) => sharp(p).metadata()));
  const sizes = metas.map((m) => `${m.width}×${m.height}`);
  if (new Set(sizes).size !== 1) errors.push(`corredor ${body}: los cuadros no miden lo mismo (${[...new Set(sizes)].join(', ')})`);
  const { width: w, height: h } = metas[0];
  const bob = def.bob ? Number(/(\d+)\s*px/.exec(def.bob)?.[1]) : 0;
  if (Number.isNaN(bob)) errors.push(`corredor ${body}: no se entiende "bob": ${def.bob}`);
  return { file: `runner-${body}.webp`, paths, count: paths.length, frameMs: frameMsOf(`corredor ${body}`, def), durationMs: def.duration_ms, crossMs: def.crossMs ?? crossDefault, bob, w, h };
}
const runners = { normal: await runnerOf('normal', v1.runner, 1800), gordo: await runnerOf('gordo', v1.runnerGordito, 2900) };
const peek = manifest.peek ?? v1.peek;
if (!peek || !stateNames.includes(peek.state)) errors.push('falta peek o su estado no existe');

if (errors.length) {
  console.error(`No se generó nada:\n- ${errors.join('\n- ')}`);
  process.exit(1);
}

// ── Imágenes ───────────────────────────────────────────────────────────────
rmSync(OUT, { recursive: true, force: true });
let bytes = 0;
for (const [file, { frames, gridW }] of sheets) {
  const w = gridW * frames.length;
  const strip = Buffer.alloc(w * GH * 4);
  frames.forEach((f, i) => {
    for (let y = 0; y < GH; y++) f.copy(strip, (y * w + i * gridW) * 4, y * gridW * 4, (y + 1) * gridW * 4);
  });
  mkdirSync(posix.dirname(`${OUT}${file}`), { recursive: true });
  const png = await sharp(strip, { raw: { width: w, height: GH, channels: 4 } }).png({ compressionLevel: 9, palette: true, effort: 10 }).toBuffer();
  // La paleta de sharp puede aproximar colores: se acepta solo si queda idéntica al original.
  const back = await sharp(png).ensureAlpha().raw().toBuffer();
  const same = back.length === strip.length && back.every((v, i) => (i % 4 === 3 ? v === strip[i] : strip[i - (i % 4) + 3] === 0 || v === strip[i]));
  const out = same ? png : await sharp(strip, { raw: { width: w, height: GH, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer();
  writeFileSync(`${OUT}${file}`, out);
  bytes += out.length;
}
let runnerBytes = 0;
for (const r of Object.values(runners)) {
  const strip = await sharp({ create: { width: r.w * r.count, height: r.h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(r.paths.map((input, i) => ({ input, left: i * r.w, top: 0 })))
    .webp({ quality: 90, alphaQuality: 100, effort: 6 })
    .toBuffer();
  writeFileSync(`${OUT}${r.file}`, strip);
  runnerBytes += strip.length;
}

// ── frames.ts ──────────────────────────────────────────────────────────────
const list = (nums) => `[${nums.map((n) => +n.toFixed(3)).join(', ')}]`;
const animTs = (a, indent) => {
  const i = ' '.repeat(indent);
  const offsetY = a.offsetY ? `\n${i}  offsetY: ${list(a.offsetY)},` : '';
  const extra = 'loop' in a ? `\n${i}  loop: ${a.loop},\n${i}  introCount: ${a.introCount},` : '';
  return `{\n${i}  sheet: ${importName(a.file)},\n${i}  count: ${a.count},\n${i}  frameMs: ${list(a.frameMs)},\n${i}  durationMs: ${+a.durationMs.toFixed(3)},\n${i}  gridW: ${a.gridW},\n${i}  offsetX: ${a.offsetX},${offsetY}${extra}\n${i}}`;
};
const bodiesTs = (byBody) => Object.entries(byBody)
  .map(([body, items]) => `  ${body}: {\n${Object.entries(items).map(([s, a]) => `    ${s}: ${animTs(a, 4)},`).join('\n')}\n  },`)
  .join('\n');
const runnerTs = (r) => `{
    sheet: ${importName(r.file.replace('.webp', '.png'))},
    count: ${r.count},
    frameMs: ${list(r.frameMs)},
    durationMs: ${r.durationMs},
    crossMs: ${r.crossMs},
    bob: ${r.bob},
    w: ${r.w},
    h: ${r.h},
  }`;
const imports = [
  ...[...sheets.keys()].map((f) => `import ${importName(f)} from '../../assets/capi/${f}';`),
  ...Object.values(runners).map((r) => `import ${importName(r.file.replace('.webp', '.png'))} from '../../assets/capi/${r.file}';`),
].join('\n');

const framesTs = `// GENERADO por scripts/capi-web.mjs desde mobile/assets/capi/v2/manifest.json (y v1/ para el corredor y
// el asomo) — no editar a mano. Es la versión web de mobile/src/components/capi/frames.ts: mismos tiempos,
// tamaños y corrimientos, pero cada animación es una sola tira a 1× (\`sheet\`) con \`count\` cuadros.
${imports}

/** Cuadrícula de la caja de Capi (de frente). Las tiras están a 1×: un píxel del archivo por píxel del dibujo. */
export const CAPI_GRID = { w: ${GW}, h: ${GH} } as const;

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
  /** La tira con todos los cuadros, uno al lado del otro (cada uno de \`gridW\` × ${GH}). */
  sheet: string;
  /** Cuántos cuadros trae la tira. */
  count: number;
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
  /** La tira del corredor (WebP, suavizada), con \`count\` cuadros de \`w\` × \`h\`. */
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
  /** Tamaño de cada cuadro de la hoja en píxeles (suavizada, fuera de la cuadrícula de ${GW} × ${GH}). */
  w: number;
  h: number;
}

/** De perfil, solo al correr: la hoja original y la versión gordita. */
export const CAPI_RUNNER: Record<CapiBody, CapiRunnerAnimation> = {
  normal: ${runnerTs(runners.normal)},
  gordo: ${runnerTs(runners.gordo)},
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

mkdirSync(`${ROOT}src/components/capi`, { recursive: true });
writeFileSync(`${ROOT}src/components/capi/frames.ts`, framesTs);
console.log(
  `cuerpos 2, estados ${stateNames.length}, escenas ${sceneNames.length}, cuadros ${frameCount} en ${sheets.size} tiras ` +
  `(${(bytes / 1024).toFixed(1)} KB), corredor ${(runnerBytes / 1024).toFixed(1)} KB, todos 8× exactos`,
);
