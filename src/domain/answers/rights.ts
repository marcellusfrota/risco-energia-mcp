import type { AssistantData, RightTopicId } from '../assistantData.ts';
import { formatDate } from '../format.ts';
import { sourceLine } from './common.ts';

export function rightsAnswer(id: RightTopicId | 'outro', data: AssistantData): string {
  const { rights, site, notice } = data;
  const page = `Página: ${site}${rights.path}`;
  const topic = rights.topics.find((item) => item.id === id);
  if (topic === undefined) return [rights.other, sourceLine([rights.otherSource]), page, notice].join('\n');
  return [
    topic.title,
    ...topic.text,
    '',
    `${sourceLine(topic.sources)}. Conferido em ${formatDate(topic.checkedOn)}.`,
    rights.disclaimer,
    page,
    notice,
  ].join('\n');
}
