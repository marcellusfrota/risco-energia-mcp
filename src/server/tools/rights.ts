import type { Sources } from '../../application/ports.ts';
import { rightsAnswer } from '../../domain/answers/rights.ts';
import { RIGHT_TOPIC_IDS, type RightTopicId } from '../../domain/assistantData.ts';
import type { Tool } from '../../protocol/tool.ts';

const TOPICS = [...RIGHT_TOPIC_IDS, 'outro'] as const;
const isTopic = (value: unknown): value is RightTopicId | 'outro' => (TOPICS as readonly unknown[]).includes(value);

export function rightsTool(sources: Sources): Tool {
  return {
    name: 'consumer_rights',
    title: 'Direitos e regras da ANEEL',
    description:
      'O que as regras da ANEEL dizem sobre falta de luz: aparelho queimado, desconto na conta por falta longa ou acima do limite, ' +
      'aviso durante a falta, desligamento programado, corte por falta de pagamento, religação e como reclamar. ' +
      'Resumo com fonte e data, não é parecer jurídico. Use "outro" para conta alta, medidor, cobrança ou troca de titular.',
    inputSchema: {
      type: 'object',
      properties: { topic: { type: 'string', enum: TOPICS, description: 'Assunto da dúvida.' } },
      required: ['topic'],
    },
    run: async ({ topic }) => {
      if (!isTopic(topic)) return { text: `Escolha um destes assuntos: ${TOPICS.join(', ')}.`, isError: true };
      return { text: rightsAnswer(topic, await sources.assistantData()) };
    },
  };
}
