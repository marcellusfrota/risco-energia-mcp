import type { Sources } from '../../application/ports.ts';
import { outageAnswer, unmatchedOutageAnswer } from '../../domain/answers/outage.ts';
import type { Tool } from '../../protocol/tool.ts';
import { CITY_NEEDED, CITY_SCHEMA, isCityName, searchCity } from './input.ts';

export function outageTool(sources: Sources): Tool {
  return {
    name: 'no_power_help',
    title: 'Estou sem luz: como avisar',
    description:
      'Para quem está sem luz agora no Ceará, no Distrito Federal, no Espírito Santo ou em São Paulo: a distribuidora da cidade, os canais oficiais dela ' +
      '(WhatsApp, telefone, site) e o que fazer depois de avisar. ' +
      'Não registra a falta, não conhece a situação da rede e não sabe quando a luz volta.',
    inputSchema: CITY_SCHEMA,
    run: async ({ city, state }) => {
      if (!isCityName(city)) return CITY_NEEDED;
      const data = await sources.assistantData();
      const match = searchCity(data, city, state);
      return { text: match.kind === 'found' ? outageAnswer(match.city, data) : unmatchedOutageAnswer(match, city, data) };
    },
  };
}
