import {
  CAPI_IDLE_PACE, capiBubble, capiMood, idlePool, isAsleep, isGordito, isMetaToday, isOverDay, yawnAfterMs,
  type BubbleContext, type CapiInputs,
} from '../src/utils/capiMood';
import type { DayHistory } from '../src/types';

const idle: CapiInputs = {
  happy: false,
  recording: false,
  scanning: false,
  thinking: false,
  offline: false,
  worried: false,
  greeting: false,
  walking: false,
  asleep: false,
  gordito: false,
  metaToday: false,
};
const mood = (over: Partial<CapiInputs>) => capiMood({ ...idle, ...over });

describe('capiMood: prioridad (D1)', () => {
  it('sin nada pasando, quieto', () => {
    expect(mood({})).toEqual({ state: 'quieto', gordo: false });
  });

  it.each([
    [{ happy: true }, 'feliz'],
    [{ recording: true }, 'escucha'],
    [{ scanning: true }, 'escanea'],
    [{ thinking: true }, 'piensa'],
    [{ offline: true }, 'preocupa'],
    [{ worried: true }, 'preocupa'],
    [{ greeting: true }, 'saluda'],
    [{ walking: true }, 'camina'],
    [{ asleep: true }, 'duerme'],
    [{ metaToday: true }, 'enmeta'],
  ] as const)('%j → %s', (over, state) => {
    expect(mood(over).state).toBe(state);
  });

  it('durmiendo gana a todo (V1-2)', () => {
    expect(mood({ asleep: true, happy: true, offline: true, metaToday: true }).state).toBe('duerme');
  });

  it('despierto: lo que pasa ahora gana al ánimo del día', () => {
    const all: Partial<CapiInputs> = {
      happy: true, recording: true, scanning: true, thinking: true, offline: true,
      greeting: true, walking: true, metaToday: true,
    };
    expect(mood(all).state).toBe('feliz');
    expect(mood({ ...all, happy: false }).state).toBe('escucha');
    expect(mood({ ...all, happy: false, recording: false }).state).toBe('escanea');
    expect(mood({ ...all, happy: false, recording: false, scanning: false }).state).toBe('piensa');
    expect(mood({ offline: true, greeting: true, walking: true }).state).toBe('preocupa');
    expect(mood({ greeting: true, walking: true, metaToday: true }).state).toBe('saluda');
    expect(mood({ walking: true, metaToday: true }).state).toBe('camina');
  });

  it('meta cumplida: quedan 150 kcal o menos, también pasarse (V1-3)', () => {
    expect(isMetaToday(151)).toBe(false);
    expect(isMetaToday(150)).toBe(true);
    expect(isMetaToday(0)).toBe(true);
    expect(isMetaToday(-300)).toBe(true);
  });
});

describe('capiMood: gordito es el cuerpo, no un estado', () => {
  it('gordito hace la misma acción con el cuerpo gordo', () => {
    expect(mood({ gordito: true })).toEqual({ state: 'quieto', gordo: true });
    expect(mood({ gordito: true, recording: true })).toEqual({ state: 'escucha', gordo: true });
    expect(mood({ gordito: true, metaToday: true })).toEqual({ state: 'enmeta', gordo: true });
    expect(mood({ gordito: true, happy: true })).toEqual({ state: 'feliz', gordo: true });
  });

  it('si no, cuerpo normal', () => {
    expect(mood({}).gordo).toBe(false);
  });
});

describe('isAsleep (D4)', () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 18, h, m, 0);
  const before = (d: Date, ms: number) => d.getTime() - ms;

  it('de día: se duerme a los 3 minutos sin tocar', () => {
    const now = at(15);
    expect(isAsleep(now, before(now, 2 * 60_000 + 59_000))).toBe(false);
    expect(isAsleep(now, before(now, 3 * 60_000))).toBe(true);
  });

  it('de noche (22:00–6:00): a los 30 segundos', () => {
    for (const now of [at(22), at(23, 30), at(2), at(5, 59)]) {
      expect(isAsleep(now, before(now, 29_000))).toBe(false);
      expect(isAsleep(now, before(now, 30_000))).toBe(true);
    }
  });

  it('a las 6:00 ya es de día', () => {
    const now = at(6);
    expect(isAsleep(now, before(now, 60_000))).toBe(false);
  });
});

describe('ritmo de quieto al azar (2026-12-28)', () => {
  const at = (h: number) => new Date(2026, 11, 28, h, 0, 0);

  it('bosteza 30 s antes de dormirse de día, y a la mitad de noche', () => {
    expect(yawnAfterMs(at(15))).toBe(150_000);
    expect(yawnAfterMs(at(23))).toBe(15_000);
  });

  it('el bostezo no sale al azar y cada acción lleva su peso nuevo', () => {
    const extras = ['estira', 'bostezo', 'banda', 'salto', 'tararea', 'mariposa'].map((id) => ({ id, weight: 9 }));
    const pool = idlePool(extras);
    expect(pool.map((e) => e.id)).toEqual(['estira', 'banda', 'salto', 'tararea', 'mariposa']);
    expect(pool.map((e) => e.weight)).toEqual([3, 3, 2, 3, 1]);
    expect(extras[0].weight).toBe(9);
  });

  it('en 3 min sin tocar salen unas 3 acciones antes del bostezo', () => {
    const mid = ([a, b]: readonly [number, number]) => (a + b) / 2;
    const stopAt = yawnAfterMs(at(15)) - CAPI_IDLE_PACE.quietBeforeYawnMs;
    let t = mid(CAPI_IDLE_PACE.firstExtraMs);
    let n = 0;
    while (t < stopAt) {
      n++;
      t += mid(CAPI_IDLE_PACE.extraEveryMs);
    }
    expect(n).toBe(3);
  });
});

describe('isGordito (regla de la V2b)', () => {
  /** Un día con lo comido y lo quemado; meta 2.000 kcal. */
  const day = (eaten: number, meals = 3, burned = 0, target = 2000): DayHistory => ({
    date: '', calories_consumed: eaten, calories_burned: burned, net_calories: eaten - burned, calorie_target: target,
    progress_pct: 0, protein_g: 0, carbs_g: 0, fat_g: 0, meals_count: meals, exercises_count: burned ? 1 : 0,
  });
  const over = day(2500);
  const good = day(1900);
  const empty = day(0, 0);
  const today = day(0);

  it('pasarse es comer más de un 10 % sobre la meta', () => {
    expect(isOverDay(day(2200))).toBe(false); // justo el 10 %
    expect(isOverDay(day(2201))).toBe(true);
  });

  it('cuenta solo lo comido: el ejercicio no lo descuenta', () => {
    expect(isOverDay(day(2500, 3, 800))).toBe(true);
  });

  it('5 de los últimos 7 días pasados y ayer también: gordito', () => {
    expect(isGordito([good, good, over, over, over, over, over, today])).toBe(true);
    expect(isGordito([over, good, over, good, over, over, over, today])).toBe(true);
  });

  it('con 4 de 7, no', () => {
    expect(isGordito([good, good, good, over, over, over, over, today])).toBe(false);
  });

  it('si ayer fue un día bueno, vuelve a normal aunque lleve 5 o más', () => {
    expect(isGordito([over, over, over, over, over, over, good, today])).toBe(false);
  });

  it('no cuenta hoy', () => {
    expect(isGordito([good, good, good, over, over, over, over, over])).toBe(false);
  });

  it('solo mira los últimos 7 días terminados', () => {
    expect(isGordito([over, over, good, good, good, over, over, over, over, today])).toBe(false);
  });

  it('un día sin registros no cuenta: ayer es el último día con comidas', () => {
    expect(isGordito([over, over, over, over, over, empty, empty, today])).toBe(true);
    expect(isGordito([over, over, over, good, over, empty, good, today])).toBe(false);
  });

  it('sin días con registros, normal', () => {
    expect(isGordito([empty, empty, empty, today])).toBe(false);
    expect(isGordito([today])).toBe(false);
    expect(isGordito([])).toBe(false);
  });
});

describe('capiBubble', () => {
  const ctx = (over: Partial<BubbleContext> = {}): BubbleContext => ({
    gordo: false, transcribing: false, offline: false, empty: false, remaining: 1547, ...over,
  });

  it('quieto gordito invita a caminar', () => {
    expect(capiBubble('quieto', ctx({ gordo: true }))).toBe('Llevamos varios días pasados… ¿salimos a caminar?');
  });

  it('quieto normal: según el día', () => {
    expect(capiBubble('quieto', ctx({ empty: true }))).toBe('Cuéntame qué comiste hoy y yo llevo la cuenta.');
    expect(capiBubble('quieto', ctx())).toBe('Te quedan 1.547 kcal hoy. Vamos bien.');
  });

  it('gordito no cambia lo que dicen los demás estados', () => {
    expect(capiBubble('enmeta', ctx({ gordo: true }))).toBe('Meta de hoy cumplida. Si comes algo más, que sea liviano.');
    expect(capiBubble('escucha', ctx({ gordo: true }))).toBe('Te escucho…');
  });

  it('pensando y preocupado según el caso', () => {
    expect(capiBubble('piensa', ctx({ transcribing: true }))).toBe('Pasando tu voz a texto…');
    expect(capiBubble('piensa', ctx())).toBe('Déjame revisar eso…');
    expect(capiBubble('preocupa', ctx({ offline: true }))).toBe('No hay conexión. Te espero para seguir.');
    expect(capiBubble('preocupa', ctx())).toBe('Algo falló. Intentemos de nuevo en un momento.');
  });
});
