import type { AssistantData } from '../assistantData.ts';
import type { CityMatch } from '../findCity.ts';
import { cityLabel } from './common.ts';

const MAX_ECHO = 40;

/** O que dizer quando o nome escrito não é uma cidade da base. */
export function unmatchedAnswer(match: Exclude<CityMatch, { readonly kind: 'found' }>, typed: string, data: AssistantData): string {
  const name = typed.trim().slice(0, MAX_ECHO);
  switch (match.kind) {
    case 'options':
      return `Não achei "${name}". Pode ser: ${match.cities.map(cityLabel).join(', ')}. Pergunte de novo com o nome e o estado.`;
    case 'state':
      return `${match.state.name} é um estado. Ficha do estado: ${data.site}${match.state.path}. Para uma cidade, escreva o nome dela.`;
    case 'outside':
      return 'O Luzômetro só tem dados do Ceará e de São Paulo.';
    case 'missing':
      return `Não achei "${name}". O Luzômetro só tem dados do Ceará e de São Paulo; confira o nome da cidade.`;
  }
}
