import { SourceUnavailableError, type Sources } from '../application/ports.ts';
import { api } from './apiSample.ts';
import { realData } from './realData.ts';

const down = () => Promise.reject(new SourceUnavailableError('fora'));

function known<T>(value: T | undefined): Promise<T> {
  return value === undefined ? down() : Promise.resolve(value);
}

/** Fontes com os dados reais da amostra; cidade fora dela responde como sem ficha. */
export function fakeSources(overrides: Partial<Sources> = {}): Sources {
  return {
    assistantData: () => Promise.resolve(realData),
    municipality: (code) => Promise.resolve(api.municipalities[code] ?? null),
    state: (uf) => known(api.states[uf]),
    meta: (uf) => known(api.metas[uf]),
    ...overrides,
  };
}

/** A API fora do ar; o arquivo do site continua na cópia guardada. */
export const apiDown: Partial<Sources> = { municipality: down, state: down, meta: down };
/** Nada responde. */
export const allDown: Partial<Sources> = { ...apiDown, assistantData: down };
