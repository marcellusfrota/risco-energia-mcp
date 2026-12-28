# Luzômetro · consulta por assistentes (MCP)

Servidor MCP do [Luzômetro](https://luzometro.com.br): deixa assistentes de IA, como o Claude, consultarem os números de falta de energia das cidades do Ceará, do Distrito Federal, do Espírito Santo e de São Paulo, os canais oficiais para avisar a falta de luz e as regras da ANEEL ligadas a ela.

- Só leitura, sem login. Não pede nem guarda dados pessoais, e não registra as perguntas.
- Os números vêm da API do Luzômetro ([risco-energia-api](https://github.com/marcellusfrota/risco-energia-api)); os textos, do site ([risco-energia-front](https://github.com/marcellusfrota/risco-energia-front)).

**É um projeto independente de pesquisa, não um serviço operacional nem um sistema de alertas, e não tem relação com as distribuidoras nem com a ANEEL.** Os números são estimativas, não avisos oficiais.

## Consultas

| Nome | O que responde |
|---|---|
| `city_outages` | horas e interrupções numa cidade, posição no estado, meses, causas e a chance estimada para a semana e o mês |
| `compare_cities` | os mesmos números em duas a quatro cidades |
| `no_power_help` | a distribuidora da cidade e os canais oficiais para avisar a falta de luz |
| `consumer_rights` | regras da ANEEL: aparelho queimado, falta longa, corte, religação e outras |

Como conectar um assistente: <https://luzometro.com.br/mcp>.

## Como funciona

Um Worker do Cloudflare, sem banco de dados e sem pacotes em produção. Lê a API pública e o arquivo `dados/assistentes.json` do site, e guarda uma cópia: até 1 hora ela basta; se a origem falhar, vale por até 7 dias.

```
src/
├── domain/          # contrato com o site, busca da cidade e textos das respostas
├── application/     # de onde vêm os dados (interface)
├── infrastructure/  # leitura da API e do site, com cópia guardada
├── protocol/        # o protocolo MCP: versão 2026-07-28 e as anteriores
├── server/          # as quatro consultas
└── index.ts         # entrada do Worker
```

O protocolo é uma camada própria e pequena porque o pacote oficial passava do tempo de CPU do plano gratuito no primeiro pedido. Os testes usam o cliente oficial.

## Desenvolvimento

Precisa do Node 22.

```
npm install
npm run dev        # http://localhost:8787
npm test
npm run lint
npm run typecheck
npm run medir      # tempo do primeiro pedido e da comparação (só no Windows)
```

## Licença

Veja [LICENSE](LICENSE).
