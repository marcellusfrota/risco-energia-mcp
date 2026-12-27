export type JsonObject = Readonly<Record<string, unknown>>;

export interface ToolResult {
  readonly text: string;
  /** Verdadeiro quando a consulta não pôde ser respondida (o assistente lê o texto e tenta de outro jeito). */
  readonly isError?: boolean;
}

/** Uma consulta oferecida ao assistente. Todas são só de leitura. */
export interface Tool {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  /** JSON Schema da entrada, como vai na lista; quem confere os valores é `run`. */
  readonly inputSchema: JsonObject;
  readonly run: (args: JsonObject) => Promise<ToolResult>;
}

export function describeTool({ name, title, description, inputSchema }: Tool): JsonObject {
  return {
    name,
    title,
    description,
    inputSchema,
    annotations: { title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  };
}
