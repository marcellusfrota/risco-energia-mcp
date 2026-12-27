import { createMcpEndpoint } from './protocol/endpoint.ts';

const endpoint = createMcpEndpoint({
  tools: [],
  info: { name: 'luzometro', title: 'Luzômetro', version: '0.1.0', websiteUrl: 'https://luzometro.com.br/mcp', icons: [] },
  instructions: '',
  homepage: 'https://luzometro.com.br/mcp',
});

export default { fetch: endpoint } satisfies ExportedHandler;
