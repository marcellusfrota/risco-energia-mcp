import { describe, expect, it } from 'vitest';
import { realData as data, twoStates } from '../test/realData.ts';
import type { AssistantData } from './assistantData.ts';
import { findCity } from './findCity.ts';

const optionNames = (typed: string, state?: string) => {
  const match = findCity(data, typed, state);
  return match.kind === 'options' ? match.cities.map((city) => city.name) : match.kind;
};

describe('busca da cidade', () => {
  it.each([
    ['fortaleza', '2304400'], ['FORTALEZA', '2304400'], ['  Fortaleza  ', '2304400'], ['Fortaleza (CE)', '2304400'],
    ['Fortaleza, Ceará', '2304400'], ['fortaleza ce', '2304400'], ['São Paulo', '3550308'], ['sao paulo/SP', '3550308'],
    ['São Paulo, São Paulo', '3550308'], ['Campinas - SP', '3509502'], ['Embu-Guaçu', '3515103'],
    ['Vitória', '3205309'], ['vitoria es', '3205309'], ['Vitória, Espírito Santo', '3205309'], ['Brasília - DF', '5300108'],
  ])('"%s" acha a cidade', (typed, code) => {
    expect(findCity(data, typed)).toMatchObject({ kind: 'found', city: { code } });
  });

  it.each([['Ceará', 'ce'], ['estado de São Paulo', 'sp'], ['Estado do Ceará', 'ce'], ['Espírito Santo', 'es']])('"%s" é o estado, não uma cidade', (typed, code) => {
    expect(findCity(data, typed)).toMatchObject({ kind: 'state', state: { code } });
  });

  it.each(['Niterói (RJ)', 'Niterói, Rio de Janeiro', 'Natal - RN', 'Rio de Janeiro', 'Bahia'])('"%s" fica fora da cobertura', (typed) => {
    expect(findCity(data, typed)).toEqual({ kind: 'outside' });
  });

  it.each(['Distrito Federal', 'DF', 'Taguatinga (DF)', 'ceilandia df', 'Estrutural, Distrito Federal', 'Cruzeiro (DF)',
    'SCIA/Estrutural (DF)', 'Sudoeste/Octogonal - DF', 'Sol Nascente/Pôr do Sol (DF)', 'Sobradinho 2 (DF)', 'Riacho Fundo 1 (DF)'])(
    '"%s" é Brasília: nos dados, o Distrito Federal é uma cidade só', (typed) => {
      expect(findCity(data, typed)).toMatchObject({ kind: 'found', city: { code: '5300108' } });
    },
  );

  it('região do Distrito Federal sem o estado: Brasília entra nas opções, sem escolher pela pessoa', () => {
    expect(optionNames('Taguatinga')).toContain('Brasília');
    expect(optionNames('Águas Claras')).toContain('Brasília');
    expect(optionNames('SCIA/Estrutural')).toEqual(['Brasília']);
    expect(optionNames('Sobradinho 2')).toContain('Brasília');
    // Existe também no Rio Grande do Sul, e parecida no Espírito Santo.
    expect(optionNames('Santa Maria')).toEqual(expect.arrayContaining(['Brasília', 'Santa Maria de Jetibá']));
    // Nome de cidade da base vale antes do nome da região.
    expect(findCity(data, 'Cruzeiro')).toMatchObject({ kind: 'found', city: { state: 'sp' } });
  });

  it('nome desconhecido no Distrito Federal: a opção é Brasília', () => {
    expect(optionNames('Xyzabc (DF)')).toEqual(['Brasília']);
    expect(optionNames('Xyzabc (ES)')).toBe('missing');
  });

  it('arquivo do site ainda sem os estados novos: eles ficam fora da cobertura', () => {
    expect(findCity(twoStates, 'Taguatinga (DF)')).toEqual({ kind: 'outside' });
    expect(findCity(twoStates, 'Distrito Federal')).toEqual({ kind: 'outside' });
    expect(findCity(twoStates, 'Vitória - ES')).toEqual({ kind: 'outside' });
    expect(findCity(twoStates, 'Fortaleza')).toMatchObject({ kind: 'found' });
  });

  it('nome com erro ou pela metade vira opções, no máximo cinco, sem escolher pela pessoa', () => {
    expect(optionNames('Sobrau')).toContain('Sobral');
    // Erro na primeira letra, ou ela faltando, também acha.
    expect(optionNames('Zobral')).toContain('Sobral');
    expect(optionNames('ortaleza')).toContain('Fortaleza');
    expect(optionNames('Fortalesa')).toEqual(['Fortaleza']);
    expect(optionNames('Juazeiro')).toContain('Juazeiro do Norte');
    expect(optionNames('santa')).toHaveLength(5);
    expect(optionNames('campos')).toContain('Campos do Jordão');
  });

  it.each(['Xyzabc', '', '   ', '?!', 'zz'])('"%s" não dá em nada', (typed) => {
    expect(findCity(data, typed)).toEqual({ kind: 'missing' });
  });

  it('texto longo demais nem é procurado', () => {
    expect(findCity(data, `fortaleza${' '.repeat(80)}x`)).toEqual({ kind: 'missing' });
  });

  it('o estado informado separa cidades de mesmo nome; sem ele, a pessoa escolhe', () => {
    const [first] = data.cities;
    if (first === undefined) throw new Error('sem cidades');
    const twin = (state: string, code: string) => ({ ...first, name: 'Bonito', path: '/cidade/bonito', state, code });
    const twins: AssistantData = { ...data, cities: [twin('ce', '1'), twin('sp', '2')] };
    expect(findCity(twins, 'Bonito')).toMatchObject({ kind: 'options', cities: [{ code: '1' }, { code: '2' }] });
    expect(findCity(twins, 'Bonito', 'sp')).toMatchObject({ kind: 'found', city: { code: '2' } });
    expect(findCity(twins, 'Bonito (CE)', 'sp')).toMatchObject({ kind: 'found', city: { code: '1' } });
  });

  it('cidade certa com o estado errado: mostra a do outro estado como opção', () => {
    expect(optionNames('Fortaleza', 'sp')).toEqual(['Fortaleza']);
  });
});
