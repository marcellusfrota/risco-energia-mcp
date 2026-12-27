import { describe, expect, it } from 'vitest';
import { reportOf, withoutSheet } from '../../test/apiSample.ts';
import { realData as data } from '../../test/realData.ts';
import { cityAnswer, withoutSheetAnswer } from './city.ts';

describe('resposta de uma cidade', () => {
  const lines = cityAnswer(reportOf('Fortaleza'), data).split('\n');

  it('os números do site, rotulados, com período e comparação com o estado', () => {
    expect(lines.slice(0, 11)).toEqual([
      'Fortaleza (CE)',
      'Período: novembro de 2025 a outubro de 2026',
      'Horas sem energia por consumidor, em média: 4,9 (no estado: 13,4)',
      'Interrupções por consumidor, em média: 3,6 (no estado: 6,9)',
      'Posição: 165ª de 168 cidades com ficha no estado, da que ficou mais horas sem energia para a que ficou menos',
      'Meses com mais horas sem energia (média de 2018 a 2025): março (18%), janeiro (12%) e fevereiro (11%)',
      'Causas das horas sem energia: problemas na própria rede (50%), natureza (31%), ações de terceiros (15%) e outras causas (4%)',
      'Chance de 28 de dezembro de 2026 a 3 de janeiro de 2027: 37%',
      'Chance em janeiro de 2027: 82%',
      `O que é a chance: ${data.chanceNote} ${data.cityWideNote}`,
      'Distribuidora: Enel CE',
    ]);
  });

  it('fecha com a ressalva, a fonte com data, o link e a independência', () => {
    expect(lines.slice(11)).toEqual([
      '',
      'Estimativa para o período inteiro, não para um dia específico, como amanhã. Não é aviso oficial e não diz se há falta de luz agora.',
      'Fonte: dados abertos da ANEEL até 31 de outubro de 2026. Chance estimada em 26 de dezembro de 2026.',
      'Ficha completa: https://luzometro.com.br/cidade/fortaleza',
      expect.stringMatching(/^São estimativas de um projeto independente de pesquisa/),
    ]);
  });

  it('São Paulo: o período diz o mês que ficou de fora', () => {
    expect(cityAnswer(reportOf('São Paulo'), data)).toContain('Período: janeiro a outubro de 2026, sem setembro de 2026');
  });

  it('distribuidora com nota no teste final: a cautela que o site mostra; sem nota, nada', () => {
    expect(cityAnswer(reportOf('Caçapava'), data)).toContain(
      'Leia as chances da semana e do mês com mais cautela: no teste final, nos circuitos da EDP SP, elas ficaram fora de um dos limites de qualidade que usamos.',
    );
    expect(cityAnswer(reportOf('São Paulo'), data)).not.toContain('cautela');
  });

  it('nota só no mês: a cautela vale só para o mês, com o nome de quem tem a nota', () => {
    const report = reportOf('Caçapava');
    const noted = report.meta.distributors.map((d) => ({ ...d, notes: { week: [], month: d.code === 'edp_sp' ? [{}] : [] } }));
    const answer = cityAnswer({ ...report, meta: { ...report.meta, distributors: noted } }, data);
    expect(answer).toContain('Leia a chance do mês com mais cautela: no teste final, nos circuitos da EDP SP, ela ficou fora');
  });

  it('um circuito só: sem a frase da cidade toda', () => {
    const report = reportOf('Fortaleza');
    const answer = cityAnswer({ ...report, sheet: { ...report.sheet, circuitCount: 1 } }, data);
    expect(answer).not.toContain(data.cityWideNote);
  });

  it('número que falta aparece como "sem dado", e parcela que falta some', () => {
    const report = reportOf('Fortaleza');
    const sheet = {
      ...report.sheet, hours: null, interruptions: null, chances: { week: null, month: null },
      monthShares: Array<number>(12).fill(0), causeShares: [],
    };
    const answer = cityAnswer({ ...report, sheet }, data);
    expect(answer).toContain('em média: sem dado (no estado: 13,4)');
    expect(answer).toContain('Chance em janeiro de 2027: sem dado');
    expect(answer).not.toMatch(/Meses com|Causas das|Posição|NaN|null|undefined/);
  });

  it('cidade sem ficha: o motivo do site, a data dos dados e a ficha do estado', () => {
    const answer = withoutSheetAnswer(withoutSheet('Aratuba'), data);
    expect(answer).toContain('Aratuba (CE) não tem ficha própria no Luzômetro.');
    expect(answer).toContain('chega por circuitos que atendem principalmente cidades vizinhas');
    expect(answer).toContain('https://luzometro.com.br/estado/ceara');
    expect(answer).toContain('Fonte: dados abertos da ANEEL até 31 de outubro de 2026.');
    expect(answer).not.toContain('Chance estimada');
    expect(answer).toContain(data.notice);
  });

  it('cidade que perdeu a ficha depois do arquivo: diz isso sem inventar o motivo', () => {
    expect(withoutSheetAnswer(withoutSheet('Fortaleza'), data)).toContain('Os dados atuais não têm uma ficha dela.');
  });
});
