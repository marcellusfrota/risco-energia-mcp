export const RIGHT_TOPIC_IDS = [
  'aparelho-queimado',
  'falta-longa',
  'limite-de-faltas',
  'aviso-da-falta',
  'desligamento-programado',
  'corte-por-falta-de-pagamento',
  'religacao-e-corte-indevido',
  'como-reclamar',
] as const;
export type RightTopicId = (typeof RIGHT_TOPIC_IDS)[number];

export interface Source {
  readonly label: string;
  readonly url: string;
}

export interface AssistantState {
  /** Sigla em minúsculas (`ce`). */
  readonly code: string;
  readonly abbreviation: string;
  readonly name: string;
  /** No estado com uma cidade só, a página dela. */
  readonly path: string;
  /** Por que o estado aparece como uma cidade só. Nulo nos outros; ausente nos arquivos de antes de 28/12/2026. */
  readonly note?: string | null;
}

export interface AssistantCity {
  readonly code: string;
  readonly name: string;
  readonly state: string;
  /** `/cidade/<nome sem acento>`. */
  readonly path: string;
  readonly distributors: readonly string[];
  /** Motivo de não ter ficha própria, já escrito; nulo com ficha. */
  readonly withoutSheet: string | null;
}

export interface OutageGuide {
  readonly code: string;
  readonly name: string;
  readonly state: string;
  readonly path: string;
  readonly channels: readonly { readonly label: string; readonly value: string; readonly href: string; readonly note: string | null }[];
  readonly app: string | null;
  readonly steps: readonly string[];
  readonly sources: readonly Source[];
  readonly checkedOn: string;
}

export interface RightTopic {
  readonly id: RightTopicId;
  readonly title: string;
  readonly text: readonly string[];
  readonly sources: readonly Source[];
  readonly checkedOn: string;
}

/** `dados/assistentes.json`: os textos do site que não vêm da API. Quem escreve é o front do Luzômetro. */
export interface AssistantData {
  readonly schema: 1;
  readonly generatedOn: string;
  readonly site: string;
  readonly notice: string;
  readonly chanceNote: string;
  readonly cityWideNote: string;
  readonly states: readonly AssistantState[];
  readonly cities: readonly AssistantCity[];
  readonly outage: {
    readonly path: string;
    readonly safety: string;
    readonly haveBill: string;
    readonly notice: string;
    readonly guides: readonly OutageGuide[];
  };
  readonly rights: {
    readonly path: string;
    readonly disclaimer: string;
    readonly other: string;
    readonly otherSource: Source;
    readonly topics: readonly RightTopic[];
  };
}

const isFilled = (value: unknown) => Array.isArray(value) && value.length > 0;

/**
 * Confere a versão e as partes do arquivo. Não confere item a item: são quase mil, o arquivo é nosso e
 * o tempo de cada pedido é curto.
 */
export function parseAssistantData(raw: unknown): AssistantData {
  const data = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<AssistantData>;
  const complete = data.schema === 1 && isFilled(data.states) && isFilled(data.cities)
    && isFilled(data.outage?.guides) && isFilled(data.rights?.topics);
  if (!complete) throw new Error('assistentes.json fora do formato esperado.');
  return data as AssistantData;
}
