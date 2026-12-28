import { describe, expect, it } from 'vitest';
import { SourceUnavailableError } from '../application/ports.ts';
import { fakeWeb, HOUR } from '../test/fakeWeb.ts';
import { rawAssistantData } from '../test/realData.ts';
import { httpSources } from './httpSources.ts';

const API = 'https://api.test/v1';
const FILE = 'https://site.test/dados/assistentes.json';
const urls = { api: 'https://api.test', site: 'https://site.test' };
const notFound = (code: string) => () => Response.json({ error: { code, message: 'x' } }, { status: 404 });

describe('dados pela API e pelo site', () => {
  it('lê a ficha, o estado, a meta e o arquivo nos endereços certos', async () => {
    const web = fakeWeb({
      [`${API}/municipalities/2304400`]: () => Response.json({ name: 'Fortaleza' }),
      [`${API}/states/ce`]: () => Response.json({ hours: 13.4 }),
      [`${API}/states/ce/meta`]: () => Response.json({ notice: 'x' }),
      [`${API}/states/es`]: () => Response.json({ hours: 10.2 }),
      [FILE]: () => Response.json(rawAssistantData()),
    });
    const sources = httpSources(web.deps, urls);
    expect(await sources.municipality('2304400')).toEqual({ name: 'Fortaleza' });
    expect(await sources.state('ce')).toEqual({ hours: 13.4 });
    expect(await sources.meta('ce')).toEqual({ notice: 'x' });
    expect(await sources.state('es')).toEqual({ hours: 10.2 });
    expect((await sources.assistantData()).cities).toHaveLength(908);
  });

  it('cidade sem ficha é nula; outro 404 é falha', async () => {
    const web = fakeWeb({
      [`${API}/municipalities/3509502`]: notFound('municipality_without_sheet'),
      [`${API}/municipalities/3500000`]: notFound('municipality_not_found'),
    });
    const sources = httpSources(web.deps, urls);
    expect(await sources.municipality('3509502')).toBeNull();
    await expect(sources.municipality('3500000')).rejects.toThrow(SourceUnavailableError);
  });

  it('a cópia da ficha guarda só o que a resposta usa, sem a lista de circuitos', async () => {
    const url = `${API}/municipalities/3550308`;
    const web = fakeWeb({ [url]: () => Response.json({ name: 'São Paulo', hours: 5, circuits: [{ code: 'X' }], season: {} }) });
    expect(await httpSources(web.deps, urls).municipality('3550308')).toEqual({ name: 'São Paulo', hours: 5 });
    await web.settle();
    expect(await web.stored.get(url)?.clone().json()).toEqual({ name: 'São Paulo', hours: 5 });
    expect(await httpSources(web.deps, urls).municipality('3550308')).toEqual({ name: 'São Paulo', hours: 5 });
  });

  it('cidade que perdeu a ficha: não volta à cópia antiga', async () => {
    let reply = () => Response.json({ name: 'Fortaleza' });
    const web = fakeWeb({ [`${API}/municipalities/2304400`]: () => reply() });
    const sources = httpSources(web.deps, urls);
    await sources.municipality('2304400');
    await web.settle();
    reply = notFound('municipality_without_sheet');
    web.advance(HOUR);
    expect(await sources.municipality('2304400')).toBeNull();
  });

  it.each(['../meta', '230440', '23044000', ''])('código "%s" nunca vira pedido', async (code) => {
    const web = fakeWeb({});
    await expect(httpSources(web.deps, urls).municipality(code)).rejects.toThrow('Código');
    expect(web.fetch).not.toHaveBeenCalled();
  });

  it.each(['', 'CE', 'ceara', '../x'])('estado "%s" nunca vira pedido', async (uf) => {
    const web = fakeWeb({});
    await expect(httpSources(web.deps, urls).meta(uf)).rejects.toThrow('Estado');
    await expect(httpSources(web.deps, urls).state(uf)).rejects.toThrow('Estado');
    expect(web.fetch).not.toHaveBeenCalled();
  });

  it('o arquivo lido fica na memória por uma hora: sem abrir a cópia nem ler 199 KB de novo', async () => {
    const web = fakeWeb({ [FILE]: () => Response.json(rawAssistantData()) });
    const sources = httpSources(web.deps, urls);
    const first = await sources.assistantData();
    expect(await sources.assistantData()).toBe(first);
    await web.settle();
    web.advance(HOUR);
    expect(await sources.assistantData()).not.toBe(first);
  });

  it('arquivo do site em formato desconhecido: falha dos dados, não erro técnico', async () => {
    const web = fakeWeb({ [FILE]: () => Response.json({ schema: 9 }) });
    await expect(httpSources(web.deps, urls).assistantData()).rejects.toThrow(SourceUnavailableError);
  });
});
