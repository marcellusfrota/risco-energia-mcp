import { describe, expect, it } from 'vitest';
import { cityNamed, reportOf } from '../../test/apiSample.ts';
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

  it('cidade sem ficha entra com o motivo, e as outras aparecem', () => {
    const answer = compareAnswer([reportOf('Fortaleza'), { city: cityNamed('Aratuba') }], data);
    expect(answer).toContain('4,9');
    expect(answer).toMatch(/Aratuba \(CE\)\n- Sem ficha própria\. A energia de Aratuba chega/);
  });

  it('a cautela e a explicação da chance também valem aqui', () => {
    const answer = compareAnswer([reportOf('Fortaleza'), reportOf('Caçapava')], data);
    expect(answer).toContain('Caçapava (SP)');
    expect(answer).toContain('- Leia as chances da semana e do mês com mais cautela');
    expect(answer).toContain(data.chanceNote);
    expect(answer).toContain('não para um dia específico, como amanhã');
  });
});
