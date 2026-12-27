import { errorBody, parseMessage, RpcError, resultBody, type RpcRequest } from './messages.ts';
import { runMethod, type ServerDefinition } from './methods.ts';
import type { JsonObject } from './tool.ts';
import { type Era, eraOf } from './versions.ts';

export interface EndpointOptions extends ServerDefinition {
  /** Para onde vai quem abre o endereço no navegador. */
  readonly homepage: string;
}

export type McpEndpoint = (request: Request) => Promise<Response>;

const MAX_BODY = 65_536;
const PATHS = ['/', '/mcp'];
/** Dados públicos e sem login: qualquer site pode ler, e não há cookie nem credencial em jogo. */
const COMMON = { 'access-control-allow-origin': '*', 'cache-control': 'no-store' };
const PREFLIGHT = {
  ...COMMON,
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers':
    'accept, content-type, authorization, mcp-protocol-version, mcp-method, mcp-name, mcp-session-id, last-event-id',
  'access-control-max-age': '86400',
};

const empty = (status: number, headers: Record<string, string> = {}) =>
  new Response(null, { status, headers: { ...COMMON, ...headers } });
const json = (status: number, body: JsonObject) => Response.json(body, { status, headers: COMMON });

/** A especificação manda conferir a origem: valem sites https e o próprio computador (ferramentas de teste). */
function isAllowedOrigin(origin: string | null): boolean {
  if (origin === null) return true;
  if (!URL.canParse(origin)) return false;
  const { protocol, hostname } = new URL(origin);
  return protocol === 'https:' || (protocol === 'http:' && (hostname === 'localhost' || hostname === '127.0.0.1'));
}

async function answer(text: string, headers: Headers, server: ServerDefinition): Promise<Response> {
  let request: RpcRequest | null = null;
  let era: Era | null = null;
  try {
    request = parseMessage(text);
    if (request.id === null) return empty(202);
    era = eraOf(request, headers);
    return json(200, resultBody(request.id, await runMethod(request, era, server)));
  } catch (error) {
    if (!(error instanceof RpcError)) throw error;
    // Nas versões antigas, o erro de um pedido bem formado vai no corpo, com 200.
    return json(era === 'legacy' ? 200 : error.status, errorBody(request?.id ?? null, error));
  }
}

async function post(request: Request, server: ServerDefinition): Promise<Response> {
  if (!isAllowedOrigin(request.headers.get('origin'))) return empty(403);
  if (!/^application\/json\b/i.test(request.headers.get('content-type') ?? '')) return empty(415);
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) return empty(413);
  const text = await request.text();
  if (text.length > MAX_BODY) return empty(413);
  return answer(text, request.headers, server);
}

/**
 * O endereço MCP: recebe um pedido HTTP e devolve a resposta. Sem sessão, sem fluxo contínuo, só
 * ferramentas. Camada própria, e não o pacote oficial, por causa dos 10 ms de CPU por pedido do
 * plano gratuito do Cloudflare: o primeiro pedido com o pacote passava disso. Os testes usam o
 * cliente oficial, nas versões antigas e na atual.
 */
export function createMcpEndpoint({ homepage, ...server }: EndpointOptions): McpEndpoint {
  return async (request) => {
    if (!PATHS.includes(new URL(request.url).pathname)) return empty(404);
    if (request.method === 'OPTIONS') return empty(204, PREFLIGHT);
    if (request.method === 'POST') return post(request, server);
    const isBrowser = request.method === 'GET' && (request.headers.get('accept') ?? '').includes('text/html');
    return isBrowser ? empty(302, { location: homepage }) : empty(405, { allow: 'POST, OPTIONS' });
  };
}
