import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { MetaDto, MunicipalityDto, StateDto } from '../domain/api.ts';
import type { AssistantCity } from '../domain/assistantData.ts';
import type { CityReport, CityWithoutSheet } from '../domain/answers/city.ts';
import { realData } from './realData.ts';

interface ApiSample {
  readonly municipalities: Readonly<Record<string, MunicipalityDto>>;
  readonly states: Readonly<Record<string, StateDto>>;
  readonly metas: Readonly<Record<string, MetaDto>>;
}

/** Recorte de respostas reais da API, só com os campos usados: CE e SP em 27/12/2026, DF e ES em 28/12/2026. */
export const api = JSON.parse(readFileSync(join(import.meta.dirname, 'api.json'), 'utf8')) as ApiSample;

function need<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`Sem ${what} na amostra.`);
  return value;
}

export const cityNamed = (name: string): AssistantCity => need(realData.cities.find((city) => city.name === name), name);

/** Uma cidade tratada como sem ficha própria, com a data dos dados do estado dela. */
export function withoutSheet(name: string): CityWithoutSheet {
  const city = cityNamed(name);
  return { city, meta: need(api.metas[city.state], city.state) };
}

/** Tudo o que a resposta de uma cidade usa, com os números da amostra. */
export function reportOf(name: string): CityReport {
  const city = cityNamed(name);
  return {
    city,
    sheet: need(api.municipalities[city.code], city.name),
    state: need(api.states[city.state], city.state),
    meta: need(api.metas[city.state], city.state),
  };
}
