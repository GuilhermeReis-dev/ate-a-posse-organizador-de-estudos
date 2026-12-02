// "Parei em": só um marcador de onde voltar. Não conta questão, não muda fase, sessão nem revisão.

import { describe, expect, it } from 'vitest';
import { carregarDadosDeTeste } from '../testes/dadosDeTeste';
import { montarParei, paginaParaContinuar, PareiEm, pareiDoRegistro, pareiNoCartao, textoParei, textoPareiCartao } from './pareiEm';
import { abrirProximaSessao, celulas, pendentes } from './revisao';

const d = carregarDadosDeTeste();
const anterior: PareiEm = { aulaId: '09', material: 'PDF leitura normal', pagina: '12', questao: '8', data: '2026-11-05' };

describe('montar o "Parei em" do fim do bloco', () => {
  it('o caso da foto', () => {
    expect(montarParei({ aulaId: '09', material: 'PDF leitura normal', pagina: '12', questao: '8' }, undefined, '2026-11-05')).toEqual(anterior);
  });

  it('em branco não muda nada: aula e material pré-preenchidos sozinhos não contam', () => {
    expect(montarParei({ aulaId: '09', material: 'PDF leitura normal', pagina: '', questao: '' }, anterior, '2026-11-06')).toBeNull();
    expect(montarParei({ aulaId: '09', material: '', pagina: ' ', questao: '' }, undefined, '2026-11-06')).toBeNull();
  });

  it('trocar a aula ou o material sem página também conta (ex.: vídeo)', () => {
    expect(montarParei({ aulaId: '09', material: 'Vídeo 3', pagina: '', questao: '' }, anterior, '2026-11-06'))
      .toEqual({ aulaId: '09', material: 'Vídeo 3', data: '2026-11-06' });
    expect(montarParei({ aulaId: '10', material: 'PDF leitura normal', pagina: '', questao: '' }, anterior, '2026-11-06')?.aulaId).toBe('10');
  });

  it('primeira vez: só o material digitado já conta; a aula pré-preenchida sozinha, não', () => {
    expect(montarParei({ aulaId: '09', material: 'Vídeo 3', pagina: '', questao: '' }, undefined, '2026-11-06'))
      .toEqual({ aulaId: '09', material: 'Vídeo 3', data: '2026-11-06' });
  });

  it('tira os espaços e não guarda campo vazio', () => {
    expect(montarParei({ aulaId: '', material: '  PDF  ', pagina: '3', questao: '' }, undefined, '2026-11-06'))
      .toEqual({ material: 'PDF', pagina: '3', data: '2026-11-06' });
  });
});

// a tela de leitura tinha página e questão duas vezes. Agora o Parei em sai
// dos campos de cima: a página final (ou a inicial, se só ela) e a questão do meio do PDF.
describe('Parei em tirado do registro da leitura', () => {
  const pdf = { aulaId: '19', material: 'pdf' as const, pagIni: '3', pagFim: '11', video: '', questao: '' };
  it('o caso da foto: Aula 19, páginas 3 a 11 → parou na página 11', () => {
    expect(pareiDoRegistro(pdf, '2026-11-12')).toEqual({ aulaId: '19', pagina: '11', data: '2026-11-12' });
  });
  it('só a página inicial: fica ela; com a questão do meio do PDF, ela também', () => {
    expect(pareiDoRegistro({ ...pdf, pagFim: '', questao: '7' }, '2026-11-12')).toEqual({ aulaId: '19', pagina: '3', questao: '7', data: '2026-11-12' });
  });
  it('videoaula: o "até onde assistiu" vira o material', () => {
    expect(pareiDoRegistro({ ...pdf, material: 'video', video: ' vídeo 3, 12 min ' }, '2026-11-12'))
      .toEqual({ aulaId: '19', material: 'vídeo 3, 12 min', data: '2026-11-12' });
  });
  it('nada preenchido: não muda o Parei em que já existe', () => {
    expect(pareiDoRegistro({ ...pdf, pagIni: '', pagFim: '' }, '2026-11-12')).toBeNull();
    expect(pareiDoRegistro({ ...pdf, material: 'video', video: '  ' }, '2026-11-12')).toBeNull();
  });
});

describe('página inicial que já vem preenchida', () => {
  it('a do Parei em, se for a mesma aula', () => {
    expect(paginaParaContinuar(anterior, '09', 5)).toBe('12');
  });
  it('outra aula ou sem página no Parei em: a que o app anotou', () => {
    expect(paginaParaContinuar(anterior, '10', 5)).toBe('5');
    expect(paginaParaContinuar({ aulaId: '09', material: 'Vídeo 3', data: '2026-11-06' }, '09', undefined)).toBe('');
  });
});

describe('texto da linha', () => {
  it('igual ao combinado', () => {
    expect(textoParei(anterior, 'Aula 09')).toBe('Aula 09 · PDF leitura normal · pág. 12 · questão 8');
  });
  it('só o que foi preenchido', () => {
    expect(textoParei({ aulaId: '09', pagina: '12', data: '2026-11-05' }, 'Aula 09')).toBe('Aula 09 · pág. 12');
    expect(textoParei({ questao: '8', data: '2026-11-05' })).toBe('questão 8');
  });
});

describe('linha curta dentro do cartão da aula', () => {
  it('só página e questão; a aula e o material saem quando a aula é a do cartão', () => {
    expect(textoPareiCartao(anterior, '09')).toBe('Página 12 · Questão 8');
    expect(textoPareiCartao({ aulaId: '02', material: 'Leitura Inicial', pagina: '3', data: '2026-11-05' }, '02')).toBe('Página 3');
  });
  it('aula diferente da do cartão: a aula aparece antes', () => {
    expect(textoPareiCartao(anterior, '10', 'Aula 09')).toBe('Aula 09 · Página 12 · Questão 8');
  });
  it('sem página nem questão: mostra o material (ex.: vídeo)', () => {
    expect(textoPareiCartao({ aulaId: '09', material: 'Vídeo 3', data: '2026-11-06' }, '09')).toBe('Vídeo 3');
  });
});

// o Parei em da Aula 11 aparecia no cartão da Revisão Grupo B da Aula 12 + 13.
// Ele só aparece no cartão da aula em que foi salvo.
describe('Parei em só no cartão da aula em que foi salvo', () => {
  const daAula11: PareiEm = { aulaId: '11', material: 'Leitura no Claude', data: '2026-11-10' };
  it('cartão da mesma aula: aparece', () => {
    expect(pareiNoCartao(daAula11, '11')).toBe(true);
  });
  it('cartão de outra aula (Aula 12 + 13): não aparece', () => {
    expect(pareiNoCartao(daAula11, '12+13')).toBe(false);
  });
  it('cartão sem aula (guerrilha, sessão "—"): não aparece', () => {
    expect(pareiNoCartao(daAula11, undefined)).toBe(false);
  });
  it('Parei em antigo, sem aula guardada: continua aparecendo', () => {
    expect(pareiNoCartao({ pagina: '3', data: '2026-11-05' }, '12')).toBe(true);
  });
  it('sem Parei em: nada', () => {
    expect(pareiNoCartao(undefined, '11')).toBe(false);
  });
});

describe('não mexe nas revisões (dados de teste)', () => {
  const m = d.materias.find((x) => x.id === 'portugues')!;
  const comParei = { ...m, pareiEm: anterior };
  it('células, pendências e sessão ficam iguais com o marcador', () => {
    expect(celulas(comParei, d.registros)).toEqual(celulas(m, d.registros));
    expect(pendentes(comParei, d.registros)).toEqual(pendentes(m, d.registros));
    expect(comParei.sessaoAtual).toBe(m.sessaoAtual);
  });
  it('abrir a próxima sessão não apaga o marcador', () => {
    expect(abrirProximaSessao(comParei).pareiEm).toEqual(anterior);
  });
});
