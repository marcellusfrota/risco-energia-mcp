import { ERROR, isObject, RpcError, type RpcRequest } from './messages.ts';

/** A versão sem sessão: cada pedido diz a própria versão. */
export const MODERN_VERSION = '2026-07-28';
/** Versões com `initialize`, da mais nova para a mais antiga. */
export const LEGACY_VERSIONS: readonly string[] = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const SUPPORTED: readonly string[] = [MODERN_VERSION, ...LEGACY_VERSIONS];

export const SUPPORTED_VERSIONS = SUPPORTED;

const VERSION_KEY = 'io.modelcontextprotocol/protocolVersion';
const CAPABILITIES_KEY = 'io.modelcontextprotocol/clientCapabilities';

export type Era = 'modern' | 'legacy';

function unsupported(requested: string): RpcError {
  return new RpcError(ERROR.unsupportedVersion, 'Unsupported protocol version', 400, { supported: SUPPORTED, requested });
}

function mismatch(header: string): RpcError {
  return new RpcError(ERROR.headerMismatch, `Header mismatch: ${header} is missing or does not match the request body`);
}

/** O valor de `Mcp-Name`, que pode vir em base64 (`=?base64?...?=`); nulo se a codificação for inválida. */
function decodeHeader(value: string | null): string | null {
  const encoded = value === null ? null : /^=\?base64\?(.*)\?=$/.exec(value)?.[1];
  if (encoded === undefined || encoded === null) return value;
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0)));
  } catch {
    return null;
  }
}

/** Decide a versão do pedido e confere os cabeçalhos que a versão atual exige; lança RpcError se não baterem. */
export function eraOf({ method, params }: RpcRequest, headers: Headers): Era {
  const header = headers.get('mcp-protocol-version');
  const meta = isObject(params._meta) ? params._meta : {};
  const version = meta[VERSION_KEY];
  if (typeof version !== 'string') {
    if (header === null || LEGACY_VERSIONS.includes(header)) return 'legacy';
    if (header !== MODERN_VERSION) throw unsupported(header);
    throw new RpcError(ERROR.invalidParams, `Missing _meta["${VERSION_KEY}"]`);
  }
  if (header !== version) throw mismatch('MCP-Protocol-Version');
  if (version !== MODERN_VERSION) throw unsupported(version);
  if (headers.get('mcp-method') !== method) throw mismatch('Mcp-Method');
  if (method === 'tools/call' && decodeHeader(headers.get('mcp-name')) !== params.name) throw mismatch('Mcp-Name');
  if (!isObject(meta[CAPABILITIES_KEY])) throw new RpcError(ERROR.invalidParams, `Missing _meta["${CAPABILITIES_KEY}"]`);
  return 'modern';
}
