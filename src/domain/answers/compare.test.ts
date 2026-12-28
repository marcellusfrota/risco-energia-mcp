import { describe, expect, it } from 'vitest';
import { reportOf, withoutSheet } from '../../test/apiSample.ts';
import { realData as data } from '../../test/realData.ts';
import { compareAnswer } from './compare.ts';

describe('comparação de cidades', () => {
  it('duas do Ceará: os mesmos números da ficha, um período só, sem aviso de período', () => {
    const answer = compareAnswer([reportOf('Fortaleza'), reportOf('Caucaia')], data);
    expect(answer).toContain('Fortaleza (CE)\n- Período: novembro de 2025 a outubro de 2026\n- Horas sem energia por consumidor, em média: 4,9');
    expect(answer).toContain('Caucaia (CE)');
    expect(answer).toContain('- Horas sem energia por consumidor, em média: 10,3');
    expect(answer).toContain('- Posição no estado: 143ª de 168, da que ficou mais horas sem energia para a que ficou menos');
    expect(answer).toContain('https://luzometro.com.br/cidade/caucaia');
    expect(answer).not.toContain('períodos são diferentes');
  });

  it('Ceará com São Paulo: avisa que os totais não se comparam direto', () => {
    const answer = compareAnswer([reportOf('Fortaleza'), reportOf('São Paulo')], data);
    expect(answer).toContain('Os períodos são diferentes');
    expect(answer).toContain('novembro de 2025 a outubro de 2026');
    expect(answer).toContain('janeiro a outubro de 2026, sem setembro de 2026');
  });

  it('regras de duração diferentes: diz em quais cidades só entram interrupções de 3 minutos ou mais', () => {
    const answer = compareAnswer([reportOf('Fortaleza'), reportOf('Vitória'), reportOf('Brasília')], data);
    expect(answer).toContain(
      'As regras são diferentes: em Vitória (ES) e Brasília (DF) só entram interrupções de 3 minutos ou mais; em Fortaleza (CE), entram todas.',
    );
    expect(compareAnswer([reportOf('Vitória'), reportOf('Brasília')], data)).not.toContain('regras são diferentes');
    expect(compareAnswer([reportOf('Fortaleza'), reportOf('Caucaia')], data)).not.toContain('minutos');
  });

  it('Brasília entra sem posição, com a frase do Distrito Federal', () => {
    const [, brasilia] = compareAnswer([reportOf('Vitória'), reportOf('Brasília')], data).split('Brasília (DF)');
    expect(brasilia).toContain('- Os dados tratam o Distrito Federal como uma cidade só.');
    expect(brasilia).not.toContain('Posição');
  });

  it('cidade sem ficha entra com o motivo, e as outras aparecem', () => {
    const answer = compareAnswer([reportOf('Fortaleza'), withoutSheet('Aratuba')], data);
    expect(answer).toContain('4,9');
    expect(answer).toMatch(/Aratuba \(CE\)\n- Sem ficha própria\. A energia de Aratuba chega/);
  });

  it('a chance é de um circuito típico: a cidade com mais de um circuito avisa que na cidade toda é maior', () => {
    const one = reportOf('Caucaia');
    const single = { ...one, sheet: { ...one.sheet, circuitCount: 1 } };
    const [fortaleza, caucaia] = compareAnswer([reportOf('Fortaleza'), single], data).split('Caucaia (CE)');
    expect(fortaleza).toContain(data.cityWideNote);
    expect(caucaia).not.toContain(data.cityWideNote);
  });

  it('estados diferentes: cada fonte diz de qual estado é; no mesmo estado, uma só', () => {
    const both = compareAnswer([reportOf('Fortaleza'), reportOf('São Paulo')], data);
    expect(both).toMatch(/^Fonte \(CE\): dados abertos da ANEEL até .+\. Chance estimada em .+\.$/m);
    expect(both).toMatch(/^Fonte \(SP\): dados abertos da ANEEL até .+\. Chance estimada em .+\.$/m);
    expect(compareAnswer([reportOf('Fortaleza'), reportOf('Caucaia')], data).match(/^Fonte: /gm)).toHaveLength(1);
  });

  it('só cidades sem ficha: a data dos dados, sem falar de chance', () => {
    const answer = compareAnswer([withoutSheet('Aratuba'), withoutSheet('Campinas')], data);
    expect(answer).toMatch(/^Fonte \(CE\): dados abertos da ANEEL até 31 de outubro de 2026\.$/m);
    expect(answer).toMatch(/^Fonte \(SP\): dados abertos da ANEEL até .+\.$/m);
    expect(answer).not.toContain('hance');
  });

  it('a cautela e a explicação da chance também valem aqui', () => {
    const answer = compareAnswer([reportOf('Fortaleza'), reportOf('Caçapava')], data);
    expect(answer).toContain('Caçapava (SP)');
    expect(answer).toContain('- Leia as chances da semana e do mês com mais cautela');
    expect(answer).toContain(data.chanceNote);
    expect(answer).toContain('não para um dia específico, como amanhã');
  });
});
