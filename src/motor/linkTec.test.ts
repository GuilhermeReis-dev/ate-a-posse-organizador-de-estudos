// Link da extensão: nenhum número entra sem passar por aqui, e dados ruins viram aviso.

import { describe, expect, it } from 'vitest';
import { carregarDadosDeTeste } from '../testes/dadosDeTeste';
import { aulasDoCaderno, aulasDoCadernoNotes, faltaRegistrar, grupoParaNotes, grupoPendenteDiferente, grupoSugerido, lerLinkTec } from './linkTec';
import { abrirProximaSessao } from './revisao';
import { RegistroQuestoes } from './tipos';

const d = carregarDadosDeTeste();
const link = (extra = '') => `#registrar?v=1&caderno=123456789&sessao=c123456789-1700000000000&feitas=19&acertos=8${extra}`;

describe('ler o link', () => {
  it('endereço comum não é link de registro', () => {
    expect(lerLinkTec('')).toBeNull();
    expect(lerLinkTec('#outra')).toBeNull();
  });

  it('link certo', () => {
    expect(lerLinkTec(`${link()}&inicio=1&fim=2&nome=Caderno%20Teste`)).toEqual({
      ok: true,
      dados: { origem: 'tec', caderno: '123456789', sessao: 'c123456789-1700000000000', feitas: 19, acertos: 8, inicio: 1, fim: 2, nome: 'Caderno Teste' },
    });
  });

  it.each([
    ['versão desconhecida', '#registrar?v=2&caderno=1&sessao=c1-1&feitas=1&acertos=1'],
    ['caderno com letras', '#registrar?v=1&caderno=abc&sessao=cabc-1&feitas=1&acertos=1'],
    ['sessão de outro caderno', '#registrar?v=1&caderno=1&sessao=c2-1&feitas=1&acertos=1'],
    ['acertos maior que feitas', '#registrar?v=1&caderno=1&sessao=c1-1&feitas=1&acertos=2'],
    ['número negativo', '#registrar?v=1&caderno=1&sessao=c1-1&feitas=-1&acertos=0'],
    ['número quebrado', '#registrar?v=1&caderno=1&sessao=c1-1&feitas=1.5&acertos=0'],
    ['sem números', '#registrar?v=1&caderno=1&sessao=c1-1'],
    ['número absurdo', '#registrar?v=1&caderno=1&sessao=c1-1&feitas=999999&acertos=0'],
  ])('%s vira aviso, não número', (_nome, hash) => {
    expect(lerLinkTec(hash)?.ok).toBe(false);
  });

  it('link no formato gerado pela extensão', () => {
    const r = lerLinkTec('#registrar?v=1&caderno=2&sessao=c2-1767261600000&feitas=22&acertos=15&inicio=1767261600000&fim=1767267000000&nome=Aula%2002%20I%20e%20II%20-%20Assunto%20de%20teste');
    expect(r).toEqual({ ok: true, dados: { origem: 'tec', caderno: '2', sessao: 'c2-1767261600000', feitas: 22, acertos: 15, inicio: 1767261600000, fim: 1767267000000, nome: 'Aula 02 I e II - Assunto de teste' } });
  });

  it('mais acertos que feitas: avisa e manda conferir, sem corrigir', () => {
    const r = lerLinkTec('#registrar?v=1&caderno=1&sessao=c1-1&feitas=3&acertos=5');
    expect(r?.ok === false && r.erro).toContain('5');
  });

  it('nome comprido é cortado', () => {
    const r = lerLinkTec(`${link()}&nome=${'x'.repeat(200)}`);
    expect(r?.ok && r.dados.nome?.length).toBe(80);
  });
});

describe('link do Notes', () => {
  const n = (extra: string) => `#registrar?v=2&origem=notes&caderno=cadernoDeTeste0001&sessao=r_abc-1&grupo=A&${extra}`;

  it('link certo: código separado do TEC, com grupo', () => {
    expect(lerLinkTec(n('feitas=15&acertos=9&erros=6&total=15&semMarca=2&nome=Aula%2010&pasta=Hist%C3%B3ria'))).toEqual({
      ok: true,
      dados: { origem: 'notes', caderno: 'cadernoDeTeste0001', sessao: 'notes-r_abc-1', feitas: 15, acertos: 9, grupo: 'A', total: 15, semMarca: 2, nome: 'Aula 10', pasta: 'História' },
    });
  });

  it.each([
    ['acertos + erros diferente de feitas', n('feitas=15&acertos=9&erros=5')],
    ['sem erros', n('feitas=15&acertos=9')],
    ['grupo inexistente', '#registrar?v=2&origem=notes&caderno=a&sessao=b&grupo=E&feitas=1&acertos=1&erros=0'],
    ['sem grupo', '#registrar?v=2&origem=notes&caderno=a&sessao=b&feitas=1&acertos=1&erros=0'],
    ['caderno com caractere estranho', '#registrar?v=2&origem=notes&caderno=a/b&sessao=b&grupo=A&feitas=1&acertos=1&erros=0'],
    ['origem desconhecida', '#registrar?v=2&origem=outro&caderno=a&sessao=b&grupo=A&feitas=1&acertos=1&erros=0'],
    ['versão desconhecida', '#registrar?v=3&origem=notes&caderno=a&sessao=b&grupo=A&feitas=1&acertos=1&erros=0'],
  ])('%s vira aviso, não número', (_nome, hash) => {
    expect(lerLinkTec(hash)?.ok).toBe(false);
  });

  it('acha a aula só pelo caderno que ele ligou, não pelo título', () => {
    const m = d.materias.find((x) => x.id === 'historia')!;
    const ligada = { ...m, aulas: m.aulas.map((a) => (a.id === '10' ? { ...a, notas: { cadernoId: 'cad1' } } : a)) };
    expect(aulasDoCadernoNotes([ligada], 'cad1')).toEqual([{ materiaId: 'historia', aulaId: '10' }]);
    expect(aulasDoCadernoNotes([ligada], 'outro')).toEqual([]);
  });
});

describe('achar a aula pelo caderno', () => {
  // Aulas dos dados de teste; os links são de exemplo (os dados não trazem links).
  const url = (id: string) => `https://www.tecconcursos.com.br/questoes/cadernos/${id}`;
  const comLinks = (mid: string, links: Record<string, { url: string; outros?: { url: string }[] }>) => {
    const m = d.materias.find((x) => x.id === mid)!;
    return { ...m, aulas: m.aulas.map((a) => (links[a.id] ? { ...a, caderno: { existe: true, ...links[a.id] } } : a)) };
  };
  const materias = [
    comLinks('historia', { 10: { url: url('123456789') } }),
    comLinks('constitucional', { '02': { url: url('200000001') }, '03': { url: url('200000001') } }),
    comLinks('raciocinio', { '00+01': { url: url('200000002'), outros: [{ url: url('200000003') }] } }),
  ];

  it('um caderno, uma aula', () => {
    expect(aulasDoCaderno(materias, '123456789')).toEqual([{ materiaId: 'historia', aulaId: '10' }]);
  });
  it('o mesmo caderno em duas aulas: devolve as duas, sem chutar', () => {
    expect(aulasDoCaderno(materias, '200000001')).toEqual([
      { materiaId: 'constitucional', aulaId: '02' }, { materiaId: 'constitucional', aulaId: '03' },
    ]);
  });
  it('caderno que está em "outros" também acha', () => {
    expect(aulasDoCaderno(materias, '200000003')).toEqual([{ materiaId: 'raciocinio', aulaId: '00+01' }]);
  });
  it('caderno desconhecido, ou só parecido, não acha', () => {
    expect(aulasDoCaderno(materias, '999')).toEqual([]);
    expect(aulasDoCaderno(materias, '12345678')).toEqual([]);
  });
});

describe('não registrar em dobro', () => {
  const reg = (id: string, feitas: number, acertos: number, tecSessao?: string): RegistroQuestoes =>
    ({ id, materiaId: 'x', aulaId: 'y', grupo: 'B', feitas, acertos, data: '2026-11-04', tecSessao });

  it('sessão nova: tudo falta', () => {
    expect(faltaRegistrar('s', 19, 8, [], [])).toEqual({ feitas: 19, acertos: 8, jaFeitas: 0 });
  });
  it('sessão que cresceu: sugere só a diferença', () => {
    expect(faltaRegistrar('s', 25, 12, [reg('a', 19, 8, 's')], [])).toEqual({ feitas: 6, acertos: 4, jaFeitas: 19 });
  });
  it('a mesma sessão de novo: não falta nada', () => {
    expect(faltaRegistrar('s', 19, 8, [reg('a', 19, 8, 's')], [])).toEqual({ feitas: 0, acertos: 0, jaFeitas: 19 });
  });
  it('conta o que foi para a guerrilha; registro de outra sessão ou manual não conta', () => {
    const g = { id: 'g', temaId: 't', data: '2026-11-04', feitas: 5, acertos: 5, tecSessao: 's' };
    expect(faltaRegistrar('s', 10, 8, [reg('a', 3, 3, 'outra'), reg('b', 3, 3)], [g])).toEqual({ feitas: 5, acertos: 3, jaFeitas: 5 });
  });
  it('envio com menos do que já foi registrado: mantém o maior, não tira nada', () => {
    expect(faltaRegistrar('s', 12, 5, [reg('a', 15, 9, 's')], [])).toEqual({ feitas: 0, acertos: 0, jaFeitas: 15 });
  });
  it('acertos nunca passam de feitas', () => {
    expect(faltaRegistrar('s', 10, 9, [reg('a', 8, 2, 's')], [])).toEqual({ feitas: 2, acertos: 2, jaFeitas: 8 });
  });
});

describe('grupo sugerido', () => {
  const adm = d.materias.find((m) => m.id === 'administrativo')!;
  it('Administrativo Aula 09: B está pendente', () => {
    expect(grupoSugerido(adm, '09', d.registros)).toBe('B');
  });
  it('aula sem pendência vencida: não chuta', () => {
    expect(grupoSugerido(adm, '19', d.registros)).toBeNull();
  });
});

describe('grupo do Notes diferente do pendente', () => {
  // Caso: o Notes mandou C da Aula 03 de Administrativo, mas o pendente era o D; foi salvo no C.
  const adm = d.materias.find((m) => m.id === 'administrativo')!;
  it('Administrativo Aula 09: o Notes manda C, mas o pendente é o B → avisa o B', () => {
    expect(grupoPendenteDiferente(adm, '09', 'C', d.registros)).toBe('B');
  });
  it('o Notes manda o mesmo grupo que está pendente: sem aviso', () => {
    expect(grupoPendenteDiferente(adm, '09', 'B', d.registros)).toBeNull();
  });
  it('aula sem pendência: sem aviso (não chuta)', () => {
    expect(grupoPendenteDiferente(adm, '19', 'C', d.registros)).toBeNull();
  });
});

describe('grupo que já vem marcado na tela do Notes', () => {
  const adm = d.materias.find((m) => m.id === 'administrativo')!;
  it('Aula 03: o Notes manda C (já feito) e o D está pendente → já vem o D', () => {
    const na11 = abrirProximaSessao(adm);
    expect(grupoParaNotes(na11, '03', 'C', d.registros)).toBe('D');
  });
  it('o Notes manda A, que já está feito, e o B está pendente → já vem o B', () => {
    expect(grupoParaNotes(adm, '09', 'A', d.registros)).toBe('B');
  });
  it('o Notes manda um grupo que ainda nem venceu (C da 09) e o B está pendente → já vem o B', () => {
    expect(grupoParaNotes(adm, '09', 'C', d.registros)).toBe('B');
  });
  it('o Notes manda o grupo pendente → fica o do Notes', () => {
    expect(grupoParaNotes(adm, '09', 'B', d.registros)).toBe('B');
  });
  it('aula sem nada pendente → fica o do Notes (não chuta)', () => {
    expect(grupoParaNotes(adm, '19', 'C', d.registros)).toBe('C');
  });
});
