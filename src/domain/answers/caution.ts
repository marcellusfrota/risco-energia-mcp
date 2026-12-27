import type { DistributorDto } from '../api.ts';
import { formatList } from '../format.ts';

const WORDS = {
  both: ['Leia as chances da semana e do mês', 'elas ficaram'],
  week: ['Leia a chance da semana', 'ela ficou'],
  month: ['Leia a chance do mês', 'ela ficou'],
} as const;

/**
 * A cautela que o site mostra nas telas de chance (D-053): uma frase por grupo de distribuidoras da
 * cidade com nota no teste final. Vazio quando nenhuma tem.
 */
export function cautions(distributors: readonly DistributorDto[], cityDistributors: readonly { readonly code: string }[]): string[] {
  const own = distributors.filter((d) => cityDistributors.some(({ code }) => code === d.code));
  const kindOf = ({ notes }: DistributorDto) => {
    if (notes.week.length > 0) return notes.month.length > 0 ? 'both' : 'week';
    return notes.month.length > 0 ? 'month' : null;
  };
  return (['both', 'week', 'month'] as const).flatMap((kind) => {
    const names = own.filter((d) => kindOf(d) === kind).map((d) => d.name);
    if (names.length === 0) return [];
    const [start, verb] = WORDS[kind];
    return [`${start} com mais cautela: no teste final, nos circuitos da ${formatList(names)}, ${verb} fora de um dos limites de qualidade que usamos.`];
  });
}
