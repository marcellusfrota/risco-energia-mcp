import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type AssistantData, parseAssistantData } from '../domain/assistantData.ts';

/** O arquivo que o site publica (cópia de 28/12/2026, dado público): o contrato com o front. */
export function rawAssistantData(): unknown {
  return JSON.parse(readFileSync(join(import.meta.dirname, 'assistentes.json'), 'utf8'));
}

export const realData: AssistantData = parseAssistantData(rawAssistantData());

/** O arquivo como era antes do Distrito Federal e do Espírito Santo: só dois estados, e sem `note`. */
export const twoStates: AssistantData = {
  ...realData,
  states: realData.states
    .filter(({ code }) => code === 'ce' || code === 'sp')
    .map(({ code, abbreviation, name, path }) => ({ code, abbreviation, name, path })),
  cities: realData.cities.filter(({ state }) => state === 'ce' || state === 'sp'),
};
