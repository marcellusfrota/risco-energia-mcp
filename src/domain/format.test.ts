import { describe, expect, it } from 'vitest';
import { formatChance, formatDate, formatList, formatNumber, formatShare, monthName, slugify } from './format.ts';

describe('formatos em pt-BR, com as regras do site', () => {
  it.each([[4.9, '4,9'], [6.87, '6,9'], [6.85, '6,9'], [13, '13,0'], [0, '0,0'], [1234.56, '1.234,6'], [null, 'sem dado']] as const)(
    'número %s → %s', (value, text) => { expect(formatNumber(value)).toBe(text); },
  );

  it.each([[0.371, '37%'], [0.996, 'mais de 99%'], [1, 'mais de 99%'], [0.001, 'menos de 1%'], [0, 'menos de 1%'], [null, 'sem dado']] as const)(
    'chance %s → %s, nunca 0% nem 100%', (value, text) => { expect(formatChance(value)).toBe(text); },
  );

  it.each([[0.4991, '50%'], [0.003, '0,3%'], [0.0003, 'menos de 0,1%'], [0, '0%']] as const)(
    'parcela %s → %s', (value, text) => { expect(formatShare(value)).toBe(text); },
  );

  it('data, mês, lista e endereço', () => {
    expect(formatDate('2026-12-27')).toBe('27/12/2026');
    expect(monthName(0)).toBe('janeiro');
    expect(monthName(11)).toBe('dezembro');
    expect(formatList(['a'])).toBe('a');
    expect(formatList(['a', 'b', 'c'])).toBe('a, b e c');
    expect(slugify('São Luís do Curu')).toBe('sao-luis-do-curu');
    expect(slugify("  Santa Bárbara d'Oeste ")).toBe('santa-barbara-d-oeste');
  });
});
