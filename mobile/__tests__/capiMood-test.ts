import { capiBubble, capiMood, daysOverGoal, isAsleep, GORDITO_DAYS, type BubbleContext, type CapiInputs } from '../src/utils/capiMood';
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
  daysOver: 0,
  overToday: false,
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
    [{ overToday: true }, 'lleno'],
  ] as const)('%j → %s', (over, state) => {
    expect(mood(over).state).toBe(state);
  });

  it('lo que pasa ahora gana al ánimo del día', () => {
    const all: Partial<CapiInputs> = {
      happy: true, recording: true, scanning: true, thinking: true, offline: true,
      greeting: true, walking: true, asleep: true, overToday: true,
    };
    expect(mood(all).state).toBe('feliz');
    expect(mood({ ...all, happy: false }).state).toBe('escucha');
    expect(mood({ ...all, happy: false, recording: false }).state).toBe('escanea');
    expect(mood({ ...all, happy: false, recording: false, scanning: false }).state).toBe('piensa');
    expect(mood({ offline: true, greeting: true, walking: true }).state).toBe('preocupa');
    expect(mood({ greeting: true, walking: true, asleep: true }).state).toBe('saluda');
    expect(mood({ walking: true, asleep: true }).state).toBe('camina');
    expect(mood({ asleep: true, overToday: true }).state).toBe('duerme');
  });
});

describe('capiMood: gordito es el cuerpo, no un estado', () => {
  it(`con ${GORDITO_DAYS} días pasado, la misma acción en gordito`, () => {
    expect(mood({ daysOver: GORDITO_DAYS })).toEqual({ state: 'quieto', gordo: true });
    expect(mood({ daysOver: GORDITO_DAYS, recording: true })).toEqual({ state: 'escucha', gordo: true });
    expect(mood({ daysOver: 5, overToday: true })).toEqual({ state: 'lleno', gordo: true });
    expect(mood({ daysOver: 4, happy: true })).toEqual({ state: 'feliz', gordo: true });
  });

  it('con menos días, cuerpo normal', () => {
    expect(mood({ daysOver: GORDITO_DAYS - 1 }).gordo).toBe(false);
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

describe('daysOverGoal (D3)', () => {
  const day = (net: number, meals = 3, target = 2000): DayHistory => ({
    date: '', calories_consumed: net, calories_burned: 0, net_calories: net, calorie_target: target,
    progress_pct: 0, protein_g: 0, carbs_g: 0, fat_g: 0, meals_count: meals, exercises_count: 0,
  });

  it('cuenta hacia atrás desde ayer y no cuenta hoy', () => {
    // ... anteayer, ayer, hoy
    expect(daysOverGoal([day(2500), day(2400), day(2600), day(9999)])).toBe(3);
    expect(daysOverGoal([day(1800), day(2400), day(2600), day(100)])).toBe(2);
  });

  it('un día dentro de la meta o sin comidas corta la cuenta', () => {
    expect(daysOverGoal([day(2500), day(2000), day(2600), day(0)])).toBe(1);
    expect(daysOverGoal([day(2500), day(0, 0), day(2600), day(0)])).toBe(1);
  });

  it('con solo el día de hoy, cero', () => {
    expect(daysOverGoal([day(3000)])).toBe(0);
    expect(daysOverGoal([])).toBe(0);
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
    expect(capiBubble('lleno', ctx({ gordo: true }))).toBe('Uff… estoy lleno. Por hoy, no más comida, ¿sí?');
    expect(capiBubble('escucha', ctx({ gordo: true }))).toBe('Te escucho…');
  });

  it('pensando y preocupado según el caso', () => {
    expect(capiBubble('piensa', ctx({ transcribing: true }))).toBe('Pasando tu voz a texto…');
    expect(capiBubble('piensa', ctx())).toBe('Déjame revisar eso…');
    expect(capiBubble('preocupa', ctx({ offline: true }))).toBe('No hay conexión. Te espero para seguir.');
    expect(capiBubble('preocupa', ctx())).toBe('Algo falló. Intentemos de nuevo en un momento.');
  });
});
