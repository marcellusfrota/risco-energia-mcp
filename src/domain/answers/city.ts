import type { MetaDto, MunicipalityDto, StateDto } from '../api.ts';
import type { AssistantCity, AssistantData } from '../assistantData.ts';
import { capitalize, formatChance, formatList, formatNumber, formatShare, monthName } from '../format.ts';
import { cautions } from './caution.ts';
import { cityLabel, dataSource, dataUntil, dfRegionHint, durationRule, ESTIMATE, periodOf, RANK_ORDER, stateNote, stateUrl } from './common.ts';

/** O que se sabe de uma cidade com ficha. */
export interface CityReport {
  readonly city: AssistantCity;
  readonly sheet: MunicipalityDto;
  readonly state: StateDto;
  readonly meta: MetaDto;
}

/** Cidade sem ficha própria: dela, só a data dos dados do estado. */
export interface CityWithoutSheet {
  readonly city: AssistantCity;
  readonly meta: MetaDto;
}

export type CityResult = CityReport | CityWithoutSheet;

export const hasSheet = (result: CityResult): result is CityReport => 'sheet' in result;

const TOP_MONTHS = 3;

function monthsLine({ sheet, meta }: CityReport): string[] {
  const top = sheet.monthShares
    .map((share, month) => ({ share, month }))
    .filter(({ share }) => share > 0)
    .sort((a, b) => b.share - a.share)
    .slice(0, TOP_MONTHS)
    .map(({ share, month }) => `${monthName(month)} (${formatShare(share)})`);
  return top.length === 0 ? [] : [`Meses com mais horas sem energia (média de ${meta.monthProfile.label}): ${formatList(top)}`];
}

/** Da maior para a menor; "outras causas" sempre no fim, como no site. */
function causesLine({ sheet, meta }: CityReport): string[] {
  const causes = meta.causes
    .map(({ key, name }, i) => ({ name: name.charAt(0).toLowerCase() + name.slice(1), other: key === 'Outras', share: sheet.causeShares[i] ?? 0 }))
    .filter(({ share }) => share > 0)
    .sort((a, b) => Number(a.other) - Number(b.other) || b.share - a.share)
    .map(({ name, share }) => `${name} (${formatShare(share)})`);
  return causes.length === 0 ? [] : [`Causas das horas sem energia: ${formatList(causes)}`];
}

function distributorsLine({ sheet }: CityReport): string[] {
  const names = sheet.distributors.map((d) => d.name);
  if (names.length === 0) return [];
  return [`${names.length === 1 ? 'Distribuidora' : 'Distribuidoras'}: ${formatList(names)}`];
}

export function cityAnswer(report: CityReport, data: AssistantData): string {
  const { city, sheet, state, meta } = report;
  const note = stateNote(city.state, data);
  const rule = durationRule(meta);
  const inState = (value: number | null) => (note === null ? ` (no estado: ${formatNumber(value)})` : '');
  const position = `Posição: ${sheet.position}ª de ${meta.coverage.municipalities} cidades com ficha no estado, ${RANK_ORDER}`;
  return [
    cityLabel(city),
    ...dfRegionHint(city, data),
    ...(note === null ? [] : [note]),
    `Período: ${periodOf(meta)}`,
    `Horas sem energia por consumidor, em média: ${formatNumber(sheet.hours)}${inState(state.hours)}`,
    `Interrupções por consumidor, em média: ${formatNumber(sheet.interruptions)}${inState(state.interruptions)}`,
    ...(rule === null ? [] : [`${capitalize(rule)}.`]),
    ...(sheet.hours === null || note !== null ? [] : [position]),
    ...monthsLine(report),
    ...causesLine(report),
    `Chance de ${meta.forecast.weekLabel}: ${formatChance(sheet.chances.week)}`,
    `Chance em ${meta.forecast.monthLabel}: ${formatChance(sheet.chances.month)}`,
    `O que é a chance: ${data.chanceNote}${sheet.circuitCount > 1 ? ` ${data.cityWideNote}` : ''}`,
    ...cautions(meta.distributors, sheet.distributors),
    ...distributorsLine(report),
    '',
    ESTIMATE,
    dataSource(meta),
    `Ficha completa: ${data.site}${city.path}`,
    meta.notice,
  ].join('\n');
}

/** Motivo de não haver ficha; se o arquivo do site ainda diz que há, só avisa que ela não está nos dados de agora. */
export function withoutSheetReason(city: AssistantCity): string {
  return city.withoutSheet ?? 'Os dados atuais não têm uma ficha dela.';
}

export function withoutSheetAnswer({ city, meta }: CityWithoutSheet, data: AssistantData): string {
  return [
    `${cityLabel(city)} não tem ficha própria no Luzômetro. ${withoutSheetReason(city)}`,
    ...dfRegionHint(city, data),
    dataUntil(meta),
    `Ficha do estado: ${stateUrl(city.state, data)}`,
    `Página da cidade: ${data.site}${city.path}`,
    data.notice,
  ].join('\n');
}
