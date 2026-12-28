import type { AssistantCity, AssistantData, OutageGuide } from '../assistantData.ts';
import { formatDate } from '../format.ts';
import type { CityMatch } from '../findCity.ts';
import { cityLabel, dfRegionHint, sourceLine } from './common.ts';
import { unmatchedAnswer } from './unmatched.ts';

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
  return `- ${guide.name}: telefone ${phone}, conferido em ${formatDate(guide.checkedOn)}. Outros canais e fontes: ${data.site}${guide.path}`;
}

const stateLines = (state: string, data: AssistantData) =>
  data.outage.guides.filter((guide) => guide.state === state).map((guide) => shortLine(guide, data));

/** Como avisar a falta: a distribuidora da cidade, as duas que a dividem ou, sem nenhuma na base, as do estado. */
export function outageAnswer(city: AssistantCity, data: AssistantData): string {
  const guides = data.outage.guides.filter((guide) => city.distributors.includes(guide.code));
  const start = [`Sem luz em ${cityLabel(city)}`, ...dfRegionHint(city, data), data.outage.safety, data.outage.haveBill];
  if (guides.length === 0) {
    return [
      ...start,
      `Não temos a distribuidora de ${city.name} na nossa base. Veja o nome na conta de luz e escolha na lista:`,
      ...stateLines(city.state, data),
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

/** Cidade não achada: a segurança vem do mesmo jeito; só com o estado, vão as distribuidoras dele. */
export function unmatchedOutageAnswer(match: Exclude<CityMatch, { readonly kind: 'found' }>, typed: string, data: AssistantData): string {
  const { safety, path, notice } = data.outage;
  const help = match.kind === 'state'
    ? [`Distribuidoras (${match.state.name}). O nome da sua está na conta de luz:`, ...stateLines(match.state.code, data)]
    : [unmatchedAnswer(match, typed, data), `O nome da distribuidora está na conta de luz. Canais das que conhecemos: ${data.site}${path}`];
  return [safety, ...help, notice].join('\n');
}
