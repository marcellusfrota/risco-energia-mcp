import { describe, expect, it } from 'vitest';
import { realData as data } from '../../test/realData.ts';
import { RIGHT_TOPIC_IDS } from '../assistantData.ts';
import { rightsAnswer } from './rights.ts';

describe('direitos e regras', () => {
  it.each(RIGHT_TOPIC_IDS)('%s: texto, fonte, data, ressalva e link', (id) => {
    const answer = rightsAnswer(id, data);
    const topic = data.rights.topics.find((t) => t.id === id);
    for (const paragraph of topic?.text ?? ['?']) expect(answer).toContain(paragraph);
    expect(answer).toMatch(/Fontes?: .*https:\/\//);
    expect(answer).toContain('Conferido em 27/12/2026.');
    expect(answer).toContain(data.rights.disclaimer);
    expect(answer).toContain('https://luzometro.com.br/direitos');
    expect(answer).toContain(data.notice);
  });

  it('outro assunto: diz que não cobre e aponta a página da ANEEL', () => {
    const answer = rightsAnswer('outro', data);
    expect(answer).toContain(data.rights.other);
    expect(answer).toContain(data.rights.otherSource.url);
  });
});
