/** Estados do Brasil, sigla → nome como no endereço: para reconhecer um lugar fora da cobertura. */
const STATES: Readonly<Record<string, string>> = {
  ac: 'acre', al: 'alagoas', am: 'amazonas', ap: 'amapa', ba: 'bahia', ce: 'ceara', df: 'distrito-federal',
  es: 'espirito-santo', go: 'goias', ma: 'maranhao', mg: 'minas-gerais', ms: 'mato-grosso-do-sul', mt: 'mato-grosso',
  pa: 'para', pb: 'paraiba', pe: 'pernambuco', pi: 'piaui', pr: 'parana', rj: 'rio-de-janeiro', rn: 'rio-grande-do-norte',
  ro: 'rondonia', rr: 'roraima', rs: 'rio-grande-do-sul', sc: 'santa-catarina', se: 'sergipe', sp: 'sao-paulo', to: 'tocantins',
};

/** Sigla do estado escrito por nome ou por sigla (já sem acento); nulo se não for um estado. */
export function stateCode(slug: string): string | null {
  if (slug in STATES) return slug;
  return Object.entries(STATES).find(([, name]) => name === slug)?.[0] ?? null;
}
