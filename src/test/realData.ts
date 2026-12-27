import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type AssistantData, parseAssistantData } from '../domain/assistantData.ts';

/** O arquivo que o site publica (cópia de 27/12/2026, dado público): o contrato com o front. */
export function rawAssistantData(): unknown {
  return JSON.parse(readFileSync(join(import.meta.dirname, 'assistentes.json'), 'utf8'));
}

export const realData: AssistantData = parseAssistantData(rawAssistantData());
