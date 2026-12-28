/**
 * As regiões administrativas do Distrito Federal, como no endereço. Os dados da ANEEL tratam o Distrito
 * Federal como uma cidade só, Brasília; quem mora em Taguatinga pergunta por Taguatinga. Nome com barra
 * entra inteiro e pelas duas partes. Fonte: https://segov.df.gov.br/category/administracoes-regionais (28/12/2026).
 */
const REGIONS: ReadonlySet<string> = new Set([
  'plano-piloto', 'gama', 'taguatinga', 'brazlandia', 'sobradinho', 'planaltina', 'paranoa', 'nucleo-bandeirante',
  'ceilandia', 'guara', 'cruzeiro', 'samambaia', 'santa-maria', 'sao-sebastiao', 'recanto-das-emas', 'lago-sul',
  'riacho-fundo', 'riacho-fundo-i', 'lago-norte', 'candangolandia', 'aguas-claras', 'riacho-fundo-ii', 'sudoeste',
  'octogonal', 'varjao', 'park-way', 'scia', 'estrutural', 'sobradinho-ii', 'jardim-botanico', 'itapoa', 'sia',
  'vicente-pires', 'fercal', 'sol-nascente', 'por-do-sol', 'arniqueira', 'arapoanga', 'agua-quente',
  'sudoeste-octogonal', 'scia-estrutural', 'sol-nascente-por-do-sol',
  // Como muita gente escreve.
  'riacho-fundo-1', 'riacho-fundo-2', 'sobradinho-2',
]);

export const DF = 'df';

export function isDfRegion(slug: string): boolean {
  return REGIONS.has(slug);
}
