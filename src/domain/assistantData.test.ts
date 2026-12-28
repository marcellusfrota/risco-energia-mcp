import { describe, expect, it } from 'vitest';
import { rawAssistantData, realData } from '../test/realData.ts';
import { parseAssistantData, RIGHT_TOPIC_IDS } from './assistantData.ts';

describe('arquivo de dados do site', () => {
  it('o arquivo real passa, com as cidades, os guias e os assuntos que a consulta oferece', () => {
    expect(realData.cities).toHaveLength(908);
    expect(realData.outage.guides).toHaveLength(11);
    expect(realData.rights.topics.map((topic) => topic.id)).toEqual([...RIGHT_TOPIC_IDS]);
  });

  it.each([
    ['outra versão', { schema: 2 }],
    ['sem cidades', { cities: undefined }],
    ['sem cidade nenhuma', { cities: [] }],
    ['sem guias', { outage: {} }],
    ['sem direitos', { rights: null }],
  ])('recusa o arquivo com %s', (_, change) => {
    expect(() => parseAssistantData({ ...(rawAssistantData() as object), ...change })).toThrow('assistentes.json');
  });

  it.each([[null], ['texto'], [[]]])('recusa o que não é um objeto', (raw) => {
    expect(() => parseAssistantData(raw)).toThrow('assistentes.json');
  });
});
