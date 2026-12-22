// Genera assets/capi/brand/splash-icon-android.png: el primer cuadro de «saluda» centrado en un
// lienzo cuadrado de 400 × 400 con fondo transparente.
// Uso (desde mobile/): node scripts/capi-splash-android.mjs
//
// Por qué: en Android 12 y posteriores el sistema muestra la imagen de inicio dentro de un círculo y
// recorta lo que sobresale (se cortaba «FITNESSCHAT»). El píxel de Capi más lejano está a ~184 px del
// centro de su cuadro, así que en un lienzo de 400 (radio 200) cabe entero. En app.json se muestra a
// 192 dp de ancho, que es el diámetro del círculo. AnimatedSplash.tsx usa las mismas medidas.
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, inflateSync, crc32 } from 'node:zlib';

const ROOT = new URL('..', import.meta.url).pathname;
export const CANVAS = 400;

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

function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body) >>> 0);
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const frame = decodePng(`${ROOT}assets/capi/v1/normal/saluda/saluda-1.png`);
const ox = (CANVAS - frame.w) / 2, oy = (CANVAS - frame.h) / 2;
const rgba = Buffer.alloc(CANVAS * CANVAS * 4);
let maxR = 0;
for (let y = 0; y < frame.h; y++) for (let x = 0; x < frame.w; x++) {
  const p = frame.px(x, y);
  if (!p[3]) continue;
  maxR = Math.max(maxR, Math.hypot(ox + x + 0.5 - CANVAS / 2, oy + y + 0.5 - CANVAS / 2));
  rgba.set(p, ((oy + y) * CANVAS + ox + x) * 4);
}
if (maxR > CANVAS / 2) throw new Error(`Capi no cabe en el círculo: ${maxR.toFixed(1)} px > ${CANVAS / 2}`);
writeFileSync(`${ROOT}assets/capi/brand/splash-icon-android.png`, encodePng(CANVAS, CANVAS, rgba));
console.log(`splash-icon-android.png: ${CANVAS} × ${CANVAS}, cuadro en (${ox}, ${oy}), píxel más lejano a ${maxR.toFixed(1)} px del centro`);
