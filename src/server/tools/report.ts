import type { Sources } from '../../application/ports.ts';
import type { CityResult } from '../../domain/answers/city.ts';
import type { MetaDto, StateDto } from '../../domain/api.ts';
import type { AssistantCity } from '../../domain/assistantData.ts';

/**
 * Busca a ficha de cada cidade com o estado e a meta. Pergunta à API mesmo quando o arquivo do site
 * diz que não há ficha: os dados mudam mais vezes que o site. O estado e a meta são lidos uma vez por
 * estado, para a comparação de quatro cidades caber no tempo de processamento do plano gratuito.
 */
export function reportLoader(sources: Sources): (city: AssistantCity) => Promise<CityResult> {
  const places = new Map<string, Promise<readonly [StateDto, MetaDto]>>();
  const placeOf = (uf: string) => {
    const place = places.get(uf) ?? Promise.all([sources.state(uf), sources.meta(uf)]);
    places.set(uf, place);
    return place;
  };
  return async (city) => {
    const [sheet, [state, meta]] = await Promise.all([sources.municipality(city.code), placeOf(city.state)]);
    return sheet === null ? { city, meta } : { city, sheet, state, meta };
  };
}
