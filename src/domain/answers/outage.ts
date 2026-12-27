import type { AssistantCity, AssistantData, OutageGuide } from '../assistantData.ts';
import { formatDate } from '../format.ts';
import { cityLabel, sourceLine } from './common.ts';

type Channel = OutageGuide['channels'][number];

function channelLine({ label, value, href, note }: Channel): string {
  const link = href.startsWith('https:') ? ` (${href})` : '';
  return `- ${label}: ${value}${link}${note === null ? '' : `. ${note}`}`;
}

function guideBlock(guide: OutageGuide, data: AssistantData): string {
  return [
    `Avise a ${guide.name}:`,
    ...guide.channels.map(channelLine),
    ...(guide.app === null ? [] : [guide.app]),
    'Depois de avisar:',
    ...guide.steps.map((step, i) => `${i + 1}. ${step}`),
    `Contatos conferidos em ${formatDate(guide.checkedOn)}. ${sourceLine(guide.sources)}`,
    `Página: ${data.site}${guide.path}`,
  ].join('\n');
}

function shortLine(guide: OutageGuide, data: AssistantData): string {
  const phone = guide.channels.find(({ href }) => href.startsWith('tel:'))?.value ?? '';
  return `- ${guide.name}: telefone ${phone}, outros canais em ${data.site}${guide.path}`;
}

/** Como avisar a falta: a distribuidora da cidade, as duas que a dividem ou, sem nenhuma na base, as do estado. */
export function outageAnswer(city: AssistantCity, data: AssistantData): string {
  const guides = data.outage.guides.filter((guide) => city.distributors.includes(guide.code));
  const start = [`Sem luz em ${cityLabel(city)}`, data.outage.safety, data.outage.haveBill];
  if (guides.length === 0) {
    return [
      ...start,
      `Não temos a distribuidora de ${city.name} na nossa base. Veja o nome na conta de luz e escolha na lista:`,
      ...data.outage.guides.filter((guide) => guide.state === city.state).map((guide) => shortLine(guide, data)),
      data.outage.notice,
    ].join('\n');
  }
  const count = guides.length === 2 ? 'Duas' : String(guides.length);
  return [
    ...start,
    ...(guides.length === 1 ? [] : [`${count} distribuidoras atendem ${city.name}. Veja na conta de luz qual é a sua.`]),
    ...guides.map((guide) => `\n${guideBlock(guide, data)}`),
    '',
    data.outage.notice,
  ].join('\n');
}
