import type { Sources } from '../../application/ports.ts';
import { cityAnswer, hasSheet, withoutSheetAnswer } from '../../domain/answers/city.ts';
import { unmatchedAnswer } from '../../domain/answers/unmatched.ts';
import type { Tool } from '../../protocol/tool.ts';
import { CITY_NEEDED, CITY_SCHEMA, isCityName, searchCity } from './input.ts';
import { reportLoader } from './report.ts';

export function cityTool(sources: Sources): Tool {
  return {
    name: 'city_outages',
    title: 'Falta de energia numa cidade',
    description:
      'Quanto, quando e por que falta energia numa cidade do Ceará, do Distrito Federal, do Espírito Santo ou de São Paulo: horas e interrupções por consumidor, ' +
      'posição no estado, meses, causas e a chance estimada para a próxima semana e o próximo mês. ' +
      'Não prevê se vai faltar luz amanhã nem diz se há falta de luz agora.',
    inputSchema: CITY_SCHEMA,
    run: async ({ city, state }) => {
      if (!isCityName(city)) return CITY_NEEDED;
      const data = await sources.assistantData();
      const match = searchCity(data, city, state);
      if (match.kind !== 'found') return { text: [unmatchedAnswer(match, city, data), data.notice].join('\n') };
      const result = await reportLoader(sources)(match.city);
      return { text: hasSheet(result) ? cityAnswer(result, data) : withoutSheetAnswer(result, data) };
    },
  };
}
