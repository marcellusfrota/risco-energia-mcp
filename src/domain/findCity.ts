import type { AssistantCity, AssistantData, AssistantState } from './assistantData.ts';
import { stateCode } from './brazilStates.ts';
import { editDistance } from './editDistance.ts';
import { slugify } from './format.ts';

export type CityMatch =
  | { readonly kind: 'found'; readonly city: AssistantCity }
  /** Nomes parecidos ou iguais em estados diferentes: quem pergunta escolhe. */
  | { readonly kind: 'options'; readonly cities: readonly AssistantCity[] }
  /** Escreveram o nome do estado, não de uma cidade. */
  | { readonly kind: 'state'; readonly state: AssistantState }
  /** Outro estado do Brasil. */
  | { readonly kind: 'outside' }
  | { readonly kind: 'missing' };

const MAX_TYPED = 80;
const MAX_OPTIONS = 5;
const MISSING: CityMatch = { kind: 'missing' };

const slugOf = (city: AssistantCity) => city.path.slice(city.path.lastIndexOf('/') + 1);

/** Separa "Campinas - SP", "Campinas (SP)", "Campinas, São Paulo" e "campinas sp" em nome e estado. */
function splitState(typed: string): { readonly slug: string; readonly state: string | null } {
  const cut = Math.max(...['(', ',', '/', '-', '–'].map((sign) => typed.lastIndexOf(sign)));
  if (cut > 0) {
    const state = stateCode(slugify(typed.slice(cut + 1)));
    if (state !== null) return { slug: slugify(typed.slice(0, cut)), state };
  }
  const slug = slugify(typed);
  const short = /^(.+)-(ce|sp)$/.exec(slug);
  return short === null ? { slug, state: null } : { slug: short[1] ?? '', state: short[2] ?? null };
}

/** Começo do nome primeiro, depois um trecho; sem nenhum, os nomes a até duas letras de distância. */
function similar(cities: readonly AssistantCity[], slug: string): readonly AssistantCity[] {
  if (slug.length < 3) return [];
  const starts = cities.filter((city) => slugOf(city).startsWith(slug));
  const contains = cities.filter((city) => slugOf(city).includes(slug, 1) && !starts.includes(city));
  if (starts.length + contains.length > 0) return [...starts, ...contains];
  const limit = slug.length < 6 ? 1 : 2;
  return cities
    .map((city) => ({ city, distance: editDistance(slug, slugOf(city), limit) }))
    .filter(({ distance }) => distance <= limit)
    .sort((a, b) => a.distance - b.distance)
    .map(({ city }) => city);
}

/** Acha a cidade pelo nome escrito; nome parecido vira opção, nunca uma escolha nossa. */
export function findCity(data: AssistantData, typed: string, state?: 'CE' | 'SP'): CityMatch {
  if (typed.length > MAX_TYPED) return MISSING;
  const { slug, state: written } = splitState(typed.trim());
  if (written !== null && !data.states.some((s) => s.code === written)) return { kind: 'outside' };
  const wanted = written ?? state?.toLowerCase() ?? null;

  const named = data.cities.filter((city) => slugOf(city) === slug);
  const exact = named.filter((city) => wanted === null || city.state === wanted);
  const [only] = exact;
  if (only !== undefined && exact.length === 1) return { kind: 'found', city: only };
  if (named.length > 0) return { kind: 'options', cities: named };

  const alone = stateCode(slug.replace(/^estado-d[eo]-/, ''));
  if (alone !== null) {
    const covered = data.states.find((s) => s.code === alone);
    return covered === undefined ? { kind: 'outside' } : { kind: 'state', state: covered };
  }
  const options = similar(wanted === null ? data.cities : data.cities.filter((city) => city.state === wanted), slug);
  return options.length === 0 ? MISSING : { kind: 'options', cities: options.slice(0, MAX_OPTIONS) };
}
