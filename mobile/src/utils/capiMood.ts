// Qué estado muestra Capi y qué dice. Funciones puras: sin pantalla ni store, para poder revisarlas.
// Reglas: docs/capi.md y docs/phaseC-capi-analysis.md (D1, D3, D4, y la sección 11: gordito es la
// forma del cuerpo, no un estado).
import type { CapiState } from '../components/capi/frames';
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
  /** Días seguidos pasado de la meta, contando desde ayer. */
  daysOver: number;
  /** Hoy ya pasó la meta (y hay registros). */
  overToday: boolean;
}

/** D3: con 3 días seguidos pasado de la meta, Capi está gordito. */
export const GORDITO_DAYS = 3;

export interface CapiMood {
  state: CapiState;
  /** Gordito: la misma acción con el cuerpo gordo. */
  gordo: boolean;
}

/** D1: primero lo que está pasando ahora y después el ánimo del día. Gordito no cambia el estado. */
export function capiMood(i: CapiInputs): CapiMood {
  return { state: moodState(i), gordo: i.daysOver >= GORDITO_DAYS };
}

function moodState(i: CapiInputs): CapiState {
  if (i.happy) return 'feliz';
  if (i.recording) return 'escucha';
  if (i.scanning) return 'escanea';
  if (i.thinking) return 'piensa';
  if (i.offline || i.worried) return 'preocupa';
  if (i.greeting) return 'saluda';
  if (i.walking) return 'camina';
  if (i.asleep) return 'duerme';
  if (i.overToday) return 'lleno';
  return 'quieto';
}

const AWAKE_MS = 3 * 60_000;
const AWAKE_AT_NIGHT_MS = 30_000;

/** D4: 3 min sin tocar la pantalla, o de 22:00 a 6:00 tras 30 s sin tocar. */
export function isAsleep(now: Date, lastTouch: number): boolean {
  const idle = now.getTime() - lastTouch;
  const h = now.getHours();
  const night = h >= 22 || h < 6;
  return idle >= (night ? AWAKE_AT_NIGHT_MS : AWAKE_MS);
}

/**
 * D3: días seguidos pasado de la meta, contando hacia atrás desde ayer. `days` es la respuesta de
 * `/dashboard/history/`, en orden y terminando en hoy (el servidor usa el día del usuario), así que
 * el último se salta. Un día sin comidas registradas corta la cuenta.
 */
export function daysOverGoal(days: DayHistory[]): number {
  let n = 0;
  for (let i = days.length - 2; i >= 0; i--) {
    const d = days[i];
    if (d.meals_count === 0 || d.net_calories <= d.calorie_target) break;
    n++;
  }
  return n;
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
    case 'lleno':
      return 'Uff… estoy lleno. Por hoy, no más comida, ¿sí?';
    default:
      // Quieto: gordito invita a moverse; si no, según el día.
      if (c.gordo) return 'Llevamos varios días pasados… ¿salimos a caminar?';
      return c.empty
        ? 'Cuéntame qué comiste hoy y yo llevo la cuenta.'
        : `Te quedan ${formatKcal(Math.max(0, c.remaining))} kcal hoy. Vamos bien.`;
  }
}
