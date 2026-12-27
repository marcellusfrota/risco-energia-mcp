import { SourceUnavailableError } from '../application/ports.ts';

export interface JsonDeps {
  readonly fetch: (url: string, init?: RequestInit) => Promise<Response>;
  readonly cache: {
    readonly match: (url: string) => Promise<Response | undefined>;
    readonly put: (url: string, response: Response) => Promise<void>;
  };
  readonly now: () => number;
  /** Deixa a gravação da cópia terminar depois da resposta. */
  readonly waitUntil: (promise: Promise<unknown>) => void;
}

/** O endereço respondeu 404; `code` é o código de erro da API. */
export class NotFoundReply extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

export const FRESH_MS = 3_600_000;
const KEEP_MS = 7 * 24 * FRESH_MS;
const TIMEOUT_MS = 5_000;
const SAVED_AT = 'x-luzometro-saved-at';
const HEADERS = { accept: 'application/json', 'user-agent': 'luzometro-mcp' };

interface Copy {
  readonly response: Response;
  readonly age: number;
}

async function readCopy(url: string, { cache, now }: JsonDeps): Promise<Copy | null> {
  const response = await cache.match(url).catch(() => undefined);
  if (response === undefined) return null;
  return { response, age: now() - Number(response.headers.get(SAVED_AT) ?? 0) };
}

function saveCopy(url: string, text: string, { cache, now, waitUntil }: JsonDeps): void {
  const headers = {
    'content-type': 'application/json',
    'cache-control': `public, max-age=${KEEP_MS / 1000}`,
    [SAVED_AT]: String(now()),
  };
  // Sem a cópia, o próximo pedido busca de novo: não há o que avisar.
  waitUntil(cache.put(url, new Response(text, { headers })).catch(() => undefined));
}

async function download<T>(url: string, deps: JsonDeps, read: (raw: unknown) => T): Promise<T> {
  const response = await deps.fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (response.status === 404) {
    const body = await response.json<{ readonly error?: { readonly code?: string } }>();
    throw new NotFoundReply(body.error?.code ?? 'not_found');
  }
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const text = await response.text();
  const raw: unknown = JSON.parse(text);
  const value = read(raw);
  saveCopy(url, value === raw ? text : JSON.stringify(value), deps);
  return value;
}

/**
 * Lê um JSON com cópia guardada: até 1 hora, só a cópia; depois, busca de novo e, se a origem falhar,
 * vale a cópia de até 7 dias. `read` confere ou recorta o conteúdo antes de ele virar cópia; recebe
 * também a cópia, então precisa aceitar o que ele mesmo devolveu.
 */
export async function cachedJson<T = unknown>(url: string, deps: JsonDeps, read: (raw: unknown) => T = (raw) => raw as T): Promise<T> {
  const copy = await readCopy(url, deps);
  if (copy !== null && copy.age < FRESH_MS) return read(await copy.response.json());
  try {
    return await download(url, deps, read);
  } catch (error) {
    if (error instanceof NotFoundReply) throw error;
    if (copy !== null && copy.age < KEEP_MS) return read(await copy.response.json());
    throw new SourceUnavailableError('Fonte sem resposta e sem cópia recente.', { cause: error });
  }
}
