import type { AssistantCity, AssistantData } from '../assistantData.ts';
import type { CityMatch } from '../findCity.ts';
import { formatList } from '../format.ts';
import { cityLabel, stateNote } from './common.ts';

const MAX_ECHO = 40;

/** Os estados da base, tirados do arquivo do site: estado novo lá aparece aqui sem mudar o código. */
function coverage(data: AssistantData): string {
  const names = data.states.map((state) => state.name).sort();
  return `O Luzômetro só tem dados destes estados: ${formatList(names)}.`;
}

/** As frases dos estados de uma cidade só que aparecem nas opções. */
function notesOf(cities: readonly AssistantCity[], data: AssistantData): string {
  const notes = new Set(cities.map((city) => stateNote(city.state, data)).filter((note) => note !== null));
  return [...notes].map((note) => ` ${note}`).join('');
}

/** O que dizer quando o nome escrito não é uma cidade da base. */
export function unmatchedAnswer(match: Exclude<CityMatch, { readonly kind: 'found' }>, typed: string, data: AssistantData): string {
  const name = typed.trim().slice(0, MAX_ECHO);
  switch (match.kind) {
    case 'options':
      return `Não achei "${name}". Pode ser: ${match.cities.map(cityLabel).join(', ')}.${notesOf(match.cities, data)} Pergunte de novo com o nome e o estado.`;
    case 'state':
      return `${match.state.name} é um estado. Ficha do estado: ${data.site}${match.state.path}. Para uma cidade, escreva o nome dela.`;
    case 'outside':
      return coverage(data);
    case 'missing':
      return `Não achei "${name}". ${coverage(data)} Confira o nome da cidade.`;
  }
}
