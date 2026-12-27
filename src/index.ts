import { waitUntil } from 'cloudflare:workers';
import type { JsonDeps } from './infrastructure/cachedJson.ts';
import { httpSources } from './infrastructure/httpSources.ts';
import type { McpEndpoint } from './protocol/endpoint.ts';
import { SITE } from './server/info.ts';
import { createLuzometroEndpoint } from './server/server.ts';

interface Env {
  /** Só no desenvolvimento: de onde ler `dados/assistentes.json`. */
  readonly SITE_URL?: string;
}

const API = 'https://api.luzometro.com.br';

const deps: JsonDeps = {
  fetch: (url, init) => fetch(url, init),
  // Funções assíncronas: se o cache não existir (na medida local), a falha vira promessa rejeitada.
  cache: {
    match: async (url) => caches.default.match(url),
    put: async (url, response) => caches.default.put(url, response),
  },
  now: () => Date.now(),
  waitUntil,
};

// Montado no primeiro pedido e reaproveitado: a memória do arquivo do site vive aqui.
let endpoint: McpEndpoint | undefined;

export default {
  fetch: (request, env) => {
    endpoint ??= createLuzometroEndpoint(httpSources(deps, { api: API, site: env.SITE_URL ?? SITE }));
    return endpoint(request);
  },
} satisfies ExportedHandler<Env>;
