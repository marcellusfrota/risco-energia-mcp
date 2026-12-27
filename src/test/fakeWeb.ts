import { vi } from 'vitest';
import type { JsonDeps } from '../infrastructure/cachedJson.ts';

export const HOUR = 3_600_000;
type Reply = Response | Error;

/** Rede e cache falsos, com o relógio na mão. `replies`: o que cada endereço devolve. */
export function fakeWeb(replies: Record<string, () => Reply>) {
  const stored = new Map<string, Response>();
  const pending: Promise<unknown>[] = [];
  let time = 1_000_000_000_000;
  const fetch = vi.fn<JsonDeps['fetch']>((url) => {
    const reply = replies[url]?.() ?? new Response('{}', { status: 500 });
    return reply instanceof Error ? Promise.reject(reply) : Promise.resolve(reply);
  });
  const deps: JsonDeps = {
    fetch,
    cache: {
      match: (url) => Promise.resolve(stored.get(url)?.clone()),
      put: (url, response) => { stored.set(url, response); return Promise.resolve(); },
    },
    now: () => time,
    waitUntil: (promise) => { pending.push(promise); },
  };
  return { deps, fetch, stored, settle: () => Promise.all(pending), advance: (ms: number) => { time += ms; } };
}
