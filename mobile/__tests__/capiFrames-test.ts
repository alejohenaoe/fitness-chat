import { frameAt, pickExtra, randomBetween, wholeCycles } from '../src/utils/capiFrames';

describe('wholeCycles', () => {
  it('redondea al número de ciclos más cercano', () => {
    expect(wholeCycles(2600, 1200)).toBe(2400); // feliz normal: 2 ciclos
    expect(wholeCycles(2600, 963)).toBe(2889); // saludando normal: 3 ciclos
    expect(wholeCycles(2600, 1544)).toBe(3088); // saludando gordito: 2 ciclos
  });

  it('dura al menos un ciclo completo', () => {
    expect(wholeCycles(700, 1116)).toBe(1116); // caminando gordito
    expect(wholeCycles(700, 698)).toBe(698);
  });

  it('sin ciclo conocido deja el tiempo pedido', () => {
    expect(wholeCycles(700, 0)).toBe(700);
  });
});

describe('frameAt', () => {
  const ms = [100, 50, 200];

  it('ubica el cuadro por el tiempo y dice cuánto falta para el siguiente', () => {
    expect(frameAt(0, ms)).toEqual({ frame: 0, waitMs: 100, done: false });
    expect(frameAt(120, ms)).toEqual({ frame: 1, waitMs: 30, done: false });
    expect(frameAt(150, ms)).toEqual({ frame: 2, waitMs: 200, done: false });
  });

  it('en ciclo vuelve a empezar', () => {
    expect(frameAt(350, ms)).toEqual({ frame: 0, waitMs: 100, done: false });
    expect(frameAt(350 * 3 + 160, ms)).toEqual({ frame: 2, waitMs: 190, done: false });
  });

  it('sin ciclo se queda en el último cuadro y avisa que terminó', () => {
    expect(frameAt(349, ms, { loop: false })).toEqual({ frame: 2, waitMs: 1, done: false });
    expect(frameAt(350, ms, { loop: false })).toEqual({ frame: 2, waitMs: null, done: true });
    expect(frameAt(5000, ms, { loop: false })).toEqual({ frame: 2, waitMs: null, done: true });
  });

  it('un atraso no se acumula: a los 900 ms va donde debe aunque los cuadros se hayan dibujado tarde', () => {
    // Comer V2 (normal): a los 900 ms ya pasaron 7 cuadros (160+90+70+70+90+110+300 = 890).
    const comer = [160, 90, 70, 70, 90, 110, 300, 110, 80, 80, 90, 150, 220, 110, 150, 150, 150, 150, 110, 480];
    expect(frameAt(900, comer, { loop: false }).frame).toBe(7);
  });

  it('con presentación (meta): la presentación una vez y luego solo el ciclo', () => {
    const meta = [300, 140, 80, 260, 340, 170, 340, 170]; // intro 780, ciclo 1020
    const opts = { loop: true, introCount: 4 };
    expect(frameAt(500, meta, opts).frame).toBe(2);
    expect(frameAt(780, meta, opts).frame).toBe(4);
    expect(frameAt(1800, meta, opts)).toEqual({ frame: 4, waitMs: 340, done: false });
    expect(frameAt(1800 + 1020 + 600, meta, opts).frame).toBe(6);
  });

  it('con un solo cuadro no cambia', () => {
    expect(frameAt(1000, [800])).toEqual({ frame: 0, waitMs: null, done: false });
  });
});

describe('randomBetween', () => {
  it('va del mínimo al máximo', () => {
    expect(randomBetween([3000, 6000], () => 0)).toBe(3000);
    expect(randomBetween([3000, 6000], () => 0.5)).toBe(4500);
    expect(randomBetween([8000, 15000], () => 0.999)).toBeLessThan(15000);
  });
});

describe('pickExtra', () => {
  const items = [
    { id: 'estira', weight: 4 },
    { id: 'bostezo', weight: 3 },
    { id: 'mariposa', weight: 1 },
  ];

  it('elige por peso', () => {
    expect(pickExtra(items, null, true, () => 0)?.id).toBe('estira');
    expect(pickExtra(items, null, true, () => 3.99 / 8)?.id).toBe('estira');
    expect(pickExtra(items, null, true, () => 4 / 8)?.id).toBe('bostezo');
    expect(pickExtra(items, null, true, () => 7.5 / 8)?.id).toBe('mariposa');
  });

  it('no repite la anterior', () => {
    for (const r of [0, 0.3, 0.6, 0.99]) expect(pickExtra(items, 'estira', true, () => r)?.id).not.toBe('estira');
    // Sin estira quedan 3 + 1: el principio de la cuenta es bostezo.
    expect(pickExtra(items, 'estira', true, () => 0)?.id).toBe('bostezo');
  });

  it('sin noRepeat puede repetir; con una sola acción, la repite', () => {
    expect(pickExtra(items, 'estira', false, () => 0)?.id).toBe('estira');
    expect(pickExtra([items[0]], 'estira', true, () => 0.5)?.id).toBe('estira');
  });

  it('frecuencias cercanas a los pesos', () => {
    let seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const count: Record<string, number> = { estira: 0, bostezo: 0, mariposa: 0 };
    for (let i = 0; i < 8000; i++) count[pickExtra(items, null, false, rand)!.id]++;
    expect(count.estira / 8000).toBeCloseTo(0.5, 1);
    expect(count.mariposa / 8000).toBeCloseTo(0.125, 1);
  });

  it('sin acciones, ninguna', () => {
    expect(pickExtra([], null, true)).toBeNull();
  });
});
