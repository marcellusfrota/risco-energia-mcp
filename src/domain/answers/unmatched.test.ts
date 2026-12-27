import { describe, expect, it } from 'vitest';
import { realData as data } from '../../test/realData.ts';
import { findCity } from '../findCity.ts';
import { unmatchedAnswer } from './unmatched.ts';

function answerTo(typed: string): string {
  const match = findCity(data, typed);
  if (match.kind === 'found') throw new Error(`${typed} foi achada`);
  return unmatchedAnswer(match, typed, data);
}

describe('quando a cidade não é achada', () => {
  it('nome parecido: as opções com o estado', () => {
    expect(answerTo('Sobrau')).toMatch(/Não achei "Sobrau"\. Pode ser: .*Sobral \(CE\)/);
  });

  it('nome do estado: a ficha dele', () => {
    expect(answerTo('Ceará')).toContain('https://luzometro.com.br/estado/ceara');
    expect(answerTo('Ceará')).toContain('é um estado');
  });

  it('fora da cobertura e nome desconhecido: o que o Luzômetro cobre', () => {
    expect(answerTo('Niterói (RJ)')).toContain('só tem dados do Ceará e de São Paulo');
    expect(answerTo('Xyzabc')).toMatch(/Não achei "Xyzabc".*Ceará e de São Paulo/);
  });

  it('texto longo não volta inteiro na resposta', () => {
    expect(answerTo('x'.repeat(500)).length).toBeLessThan(300);
  });
});
