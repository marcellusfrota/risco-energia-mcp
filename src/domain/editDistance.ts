/**
 * Trocas, inclusões e retiradas de letra entre dois nomes, até `limit`; acima dele, `limit + 1`. Só
 * calcula a faixa que ainda pode ficar no limite: a busca compara centenas de nomes por pedido.
 */
export function editDistance(a: string, b: string, limit: number): number {
  const over = limit + 1;
  if (Math.abs(a.length - b.length) > limit) return over;
  let previous: number[] = [];
  for (let j = 0; j <= b.length; j++) previous.push(Math.min(j, over));
  let current = previous.slice();
  for (let i = 1; i <= a.length; i++) {
    const from = Math.max(1, i - limit);
    const to = Math.min(b.length, i + limit);
    // Fora da faixa, a distância já passou do limite.
    current[from - 1] = from === 1 ? Math.min(i, over) : over;
    let best = current[from - 1] ?? over;
    for (let j = from; j <= to; j++) {
      const change = (previous[j - 1] ?? over) + (a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1);
      const value = Math.min(change, (previous[j] ?? over) + 1, (current[j - 1] ?? over) + 1, over);
      current[j] = value;
      if (value < best) best = value;
    }
    if (to < b.length) current[to + 1] = over;
    if (best >= over) return over;
    [previous, current] = [current, previous];
  }
  return previous[b.length] ?? over;
}
