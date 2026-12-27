import type { JsonObject } from './tool.ts';

export type RequestId = string | number;

export interface RpcRequest {
  /** Nulo na notificação, que não tem resposta. */
  readonly id: RequestId | null;
  readonly method: string;
  readonly params: JsonObject;
}

/** Códigos do JSON-RPC e os que a especificação 2026-07-28 reserva. */
export const ERROR = {
  parse: -32700,
  invalidRequest: -32600,
  methodNotFound: -32601,
  invalidParams: -32602,
  headerMismatch: -32020,
  unsupportedVersion: -32022,
} as const;

/** Erro do protocolo, com o status HTTP que ele leva na versão atual. */
export class RpcError extends Error {
  readonly code: number;
  readonly status: number;
  readonly data: JsonObject | undefined;

  constructor(code: number, message: string, status = 400, data?: JsonObject) {
    super(message);
    this.code = code;
    this.status = status;
    this.data = data;
  }
}

export function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Lê uma mensagem do JSON-RPC; lança RpcError se não for um pedido nem uma notificação. */
export function parseMessage(text: string): RpcRequest {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new RpcError(ERROR.parse, 'Parse error');
  }
  if (!isObject(raw) || raw.jsonrpc !== '2.0' || typeof raw.method !== 'string') {
    throw new RpcError(ERROR.invalidRequest, 'Invalid request');
  }
  const { id, method, params } = raw;
  if (id !== undefined && typeof id !== 'string' && typeof id !== 'number') {
    throw new RpcError(ERROR.invalidRequest, 'Invalid request id');
  }
  return { id: id ?? null, method, params: isObject(params) ? params : {} };
}

export function resultBody(id: RequestId, result: JsonObject): JsonObject {
  return { jsonrpc: '2.0', id, result };
}

export function errorBody(id: RequestId | null, { code, message, data }: RpcError): JsonObject {
  return { jsonrpc: '2.0', ...(id === null ? {} : { id }), error: { code, message, ...(data ? { data } : {}) } };
}
