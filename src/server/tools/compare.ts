import type { Sources } from '../../application/ports.ts';
import { stateNotes } from '../../domain/answers/common.ts';
import { compareAnswer } from '../../domain/answers/compare.ts';
import { unmatchedAnswer } from '../../domain/answers/unmatched.ts';
import type { AssistantCity } from '../../domain/assistantData.ts';
import { findCity } from '../../domain/findCity.ts';
import type { Tool, ToolResult } from '../../protocol/tool.ts';
import { isCityName } from './input.ts';
import { reportLoader } from './report.ts';

const MIN = 2;
const MAX = 4;
const LIST_NEEDED: ToolResult = {
  text: 'Informe de duas a quatro cidades, uma por item: "Nome" ou "Nome (UF)".', isError: true,
};

const isCityList = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.length >= MIN && value.length <= MAX && value.every(isCityName);

export function compareTool(sources: Sources): Tool {
  return {
    name: 'compare_cities',
    title: 'Comparar cidades',
    description:
      'Compara a falta de energia em duas a quatro cidades do Ceará, do Distrito Federal, do Espírito Santo e de São Paulo, com o período de cada uma. ' +
      'As cidades de estados diferentes podem ter períodos diferentes; a resposta avisa quando isso acontece.',
    inputSchema: {
      type: 'object',
      properties: {
        cities: {
          type: 'array', minItems: MIN, maxItems: MAX, items: { type: 'string', minLength: 1, maxLength: 80 },
          description: 'Uma cidade por item: "Nome" ou "Nome (UF)".',
        },
      },
      required: ['cities'],
    },
    run: async ({ cities }) => {
      if (!isCityList(cities)) return LIST_NEEDED;
      const data = await sources.assistantData();
      const found = new Map<string, AssistantCity>();
      const problems: string[] = [];
      for (const typed of cities) {
        const match = findCity(data, typed);
        if (match.kind === 'found') found.set(match.city.code, match.city);
        else problems.push(unmatchedAnswer(match, typed, data));
      }
      if (found.size < MIN) {
        const why = stateNotes([...found.values()], data);
        return { text: [...problems, ...why, 'Para comparar, informe pelo menos duas cidades diferentes.', data.notice].join('\n'), isError: true };
      }
      const items = await Promise.all([...found.values()].map(reportLoader(sources)));
      return { text: [compareAnswer(items, data), ...problems].join('\n') };
    },
  };
}
