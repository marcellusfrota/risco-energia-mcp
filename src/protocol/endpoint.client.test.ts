import { describe, expect, it } from 'vitest';
import { connectClient, testEndpoint } from '../test/protocolFixtures.ts';

describe.each(['legacy', 'modern'] as const)('protocolo pelo cliente oficial (%s)', (mode) => {
  it('apresenta o servidor e lista as ferramentas', async () => {
    const client = await connectClient(testEndpoint(), mode);
    expect(client.getServerVersion()).toMatchObject({ name: 'luzometro', title: 'Luzômetro' });
    expect(client.getInstructions()).toBe('Instruções de teste.');
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name)).toEqual(['echo', 'broken']);
    expect(tools[0]).toMatchObject({
      title: 'Eco',
      annotations: { title: 'Eco', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      inputSchema: { type: 'object', required: ['text'] },
    });
  });

  it('chama uma ferramenta', async () => {
    const client = await connectClient(testEndpoint(), mode);
    const result = await client.callTool({ name: 'echo', arguments: { text: 'São Luís' } });
    expect(result.content).toEqual([{ type: 'text', text: 'eco: São Luís' }]);
    expect(result.isError ?? false).toBe(false);
  });

  it('falha inesperada vira aviso em português, sem o detalhe interno', async () => {
    const client = await connectClient(testEndpoint(), mode);
    const result = await client.callTool({ name: 'broken', arguments: { text: 'x' } });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toContain('Tente de novo em alguns minutos');
    expect(JSON.stringify(result)).not.toContain('segredo');
  });

  it('recusa ferramenta desconhecida', async () => {
    const client = await connectClient(testEndpoint(), mode);
    await expect(client.callTool({ name: 'nada', arguments: {} })).rejects.toThrow(/Unknown tool/);
  });
});
