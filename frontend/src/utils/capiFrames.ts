/** Cómo avanza una animación de Capi que viene con la duración de cada cuadro (`frameMs`, Capi V2). */
export interface FrameLoop {
  /** false: se ve una vez y se queda en el último cuadro. Por defecto, en ciclo. */
  loop?: boolean;
  /** Con presentación (la escena de la meta): los primeros cuadros van una sola vez y el ciclo sigue desde aquí. */
  introCount?: number;
}

/**
 * Cuánto dura un momento (feliz, saludando, caminando) para que termine al final de un ciclo:
 * el número entero de ciclos más cercano a `targetMs`, y al menos uno.
 */
export function wholeCycles(targetMs: number, cycleMs: number): number {
  if (!(cycleMs > 0)) return targetMs;
  return cycleMs * Math.max(1, Math.round(targetMs / cycleMs));
}

/** En qué cuadro va una animación a los `elapsedMs` de empezar, y cuánto falta para el siguiente cambio. */
export interface FrameAt {
  frame: number;
  /** ms hasta el próximo cambio de cuadro; `null` si ya no cambia (un solo cuadro o se terminó). */
  waitMs: number | null;
  /** Solo sin ciclo: ya pasó el tiempo del último cuadro. */
  done: boolean;
}

/**
 * Cuadro según el tiempo que lleva, no contando cuadros: si el teléfono tarda en dibujar uno, el
 * siguiente no se atrasa (antes cada cuadro sumaba ese atraso y la escena duraba más de lo debido).
 */
export function frameAt(elapsedMs: number, frameMs: readonly number[], { loop = true, introCount = 0 }: FrameLoop = {}): FrameAt {
  const n = frameMs.length;
  if (n < 2) return { frame: 0, waitMs: null, done: !loop };
  const t = Math.max(0, elapsedMs);
  const total = frameMs.reduce((a, b) => a + b, 0);
  const introMs = frameMs.slice(0, introCount).reduce((a, b) => a + b, 0);
  let from = 0;
  let at = t;
  if (t >= total) {
    if (!loop || introCount >= n) return { frame: n - 1, waitMs: null, done: !loop };
    // En ciclo: después de la presentación se repiten los cuadros desde introCount.
    from = introCount;
    at = (t - introMs) % (total - introMs);
  }
  for (let i = from; i < n; i++) {
    if (at < frameMs[i]) return { frame: i, waitMs: frameMs[i] - at, done: false };
    at -= frameMs[i];
  }
  return { frame: n - 1, waitMs: null, done: !loop };
}

/** Un tiempo al azar entre [mín, máx] ms (`rand` de 0 a 1, para poder probarlo). */
export function randomBetween([min, max]: readonly [number, number], rand: () => number = Math.random): number {
  return min + (max - min) * rand();
}

/**
 * Qué acción hace quieto: al azar según su peso. Con `noRepeat`, nunca la misma que la anterior
 * (si hay más de una). `rand` de 0 a 1, para poder probarlo.
 */
export function pickExtra<T extends { id: string; weight: number }>(
  items: readonly T[],
  lastId: string | null,
  noRepeat: boolean,
  rand: () => number = Math.random,
): T | null {
  const pool = noRepeat && items.length > 1 ? items.filter((e) => e.id !== lastId) : items;
  const total = pool.reduce((a, e) => a + e.weight, 0);
  if (!(total > 0)) return null;
  let r = rand() * total;
  for (const e of pool) {
    if (r < e.weight) return e;
    r -= e.weight;
  }
  return pool[pool.length - 1];
}
