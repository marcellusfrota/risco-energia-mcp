import type { AssistantCity, AssistantData } from '../assistantData.ts';
import { formatChance, formatNumber } from '../format.ts';
import { cautions } from './caution.ts';
import { type CityReport, withoutSheetReason } from './city.ts';
import { cityLabel, dataSource, ESTIMATE, periodOf } from './common.ts';

/** Uma cidade da comparação: com ficha, ou só o nome, quando ela não tem. */
export type CompareItem = CityReport | { readonly city: AssistantCity };

const hasSheet = (item: CompareItem): item is CityReport => 'sheet' in item;

function block(item: CompareItem, data: AssistantData): string {
  if (!hasSheet(item)) return `${cityLabel(item.city)}\n- Sem ficha própria. ${withoutSheetReason(item.city)}`;
  const { city, sheet, meta } = item;
  return [
    cityLabel(city),
    `- Período: ${periodOf(meta)}`,
    `- Horas sem energia por consumidor, em média: ${formatNumber(sheet.hours)}`,
    `- Interrupções por consumidor, em média: ${formatNumber(sheet.interruptions)}`,
    ...(sheet.hours === null ? [] : [`- Posição no estado: ${sheet.position}ª de ${meta.coverage.municipalities} (a 1ª ficou mais horas sem energia)`]),
    `- Chance de ${meta.forecast.weekLabel}: ${formatChance(sheet.chances.week)}`,
    `- Chance em ${meta.forecast.monthLabel}: ${formatChance(sheet.chances.month)}`,
    ...cautions(meta.distributors, sheet.distributors).map((text) => `- ${text}`),
    `- Ficha completa: ${data.site}${city.path}`,
  ].join('\n');
}

export function compareAnswer(items: readonly CompareItem[], data: AssistantData): string {
  const reports = items.filter(hasSheet);
  const periods = new Set(reports.map(({ meta }) => periodOf(meta)));
  const sources = [...new Set(reports.map(({ meta }) => dataSource(meta)))];
  return [
    ...items.map((item) => `${block(item, data)}\n`),
    ...(periods.size > 1
      ? ['Os períodos são diferentes: não compare os totais de horas e de interrupções direto.']
      : []),
    ...(reports.length === 0 ? [] : [`O que é a chance: ${data.chanceNote}`, ESTIMATE]),
    ...sources,
    data.notice,
  ].join('\n');
}
