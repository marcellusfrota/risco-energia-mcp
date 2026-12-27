import { SourceUnavailableError, type Sources } from '../application/ports.ts';
import type { MetaDto, MunicipalityDto, StateDto } from '../domain/api.ts';
import { type AssistantData, parseAssistantData } from '../domain/assistantData.ts';
import { cachedJson, FRESH_MS, type JsonDeps, NotFoundReply } from './cachedJson.ts';

export interface SourceUrls {
  /** Sem barra no fim. */
  readonly api: string;
  readonly site: string;
}

const WITHOUT_SHEET = 'municipality_without_sheet';

/** Tira da ficha a lista de circuitos e a perspectiva da quadra: em São Paulo são 153 KB que nenhuma resposta usa. */
function withoutCircuits(raw: unknown): MunicipalityDto {
  return { ...(raw as MunicipalityDto), circuits: undefined, season: undefined } as MunicipalityDto;
}

/** Lê a API pública e o arquivo do site. Os endereços são fixos: nada do que a pessoa escreve entra neles. */
export function httpSources(deps: JsonDeps, { api, site }: SourceUrls): Sources {
  // O arquivo já lido fica na memória do servidor: abrir 183 KB a cada pedido gasta o tempo de CPU.
  let memory: { readonly data: AssistantData; readonly at: number } | null = null;

  const get = async <T>(url: string, read?: (raw: unknown) => T): Promise<T> => {
    try {
      return await cachedJson(url, deps, read);
    } catch (error) {
      if (error instanceof NotFoundReply && error.code !== WITHOUT_SHEET) {
        throw new SourceUnavailableError('Endereço sem dados.', { cause: error });
      }
      throw error;
    }
  };
  const stateUrl = (uf: string) => {
    if (uf !== 'ce' && uf !== 'sp') throw new Error('Estado fora da cobertura.');
    return `${api}/v1/states/${uf}`;
  };

  return {
    assistantData: async () => {
      if (memory !== null && deps.now() - memory.at < FRESH_MS) return memory.data;
      const data = await get(`${site}/dados/assistentes.json`, parseAssistantData);
      memory = { data, at: deps.now() };
      return data;
    },
    municipality: async (code) => {
      if (!/^\d{7}$/.test(code)) throw new Error('Código de município inválido.');
      try {
        return await get(`${api}/v1/municipalities/${code}`, withoutCircuits);
      } catch (error) {
        if (error instanceof NotFoundReply) return null;
        throw error;
      }
    },
    state: async (uf) => get<StateDto>(stateUrl(uf)),
    meta: async (uf) => get<MetaDto>(`${stateUrl(uf)}/meta`),
  };
}
