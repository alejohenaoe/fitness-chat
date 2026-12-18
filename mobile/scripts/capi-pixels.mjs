// Genera src/components/capi/pixels.ts a partir de los PNG de assets/capi (cuadros de frente, 8×).
// Uso: node scripts/capi-pixels.mjs   (desde mobile/)
// Cada cuadro queda como 40 filas de 37 letras; cada letra es un color de la paleta ('.' = transparente).
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

const ROOT = new URL('..', import.meta.url).pathname;
const manifest = JSON.parse(readFileSync(`${ROOT}assets/capi/manifest.json`, 'utf8'));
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

const frames = {};
let bad = 0;
for (const [state, def] of Object.entries(manifest.states)) {
  frames[state] = def.frames.map((rel) => {
    const img = decodePng(`${ROOT}assets/capi/${rel}`);
    if (img.w !== GW * S || img.h !== GH * S) throw new Error(`${rel}: ${img.w}×${img.h}`);
    const rows = [];
    for (let gy = 0; gy < GH; gy++) {
      let row = '';
      for (let gx = 0; gx < GW; gx++) {
        const k = key(img.px(gx * S, gy * S));
        // Comprobar que el bloque de 8×8 sea de un solo color (si no, el PNG no es 8× exacto).
        for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) {
          if (key(img.px(gx * S + dx, gy * S + dy)) !== k) { bad++; dy = dx = S; }
        }
        row += letterOf(k);
      }
      rows.push(row);
    }
    return rows;
  });
}

const body = `// GENERADO por scripts/capi-pixels.mjs desde assets/capi — no editar a mano.
// Cuadros de frente de Capi (${GW} × ${GH}); cada letra es una clave de CAPI_PALETTE, '.' es transparente.
import type { CapiState } from './frames';

export const CAPI_PALETTE: Readonly<Record<string, string>> = ${JSON.stringify(Object.fromEntries(palette.map((c, i) => [LETTERS[i], c])))};

export const CAPI_PIXELS: Record<CapiState, readonly (readonly string[])[]> = ${JSON.stringify(frames, null, 1)};
`;
writeFileSync(`${ROOT}src/components/capi/pixels.ts`, body);
console.log(`estados ${Object.keys(frames).length}, cuadros ${Object.values(frames).flat().length}, colores ${palette.length}, bloques no uniformes ${bad}`);
console.log(palette.join(' '));
