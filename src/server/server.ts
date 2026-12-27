import { SourceUnavailableError, type Sources } from '../application/ports.ts';
import { createMcpEndpoint, type McpEndpoint } from '../protocol/endpoint.ts';
import type { Tool } from '../protocol/tool.ts';
import { HOMEPAGE, INFO, INSTRUCTIONS, SITE } from './info.ts';
import { cityTool } from './tools/city.ts';
import { compareTool } from './tools/compare.ts';
import { outageTool } from './tools/outage.ts';
import { rightsTool } from './tools/rights.ts';

const UNAVAILABLE = 'Os dados do Luzômetro não responderam agora. Tente de novo em alguns minutos.';
/** O mínimo para quem está sem luz, quando nem os contatos carregam. */
const OUTAGE_FALLBACK =
  `${UNAVAILABLE}\nSe há fio partido ou caído, não chegue perto e ligue para os bombeiros (193). ` +
  `O nome da distribuidora está na conta de luz, e os canais dela estão em ${SITE}/sem-luz`;

/** Dados fora do ar viram uma frase em português; qualquer outra falha segue para o protocolo, que não mostra detalhe. */
function guarded(tool: Tool, message = UNAVAILABLE): Tool {
  return {
    ...tool,
    run: async (args) => {
      try {
        return await tool.run(args);
      } catch (error) {
        if (error instanceof SourceUnavailableError) return { text: message, isError: true };
        throw error;
      }
    },
  };
}

/** O servidor MCP do Luzômetro: quatro consultas, só de leitura. */
export function createLuzometroEndpoint(sources: Sources): McpEndpoint {
  return createMcpEndpoint({
    tools: [
      guarded(cityTool(sources)),
      guarded(compareTool(sources)),
      guarded(outageTool(sources), OUTAGE_FALLBACK),
      guarded(rightsTool(sources)),
    ],
    info: INFO,
    instructions: INSTRUCTIONS,
    homepage: HOMEPAGE,
  });
}
