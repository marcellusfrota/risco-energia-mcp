import type { AssistantData } from '../assistantData.ts';
import { formatChance, formatList, formatNumber } from '../format.ts';
import { cautions } from './caution.ts';
import { type CityReport, type CityResult, hasSheet, withoutSheetReason } from './city.ts';
import { cityLabel, dataSource, dataUntil, durationRule, ESTIMATE, periodOf, RANK_ORDER, stateNote } from './common.ts';

/** Uma linha por estado; com dois, cada uma diz de qual é, porque as datas podem ser diferentes. */
function sourceLines(items: readonly CityResult[]): string[] {
  const metas = new Map(items.map(({ city, meta }) => [city.state, meta]));
  const line = items.some(hasSheet) ? dataSource : dataUntil;
  return [...metas].map(([state, meta]) => line(meta, metas.size > 1 ? state : undefined));
}

/** Em quais cidades as interrupções curtas ficam de fora, quando a regra não é a mesma em todas. */
function ruleLines(reports: readonly CityReport[]): string[] {
  const names = (list: readonly CityReport[]) => formatList(list.map(({ city }) => cityLabel(city)));
  const cut = reports.filter(({ meta }) => durationRule(meta) !== null);
  const whole = reports.filter(({ meta }) => durationRule(meta) === null);
  const [first] = cut;
  if (first === undefined || whole.length === 0) return [];
  return [`As regras são diferentes: em ${names(cut)} ${durationRule(first.meta) ?? ''}; em ${names(whole)}, entram todas.`];
}

function block(item: CityResult, data: AssistantData): string {
  if (!hasSheet(item)) return `${cityLabel(item.city)}\n- Sem ficha própria. ${withoutSheetReason(item.city)}`;
  const { city, sheet, meta } = item;
  const note = stateNote(city.state, data);
  return [
    cityLabel(city),
    ...(note === null ? [] : [`- ${note}`]),
    `- Período: ${periodOf(meta)}`,
    `- Horas sem energia por consumidor, em média: ${formatNumber(sheet.hours)}`,
    `- Interrupções por consumidor, em média: ${formatNumber(sheet.interruptions)}`,
    ...(sheet.hours === null || note !== null ? [] : [`- Posição no estado: ${sheet.position}ª de ${meta.coverage.municipalities}, ${RANK_ORDER}`]),
    `- Chance de ${meta.forecast.weekLabel}: ${formatChance(sheet.chances.week)}`,
    `- Chance em ${meta.forecast.monthLabel}: ${formatChance(sheet.chances.month)}`,
    ...(sheet.circuitCount > 1 ? [`- ${data.cityWideNote}`] : []),
    ...cautions(meta.distributors, sheet.distributors).map((text) => `- ${text}`),
    `- Ficha completa: ${data.site}${city.path}`,
  ].join('\n');
}

export function compareAnswer(items: readonly CityResult[], data: AssistantData): string {
  const reports = items.filter(hasSheet);
  const periods = new Set(reports.map(({ meta }) => periodOf(meta)));
  return [
    ...items.map((item) => `${block(item, data)}\n`),
    ...(periods.size > 1
      ? ['Os períodos são diferentes: não compare os totais de horas e de interrupções direto.']
      : []),
    ...ruleLines(reports),
    ...(reports.length === 0 ? [] : [`O que é a chance: ${data.chanceNote}`, ESTIMATE]),
    ...sourceLines(items),
    data.notice,
  ].join('\n');
}
