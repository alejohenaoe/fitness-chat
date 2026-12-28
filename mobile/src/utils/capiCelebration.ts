// Qué hace Capi después de un registro: comer o correr y qué celebración sale. Función pura.
// Reglas: maqueta (celebrateFor) + docs/phaseC-capi-analysis.md (H1, H2, D5–D8 y la sección 15: Capi V1).
import { formatKcal } from './format';

/** A cuántas kcal o menos de la meta se cumple el día (trofeo). */
export const META_WINDOW = 150;

/**
 * Cuánto dura cada celebración (maqueta; la meta 5 s). Lo que duran comer y anotar sale del arte
 * (CAPI_SCENES en frames.ts), para que la escena no se corte si cambia.
 */
export const CELEBRATION_MS = { big: 3800, bigExercise: 2600, meta: 5000, small: 2800 } as const;

/** Lo que dice Capi mientras anota (V1). */
export const NOTE_TEXT = 'Anotado. Meta de hoy cumplida.';

export interface CelebrationInput {
  /** Cuántos registros nuevos trae la respuesta (foods_logged / exercises_logged). */
  foodsNew: number;
  exercisesNew: number;
  /** Totales de hoy antes y después del registro. */
  before: { consumed: number; burned: number };
  after: { consumed: number; burned: number };
  /** Meta del día en kcal. */
  target: number;
  /** Ya había registros hoy antes de este. */
  hadRowsToday: boolean;
  /** El trofeo ya salió hoy (D7: una vez al día). */
  metaShownToday: boolean;
}

export interface Celebration {
  big: boolean;
  /** Trofeo y «¡Meta del día cumplida!». */
  meta: boolean;
  /** Fue ejercicio (la celebración grande dura menos). */
  exercise: boolean;
  caption: string;
  /** «+500 kcal», «−170 kcal» o «+500 · −170 kcal». */
  plus: string;
  /** «Quedan 1.547 kcal hoy» o «Te pasaste por 120 kcal». */
  rem: string;
  durationMs: number;
}

export interface CelebrationPlan {
  /**
   * Lo que hace Capi primero: comer en el centro, correr cruzando la pantalla, o anotarlo en su
   * libreta (comida con la meta ya cumplida; no hay celebración después).
   */
  lead: 'eat' | 'run' | 'note' | null;
  celebration: Celebration | null;
}

const NOTHING: CelebrationPlan = { lead: null, celebration: null };

/**
 * - Solo cuentan los registros nuevos (H1: corregir o borrar no celebra).
 * - Si no cambió nada de hoy (registro de otro día, H2/D5), no hay comer ni celebración
 *   (Capi solo se pone feliz, eso lo hace useChat).
 * - Comida y ejercicio juntos: gana el ejercicio (D8).
 * - Comida con la meta ya cumplida (quedaban 150 kcal o menos, o ya se había pasado): Capi lo anota
 *   en su libreta y no hay celebración (V1-5).
 * - Pasarse de la meta con este registro: come y no celebra (D6, V1-4).
 * - Trofeo solo al entrar en la franja de 150 kcal, una vez al día (D7).
 */
export function celebrationFor(i: CelebrationInput): CelebrationPlan {
  if (i.foodsNew + i.exercisesNew === 0) return NOTHING;
  const ate = Math.max(0, i.after.consumed - i.before.consumed);
  const burned = Math.max(0, i.after.burned - i.before.burned);
  if (ate === 0 && burned === 0) return NOTHING;

  const exercise = i.exercisesNew > 0 && burned > 0;
  const lead = exercise ? 'run' : 'eat';
  const prevRem = i.target - i.before.consumed + i.before.burned;
  const newRem = i.target - i.after.consumed + i.after.burned;

  if (!exercise && prevRem <= META_WINDOW) return { lead: 'note', celebration: null };

  if (newRem < 0 && prevRem >= 0) return { lead, celebration: null };

  const inWindow = (r: number) => r >= 0 && r <= META_WINDOW;
  const meta = !exercise && inWindow(newRem) && !inWindow(prevRem) && !i.metaShownToday;
  const first = !i.hadRowsToday;
  const big = first || exercise || meta;

  const caption = meta
    ? '¡Meta del día cumplida!'
    : first
      ? '¡Primer registro del día!'
      : exercise
        ? '¡Ejercicio registrado!'
        : '¡Registrado!';
  const plus =
    ate > 0 && burned > 0
      ? `+${formatKcal(ate)} · −${formatKcal(burned)} kcal`
      : ate > 0
        ? `+${formatKcal(ate)} kcal`
        : `−${formatKcal(burned)} kcal`;
  const rem = newRem >= 0 ? `Quedan ${formatKcal(newRem)} kcal hoy` : `Te pasaste por ${formatKcal(-newRem)} kcal`;
  const durationMs = exercise
    ? CELEBRATION_MS.bigExercise
    : meta
      ? CELEBRATION_MS.meta
      : big
        ? CELEBRATION_MS.big
        : CELEBRATION_MS.small;

  return { lead, celebration: { big, meta, exercise, caption, plus, rem, durationMs } };
}
