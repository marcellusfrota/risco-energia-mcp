import type { Sources } from '../../application/ports.ts';
import type { CityReport } from '../../domain/answers/city.ts';
import type { AssistantCity } from '../../domain/assistantData.ts';

/**
 * A ficha de uma cidade com o estado e a meta; nula se ela não tem ficha. Pergunta à API mesmo quando
 * o arquivo do site diz que não há: os dados mudam mais vezes que o site.
 */
export async function loadReport(city: AssistantCity, sources: Sources): Promise<CityReport | null> {
  const [sheet, state, meta] = await Promise.all([
    sources.municipality(city.code),
    sources.state(city.state),
    sources.meta(city.state),
  ]);
  return sheet === null ? null : { city, sheet, state, meta };
}
