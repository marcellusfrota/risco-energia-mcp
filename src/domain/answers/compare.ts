import type { AssistantData } from '../assistantData.ts';
import { formatChance, formatNumber } from '../format.ts';
import { cautions } from './caution.ts';
import { type CityResult, hasSheet, withoutSheetReason } from './city.ts';
import { cityLabel, dataSource, dataUntil, ESTIMATE, periodOf, RANK_ORDER } from './common.ts';

/** Uma linha por estado; com dois, cada uma diz de qual é, porque as datas podem ser diferentes. */
function sourceLines(items: readonly CityResult[]): string[] {
  const metas = new Map(items.map(({ city, meta }) => [city.state, meta]));
  const line = items.some(hasSheet) ? dataSource : dataUntil;
  return [...metas].map(([state, meta]) => line(meta, metas.size > 1 ? state : undefined));
}

function block(item: CityResult, data: AssistantData): string {
  if (!hasSheet(item)) return `${cityLabel(item.city)}\n- Sem ficha própria. ${withoutSheetReason(item.city)}`;
  const { city, sheet, meta } = item;
  return [
    cityLabel(city),
    `- Período: ${periodOf(meta)}`,
    `- Horas sem energia por consumidor, em média: ${formatNumber(sheet.hours)}`,
    `- Interrupções por consumidor, em média: ${formatNumber(sheet.interruptions)}`,
    ...(sheet.hours === null ? [] : [`- Posição no estado: ${sheet.position}ª de ${meta.coverage.municipalities}, ${RANK_ORDER}`]),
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
    ...(reports.length === 0 ? [] : [`O que é a chance: ${data.chanceNote}`, ESTIMATE]),
    ...sourceLines(items),
    data.notice,
  ].join('\n');
}
