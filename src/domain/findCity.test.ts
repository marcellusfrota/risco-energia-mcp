import { describe, expect, it } from 'vitest';
import { realData as data } from '../test/realData.ts';
import type { AssistantData } from './assistantData.ts';
import { findCity } from './findCity.ts';

const optionNames = (typed: string, state?: 'CE' | 'SP') => {
  const match = findCity(data, typed, state);
  return match.kind === 'options' ? match.cities.map((city) => city.name) : match.kind;
};

describe('busca da cidade', () => {
  it.each([
    ['fortaleza', '2304400'], ['FORTALEZA', '2304400'], ['  Fortaleza  ', '2304400'], ['Fortaleza (CE)', '2304400'],
    ['Fortaleza, Ceará', '2304400'], ['fortaleza ce', '2304400'], ['São Paulo', '3550308'], ['sao paulo/SP', '3550308'],
    ['São Paulo, São Paulo', '3550308'], ['Campinas - SP', '3509502'], ['Embu-Guaçu', '3515103'],
  ])('"%s" acha a cidade', (typed, code) => {
    expect(findCity(data, typed)).toMatchObject({ kind: 'found', city: { code } });
  });

  it.each([['Ceará', 'ce'], ['estado de São Paulo', 'sp'], ['Estado do Ceará', 'ce']])('"%s" é o estado, não uma cidade', (typed, code) => {
    expect(findCity(data, typed)).toMatchObject({ kind: 'state', state: { code } });
  });

  it.each(['Niterói (RJ)', 'Niterói, Rio de Janeiro', 'Natal - RN', 'Rio de Janeiro', 'Bahia'])('"%s" fica fora da cobertura', (typed) => {
    expect(findCity(data, typed)).toEqual({ kind: 'outside' });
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
    expect(findCity(twins, 'Bonito', 'SP')).toMatchObject({ kind: 'found', city: { code: '2' } });
    expect(findCity(twins, 'Bonito (CE)', 'SP')).toMatchObject({ kind: 'found', city: { code: '1' } });
  });

  it('cidade certa com o estado errado: mostra a do outro estado como opção', () => {
    expect(optionNames('Fortaleza', 'SP')).toEqual(['Fortaleza']);
  });
});
