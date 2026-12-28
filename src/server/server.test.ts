import { describe, expect, it } from 'vitest';
import type { Sources } from '../application/ports.ts';
import { RIGHT_TOPIC_IDS } from '../domain/assistantData.ts';
import { allDown, apiDown, fakeSources } from '../test/fakeSources.ts';
import { connectClient } from '../test/protocolFixtures.ts';
import { realData } from '../test/realData.ts';
import { createLuzometroEndpoint } from './server.ts';

const UNAVAILABLE = 'Os dados do Luzômetro não responderam agora. Tente de novo em alguns minutos.';

async function ask(name: string, args: Record<string, unknown>, overrides: Partial<Sources> = {}) {
  const client = await connectClient(createLuzometroEndpoint(fakeSources(overrides)), 'modern');
  const result = await client.callTool({ name, arguments: args });
  const content = result.content as { type: string; text: string }[];
  expect(content).toHaveLength(1);
  return { text: content[0]?.text ?? '', isError: result.isError === true };
}

describe('as quatro consultas', () => {
  it.each(['legacy', 'modern'] as const)('cliente %s vê as quatro, só de leitura, com título', async (mode) => {
    const client = await connectClient(createLuzometroEndpoint(fakeSources()), mode);
    const { tools } = await client.listTools();
    expect(tools.map((tool) => [tool.name, tool.title])).toEqual([
      ['city_outages', 'Falta de energia numa cidade'],
      ['compare_cities', 'Comparar cidades'],
      ['no_power_help', 'Estou sem luz: como avisar'],
      ['consumer_rights', 'Direitos e regras da ANEEL'],
    ]);
    for (const tool of tools) {
      expect(tool.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false, openWorldHint: false });
    }
    const result = await client.callTool({ name: 'city_outages', arguments: { city: 'Fortaleza' } });
    expect(JSON.stringify(result.content)).toContain('Fortaleza (CE)');
  });

  it('as consultas por cidade e a apresentação citam os quatro estados, e o esquema aceita as siglas', async () => {
    const client = await connectClient(createLuzometroEndpoint(fakeSources()), 'legacy');
    const { tools } = await client.listTools();
    const cited = /Ceará, do Distrito Federal, do Espírito Santo (e|ou) de São Paulo/;
    for (const name of ['city_outages', 'compare_cities']) expect(tools.find((tool) => tool.name === name)?.description).toMatch(cited);
    expect(tools.find((tool) => tool.name === 'no_power_help')?.description).toMatch(/no Ceará, no Distrito Federal, no Espírito Santo ou em São Paulo/);
    expect(client.getInstructions()).toMatch(cited);
    expect(tools[0]?.inputSchema).toMatchObject({ properties: { state: { enum: ['CE', 'DF', 'ES', 'SP'] } } });
  });

  it('as descrições dizem o que a consulta não faz', async () => {
    const client = await connectClient(createLuzometroEndpoint(fakeSources()), 'modern');
    const { tools } = await client.listTools();
    const description = (name: string) => tools.find((tool) => tool.name === name)?.description ?? '';
    expect(description('city_outages')).toMatch(/não prevê .*amanhã/i);
    expect(description('no_power_help')).toMatch(/não registra a falta/i);
    expect(description('no_power_help')).toMatch(/situação da rede/i);
    expect(tools.find((tool) => tool.name === 'consumer_rights')?.inputSchema).toMatchObject({
      properties: { topic: { enum: [...RIGHT_TOPIC_IDS, 'outro'] } },
    });
  });

  it('se apresenta com nome, página, ícone e instruções de uso', async () => {
    const client = await connectClient(createLuzometroEndpoint(fakeSources()), 'legacy');
    expect(client.getServerVersion()).toMatchObject({ name: 'luzometro', title: 'Luzômetro', websiteUrl: 'https://luzometro.com.br/mcp' });
    expect(client.getServerVersion()?.icons?.[0]?.src).toMatch(/^https:\/\/luzometro\.com\.br\/|^data:image\/svg/);
    expect(client.getInstructions()).toMatch(/estimativa/);
  });
});

describe('city_outages', () => {
  it('cidade sem ficha: o motivo; estado informado em minúsculas ou por extenso', async () => {
    expect((await ask('city_outages', { city: 'Campinas', state: 'sp' })).text).toContain('Campinas (SP) não tem ficha própria');
    expect((await ask('city_outages', { city: 'Fortaleza', state: 'Ceará' })).text).toContain('Fortaleza (CE)\nPeríodo');
    expect((await ask('city_outages', { city: 'Niterói', state: 'RJ' })).text).toContain('só tem dados destes estados: Ceará, Distrito Federal, Espírito Santo e São Paulo');
    expect((await ask('city_outages', { city: 'Vitória', state: 'ES' })).text).toContain('Vitória (ES)\n');
    expect((await ask('city_outages', { city: 'Taguatinga', state: 'DF' })).text).toContain('Brasília (DF)\nOs dados tratam o Distrito Federal');
  });

  it('nome não achado responde com opções, sem erro', async () => {
    expect(await ask('city_outages', { city: 'Sobrau' })).toMatchObject({ isError: false, text: expect.stringContaining('Sobral (CE)') as string });
  });

  it.each(['Sobrau', 'Ceará', 'Niterói (RJ)', 'Xyzabc'])('"%s", que não é cidade da base, também leva a frase de independência', async (city) => {
    expect((await ask('city_outages', { city })).text).toContain(realData.notice);
  });

  it.each([[{}], [{ city: '' }], [{ city: 12 }], [{ city: 'x'.repeat(81) }]])('entrada inválida explica o que falta: %j', async (args) => {
    expect(await ask('city_outages', args)).toEqual({ isError: true, text: 'Informe o nome da cidade, com até 80 letras.' });
  });
});

describe('compare_cities', () => {
  it('compara, e diz qual nome não achou', async () => {
    const { text, isError } = await ask('compare_cities', { cities: ['Fortaleza', 'Caucaia (CE)', 'Xyzabc'] });
    expect(isError).toBe(false);
    expect(text).toContain('Fortaleza (CE)');
    expect(text).toContain('Caucaia (CE)');
    expect(text).toContain('Não achei "Xyzabc"');
  });

  it('a mesma cidade duas vezes não é uma comparação', async () => {
    const { text, isError } = await ask('compare_cities', { cities: ['Fortaleza', 'fortaleza (CE)'] });
    expect(isError).toBe(true);
    expect(text).toContain('pelo menos duas cidades diferentes');
    expect(text).toContain(realData.notice);
  });

  it('duas regiões do Distrito Federal são a mesma cidade nos dados: a resposta diz por quê, uma vez', async () => {
    const { text, isError } = await ask('compare_cities', { cities: ['Taguatinga (DF)', 'Ceilândia (DF)'] });
    expect(isError).toBe(true);
    expect(text).toContain('pelo menos duas cidades diferentes');
    expect(text.match(/Os dados tratam o Distrito Federal como uma cidade só\./g)).toHaveLength(1);
  });

  it('lê o estado e a meta uma vez por estado, e não por cidade: a comparação cabe no tempo do servidor', async () => {
    const reads: string[] = [];
    const base = fakeSources();
    const { text } = await ask('compare_cities', { cities: ['Fortaleza', 'Caucaia', 'São Paulo'] }, {
      state: (uf) => { reads.push(`state ${uf}`); return base.state(uf); },
      meta: (uf) => { reads.push(`meta ${uf}`); return base.meta(uf); },
    });
    expect(text).toContain('São Paulo (SP)');
    expect(reads.sort()).toEqual(['meta ce', 'meta sp', 'state ce', 'state sp']);
  });

  it.each([[{}], [{ cities: ['Fortaleza'] }], [{ cities: 'Fortaleza, Sobral' }], [{ cities: ['a', 'b', 'c', 'd', 'e'] }], [{ cities: ['Fortaleza', 3] }]])(
    'entrada inválida: %j', async (args) => {
      expect(await ask('compare_cities', args)).toEqual({ isError: true, text: 'Informe de duas a quatro cidades, uma por item: "Nome" ou "Nome (UF)".' });
    },
  );
});

describe('no_power_help', () => {
  it('cidade não achada ainda recebe a segurança e o caminho dos canais', async () => {
    const { text } = await ask('no_power_help', { city: 'Niterói (RJ)' });
    expect(text).toContain('Fio partido ou caído?');
    expect(text).toContain('O nome da distribuidora está na conta de luz');
  });

  it('só o estado: as distribuidoras dele', async () => {
    expect((await ask('no_power_help', { city: 'Ceará' })).text).toMatch(/- Enel CE: telefone 0800/);
  });
});

describe('consumer_rights', () => {
  it('assunto pedido, e "outro" para o que não cobrimos; assunto inventado explica a lista', async () => {
    expect((await ask('consumer_rights', { topic: 'aparelho-queimado' })).text).toContain('até 5 anos');
    expect((await ask('consumer_rights', { topic: 'outro' })).text).toContain('ligue 167');
    const wrong = await ask('consumer_rights', { topic: 'multa' });
    expect(wrong.isError).toBe(true);
    expect(wrong.text).toContain('aparelho-queimado');
  });
});

describe('quando os dados não respondem', () => {
  it('sem a API, cidade e comparação avisam; falta de luz e direitos continuam', async () => {
    expect(await ask('city_outages', { city: 'Fortaleza' }, apiDown)).toEqual({ isError: true, text: UNAVAILABLE });
    expect(await ask('compare_cities', { cities: ['Fortaleza', 'Caucaia'] }, apiDown)).toEqual({ isError: true, text: UNAVAILABLE });
    expect((await ask('no_power_help', { city: 'Fortaleza' }, apiDown)).text).toContain('Avise a Enel CE');
    expect((await ask('consumer_rights', { topic: 'falta-longa' }, apiDown)).text).toContain('48 horas');
  });

  it('sem nada, "estou sem luz" ainda manda para a página e lembra os bombeiros', async () => {
    const { text, isError } = await ask('no_power_help', { city: 'Fortaleza' }, allDown);
    expect(isError).toBe(true);
    expect(text).toContain(UNAVAILABLE);
    expect(text).toContain('https://luzometro.com.br/sem-luz');
    expect(text).toContain('193');
  });
});
