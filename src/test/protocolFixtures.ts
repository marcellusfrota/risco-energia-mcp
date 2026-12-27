import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createMcpEndpoint, type McpEndpoint } from '../protocol/endpoint.ts';
import type { Tool } from '../protocol/tool.ts';

export const ENDPOINT = 'https://mcp.test/mcp';
export const MODERN = '2026-07-28';

const echo: Tool = {
  name: 'echo',
  title: 'Eco',
  description: 'Devolve o texto.',
  inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] },
  run: (args) => Promise.resolve({ text: `eco: ${String(args.text)}` }),
};
const broken: Tool = {
  ...echo,
  name: 'broken',
  title: 'Quebrada',
  run: () => Promise.reject(new Error('segredo interno')),
};

export function testEndpoint(): McpEndpoint {
  return createMcpEndpoint({
    tools: [echo, broken],
    info: { name: 'luzometro', title: 'Luzômetro', version: '0.1.0', websiteUrl: 'https://luzometro.com.br/mcp', icons: [] },
    instructions: 'Instruções de teste.',
    homepage: 'https://luzometro.com.br/mcp',
  });
}

/** O cliente oficial ligado direto ao servidor, sem rede. `mode`: a versão antiga ou só a atual. */
export async function connectClient(endpoint: McpEndpoint, mode: 'legacy' | 'modern'): Promise<Client> {
  const transport = new StreamableHTTPClientTransport(new URL(ENDPOINT), {
    fetch: (url, init) => endpoint(new Request(url, init)),
  });
  const client = new Client(
    { name: 'teste', version: '1.0.0' },
    { versionNegotiation: { mode: mode === 'legacy' ? 'legacy' : { pin: MODERN } } },
  );
  await client.connect(transport);
  return client;
}

const META = {
  'io.modelcontextprotocol/protocolVersion': MODERN,
  'io.modelcontextprotocol/clientInfo': { name: 'teste', version: '1.0.0' },
  'io.modelcontextprotocol/clientCapabilities': {},
};

export interface RawOptions {
  readonly headers?: Record<string, string | null>;
  readonly meta?: Record<string, unknown> | null;
}

/** Um pedido da versão atual escrito à mão, para testar o que o cliente oficial nunca manda. */
export function modernRequest(method: string, params: Record<string, unknown> = {}, { headers = {}, meta = META }: RawOptions = {}): Request {
  const all: Record<string, string | null> = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    'mcp-protocol-version': MODERN,
    'mcp-method': method,
    ...(typeof params.name === 'string' ? { 'mcp-name': params.name } : {}),
    ...headers,
  };
  const sent = Object.entries(all).filter((entry): entry is [string, string] => entry[1] !== null);
  const body = { jsonrpc: '2.0', id: 7, method, params: { ...params, ...(meta === null ? {} : { _meta: meta }) } };
  return new Request(ENDPOINT, { method: 'POST', headers: sent, body: JSON.stringify(body) });
}
