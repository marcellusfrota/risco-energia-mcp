import type { AssistantData } from '../../domain/assistantData.ts';
import { stateCode } from '../../domain/brazilStates.ts';
import { type CityMatch, findCity } from '../../domain/findCity.ts';
import { slugify } from '../../domain/format.ts';
import type { JsonObject, ToolResult } from '../../protocol/tool.ts';

const MAX_NAME = 80;

export const isCityName = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '' && value.length <= MAX_NAME;

/** Partes do esquema de entrada das consultas por cidade. */
export const CITY_SCHEMA: JsonObject = {
  type: 'object',
  properties: {
    city: { type: 'string', minLength: 1, maxLength: MAX_NAME, description: 'Nome da cidade, como "Sobral" ou "Sobral (CE)".' },
    state: { type: 'string', enum: ['CE', 'DF', 'ES', 'SP'], description: 'Sigla do estado, se souber.' },
  },
  required: ['city'],
};

export const CITY_NEEDED: ToolResult = { text: 'Informe o nome da cidade, com até 80 letras.', isError: true };

/** Procura a cidade pedida. O estado vale por sigla ou por extenso, mesmo fora do esquema; o que não é estado entra junto do nome. */
export function searchCity(data: AssistantData, city: string, state: unknown): CityMatch {
  if (typeof state !== 'string' || state.trim() === '') return findCity(data, city);
  const code = stateCode(slugify(state));
  return code === null ? findCity(data, `${city} (${state})`) : findCity(data, city, code);
}
