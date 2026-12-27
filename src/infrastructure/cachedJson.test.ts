import { describe, expect, it } from 'vitest';
import { SourceUnavailableError } from '../application/ports.ts';
import { fakeWeb, HOUR } from '../test/fakeWeb.ts';
import { cachedJson } from './cachedJson.ts';

const URL_A = 'https://api.test/a';
const ok = (value: unknown) => () => Response.json(value);

describe('leitura com cópia guardada', () => {
  it('guarda a cópia e, na primeira hora, não chama a rede de novo', async () => {
    const web = fakeWeb({ [URL_A]: ok({ n: 1 }) });
    expect(await cachedJson(URL_A, web.deps)).toEqual({ n: 1 });
    await web.settle();
    web.advance(HOUR - 1);
    expect(await cachedJson(URL_A, web.deps)).toEqual({ n: 1 });
    expect(web.fetch).toHaveBeenCalledTimes(1);
  });

  it('depois de uma hora, busca de novo e troca a cópia', async () => {
    let n = 0;
    const web = fakeWeb({ [URL_A]: () => Response.json({ n: ++n }) });
    await cachedJson(URL_A, web.deps);
    await web.settle();
    web.advance(HOUR);
    expect(await cachedJson(URL_A, web.deps)).toEqual({ n: 2 });
  });

  it.each([
    ['erro 500', () => new Response('falhou', { status: 500 })],
    ['rede fora ou tempo esgotado', () => new DOMException('tempo', 'TimeoutError') as unknown as Error],
    ['resposta que não é JSON', () => new Response('<html>')],
  ])('%s: vale a cópia de até 7 dias; depois disso, ou sem cópia, avisa', async (_, failure) => {
    let reply: () => Response | Error = ok({ n: 1 });
    const web = fakeWeb({ [URL_A]: () => reply() });
    await cachedJson(URL_A, web.deps);
    await web.settle();
    reply = failure;
    web.advance(7 * 24 * HOUR - 1);
    expect(await cachedJson(URL_A, web.deps)).toEqual({ n: 1 });
    web.advance(1);
    await expect(cachedJson(URL_A, web.deps)).rejects.toThrow(SourceUnavailableError);
    await expect(cachedJson(URL_A, fakeWeb({ [URL_A]: failure }).deps)).rejects.toThrow(SourceUnavailableError);
  });

  it('resposta que não é JSON não substitui a cópia boa', async () => {
    let reply: () => Response = ok({ n: 1 });
    const web = fakeWeb({ [URL_A]: () => reply() });
    await cachedJson(URL_A, web.deps);
    await web.settle();
    reply = () => new Response('<html>');
    web.advance(HOUR);
    await cachedJson(URL_A, web.deps);
    await web.settle();
    expect(await web.stored.get(URL_A)?.clone().json()).toEqual({ n: 1 });
  });

  it('o cache fora do ar não derruba a leitura', async () => {
    const web = fakeWeb({ [URL_A]: ok({ n: 1 }) });
    const broken = { match: () => Promise.reject(new Error('x')), put: () => Promise.reject(new Error('x')) };
    expect(await cachedJson(URL_A, { ...web.deps, cache: broken })).toEqual({ n: 1 });
    await expect(web.settle()).resolves.toBeDefined();
  });

  it('pede com prazo de 5 segundos e nome genérico, sem dado de quem perguntou', async () => {
    const web = fakeWeb({ [URL_A]: ok({}) });
    await cachedJson(URL_A, web.deps);
    const init = web.fetch.mock.calls[0]?.[1];
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(init?.headers).toEqual({ accept: 'application/json', 'user-agent': 'luzometro-mcp' });
  });
});
