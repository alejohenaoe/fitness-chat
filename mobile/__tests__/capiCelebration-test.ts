import { celebrationFor, CELEBRATION_MS, type CelebrationInput } from '../src/utils/capiCelebration';

// Meta 2.000; antes del registro: 1.200 comido, 0 ejercicio (quedan 800).
const base: CelebrationInput = {
  foodsNew: 1,
  exercisesNew: 0,
  before: { consumed: 1200, burned: 0 },
  after: { consumed: 1700, burned: 0 },
  target: 2000,
  hadRowsToday: true,
  metaShownToday: false,
};
const plan = (over: Partial<CelebrationInput>) => celebrationFor({ ...base, ...over });

describe('celebrationFor', () => {
  it('comida normal: come y píldora pequeña', () => {
    expect(plan({})).toEqual({
      lead: 'eat',
      celebration: {
        big: false, meta: false, exercise: false, caption: '¡Registrado!',
        plus: '+500 kcal', rem: 'Quedan 300 kcal hoy', durationMs: CELEBRATION_MS.small,
      },
    });
  });

  it('primer registro del día: celebración grande', () => {
    const p = plan({ hadRowsToday: false });
    expect(p.celebration).toMatchObject({ big: true, caption: '¡Primer registro del día!', durationMs: CELEBRATION_MS.big });
  });

  it('ejercicio: corre y celebración grande más corta', () => {
    const p = plan({ foodsNew: 0, exercisesNew: 1, after: { consumed: 1200, burned: 170 } });
    expect(p.lead).toBe('run');
    expect(p.celebration).toMatchObject({
      big: true, exercise: true, caption: '¡Ejercicio registrado!', plus: '−170 kcal',
      rem: 'Quedan 970 kcal hoy', durationMs: CELEBRATION_MS.bigExercise,
    });
  });

  it('comida y ejercicio juntos: gana el ejercicio (D8)', () => {
    const p = plan({ exercisesNew: 1, after: { consumed: 1700, burned: 170 } });
    expect(p.lead).toBe('run');
    expect(p.celebration).toMatchObject({ exercise: true, plus: '+500 · −170 kcal', rem: 'Quedan 470 kcal hoy' });
  });

  it('trofeo al entrar en la franja de 150 kcal (D7)', () => {
    const p = plan({ after: { consumed: 1900, burned: 0 } });
    expect(p.celebration).toMatchObject({
      big: true, meta: true, caption: '¡Meta del día cumplida!', rem: 'Quedan 100 kcal hoy', durationMs: CELEBRATION_MS.meta,
    });
  });

  it('sin trofeo si ya estaba en la franja o ya salió hoy', () => {
    expect(plan({ before: { consumed: 1880, burned: 0 }, after: { consumed: 1950, burned: 0 } }).celebration?.meta).toBe(false);
    expect(plan({ after: { consumed: 1900, burned: 0 }, metaShownToday: true }).celebration?.meta).toBe(false);
  });

  it('pasarse de la meta con este registro: come y no celebra (D6)', () => {
    expect(plan({ after: { consumed: 2100, burned: 0 } })).toEqual({ lead: 'eat', celebration: null });
  });

  it('si ya estaba pasado, la píldora dice cuánto', () => {
    const p = plan({ before: { consumed: 2100, burned: 0 }, after: { consumed: 2300, burned: 0 } });
    expect(p.celebration).toMatchObject({ big: false, rem: 'Te pasaste por 300 kcal' });
  });

  it('corrección o borrado (sin registros nuevos): nada (H1)', () => {
    expect(plan({ foodsNew: 0, after: { consumed: 1400, burned: 0 } })).toEqual({ lead: null, celebration: null });
  });

  it('registro de otro día (hoy no cambia): nada (H2, D5)', () => {
    expect(plan({ after: base.before })).toEqual({ lead: null, celebration: null });
  });
});
