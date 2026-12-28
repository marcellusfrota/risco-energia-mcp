/** Números, datas e nomes em pt-BR, com as regras do site. Sem `Intl`: criar um formatador custa mais que o pedido todo. */

const UNKNOWN = 'sem dado';

const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
] as const;

/** Uma casa decimal: 6.87 → "6,9"; nulo → "sem dado". */
export function formatNumber(x: number | null): string {
  if (x === null) return UNKNOWN;
  // Pelo texto do número, e não multiplicando: 6.85 * 10 dá 68,4999… e o site mostra 6,9.
  const tenths = Math.round(Number(`${x}e1`));
  const whole = String(Math.trunc(tenths / 10)).replace(/\B(?=(\d{3})+$)/g, '.');
  return `${whole},${Math.abs(tenths % 10)}`;
}

export function formatPercent(x: number): string {
  return `${Math.round(x * 100)}%`;
}

/** Parcela (0 a 1): abaixo de 1%, com uma casa, para não sumir como "0%". */
export function formatShare(x: number): string {
  if (x <= 0 || x >= 0.01) return formatPercent(x);
  const text = formatNumber(x * 100);
  return text === '0,0' ? 'menos de 0,1%' : `${text}%`;
}

/** Chance em percentual inteiro, sem chegar a 0% nem a 100%: é estimativa, nunca certeza. */
export function formatChance(x: number | null): string {
  if (x === null) return UNKNOWN;
  const rounded = Math.round(x * 100);
  if (rounded >= 100) return 'mais de 99%';
  return rounded <= 0 ? 'menos de 1%' : `${rounded}%`;
}

/** Dia em ISO (`AAAA-MM-DD`) como dd/mm/aaaa. */
export function formatDate(iso: string): string {
  const [year = '', month = '', day = ''] = iso.slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
}

/** Nome do mês pela posição na lista da API (0 = janeiro). */
export function monthName(index: number): string {
  return MONTHS[index] ?? '';
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "a, b e c". */
export function formatList(items: readonly string[]): string {
  if (items.length < 2) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} e ${items.at(-1) ?? ''}`;
}

/** Sem acento, minúsculo, com hífens: o mesmo do endereço das páginas do site. */
export function slugify(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
