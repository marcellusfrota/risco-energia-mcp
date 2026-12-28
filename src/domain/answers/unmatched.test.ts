import { describe, expect, it } from 'vitest';
import { realData as data, twoStates } from '../../test/realData.ts';
import { findCity } from '../findCity.ts';
import { unmatchedAnswer } from './unmatched.ts';

const COVERAGE = 'só tem dados destes estados: Ceará, Distrito Federal, Espírito Santo e São Paulo';

function answerTo(typed: string, from = data): string {
  const match = findCity(from, typed);
  if (match.kind === 'found') throw new Error(`${typed} foi achada`);
  return unmatchedAnswer(match, typed, from);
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
    expect(answerTo('Niterói (RJ)')).toBe(`O Luzômetro ${COVERAGE}.`);
    expect(answerTo('Xyzabc')).toBe(`Não achei "Xyzabc". O Luzômetro ${COVERAGE}. Confira o nome da cidade.`);
  });

  it('a cobertura sai do arquivo do site: sem os estados novos nele, a resposta não os cita', () => {
    expect(answerTo('Niterói (RJ)', twoStates)).toBe('O Luzômetro só tem dados destes estados: Ceará e São Paulo.');
  });

  it('região do Distrito Federal: diz que nos dados ele é uma cidade só', () => {
    expect(answerTo('Taguatinga')).toMatch(/^Não achei "Taguatinga"\. Pode ser: .*Brasília \(DF\).*Os dados tratam o Distrito Federal como uma cidade só\./);
    expect(answerTo('Sobrau')).not.toContain('Distrito Federal');
  });

  it('texto longo não volta inteiro na resposta', () => {
    expect(answerTo('x'.repeat(500)).length).toBeLessThan(300);
  });
});
