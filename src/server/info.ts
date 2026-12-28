import type { ServerInfo } from '../protocol/methods.ts';

export const SITE = 'https://luzometro.com.br';
export const HOMEPAGE = `${SITE}/mcp`;

/** A lâmpada da marca, com as cores do site. */
const BULB = 'M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2v.5h5V16c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z';
const ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#1e1b18" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
  `<path d="${BULB}" fill="#e9b44c"/><path d="M9.5 19h5M10.5 21.5h3"/></svg>`;

export const INFO: ServerInfo = {
  name: 'luzometro',
  title: 'Luzômetro',
  version: '1.0.0',
  websiteUrl: HOMEPAGE,
  icons: [{ src: `data:image/svg+xml,${encodeURIComponent(ICON)}`, mimeType: 'image/svg+xml', sizes: ['any'] }],
};

export const INSTRUCTIONS =
  'Luzômetro: estimativas independentes de falta de energia nas cidades do Ceará, do Distrito Federal, do Espírito Santo e de São Paulo, feitas com dados públicos da ANEEL. ' +
  'Ao responder, cite a fonte, a data e o link que vêm em cada consulta. ' +
  'A chance é uma estimativa para o circuito de um consumidor típico: não a apresente como aviso nem como previsão para um dia. ' +
  'Não há dados em tempo real: para quem está sem luz agora, use no_power_help. ' +
  'As regras da ANEEL são um resumo, não um parecer jurídico. ' +
  'Não peça endereço, CPF nem número da conta de luz: nenhuma consulta usa esses dados.';
