import type { AssistantCity, AssistantData, AssistantState } from './assistantData.ts';
import { stateCode } from './brazilStates.ts';
import { DF, isDfRegion } from './dfRegions.ts';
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

const slugs = new WeakMap<AssistantData, readonly string[]>();

/** O nome de cada cidade como no endereço, na ordem de `cities`. Uma vez por arquivo lido: refazer a cada busca custa mais que ela. */
function citySlugs(data: AssistantData): readonly string[] {
  const known = slugs.get(data);
  if (known !== undefined) return known;
  const list = data.cities.map(({ path }) => path.slice(path.lastIndexOf('/') + 1));
  slugs.set(data, list);
  return list;
}

/** As cidades com exatamente esse nome (podem estar em estados diferentes). */
function citiesNamed(data: AssistantData, slug: string): readonly AssistantCity[] {
  const list = citySlugs(data);
  const found: AssistantCity[] = [];
  for (let i = list.indexOf(slug); i >= 0; i = list.indexOf(slug, i + 1)) {
    const city = data.cities[i];
    if (city !== undefined) found.push(city);
  }
  return found;
}

const covers = (data: AssistantData, code: string) => data.states.some((state) => state.code === code);

/** A cidade que responde pelo estado, quando ele só tem uma (o Distrito Federal); nula nos outros. */
function soleCityOf(data: AssistantData, code: string): AssistantCity | null {
  const state = data.states.find((s) => s.code === code);
  return state?.note == null ? null : data.cities.find((city) => city.state === code) ?? null;
}

/** Separa "Campinas - SP", "Campinas (SP)", "Campinas, São Paulo" e "campinas sp" em nome e estado. */
function splitState(data: AssistantData, typed: string): { readonly slug: string; readonly state: string | null } {
  const cut = Math.max(...['(', ',', '/', '-', '–'].map((sign) => typed.lastIndexOf(sign)));
  if (cut > 0) {
    const state = stateCode(slugify(typed.slice(cut + 1)));
    if (state !== null) return { slug: slugify(typed.slice(0, cut)), state };
  }
  const slug = slugify(typed);
  const [, name = '', code = ''] = /^(.+)-([a-z]{2})$/.exec(slug) ?? [];
  return covers(data, code) ? { slug: name, state: code } : { slug, state: null };
}

/** Filtro barato antes da conta de distância: a mesma inicial, ou o que vem depois dela, se o erro está nela. */
function looksLike(name: string, typed: string): boolean {
  return name.startsWith(typed.slice(0, 1)) || name.startsWith(typed.slice(1, 3), 1) || name.startsWith(typed.slice(0, 2), 1);
}

/** Começo do nome primeiro, depois um trecho; sem nenhum, os nomes a até duas letras de distância. */
function similar(data: AssistantData, slug: string, state: string | null): readonly AssistantCity[] {
  if (slug.length < 3) return [];
  const names = citySlugs(data);
  const starts: AssistantCity[] = [];
  const contains: AssistantCity[] = [];
  const near: { readonly city: AssistantCity; readonly distance: number }[] = [];
  const limit = slug.length < 6 ? 1 : 2;
  data.cities.forEach((city, i) => {
    const name = names[i] ?? '';
    if (state !== null && city.state !== state) return;
    if (name.startsWith(slug)) starts.push(city);
    else if (name.includes(slug)) contains.push(city);
    else if (looksLike(name, slug)) {
      const distance = editDistance(slug, name, limit);
      if (distance <= limit) near.push({ city, distance });
    }
  });
  if (starts.length + contains.length > 0) return [...starts, ...contains];
  return near.sort((a, b) => a.distance - b.distance).map(({ city }) => city);
}

/** Nome que não é de cidade: as parecidas. No Distrito Federal, ou com o nome de uma região dele, também Brasília. */
function optionsFor(data: AssistantData, slug: string, wanted: string | null): CityMatch {
  const sole = wanted === null && isDfRegion(slug) ? DF : wanted;
  const city = sole === null ? null : soleCityOf(data, sole);
  const near = similar(data, slug, wanted).filter((other) => other !== city);
  const options = [...(city === null ? [] : [city]), ...near].slice(0, MAX_OPTIONS);
  return options.length === 0 ? MISSING : { kind: 'options', cities: options };
}

/** Acha a cidade pelo nome escrito; nome parecido vira opção, nunca uma escolha nossa. `state`: a sigla, em minúsculas. */
export function findCity(data: AssistantData, typed: string, state: string | null = null): CityMatch {
  if (typed.length > MAX_TYPED) return MISSING;
  const { slug, state: written } = splitState(data, typed.trim());
  const wanted = written ?? state;
  if (wanted !== null && !covers(data, wanted)) return { kind: 'outside' };

  const named = citiesNamed(data, slug);
  const exact = named.filter((city) => wanted === null || city.state === wanted);
  const [only] = exact;
  if (only !== undefined && exact.length === 1) return { kind: 'found', city: only };
  const region = wanted === DF && isDfRegion(slug) ? soleCityOf(data, DF) : null;
  if (region !== null) return { kind: 'found', city: region };
  if (named.length > 0) return { kind: 'options', cities: named };

  const alone = stateCode(slug.replace(/^estado-d[eo]-/, ''));
  if (alone !== null) {
    const covered = data.states.find((s) => s.code === alone);
    if (covered === undefined) return { kind: 'outside' };
    const sole = soleCityOf(data, alone);
    return sole === null ? { kind: 'state', state: covered } : { kind: 'found', city: sole };
  }
  return optionsFor(data, slug, wanted);
}
