// Testes das contas de análise, com os dados de teste.

import { describe, expect, it } from 'vitest';
import { carregarDadosDeTeste } from '../testes/dadosDeTeste';
import { diasAteProva, diaLocal, notaEstimada, ondeGanhar, previsaoTermino, registradoNoDia, registroDaSessao, resumoPeriodo, somarDias, ultimaObservacao } from './analise';
import { SessaoEstudo } from './ciclo';
import { RegistroQuestoes } from './tipos';

const d = carregarDadosDeTeste();
const materia = (id: string) => d.materias.find((m) => m.id === id)!;
const reg = (id: string, materiaId: string, aulaId: string, feitas: number, acertos: number, data: string, grupo: 'A' | 'B' = 'A'): RegistroQuestoes =>
  ({ id, materiaId, aulaId, grupo, feitas, acertos, data });

describe('questões da prova', () => {
  it('soma 160: P1 = 80 e P2 = 80', () => {
    const soma = (p: string) => d.materias.filter((m) => m.parteProva === p).reduce((s, m) => s + (m.questoesProva ?? 0), 0);
    expect([soma('P1'), soma('P2')]).toEqual([80, 80]);
  });
});

describe('nota estimada', () => {
  it('questões x % de acerto; matéria sem dado fica fora da conta', () => {
    const n = notaEstimada({ portugues: 0.5, geografia: 0.75, ti: null }, d.materias);
    expect(n.estimadas).toBe(10 + 11.25);
    expect(n.questoesComDados).toBe(35);
    expect(n.questoesTotal).toBe(160);
    expect(n.linhas.find((l) => l.materiaId === 'ti')?.estimadas).toBe(0);
  });
});

describe('onde ganhar mais pontos', () => {
  const lista = ondeGanhar([materia('administrativo'), materia('historia'), materia('raciocinio')], d.registros, d.temas, d.registrosGuerrilha);

  it('do maior ganho para o menor', () => {
    expect(lista.map((i) => i.ganho)).toEqual([...lista.map((i) => i.ganho)].sort((a, b) => b - a));
    expect(lista.length).toBeGreaterThan(0);
  });

  it('conta na mão: Administrativo Aula 05 (25 questões x 7,57% x erro de 7/25)', () => {
    const a = lista.find((i) => i.materiaId === 'administrativo' && i.nome === 'Aula 05')!;
    expect(a.feitas).toBe(25);
    expect(a.ganho).toBeCloseTo(25 * 0.0757 * (1 - 18 / 25), 5);
  });

  // Exemplo de aulas juntas: História 12 e 13 (Grupo), 1,33% (sem questão feita nos dados de teste: entra 1 registro).
  it('% de conjunto é dividido: História Aula 12 (12 e 13) vale metade de 1,33%', () => {
    const regs = [...d.registros, reg('t12', 'historia', '12', 10, 6, '2026-11-14')];
    const a = ondeGanhar([materia('historia')], regs, d.temas, d.registrosGuerrilha).find((i) => i.nome === 'Aula 12')!;
    expect(a.conjunto).toBe('12 e 13'); // o rótulo do conjunto sem o que vem entre parênteses
    expect(a.ganho).toBeCloseTo(materia('historia').questoesProva! * (0.0133 / 2) * (1 - a.acerto), 5);
  });

  it('Constitucional Aula 02 vem dividida (10,33% só dela, sem conjunto)', () => {
    const a = ondeGanhar([materia('constitucional')], d.registros, d.temas, d.registrosGuerrilha).find((i) => i.nome === 'Aula 02')!;
    expect(a.conjunto).toBeUndefined();
    expect(a.ganho).toBeCloseTo(10 * 0.1033 * (1 - a.acerto), 5);
  });

  it('História Aula 09 vem dividida (4,87% só dela, sem conjunto)', () => {
    const a = lista.find((i) => i.materiaId === 'historia' && i.nome === 'Aula 09')!;
    expect(a.conjunto).toBeUndefined();
    expect(a.ganho).toBeCloseTo(10 * 0.0487 * (1 - a.acerto), 5);
  });

  it('Administrativo Aula 02 vem dividida (12,31% só dela, sem conjunto)', () => {
    const a = lista.find((i) => i.materiaId === 'administrativo' && i.nome === 'Aula 02')!;
    expect(a.conjunto).toBeUndefined();
    expect(a.ganho).toBeCloseTo(25 * 0.1231 * (1 - a.acerto), 5);
  });

  it('matéria em guerrilha conta pelos assuntos, e só os que têm questão feita', () => {
    const rl = lista.filter((i) => i.materiaId === 'raciocinio');
    expect(rl.map((i) => i.nome).sort()).toEqual(['Assunto 1 de Raciocínio Lógico', 'Assunto 3 de Raciocínio Lógico', 'Assunto 5 de Raciocínio Lógico'].sort());
  });

  it('assunto excluído não entra', () => {
    const temas = d.temas.map((t) => (t.nome === 'Assunto 1 de Raciocínio Lógico' ? { ...t, apagado: true } : t));
    const rl = ondeGanhar([materia('raciocinio')], d.registros, temas, d.registrosGuerrilha);
    expect(rl.some((i) => i.nome === 'Assunto 1 de Raciocínio Lógico')).toBe(false);
  });
});

describe('previsão de término', () => {
  const adm = materia('administrativo');
  it('2 aulas em 14 dias = 1 por semana: faltam 5, termina em 35 dias', () => {
    const regs = [reg('a', 'administrativo', '14', 15, 9, '2026-10-27'), reg('b', 'administrativo', '18', 15, 9, '2026-11-02')];
    const p = previsaoTermino(adm, 5, regs, '2026-10-20', '2026-11-02');
    expect(p).toEqual({ tipo: 'data', data: '2026-12-07', faltam: 5, aulasPorSemana: 1 });
  });
  it('a mesma aula em dois registros conta uma vez, e revisão não conta', () => {
    const regs = [reg('a', 'administrativo', '14', 5, 3, '2026-10-27'), reg('b', 'administrativo', '14', 10, 3, '2026-10-28'), reg('c', 'administrativo', '09', 5, 3, '2026-10-28', 'B')];
    const p = previsaoTermino(adm, 1, regs, '2026-10-27', '2026-11-02');
    expect(p.tipo === 'data' && p.aulasPorSemana).toBe(1);
  });
  it('o que veio de fora não dá ritmo; guerrilha e matéria terminada têm resposta própria', () => {
    expect(previsaoTermino(adm, 5, d.registros, '2026-10-26', '2026-11-02')).toEqual({ tipo: 'semRitmo', faltam: 5 });
    expect(previsaoTermino(materia('raciocinio'), 0, [], '2026-10-26', '2026-11-02')).toEqual({ tipo: 'guerrilha' });
    expect(previsaoTermino(adm, 0, [], '2026-10-26', '2026-11-02')).toEqual({ tipo: 'fim' });
  });
});

describe('resumo do período', () => {
  const sessao = (inicio: string, minutos: number): SessaoEstudo =>
    ({ id: inicio, slotId: 's', materiaId: 'portugues', inicio, fim: inicio, minutos, planejado: 70, tipos: [], resultado: 'completou' });
  it('soma sessões e questões do período, das revisões e da guerrilha, sem o que veio de fora', () => {
    const meio = `${somarDias('2026-11-01', 0)}T12:00:00`;
    const r = resumoPeriodo(
      [sessao(meio, 30), sessao(`2026-11-02T12:00:00`, 40), sessao(`2026-11-02T13:00:00`, 0), sessao(`2026-10-20T12:00:00`, 99)],
      [...d.registros, reg('x', 'portugues', '07', 10, 7, '2026-11-01')],
      [...d.registrosGuerrilha, { id: 'y', temaId: 't', data: '2026-11-02', feitas: 5, acertos: 1 }],
      '2026-10-27', '2026-11-02',
    );
    expect(r).toEqual({ minutos: 70, dias: 2, feitas: 15, acertos: 8 });
    expect(diaLocal(meio)).toBe('2026-11-01');
  });
});

describe('registro de cada sessão no Histórico', () => {
  const sessao = (id: string, fim: string, minutos: number): SessaoEstudo =>
    ({ id, slotId: 's', materiaId: 'portugues', inicio: fim, fim, minutos, planejado: 70, tipos: [], resultado: 'completou' });
  const manha = sessao('manha', '2026-11-05T12:00:00', 43);
  const tarde = sessao('tarde', '2026-11-05T15:00:00', 43);
  const reg = (id: string, sessaoId?: string) => ({ id, materiaId: 'portugues', data: '2026-11-05', minutos: 43, ...(sessaoId ? { sessaoId } : {}) });

  it('dois blocos iguais no mesmo dia: cada um com o seu', () => {
    const regs = [reg('r1', 'manha'), reg('r2', 'tarde')];
    expect(registroDaSessao(manha, regs)?.id).toBe('r1');
    expect(registroDaSessao(tarde, regs)?.id).toBe('r2');
  });

  it('bloco sem registro não pega o do outro bloco igual', () => {
    expect(registroDaSessao(tarde, [reg('r1', 'manha')])).toBeUndefined();
  });

  it('registro antigo, sem a ligação: continua achado por dia e minutos', () => {
    expect(registroDaSessao(manha, [reg('antigo')])?.id).toBe('antigo');
    expect(registroDaSessao(sessao('x', '2026-11-05T12:00:00', 50), [reg('antigo')])).toBeUndefined();
    expect(registroDaSessao(sessao('y', '2026-11-06T12:00:00', 43), [reg('antigo')])).toBeUndefined();
  });

  it('o dia é o do relógio dele, não o de Londres', () => {
    const fimDaNoite = new Date(2026, 10, 5, 23, 30).toISOString();
    expect(registroDaSessao(sessao('noite', fimDaNoite, 43), [reg('antigo')])?.id).toBe('antigo');
  });
});

describe('última anotação', () => {
  const sessao = (id: string, materiaId: string, inicio: string, obs?: string): SessaoEstudo =>
    ({ id, slotId: 's', materiaId, inicio, fim: inicio, minutos: 10, planejado: 70, tipos: [], resultado: 'completou', obs, aulaId: '07' });

  it('sem anotação: nada (a caixa não aparece)', () => {
    expect(ultimaObservacao('portugues', [sessao('a', 'portugues', '2026-11-01T12:00:00')], d.registros)).toBeNull();
  });
  it('a mais nova da matéria, de qualquer aula, vindo da sessão ou das questões', () => {
    const regs = [{ ...reg('r', 'portugues', '08', 5, 3, '2026-11-03'), obs: 'errei crase' }];
    const r = ultimaObservacao('portugues', [sessao('a', 'portugues', '2026-11-01T12:00:00', 'velha')], regs);
    expect(r).toEqual({ id: 'r', texto: 'errei crase', data: '2026-11-03', aulaId: '08' });
  });
  it('duas no mesmo dia: vale a mais recente, e a do fim do bloco ganha da de um registro', () => {
    const manha = sessao('a', 'portugues', '2026-11-05T09:00:00', 'de manhã');
    const tarde = sessao('b', 'portugues', '2026-11-05T15:00:00', 'de tarde');
    expect(ultimaObservacao('portugues', [manha, tarde], [])?.texto).toBe('de tarde');
    const doRegistro = { ...reg('r', 'portugues', '08', 5, 3, '2026-11-05'), obs: 'do registro' };
    expect(ultimaObservacao('portugues', [tarde], [doRegistro])?.texto).toBe('de tarde');
  });
  it('não mistura matérias', () => {
    expect(ultimaObservacao('portugues', [sessao('a', 'historia', '2026-11-01T12:00:00', 'de outra')], [])).toBeNull();
  });
  it('nota automática da importação não conta como anotação dele', () => {
    const importada = { ...reg('imp-1', 'portugues', '07', 5, 3, '2026-11-03'), obs: 'Verde, importado, sem números' };
    expect(ultimaObservacao('portugues', [], [importada, { ...reg('x', 'portugues', '07', 1, 1, '2026-11-03'), obs: 'nota', origem: 'importado' }])).toBeNull();
  });
});

// Fim do bloco de revisão: o TEC mandou o C de História antes;
// a tela mostra o que já entrou hoje para ele não lançar de novo.
describe('registrado no dia (fim do bloco)', () => {
  const doTec = { ...reg('t', 'historia', '07', 15, 10, '2026-11-07'), grupo: 'C' as const, tecSessao: 'c123-1' };
  it('mostra o que entrou hoje na matéria, por qualquer caminho', () => {
    const doHoje = reg('h', 'historia', '05', 8, 6, '2026-11-07', 'B');
    expect(registradoNoDia('historia', [doTec, doHoje], '2026-11-07').map((r) => r.id)).toEqual(['t', 'h']);
  });
  it('não mistura outro dia nem outra matéria', () => {
    const ontem = reg('o', 'historia', '07', 5, 5, '2026-11-06');
    const outra = reg('p', 'portugues', '07', 5, 5, '2026-11-07');
    expect(registradoNoDia('historia', [ontem, outra], '2026-11-07')).toEqual([]);
  });
  it('fora: importados de fora e "Concluir" sem questões; nula (0 e 0) fica', () => {
    const importado = reg('imp-0001', 'historia', '07', 5, 3, '2026-11-07');
    const deFora = { ...reg('x', 'historia', '07', 5, 3, '2026-11-07'), origem: 'importado' };
    const concluir = { ...reg('c', 'historia', '07', 0, 0, '2026-11-07'), encerra: true };
    const nula = reg('n', 'historia', '02', 0, 0, '2026-11-07', 'B');
    expect(registradoNoDia('historia', [importado, deFora, concluir, nula], '2026-11-07').map((r) => r.id)).toEqual(['n']);
  });
  it('a aula dos dados de teste existe (História 07)', () => {
    expect(materia('historia').aulas.some((a) => a.id === '07')).toBe(true);
  });
});

describe('dias até a prova', () => {
  it('conta os dias entre hoje e a data da prova', () => {
    expect(diasAteProva('2027-03-10', '2027-03-01')).toBe(9);
    expect(diasAteProva('2027-03-01', '2027-03-01')).toBe(0);
    expect(diasAteProva('2027-03-01', '2027-02-27')).toBe(2);
  });
  it('prova que já passou dá número negativo', () => {
    expect(diasAteProva('2027-03-01', '2027-03-04')).toBe(-3);
  });
  it('sem data ou data inválida: null', () => {
    expect(diasAteProva(undefined, '2027-03-01')).toBeNull();
    expect(diasAteProva('', '2027-03-01')).toBeNull();
    expect(diasAteProva('amanhã', '2027-03-01')).toBeNull();
    expect(diasAteProva('2027-13-45', '2027-03-01')).toBeNull();
  });
});

describe('nota estimada com as matérias que ele cadastrou', () => {
  const mat = (id: string, questoesProva?: number, parteProva?: string) => ({ id, nome: id, modo: 'leitura' as const, aulas: [], fila: [], sessaoAtual: 0, questoesProva, parteProva });
  it('só entram as matérias com questoesProva maior que 0; a parte é texto livre', () => {
    const n = notaEstimada({ a: 0.5, b: 1, c: 1 }, [mat('a', 10, 'Parte 1'), mat('b', 4), mat('c', 0), mat('d')]);
    expect(n.linhas.map((l) => [l.materiaId, l.prova, l.questoes])).toEqual([['a', 'Parte 1', 10], ['b', '', 4]]);
    expect(n.partes).toEqual(['Parte 1', '']);
    expect(n.estimadas).toBe(9);
  });
  it('ondeGanhar ignora matéria sem questoesProva', () => {
    const m = materia('portugues');
    expect(ondeGanhar([{ ...m, questoesProva: undefined }], d.registros, d.temas, d.registrosGuerrilha)).toEqual([]);
  });
});
