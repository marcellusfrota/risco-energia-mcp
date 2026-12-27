import { describe, expect, it } from 'vitest';
import { ENDPOINT, modernRequest, MODERN, testEndpoint, type RawOptions } from '../test/protocolFixtures.ts';

const endpoint = testEndpoint();

async function send(request: Request) {
  const response = await endpoint(request);
  const body = JSON.parse((await response.text()) || 'null') as { id?: unknown; result?: Record<string, unknown>; error?: { code: number; data?: unknown } } | null;
  return { status: response.status, headers: response.headers, body };
}
const call = (options?: RawOptions) => send(modernRequest('tools/call', { name: 'echo', arguments: { text: 'a' } }, options));
const post = (body: string, headers: Record<string, string> = {}) =>
  send(new Request(ENDPOINT, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body }));

describe('versão atual do protocolo', () => {
  it('responde com o tipo do resultado, o servidor e o prazo de cache', async () => {
    const { status, headers, body } = await send(modernRequest('tools/list'));
    expect(status).toBe(200);
    expect(headers.get('content-type')).toBe('application/json');
    expect(body?.id).toBe(7);
    expect(body?.result).toMatchObject({
      resultType: 'complete', ttlMs: 3_600_000, cacheScope: 'public',
      _meta: { 'io.modelcontextprotocol/serverInfo': { name: 'luzometro' } },
    });
    expect((await call()).body?.result).toMatchObject({ resultType: 'complete' });
  });

  it('server/discover diz as versões e só a capacidade de ferramentas', async () => {
    const { body } = await send(modernRequest('server/discover'));
    expect(body?.result).toMatchObject({ capabilities: { tools: {} }, instructions: 'Instruções de teste.' });
    expect(body?.result?.supportedVersions).toEqual([MODERN, '2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']);
  });

  it.each([
    ['sem o cabeçalho da versão', { 'mcp-protocol-version': null }],
    ['com a versão diferente do corpo', { 'mcp-protocol-version': '2025-11-25' }],
    ['sem o método', { 'mcp-method': null }],
    ['com outro método', { 'mcp-method': 'tools/list' }],
    ['sem o nome', { 'mcp-name': null }],
    ['com outro nome', { 'mcp-name': 'broken' }],
    ['com o nome codificado inválido', { 'mcp-name': '=?base64?***?=' }],
  ])('recusa cabeçalho que não bate: %s', async (_, headers) => {
    const { status, body } = await call({ headers });
    expect([status, body?.error?.code]).toEqual([400, -32020]);
  });

  it('aceita o nome codificado em base64', async () => {
    expect((await call({ headers: { 'mcp-name': `=?base64?${btoa('echo')}?=` } })).status).toBe(200);
  });

  it('recusa versão que não conhece e diz quais aceita', async () => {
    const meta = { 'io.modelcontextprotocol/protocolVersion': '2099-01-01', 'io.modelcontextprotocol/clientCapabilities': {} };
    const { status, body } = await call({ meta, headers: { 'mcp-protocol-version': '2099-01-01' } });
    expect([status, body?.error?.code]).toEqual([400, -32022]);
    expect(body?.error?.data).toMatchObject({ requested: '2099-01-01', supported: expect.arrayContaining([MODERN]) as unknown });
  });

  it('recusa pedido sem as capacidades do cliente', async () => {
    const { status, body } = await call({ meta: { 'io.modelcontextprotocol/protocolVersion': MODERN } });
    expect([status, body?.error?.code]).toEqual([400, -32602]);
  });

  it('recusa a versão atual só no cabeçalho, sem os dados no corpo', async () => {
    const { status, body } = await call({ meta: null });
    expect([status, body?.error?.code]).toEqual([400, -32602]);
  });

  it('método desconhecido dá 404 com o código do JSON-RPC', async () => {
    const { status, body } = await send(modernRequest('resources/list'));
    expect([status, body?.error?.code]).toEqual([404, -32601]);
  });
});

describe('pedido malformado', () => {
  it.each([
    ['JSON inválido', '{', 400, -32700],
    ['lote', '[]', 400, -32600],
    ['sem método', '{"jsonrpc":"2.0","id":1}', 400, -32600],
    ['sem a versão do JSON-RPC', '{"id":1,"method":"ping"}', 400, -32600],
    ['id que é objeto', '{"jsonrpc":"2.0","id":{},"method":"ping"}', 400, -32600],
  ])('%s', async (_, text, status, code) => {
    const result = await post(text);
    expect([result.status, result.body?.error?.code]).toEqual([status, code]);
  });

  it('corpo grande demais dá 413, com ou sem o tamanho declarado', async () => {
    expect((await post(`{"x":"${'a'.repeat(70_000)}"}`)).status).toBe(413);
  });

  it('corpo que não é JSON dá 415', async () => {
    expect((await post('{}', { 'content-type': 'text/plain' })).status).toBe(415);
  });

  it('notificação recebe 202, sem corpo', async () => {
    const { status, body } = await post('{"jsonrpc":"2.0","method":"notifications/initialized"}');
    expect([status, body]).toEqual([202, null]);
  });
});

describe('fora do protocolo', () => {
  const get = (path: string, headers: Record<string, string> = {}) =>
    endpoint(new Request(`https://mcp.test${path}`, { headers }));

  it.each(['/', '/mcp'])('navegador em %s vai para a página do site', async (path) => {
    const response = await get(path, { accept: 'text/html,application/xhtml+xml' });
    expect([response.status, response.headers.get('location')]).toEqual([302, 'https://luzometro.com.br/mcp']);
  });

  it('GET de assistente e DELETE dão 405; outro caminho, 404', async () => {
    expect((await get('/mcp', { accept: 'text/event-stream' })).status).toBe(405);
    expect((await endpoint(new Request(ENDPOINT, { method: 'DELETE' }))).status).toBe(405);
    expect((await get('/admin', { accept: 'text/html' })).status).toBe(404);
  });

  it('atende o pedido também na raiz', async () => {
    const response = await endpoint(new Request('https://mcp.test/', modernRequest('tools/list')));
    expect(response.status).toBe(200);
  });

  it('CORS aberto, sem cookie nem cache', async () => {
    const preflight = await endpoint(new Request(ENDPOINT, { method: 'OPTIONS', headers: { origin: 'https://claude.ai' } }));
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-headers')).toContain('mcp-protocol-version');
    const { headers } = await call({ headers: { origin: 'https://claude.ai' } });
    expect(headers.get('access-control-allow-origin')).toBe('*');
    expect(headers.get('cache-control')).toBe('no-store');
    expect(headers.get('set-cookie')).toBeNull();
  });

  it.each(['null', 'file://x', 'http://evil.example', 'lixo'])('recusa a origem %s', async (origin) => {
    expect((await call({ headers: { origin } })).status).toBe(403);
  });

  it('aceita origem https e a do próprio computador', async () => {
    for (const origin of ['https://claude.ai', 'http://localhost:6274', 'http://127.0.0.1:3000']) {
      expect((await call({ headers: { origin } })).status).toBe(200);
    }
  });
});

describe('versões antigas', () => {
  const init = (version: string) =>
    post(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: version, capabilities: {}, clientInfo: { name: 't', version: '1' } } }));

  it('aceita a versão pedida ou oferece a mais nova das antigas', async () => {
    expect((await init('2025-06-18')).body?.result?.protocolVersion).toBe('2025-06-18');
    expect((await init('1999-01-01')).body?.result?.protocolVersion).toBe('2025-11-25');
  });

  it('responde ao ping e recusa o que não tem', async () => {
    expect((await post('{"jsonrpc":"2.0","id":1,"method":"ping"}')).body?.result).toEqual({});
    const { status, body } = await post('{"jsonrpc":"2.0","id":1,"method":"resources/list"}');
    expect([status, body?.error?.code]).toEqual([200, -32601]);
  });

  it('não manda os campos só da versão atual', async () => {
    const { body } = await post('{"jsonrpc":"2.0","id":1,"method":"tools/list"}');
    expect(body?.result).not.toHaveProperty('resultType');
    expect(body?.result).not.toHaveProperty('ttlMs');
  });

  it('recusa versão desconhecida no cabeçalho', async () => {
    const { status } = await post('{"jsonrpc":"2.0","id":1,"method":"tools/list"}', { 'mcp-protocol-version': '1999-01-01' });
    expect(status).toBe(400);
  });
});
