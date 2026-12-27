import { ERROR, isObject, RpcError, type RpcRequest } from './messages.ts';
import { describeTool, type JsonObject, type Tool, type ToolResult } from './tool.ts';
import { type Era, LEGACY_VERSIONS, SUPPORTED_VERSIONS } from './versions.ts';

export interface ServerInfo {
  readonly name: string;
  readonly title: string;
  readonly version: string;
  readonly websiteUrl: string;
  readonly icons: readonly JsonObject[];
}

export interface ServerDefinition {
  readonly tools: readonly Tool[];
  readonly info: ServerInfo;
  /** Orientação para o assistente usar bem as respostas. */
  readonly instructions: string;
}

const CAPABILITIES = { tools: {} };
const CACHE = { ttlMs: 3_600_000, cacheScope: 'public' };
const UNEXPECTED: ToolResult = {
  text: 'O Luzômetro não conseguiu responder agora. Tente de novo em alguns minutos.',
  isError: true,
};

function initialize({ params }: RpcRequest, { info, instructions }: ServerDefinition): JsonObject {
  const requested = params.protocolVersion;
  const protocolVersion = typeof requested === 'string' && LEGACY_VERSIONS.includes(requested) ? requested : LEGACY_VERSIONS[0];
  return { protocolVersion, capabilities: CAPABILITIES, serverInfo: info, instructions };
}

async function callTool({ params }: RpcRequest, tools: readonly Tool[]): Promise<JsonObject> {
  const tool = tools.find(({ name }) => name === params.name);
  if (!tool) throw new RpcError(ERROR.invalidParams, 'Unknown tool');
  // Uma falha não prevista não pode mostrar detalhe interno a quem pergunta.
  const { text, isError = false } = await tool.run(isObject(params.arguments) ? params.arguments : {}).catch(() => UNEXPECTED);
  return { content: [{ type: 'text', text }], ...(isError ? { isError } : {}) };
}

function legacy(request: RpcRequest, server: ServerDefinition): JsonObject | null {
  if (request.method === 'initialize') return initialize(request, server);
  return request.method === 'ping' ? {} : null;
}

function modern(request: RpcRequest, { instructions }: ServerDefinition): JsonObject | null {
  if (request.method !== 'server/discover') return null;
  return { supportedVersions: SUPPORTED_VERSIONS, capabilities: CAPABILITIES, instructions, ...CACHE };
}

async function run(request: RpcRequest, era: Era, server: ServerDefinition): Promise<JsonObject> {
  switch (request.method) {
    case 'tools/list':
      return { tools: server.tools.map(describeTool), ...(era === 'modern' ? CACHE : {}) };
    case 'tools/call':
      return callTool(request, server.tools);
    default: {
      const result = era === 'modern' ? modern(request, server) : legacy(request, server);
      if (result === null) throw new RpcError(ERROR.methodNotFound, 'Method not found', 404);
      return result;
    }
  }
}

/** O resultado de um pedido; na versão atual, com o tipo do resultado e a identidade do servidor. */
export async function runMethod(request: RpcRequest, era: Era, server: ServerDefinition): Promise<JsonObject> {
  const result = await run(request, era, server);
  if (era === 'legacy') return result;
  return { resultType: 'complete', ...result, _meta: { 'io.modelcontextprotocol/serverInfo': server.info } };
}
