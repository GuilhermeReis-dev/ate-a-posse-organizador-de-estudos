// Testes da revisão de 4 grupos com os dados de teste.
// Se algum destes testes quebrar, a conta está errada: não "conserte" o teste, conserte o motor.

import { describe, expect, it } from 'vitest';
import { carregarDadosDeTeste } from '../testes/dadosDeTeste';
import {
  abrirProximaSessao,
  celulas,
  emLeitura,
  leituraDaProxima,
  pendentes,
  pendentesParaHoje,
  proximaCelula,
  proximaJaComecou,
  proximaSessao,
  proximosPassos,
  reordenarFuturo,
  tabela,
  teoriaFinalizada,
} from './revisao';
import { Grupo, ItemFila, Materia, RegistroQuestoes } from './tipos';

const dados = carregarDadosDeTeste();
const materia = (id: string) => dados.materias.find((m) => m.id === id)!;
const curto = (m: Materia, it: ItemFila | undefined) => {
  if (!it) return '';
  if (it.tipo === 'fantasma') return '—';
  return m.aulas.find((a) => a.id === it.aulaId)!.rotulo.replace(/^Aula /, '');
};

/** Tabela de teste: "A | B | C | D" por linha (vazio = célula não existe naquela sessão). */
function tabelaTexto(m: Materia, regs: RegistroQuestoes[] = []): string[] {
  return tabela(m, regs).map((l) =>
    (['A', 'B', 'C', 'D'] as Grupo[])
      .map((g) => curto(m, l.celulas[g]?.item))
      .join(' | ')
      .replace(/( \| )+$/, ''),
  );
}

const pend = (m: Materia) => pendentes(m, dados.registros).map((c) => `${c.grupo} ${curto(m, c.item)}`);

describe('tabela de baixo igual à importada', () => {
  it('História (fila fora de ordem + linha "—"), igual à tabela de baixo dos dados de teste', () => {
    expect(tabelaTexto(materia('historia'))).toEqual([
      '00',
      '01 | 00',
      '02 | 01',
      '03 | 02',
      '04 | 03 | 00',
      '05 | 04 | 01',
      '— | 05 | 02',
      '07 | — | 03',
      '08 | 07 | 04 | 00',
      '06 | 08 | 05 | 01',
      '09 | 06 | — | 02',
      '10 | 09 | 07 | 03',
      '12 | 10 | 08 | 04',
      '13 | 12 | 06 | 05',
      '11 | 13 | 09 | —',
      ' | 11 | 10 | 07',
      ' |  | 12 | 08',
      ' |  | 13 | 06',
      ' |  | 11 | 09',
      ' |  |  | 10',
      ' |  |  | 12',
      ' |  |  | 13',
      ' |  |  | 11',
    ]);
  });

  it('exemplo da regra: 10ª e 11ª sessões da História', () => {
    const m = materia('historia');
    const t = tabela(m, []);
    const s10 = t[9].celulas;
    expect([s10.A, s10.B, s10.C, s10.D].map((c) => curto(m, c?.item))).toEqual(['06', '08', '05', '01']);
    const s11 = t[10].celulas;
    expect([s11.A, s11.B, s11.C, s11.D].map((c) => curto(m, c?.item))).toEqual(['09', '06', '—', '02']);
    expect(s11.C?.status).toBe('nao_se_aplica');
  });

  it('Raciocínio Lógico (aula 08 sem questões, 05 estudada por último)', () => {
    expect(tabelaTexto(materia('raciocinio'))).toEqual([
      '00 + 01',
      '02 | 00 + 01',
      '03 | 02',
      '04 | 03',
      '06 | 04 | 00 + 01',
      '07 | 06 | 02',
      '08 | 07 | 03',
      '05 | 08 | 04',
      ' | 05 | 06 | 00 + 01',
      ' |  | 07 | 02',
      ' |  | 08 | 03',
      ' |  | 05 | 04',
      ' |  |  | 06',
      ' |  |  | 07',
      ' |  |  | 08',
      ' |  |  | 05',
    ]);
  });

  it('Geografia (numerações repetidas base/extra), igual à tabela de baixo dos dados de teste (extra-00 na 10ª)', () => {
    expect(tabelaTexto(materia('geografia'))).toEqual([
      '00',
      '01 (I e II) | 00',
      '02 (I e II) | 01 (I e II)',
      '04 | 02 (I e II)',
      '03 + 14 | 04 | 00',
      '05 | 03 + 14 | 01 (I e II)',
      '13 | 05 | 02 (I e II)',
      '06 | 13 | 04',
      '16 | 06 | 03 + 14 | 00',
      '00 | 16 | 05 | 01 (I e II)',
      '03 | 00 | 13 | 02 (I e II)',
      '01 | 03 | 06 | 04',
      '02 | 01 | 16 | 03 + 14',
      '12 | 02 | 00 | 05',
      '23 | 12 | 03 | 13',
      '07 | 23 | 01 | 06',
      '09 | 07 | 02 | 16',
      '10 | 09 | 12 | 00',
      '28 | 10 | 23 | 03',
      '27 | 28 | 07 | 01',
      '29 | 27 | 09 | 02',
      '17 | 29 | 10 | 12',
      '06 | 17 | 28 | 23',
      '04 | 06 | 27 | 07',
      '07 | 04 | 29 | 09',
      '15 | 07 | 17 | 10',
      '01 | 15 | 06 | 28',
      '02 | 01 | 04 | 27',
      '03 | 02 | 07 | 29',
      '08 | 03 | 15 | 17',
      '20 | 08 | 01 | 06',
      '11 | 20 | 02 | 04',
      '19 | 11 | 03 | 07',
      '21 | 19 | 08 | 15',
      '22 | 21 | 20 | 01',
      '24 | 22 | 11 | 02',
      '25 | 24 | 19 | 03',
      '26 | 25 | 21 | 08',
      '30 | 26 | 22 | 20',
      '31 | 30 | 24 | 11',
      '05 | 31 | 25 | 19',
      ' | 05 | 26 | 21',
      ' |  | 30 | 22',
      ' |  | 31 | 24',
      ' |  | 05 | 25',
      ' |  |  | 26',
      ' |  |  | 30',
      ' |  |  | 31',
      ' |  |  | 05',
    ]);
  });

  it('D. Administrativo (fila fora de ordem no fim)', () => {
    const t = tabelaTexto(materia('administrativo'));
    expect(t.slice(9, 20)).toEqual([
      '14 | 09 | 06 | 02',
      '18 | 14 | 07 | 03',
      '19 | 18 | 08 | 04',
      '15 | 19 | 09 | 05',
      '16 | 15 | 14 | 06',
      '17 | 16 | 18 | 07',
      '13 | 17 | 19 | 08',
      '11 | 13 | 15 | 09',
      '12 | 11 | 16 | 14',
      '10 | 12 | 17 | 18',
      ' | 10 | 13 | 19',
    ]);
  });
});

describe('sessão atual e pendências (dados de teste)', () => {
  it('sessão atual de cada matéria', () => {
    const atual = Object.fromEntries(dados.materias.map((m) => [m.id, m.sessaoAtual]));
    expect(atual).toEqual({
      historia: 12, // aula 10 (A feito)
      portugues: 8, // aula 07 (onde parei, fase questões)
      raciocinio: 16, // C e D da aula 05 marcados verdes (última sessão da cauda)
      matematica: 3, // aula 04
      constitucional: 12, // aula 11 (onde parei)
      administrativo: 10, // aula 14 (onde parei, fase questões)
      geografia: 12, // aula extra-01 (onde parei, fase questões); a extra-00 entrou na 10ª sessão
      penal: 0, // matérias novas: catálogo pronto, ainda fora do ciclo
      biologia: 0,
      etica: 0,
      ti: 0,
    });
  });

  it('Raciocínio Lógico foi direto para a guerrilha: o Hoje não mostra pendências de 4 grupos', () => {
    const m = materia('raciocinio');
    expect(m.modo).toBe('guerrilha');
    expect(pendentesParaHoje(m, dados.registros)).toEqual([]);
    expect(pendentesParaHoje(materia('portugues'), dados.registros).length).toBe(2);
  });

  it('incidência do base de questões, inclusive aulas juntas', () => {
    const aula = (mid: string, id: string) => materia(mid).aulas.find((a) => a.id === id)!;
    expect(aula('portugues', '07').incidencia).toBe(6.14);
    // História: a 10 tem o % só dela, sem o do conjunto.
    expect(aula('historia', '10')).toMatchObject({ incidencia: 2.37 });
    expect(aula('historia', '10')).not.toHaveProperty('incidenciaConjunto');
    // Geografia: a extra-03 tem o % só dela, sem o do conjunto.
    expect(aula('geografia', 'extra-03')).toMatchObject({ incidencia: 6.14 });
    expect(aula('geografia', 'extra-03')).not.toHaveProperty('incidenciaConjunto');
    // Administrativo: a 15 tem o % só dela, sem o do conjunto.
    expect(aula('administrativo', '15')).toMatchObject({ incidencia: 1.9 });
    expect(aula('administrativo', '15')).not.toHaveProperty('incidenciaConjunto');
    // sem dado (incidência null): as aulas "só PDF" do Português, e as sem assunto no base de questões das outras matérias.
    const sem = dados.materias.flatMap((m) => m.aulas.filter((a) => a.incidencia === null).map((a) => `${m.id} ${a.id}`));
    expect(sem.sort()).toEqual(['administrativo 10', 'administrativo 11', 'administrativo 12', 'administrativo 13', 'administrativo 17',
      'constitucional 00', 'constitucional 07', 'etica 04', 'geografia base-01', 'geografia base-22', 'geografia base-25', 'geografia base-26',
      'geografia base-27', 'geografia base-30', 'geografia extra-05', 'matematica 01', 'matematica 06', 'matematica 09', 'matematica 11', 'matematica 12',
      'portugues 00', 'portugues 11']);
  });

  it('Português: falta A da 07 e B da 06 (o exemplo da conversa)', () => {
    expect(pend(materia('portugues'))).toEqual(['A 07', 'B 06']);
  });

  it('Português: aula 00 (Nivelamento) nunca pede questões', () => {
    const m = materia('portugues');
    const da00 = celulas(m, dados.registros).filter((c) => c.posicao === 1);
    expect(da00.every((c) => c.status === 'nao_se_aplica')).toBe(true);
  });

  it('História: falta C da 07 e D da 03', () => {
    expect(pend(materia('historia'))).toEqual(['C 07', 'D 03']);
  });

  it('História: D da 02 foi pulado (0 e 0)', () => {
    const m = materia('historia');
    const d02 = celulas(m, dados.registros).find((c) => c.posicao === 3 && c.grupo === 'D')!;
    expect(d02.status).toBe('pulado');
  });

  it('Constitucional: sessão 12 inteira pendente', () => {
    expect(pend(materia('constitucional'))).toEqual(['A 11', 'B 09', 'C 07', 'D 03']);
  });

  it('Administrativo: sessão 10 inteira pendente', () => {
    expect(pend(materia('administrativo'))).toEqual(['A 14', 'B 09', 'C 06', 'D 02']);
  });

  it('Matemática: falta só o B da 08 (o A da 04 tem números, mas não está verde nos dados de teste)', () => {
    expect(pend(materia('matematica'))).toEqual(['B 08']);
  });

  it('Geografia: extra-00 entra na fila na 10ª sessão (aula junta só quando a tabela de cima junta)', () => {
    const m = materia('geografia');
    expect(m.fila.slice(8, 12).map((it) => (it.tipo === 'aula' ? it.aulaId : '—'))).toEqual([
      'base-16',
      'extra-00',
      'extra-03',
      'extra-01',
    ]);
    // 10ª: A da extra-00 (as revisões dessa sessão, B 16 / C 05 / D 01, já estavam feitas)
    // 11ª: B da extra-00 + C 13 + D 02 (I e II)  (o A da extra-03 já foi feito)
    // 12ª: extra-01 inteira
    expect(pend(m)).toEqual(['A 00', 'B 00', 'C 13', 'D 02 (I e II)', 'A 01', 'B 03', 'C 06', 'D 04']);
    const [primeira] = pendentes(m, dados.registros);
    expect(primeira.aula?.id).toBe('extra-00');
  });

  it('Raciocínio Lógico: faltam os D da cauda (02, 03, 04, 06, 07); 08 não se aplica', () => {
    expect(pend(materia('raciocinio'))).toEqual(['D 02', 'D 03', 'D 04', 'D 06', 'D 07']);
  });

  it('Raciocínio Lógico: o registro com "parte" soma no grupo da aula 06', () => {
    const m = materia('raciocinio');
    const a06 = celulas(m, dados.registros).find((c) => c.posicao === 5 && c.grupo === 'A')!;
    expect([a06.feitas, a06.acertos]).toEqual([13 + 11, 13 + 11]);
  });
});

describe('mínimo de 15 questões no Grupo A', () => {
  const m = materia('geografia'); // sessão 12 = extra-01, A pendente
  const reg = (feitas: number, acertos: number, extra: Partial<RegistroQuestoes> = {}): RegistroQuestoes =>
    ({ id: `t-${feitas}-${acertos}-${extra.encerra ? 'e' : ''}`, materiaId: 'geografia', aulaId: 'extra-01', grupo: 'A', feitas, acertos, data: '2026-10-28', ...extra });
  const a01 = (regs: RegistroQuestoes[]) => celulas(m, [...dados.registros, ...regs]).find((c) => c.posicao === 12 && c.grupo === 'A')!;

  it('fez só 4 no A: continua pendente (parcial), faltam 11, e o B não passa na frente', () => {
    const c = a01([reg(4, 2)]);
    expect([c.status, c.feitas, c.faltamQuestoes]).toEqual(['parcial', 4, 11]);
    const p = pendentes(m, [...dados.registros, reg(4, 2)]).map((x) => `${x.grupo} ${curto(m, x.item)}`);
    expect(p.indexOf('A 01')).toBeLessThan(p.indexOf('B 03'));
  });

  it('somando 15 (4 + 11) fica feito', () => {
    expect(a01([reg(4, 2), reg(11, 9)]).status).toBe('feito');
  });

  it('ele encerra na mão (não tem questão suficiente): fica feito com as 4', () => {
    const c = a01([reg(4, 2), reg(0, 0, { encerra: true })]);
    expect([c.status, c.feitas]).toEqual(['feito', 4]);
  });

  it('nulo (0 e 0) continua "pulado"', () => {
    expect(a01([reg(0, 0)]).status).toBe('pulado');
  });

  it('o que veio importado não muda: A da 10 da História com 12 continua feito', () => {
    const t = materia('historia');
    const c = celulas(t, dados.registros).find((x) => x.posicao === 12 && x.grupo === 'A')!;
    expect([c.status, c.feitas]).toEqual(['feito', 12]);
  });

  it('revisões (B, C, D) não têm mínimo', () => {
    const c = celulas(m, [...dados.registros, { ...reg(3, 3), grupo: 'B', aulaId: 'extra-03' }]).find((x) => x.posicao === 11 && x.grupo === 'B')!;
    expect(c.status).toBe('feito');
  });
});

describe('"Ainda não concluir"', () => {
  const m = materia('geografia'); // C da Geral 06 (8ª sessão) vence na 12ª: pendente
  const reg = (id: string, feitas: number, acertos: number, extra: Partial<RegistroQuestoes> = {}): RegistroQuestoes =>
    ({ id, materiaId: 'geografia', aulaId: 'base-06', grupo: 'C', feitas, acertos, data: '2026-10-29', ...extra });
  const c06 = (regs: RegistroQuestoes[]) => celulas(m, [...dados.registros, ...regs]).find((c) => c.posicao === 8 && c.grupo === 'C')!;

  it('fez 18, acertou 7 e marcou "ainda não concluir": soma os números, mas continua pendente', () => {
    const c = c06([reg('x1', 18, 7, { naoConcluir: true })]);
    expect([c.status, c.feitas, c.acertos, c.emAndamento]).toEqual(['parcial', 18, 7, true]);
    const p = pendentes(m, [...dados.registros, reg('x1', 18, 7, { naoConcluir: true })]).map((x) => `${x.grupo} ${curto(m, x.item)}`);
    expect(p).toContain('C 06');
  });

  it('depois, um registro normal conclui (o último registro decide)', () => {
    expect(c06([reg('x1', 18, 7, { naoConcluir: true }), reg('x2', 10, 7)]).status).toBe('feito');
  });

  it('ou "Concluir" sem questões novas (0 e 0 com encerra): fica feito com 18/7', () => {
    const c = c06([reg('x1', 18, 7, { naoConcluir: true }), reg('x2', 0, 0, { encerra: true })]);
    expect([c.status, c.feitas, c.acertos]).toEqual(['feito', 18, 7]);
  });

  it('sem marcar, 18/7 conclui como sempre', () => {
    expect(c06([reg('x1', 18, 7)]).status).toBe('feito');
  });
});

describe('próxima sessão', () => {
  it('História: sessão 13 = aula nova 12 + B 10, C 08, D 04', () => {
    const m = materia('historia');
    const p = proximaSessao(m, dados.registros);
    expect(p.sessao).toBe(13);
    expect(p.aulaNova?.id).toBe('12');
    expect(p.revisoes.map((c) => `${c.grupo} ${curto(m, c.item)}`)).toEqual(['B 10', 'C 08', 'D 04']);
  });

  it('Sessão fantasma: abre, não tem aula nova, mas pede as revisões dela', () => {
    const m = { ...materia('historia'), sessaoAtual: 6 };
    const p = proximaSessao(m, []);
    expect(p.sessao).toBe(7);
    expect(p.fantasma).toBe(true);
    expect(p.aulaNova).toBeNull();
    expect(p.revisoes.map((c) => `${c.grupo} ${curto(m, c.item)}`)).toEqual(['B 05', 'C 02']);
  });

  it('Cauda: depois da última aula ainda abre sessões só de revisão; no fim, acabou', () => {
    let m = { ...materia('raciocinio'), sessaoAtual: 8 };
    expect(proximaSessao(m, []).aulaNova).toBeNull();
    for (let i = 0; i < 8; i++) m = abrirProximaSessao(m);
    expect(m.sessaoAtual).toBe(16);
    expect(proximaSessao(m, []).sessao).toBeNull();
    expect(abrirProximaSessao(m).sessaoAtual).toBe(16);
  });

  it('Pendência atrasada continua aparecendo depois de abrir a próxima sessão', () => {
    const m = abrirProximaSessao(materia('portugues'));
    expect(pend(m)).toEqual(['A 07', 'B 06', 'A 08', 'B 07', 'C 04']);
  });
});

describe('Grupo A da próxima sessão já registrado (Português)', () => {
  const reg = (id: string, aulaId: string, grupo: Grupo, feitas: number, acertos: number, extra: Partial<RegistroQuestoes> = {}): RegistroQuestoes =>
    ({ id, materiaId: 'portugues', aulaId, grupo, feitas, acertos, data: '2026-11-04', ...extra });
  const m = materia('portugues'); // sessão atual 8 = Aula 07; a próxima, 9, é a Aula 08
  // O que os dados de teste ainda pediam na sessão 8. Com isso, a sessão atual fica fechada.
  const fechada = [...dados.registros, reg('a07', '07', 'A', 15, 7), reg('b06', '06', 'B', 0, 0)];

  it('sessão 8 fechada + A da Aula 08 registrado = a próxima já começou', () => {
    const regs = [...fechada, reg('a08', '08', 'A', 36, 22)];
    expect(m.sessaoAtual).toBe(8);
    expect(pendentes(m, regs)).toEqual([]);
    expect(proximaJaComecou(m, regs)).toBe(true);
    const aberta = abrirProximaSessao(m);
    expect(pendentes(aberta, regs).map((c) => `${c.grupo} ${curto(m, c.item)}`)).toEqual(['B 07', 'C 04']);
    expect(proximaJaComecou(aberta, regs)).toBe(false);
  });

  it('sem registro no A da próxima: continua esperando o botão', () => {
    expect(proximaJaComecou(m, fechada)).toBe(false);
  });

  it('sessão atual com pendência: não abre até ele fazer a pendência', () => {
    const regs = [...dados.registros, reg('a07', '07', 'A', 15, 7), reg('a08', '08', 'A', 36, 22)];
    expect(pendentes(m, regs).map((c) => `${c.grupo} ${curto(m, c.item)}`)).toEqual(['B 06']);
    expect(proximaJaComecou(m, regs)).toBe(false);
    expect(proximaJaComecou(m, [...regs, reg('b06', '06', 'B', 0, 0)])).toBe(true);
  });

  it('A da próxima começado também conta: abaixo de 15, "ainda não concluir" ou pulado', () => {
    expect(proximaJaComecou(m, [...fechada, reg('a08', '08', 'A', 5, 3)])).toBe(true);
    expect(proximaJaComecou(m, [...fechada, reg('a08', '08', 'A', 20, 10, { naoConcluir: true })])).toBe(true);
    expect(proximaJaComecou(m, [...fechada, reg('a08', '08', 'A', 0, 0)])).toBe(true);
  });

  it('revisão registrada antes da hora não abre: só o Grupo A conta', () => {
    expect(proximaJaComecou(m, [...fechada, reg('b07', '07', 'B', 10, 5)])).toBe(false);
  });

  it('sessão "—" e matéria em guerrilha não abrem sozinhas', () => {
    const antesDoFantasma = { ...materia('historia'), sessaoAtual: 6 };
    expect(proximaJaComecou(antesDoFantasma, [])).toBe(false);
    expect(proximaJaComecou({ ...m, modo: 'guerrilha' }, [...fechada, reg('a08', '08', 'A', 36, 22)])).toBe(false);
  });

  // Português lido no bloco, mas o fim do bloco abriu "Registrar a revisão" (nenhuma pendente).
  it('sessão fechada e nada a fazer: o próximo passo é a leitura da Aula 08', () => {
    expect(leituraDaProxima(m, fechada)?.id).toBe('08');
  });

  it('com pendência, sem aula nova ou em guerrilha: não é leitura da próxima', () => {
    expect(leituraDaProxima(m, dados.registros)).toBeNull();
    expect(leituraDaProxima({ ...m, modo: 'guerrilha' }, fechada)).toBeNull();
    const antesDoFantasma = { ...materia('historia'), sessaoAtual: 6 };
    expect(proximaSessao(antesDoFantasma, dados.registros).fantasma).toBe(true);
    expect(leituraDaProxima(antesDoFantasma, dados.registros)?.id).toBeUndefined();
  });

  it('com os dados de teste, nenhuma matéria abre sozinha', () => {
    expect(dados.materias.filter((x) => proximaJaComecou(x, dados.registros)).map((x) => x.id)).toEqual([]);
  });
});

describe('próximo passo: uma regra só para o Hoje, o fim do bloco e a Revisão', () => {
  const reg = (id: string, aulaId: string, grupo: Grupo, feitas: number, acertos: number): RegistroQuestoes =>
    ({ id, materiaId: 'portugues', aulaId, grupo, feitas, acertos, data: '2026-11-05' });
  const m = materia('portugues');
  const passos = (x: Materia, regs = dados.registros) => proximosPassos(x, regs).map((c) => `${c.grupo} ${curto(x, c.item)}`);

  it('sem leitura: tudo que venceu, do mais antigo para o mais novo, A → B → C → D', () => {
    expect(passos(abrirProximaSessao({ ...m, ondeParei: undefined }))).toEqual(['A 07', 'B 06', 'A 08', 'B 07', 'C 04']);
  });

  it('em leitura: só as atrasadas; o que é da sessão atual espera a teoria', () => {
    const lendo = { ...abrirProximaSessao(m), ondeParei: { aulaId: '08', fase: 'leitura' as const, data: '2026-11-05' } };
    expect(emLeitura(lendo, dados.registros)).toBe(true);
    expect(passos(lendo)).toEqual(['A 07', 'B 06']);
  });

  it('aula nova (matéria sem nenhuma sessão aberta) começa em Leitura, não em Questões', () => {
    const nova = { ...m, sessaoAtual: 0, ondeParei: undefined };
    expect(emLeitura(nova, [])).toBe(true);
    expect(emLeitura({ ...nova, ondeParei: { aulaId: '01', fase: 'questoes' as const, data: '2026-11-05' } }, [])).toBe(false);
    expect(emLeitura({ ...nova, modo: 'guerrilha' as const }, [])).toBe(false);
  });

  it('Grupo A da aula atual feito, nulo ou começado encerra a leitura', () => {
    const lendo = { ...m, ondeParei: { aulaId: '07', fase: 'leitura' as const, data: '2026-11-05' } };
    expect(teoriaFinalizada(lendo, dados.registros)).toBe(false);
    [15, 0, 4].forEach((feitas) => {
      const regs = [...dados.registros, reg('a', '07', 'A', feitas, 0)];
      expect(teoriaFinalizada(lendo, regs)).toBe(true);
      expect(emLeitura(lendo, regs)).toBe(false);
    });
  });

  it('"ainda não concluir" no Grupo A não encerra a leitura', () => {
    const lendo = { ...m, ondeParei: { aulaId: '07', fase: 'leitura' as const, data: '2026-11-05' } };
    expect(teoriaFinalizada(lendo, [...dados.registros, { ...reg('a', '07', 'A', 20, 10), naoConcluir: true }])).toBe(false);
  });

  it('matéria em guerrilha não tem próximo passo nem leitura', () => {
    const g = { ...m, modo: 'guerrilha' as const, ondeParei: { fase: 'leitura' as const } };
    expect(passos(g)).toEqual([]);
    expect(emLeitura(g, dados.registros)).toBe(false);
  });

  it('a Revisão e o Hoje apontam a mesma célula, em todas as matérias e sessões dos dados de teste', () => {
    const chave = (c: { posicao: number; grupo: Grupo } | null | undefined) => (c ? `${c.posicao}${c.grupo}` : null);
    for (const original of dados.materias.filter((x) => x.modo !== 'guerrilha')) {
      for (let sessaoAtual = 0; sessaoAtual <= original.fila.length + 8; sessaoAtual++) {
        const x = { ...original, sessaoAtual, ondeParei: undefined };
        expect(chave(proximaCelula(tabela(x, dados.registros))), `${x.id} sessão ${sessaoAtual}`).toBe(chave(proximosPassos(x, dados.registros)[0]));
      }
    }
  });
});

describe('regras de segurança', () => {
  it('não deixa reordenar o que já foi estudado', () => {
    const m = materia('historia');
    const futuro = m.fila.slice(m.sessaoAtual);
    const novo = [futuro[2], futuro[0], futuro[1]];
    const r = reordenarFuturo(m, novo);
    expect(r.fila.slice(0, 12)).toEqual(m.fila.slice(0, 12));
    expect(r.fila.slice(12).map((it) => (it.tipo === 'aula' ? it.aulaId : '—'))).toEqual(['11', '12', '13']);
    expect(() => reordenarFuturo(m, [futuro[0]])).toThrow();
  });

  it('partes obrigatórias: com uma parte só fica "parcial"; com as duas, "feito"', () => {
    const m: Materia = {
      id: 't',
      nome: 'Teste',
      modo: 'leitura',
      sessaoAtual: 1,
      aulas: [
        {
          id: '05',
          rotulo: 'Aula 05',
          tema: 'Duas aulas viraram uma',
          temQuestoes: true,
          partesObrigatorias: ['Parte 07', 'Parte 08'],
          baixaPrioridade: false,
          incidencia: null,
          fonteA: 'pdf',
          fonteRevisao: 'site',
          caderno: { existe: false },
        },
      ],
      fila: [{ tipo: 'aula', aulaId: '05' }],
    };
    const r1: RegistroQuestoes = { id: '1', materiaId: 't', aulaId: '05', grupo: 'A', parte: 'Parte 07', feitas: 10, acertos: 7, data: '2026-10-26' };
    const r2: RegistroQuestoes = { ...r1, id: '2', parte: 'Parte 08', feitas: 5, acertos: 3 };
    const a = (regs: RegistroQuestoes[]) => celulas(m, regs).find((c) => c.grupo === 'A')!;
    expect(a([r1]).status).toBe('parcial');
    expect(a([r1]).faltam).toEqual(['Parte 08']);
    expect(a([r1, r2]).status).toBe('feito');
    expect([a([r1, r2]).feitas, a([r1, r2]).acertos]).toEqual([15, 10]);
  });
});
