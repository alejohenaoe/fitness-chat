// Qué estado muestra Capi y qué dice. Funciones puras: sin pantalla ni store, para poder revisarlas.
// Reglas: docs/capi.md y docs/phaseC-capi-analysis.md (D1, D3, D4, la sección 11: gordito es la
// forma del cuerpo, no un estado, y la sección 15: Capi V1).
import { CAPI_PRIORITY, type CapiState } from '../components/capi/frames';
import { META_WINDOW } from './capiCelebration';
import type { DayHistory } from '../types';
import { formatKcal } from './format';

export interface CapiInputs {
  happy: boolean;
  recording: boolean;
  scanning: boolean;
  /** La IA responde o se transcribe la voz. */
  thinking: boolean;
  offline: boolean;
  worried: boolean;
  greeting: boolean;
  walking: boolean;
  asleep: boolean;
  /** Capi va gordito (regla de la V2b: ver `isGordito`). */
  gordito: boolean;
  /** Hoy ya se cumplió la meta: quedan META_WINDOW kcal o menos, incluido pasarse (V1-3), y hay registros. */
  metaToday: boolean;
}

/**
 * Regla de gordito (manifest V2b, 2026-12-27): de los últimos 7 días terminados, se pasó en 5 o más y el
 * último día con registros también. Pasarse = comer más de un 10 % sobre la meta.
 */
export const GORDITO_RULE = { windowDays: 7, minOver: 5, margin: 0.1 } as const;

export interface CapiMood {
  state: CapiState;
  /** Gordito: la misma acción con el cuerpo gordo. */
  gordo: boolean;
}

/**
 * Gana el primero que se cumpla en el orden de la V1 (CAPI_PRIORITY, V1-2): durmiendo primero y luego
 * lo que está pasando ahora y el ánimo del día. Gordito no cambia el estado.
 */
export function capiMood(i: CapiInputs): CapiMood {
  const on: Record<CapiState, boolean> = {
    duerme: i.asleep,
    feliz: i.happy,
    escucha: i.recording,
    escanea: i.scanning,
    piensa: i.thinking,
    preocupa: i.offline || i.worried,
    saluda: i.greeting,
    camina: i.walking,
    enmeta: i.metaToday,
    quieto: true,
  };
  return { state: CAPI_PRIORITY.find((s) => on[s]) ?? 'quieto', gordo: i.gordito };
}

/** V1-3: la meta de hoy está cumplida si quedan META_WINDOW kcal o menos (pasarse también cuenta). */
export function isMetaToday(remaining: number): boolean {
  return remaining <= META_WINDOW;
}

const AWAKE_MS = 3 * 60_000;
const AWAKE_AT_NIGHT_MS = 30_000;

/** D4: cuánto sin tocar la pantalla hasta dormirse: 3 min, o 30 s de 22:00 a 6:00. */
export function sleepAfterMs(now: Date): number {
  const h = now.getHours();
  return h >= 22 || h < 6 ? AWAKE_AT_NIGHT_MS : AWAKE_MS;
}

export function isAsleep(now: Date, lastTouch: number): boolean {
  return now.getTime() - lastTouch >= sleepAfterMs(now);
}

/**
 * Ritmo de quieto al azar (decidido el 2026-12-28): más espaciado que lo que trae el arte (parpadeo
 * cada 3–6 s y una acción cada 8–15 s se sentía demasiado). En 3 min sin tocar salen unas 3 acciones,
 * después el bostezo y se duerme. Cada toque de la pantalla vuelve a empezar la cuenta de las acciones.
 */
export const CAPI_IDLE_PACE = {
  blinkEveryMs: [4000, 8000],
  /** La primera acción, contada desde que entra a quieto o desde el último toque. */
  firstExtraMs: [20_000, 30_000],
  /** Las siguientes, contadas desde que empezó la anterior. */
  extraEveryMs: [35_000, 60_000],
  /** Peso de cada acción al azar; la que no está aquí no sale al azar. */
  weights: { estira: 3, tararea: 3, banda: 3, salto: 2, mariposa: 1 } as Readonly<Record<string, number>>,
  /** El bostezo no va al azar: avisa que se va a dormir. */
  yawnId: 'bostezo',
  yawnBeforeSleepMs: 30_000,
  /** Sin acciones si falta menos que esto para el bostezo (ni después de él). */
  quietBeforeYawnMs: 10_000,
} as const;

/** A los cuántos ms sin tocar bosteza: 30 s antes de dormirse, o a la mitad si se duerme antes de 1 min (de noche). */
export function yawnAfterMs(now: Date): number {
  const sleep = sleepAfterMs(now);
  return Math.max(sleep - CAPI_IDLE_PACE.yawnBeforeSleepMs, sleep / 2);
}

/** Las acciones que salen al azar, con el peso de CAPI_IDLE_PACE. */
export function idlePool<T extends { id: string; weight: number }>(extras: readonly T[]): T[] {
  return extras
    .filter((e) => (CAPI_IDLE_PACE.weights[e.id] ?? 0) > 0)
    .map((e) => ({ ...e, weight: CAPI_IDLE_PACE.weights[e.id] }));
}

/**
 * Un día cuenta como pasado si lo comido supera la meta en más del 10 %. Solo lo comido, no lo neto
 * (decidido el 2026-12-27): la meta ya incluye la actividad del perfil y las calorías del ejercicio son
 * la estimación menos precisa. El margen es el error de la fórmula de la meta (Mifflin-St Jeor, ±10 %).
 */
export const isOverDay = (d: DayHistory) => d.calories_consumed > d.calorie_target * (1 + GORDITO_RULE.margin);

/**
 * ¿Capi va gordito? `days` es la respuesta de `/dashboard/history/`, en orden y terminando en hoy (el
 * servidor usa el día del usuario), así que el último se salta: cuentan los 7 días terminados antes.
 * Un día sin comidas registradas no cuenta ni como bueno ni como malo, así que «ayer» es el último día
 * con comidas. Un día bueno lo devuelve a normal al día siguiente.
 */
export function isGordito(days: DayHistory[]): boolean {
  const logged = days.slice(0, -1).slice(-GORDITO_RULE.windowDays).filter((d) => d.meals_count > 0);
  const last = logged[logged.length - 1];
  return !!last && isOverDay(last) && logged.filter(isOverDay).length >= GORDITO_RULE.minOver;
}

export interface BubbleContext {
  gordo: boolean;
  transcribing: boolean;
  offline: boolean;
  /** Hoy no hay registros. */
  empty: boolean;
  /** kcal que quedan hoy (meta − comido + ejercicio). */
  remaining: number;
}

/** Lo que dice Capi al tocarlo (maqueta). */
export function capiBubble(state: CapiState, c: BubbleContext): string {
  switch (state) {
    case 'feliz':
      return '¡Anotado! Así vamos bien.';
    case 'camina':
      return 'Vamos para allá.';
    case 'piensa':
      return c.transcribing ? 'Pasando tu voz a texto…' : 'Déjame revisar eso…';
    case 'escucha':
      return 'Te escucho…';
    case 'escanea':
      return 'Leyendo la etiqueta…';
    case 'preocupa':
      return c.offline ? 'No hay conexión. Te espero para seguir.' : 'Algo falló. Intentemos de nuevo en un momento.';
    case 'saluda':
      return '¡Hola! Qué bueno verte.';
    case 'duerme':
      return 'Zzz… Tócame para despertarme.';
    case 'enmeta':
      return 'Meta de hoy cumplida. Si comes algo más, que sea liviano.';
    default:
      // Quieto: gordito invita a moverse; si no, según el día.
      if (c.gordo) return 'Llevamos varios días pasados… ¿salimos a caminar?';
      return c.empty
        ? 'Cuéntame qué comiste hoy y yo llevo la cuenta.'
        : `Te quedan ${formatKcal(Math.max(0, c.remaining))} kcal hoy. Vamos bien.`;
  }
}
