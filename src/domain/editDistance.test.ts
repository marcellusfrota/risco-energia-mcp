import { describe, expect, it } from 'vitest';
import { editDistance } from './editDistance.ts';

/** Conta completa, sem atalhos: a referência. */
function full(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : i)));
  const at = (i: number, j: number) => rows[i]?.[j] ?? 0;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const row = rows[i];
      if (row) row[j] = Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return at(a.length, b.length);
}

describe('distância entre nomes', () => {
  it.each([['sobrau', 'sobral', 1], ['sobral', 'sobral', 0], ['fortalesa', 'fortaleza', 1], ['caucaia', 'caucáia', 1], ['guarulos', 'guarulhos', 1], ['ab', 'ba', 2]])(
    '%s e %s: %i', (a, b, expected) => { expect(editDistance(a, b, 2)).toBe(expected); },
  );

  it('dá o mesmo que a conta completa, ou o limite mais um quando passa dele', () => {
    const words = ['sobral', 'sobrado', 'barro', 'barueri', 'bauru', 'itu', 'itapipoca', 'itapevi', 'itapeva', 'pacatuba', 'pacoti', 'a', ''];
    for (const a of words) for (const b of words) for (const limit of [1, 2]) {
      expect(editDistance(a, b, limit), `${a} e ${b}, limite ${limit}`).toBe(Math.min(full(a, b), limit + 1));
    }
  });
});
