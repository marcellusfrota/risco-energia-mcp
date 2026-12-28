import { describe, expect, it } from 'vitest';
import { cityNamed } from '../../test/apiSample.ts';
import { realData as data, twoStates } from '../../test/realData.ts';
import { outageAnswer } from './outage.ts';

describe('estou sem luz', () => {
  it('uma distribuidora: segurança antes dos telefones, canais, passos, data e fonte', () => {
    const answer = outageAnswer(cityNamed('Fortaleza'), data);
    expect(answer.indexOf('Fio partido ou caído?')).toBeLessThan(answer.indexOf('0800'));
    expect(answer).toContain('- WhatsApp: (21) 99601-9608 (https://wa.me/5521996019608)');
    // O telefone já está escrito: o endereço de discagem ao lado só repetiria o número.
    expect(answer).not.toMatch(/\((tel|sms):/);
    expect(answer).toContain('No aplicativo da Enel CE');
    expect(answer).toContain('1. Guarde o número do protocolo');
    expect(answer).toContain('Contatos conferidos em 27/12/2026.');
    expect(answer).toContain('https://luzometro.com.br/sem-luz/enel-ce');
    expect(answer).toContain(data.outage.notice);
    expect(answer).not.toContain('Veja na conta de luz qual é a sua');
  });

  it('Brasília: o guia da Neoenergia Brasília', () => {
    const answer = outageAnswer(cityNamed('Brasília'), data);
    expect(answer).toContain('Avise a Neoenergia Brasília:');
    expect(answer).toContain('- Telefone: 116');
  });

  it('Guará é cidade de São Paulo e região do Distrito Federal: a resposta avisa antes dos telefones', () => {
    const answer = outageAnswer(cityNamed('Guará'), data);
    const hint = 'Guará também é uma região do Distrito Federal. Se for essa, pergunte por Brasília (DF).';
    expect(answer).toContain(hint);
    expect(answer.indexOf(hint)).toBeLessThan(answer.indexOf('0800'));
    expect(outageAnswer(cityNamed('Guará'), twoStates)).not.toContain('Distrito Federal');
    expect(outageAnswer(cityNamed('Fortaleza'), data)).not.toContain('Distrito Federal');
    expect(outageAnswer(cityNamed('Brasília'), data)).not.toContain('também é uma região');
  });

  it('duas distribuidoras: os dois guias, e a pessoa olha a conta', () => {
    const answer = outageAnswer(cityNamed('Praia Grande'), data);
    expect(answer).toContain('Duas distribuidoras atendem Praia Grande. Veja na conta de luz qual é a sua.');
    expect(answer).toContain('Avise a CPFL Piratininga');
    expect(answer).toContain('Avise a Neoenergia Elektro');
  });

  it('sem distribuidora na base: as do estado, com o telefone, a data da conferência e a página das fontes de cada uma', () => {
    const answer = outageAnswer(cityNamed('Holambra'), data);
    expect(answer).toContain('Não temos a distribuidora de Holambra na nossa base.');
    expect(answer.match(/^- .+: telefone 0800.*, conferido em \d{2}\/12\/2026\. Outros canais e fontes: https:.+$/gm)).toHaveLength(7);
    expect(answer).toMatch(/^- EDP SP: .*conferido em 28\/12\/2026\./m);
    expect(answer).not.toContain('Enel CE');
  });
});
