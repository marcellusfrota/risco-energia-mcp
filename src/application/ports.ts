import type { MetaDto, MunicipalityDto, StateDto } from '../domain/api.ts';
import type { AssistantData } from '../domain/assistantData.ts';

/** De onde vêm os dados das respostas. */
export interface Sources {
  /** Textos, cidades, guias e regras publicados pelo site. */
  readonly assistantData: () => Promise<AssistantData>;
  /** Ficha de uma cidade; nula quando ela não tem ficha própria. */
  readonly municipality: (code: string) => Promise<MunicipalityDto | null>;
  readonly state: (uf: string) => Promise<StateDto>;
  readonly meta: (uf: string) => Promise<MetaDto>;
}

/** A API ou o site não respondeu e não há cópia recente. */
export class SourceUnavailableError extends Error {
  override readonly name = 'SourceUnavailableError';
}
