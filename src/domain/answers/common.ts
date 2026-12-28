import type { AssistantCity, AssistantData, Source } from '../assistantData.ts';
import type { MetaDto } from '../api.ts';
import { DF, isDfRegion } from '../dfRegions.ts';
import { slugify } from '../format.ts';

/** "Fortaleza (CE)". */
export function cityLabel(city: AssistantCity): string {
  return `${city.name} (${city.state.toUpperCase()})`;
}

/** Período da ficha, com o mês que ficou de fora. */
export function periodOf({ sheet }: MetaDto): string {
  return sheet.excludedLabel === null ? sheet.label : `${sheet.label}, sem ${sheet.excludedLabel}`;
}

export function sourceLine(sources: readonly Source[]): string {
  const list = sources.map((source) => `${source.label} (${source.url})`).join('; ');
  return `${sources.length === 1 ? 'Fonte' : 'Fontes'}: ${list}`;
}

/** O assistente tende a ler a chance da semana como a de amanhã; a frase corta esse caminho. */
export const ESTIMATE =
  'Estimativa para o período inteiro, não para um dia específico, como amanhã. Não é aviso oficial e não diz se há falta de luz agora.';

/** Diz para que lado a posição conta: "165ª de 168" sozinha não mostra se é bom ou ruim. */
export const RANK_ORDER = 'da que ficou mais horas sem energia para a que ficou menos';

/** Fonte e data dos dados. `state`: a sigla, quando a resposta junta estados com datas diferentes. */
export function dataUntil({ forecast }: MetaDto, state?: string): string {
  return `Fonte${state === undefined ? '' : ` (${state.toUpperCase()})`}: dados abertos da ANEEL até ${forecast.dataUntilLabel}.`;
}

/** A mesma linha, com o dia em que a chance foi estimada. */
export function dataSource(meta: MetaDto, state?: string): string {
  return `${dataUntil(meta, state)} Chance estimada em ${meta.forecast.todayLabel}.`;
}

const stateOf = (code: string, data: AssistantData) => data.states.find((state) => state.code === code);

/** Endereço da ficha do estado da cidade. */
export function stateUrl(code: string, data: AssistantData): string {
  return `${data.site}${stateOf(code, data)?.path ?? ''}`;
}

/** Por que o estado aparece como uma cidade só; nula nos outros, onde a cidade tem posição e média do estado para comparar. */
export function stateNote(code: string, data: AssistantData): string | null {
  return stateOf(code, data)?.note ?? null;
}

/** As frases dos estados de uma cidade só que aparecem na lista, uma vez cada. */
export function stateNotes(cities: readonly AssistantCity[], data: AssistantData): readonly string[] {
  return [...new Set(cities.map((city) => stateNote(city.state, data)).filter((note) => note !== null))];
}

/**
 * Cruzeiro, Guará e São Sebastião são cidades de São Paulo e regiões do Distrito Federal. Vale a cidade, mas
 * quem mora na região receberia os dados e os telefones errados sem perceber.
 */
export function dfRegionHint(city: AssistantCity, data: AssistantData): string[] {
  if (city.state === DF || !isDfRegion(slugify(city.name)) || stateNote(DF, data) === null) return [];
  return [`${city.name} também é uma região do Distrito Federal. Se for essa, pergunte por Brasília (DF).`];
}

/** "só entram interrupções de 3 minutos ou mais"; nula onde entram todas. */
export function durationRule({ sheet }: MetaDto): string | null {
  const minutes = sheet.minimumMinutes ?? null;
  return minutes === null ? null : `só entram interrupções de ${minutes} minutos ou mais`;
}
