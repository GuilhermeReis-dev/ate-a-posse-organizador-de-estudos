import { describe, expect, it } from 'vitest';
import { carregarDadosDeTeste } from '../testes/dadosDeTeste';
import { encerrarAntes, faltaNoAtual, registrarMinutos, corrigirSessao, slotAtual, voltarSessao } from './ciclo';
import { alternarTipo, montarDia, planoDoDia } from './diaEmBlocos';

const { ciclo, materias } = carregarDadosDeTeste();

describe('ciclo', () => {
  it('começa em D. Constitucional (a vez do dia), 65 min', () => {
    expect(slotAtual(ciclo)?.rotulo).toBe('D. Constitucional');
    expect(faltaNoAtual(ciclo)).toBe(65);
  });

  it('estudou 30 de 65: NÃO anda, fica faltando 35', () => {
    const { estado, resultado } = registrarMinutos(ciclo, 30);
    expect(resultado).toBe('parcial');
    expect(slotAtual(estado)?.rotulo).toBe('D. Constitucional');
    expect(faltaNoAtual(estado)).toBe(35);
  });

  it('30 + 35 completa e anda para Matemática (55 min)', () => {
    const a = registrarMinutos(ciclo, 30).estado;
    const { estado, resultado } = registrarMinutos(a, 35);
    expect(resultado).toBe('completou');
    expect(slotAtual(estado)?.rotulo).toBe('Matemática');
    expect(faltaNoAtual(estado)).toBe(55);
  });

  it('minutos a mais não passam para a próxima matéria', () => {
    const { estado } = registrarMinutos(ciclo, 95);
    expect(faltaNoAtual(estado)).toBe(55);
  });

  it('última vaga volta para a primeira e conta uma rodada', () => {
    const fim = { ...ciclo, indice: ciclo.slots.length - 1 };
    const e = encerrarAntes(fim);
    expect(e.indice).toBe(0);
    expect(e.rodada).toBe(1);
    expect(slotAtual(e)?.rotulo).toBe('Português');
  });

  it('Geografia aparece duas vezes, cada vaga com seu tempo', () => {
    const contab = ciclo.slots.filter((s) => s.materiaId === 'geografia');
    expect(contab.map((s) => [s.rotulo, s.minutos])).toEqual([
      ['Geografia', 55],
      ['Geografia (2)', 50],
    ]);
  });
});

describe('dia em blocos (cronômetro caveira montado pelo ciclo)', () => {
  it('3 blocos a partir de D. Constitucional parado em 30 de 65', () => {
    const e = registrarMinutos(ciclo, 30).estado;
    const dia = montarDia(e, materias, 3);
    expect(dia.map((b) => [b.rotulo, b.minutos, b.tipo])).toEqual([
      ['D. Constitucional', 35, 'leitura'],
      ['Matemática', 55, 'leitura'],
      ['D. Administrativo', 75, 'leitura'],
    ]);
    expect(planoDoDia(dia).totalSec).toBe((35 + 55 + 75) * 60);
  });

  it('tocar no bloco: leitura 65 -> revisão 45 -> leitura 65 (cor e tempo, como no app antigo)', () => {
    const [bloco] = montarDia(ciclo, materias, 1);
    const rev = alternarTipo(bloco);
    expect([rev.tipo, rev.minutos]).toEqual(['revisao', 45]);
    const volta = alternarTipo(rev);
    expect([volta.tipo, volta.minutos]).toEqual(['leitura', 65]);
  });

  it('revisão no 1º bloco: avisos em 0:45, 1:35, 2:45 (os 45 min contam do começo do bloco)', () => {
    const dia = montarDia(ciclo, materias, 3);
    const p = planoDoDia([alternarTipo(dia[0]), dia[1], dia[2]]);
    expect(p.marks.map((ms) => ms / 60000)).toEqual([45, 45 + 55, 45 + 55 + 75]);
  });

  it('Raciocínio Lógico (modo guerrilha) vira bloco de revisão', () => {
    const e = { ...ciclo, indice: 7 };
    expect(montarDia(e, materias, 1)[0]).toMatchObject({ rotulo: 'Raciocínio Lógico', minutos: 45, tipo: 'revisao' });
  });
});

// Caso: o cronômetro ficou contando sozinho, D. Constitucional saiu como "completou" e a vez
// passou para Matemática. Desfazer a sessão tem que devolver o ciclo como estava antes dela.
describe('voltar o ciclo ao desfazer uma sessão', () => {
  const sessao = (slotId: string, planejado: number, resultado: 'parcial' | 'completou' | 'encerrou_antes' | 'pulou') => ({ slotId, planejado, resultado });

  it('D. Constitucional completou e a vez foi para Matemática: volta para D. Constitucional, 0 de 65', () => {
    const depois = registrarMinutos(ciclo, 65).estado;
    expect(slotAtual(depois)?.rotulo).toBe('Matemática');
    expect(voltarSessao(depois, sessao('s4', 65, 'completou'))).toEqual(ciclo);
  });

  it('já tinha 30 de 65 e o resto (35) completou: volta para D. Constitucional com 30 de 65', () => {
    const antes = registrarMinutos(ciclo, 30).estado;
    const depois = registrarMinutos(antes, 35).estado;
    expect(voltarSessao(depois, sessao('s4', 35, 'completou'))).toEqual(antes);
  });

  it('sessão parcial (Parar e salvar, 30 de 65): os 30 saem e a vez continua em D. Constitucional', () => {
    const depois = registrarMinutos(ciclo, 30).estado;
    expect(voltarSessao(depois, sessao('s4', 65, 'parcial'))).toEqual(ciclo);
  });

  it('depois de "Trocar matéria" (as vagas mudaram de lugar): a vez volta para a vaga de D. Constitucional, onde ela estiver', () => {
    const depois = registrarMinutos(ciclo, 65).estado; // vez em Matemática (posição 5)
    const slots = [...depois.slots];
    [slots[3], slots[4]] = [slots[4], slots[3]]; // trocou Matemática por D. Constitucional
    const volta = voltarSessao({ ...depois, slots }, sessao('s4', 65, 'completou'))!;
    expect(slotAtual(volta)?.rotulo).toBe('D. Constitucional');
    expect(volta.minutosFeitos).toBe(0);
  });

  it('a última vaga completou e o ciclo deu a volta: a rodada também volta', () => {
    const noFim = { ...ciclo, indice: 7, minutosFeitos: 0, rodada: 2 };
    const depois = registrarMinutos(noFim, 45).estado;
    expect(depois).toMatchObject({ indice: 0, rodada: 3 });
    expect(voltarSessao(depois, sessao('s8', 45, 'completou'))).toEqual(noFim);
  });

  it('vaga que não existe mais no ciclo: não dá para voltar (null)', () => {
    expect(voltarSessao(ciclo, sessao('nao-existe', 65, 'completou'))).toBeNull();
  });
});

// "contou 65, eu estudei 30" sem ter que desfazer a sessão inteira.
describe('corrigir os minutos da última sessão', () => {
  const constitucional = (resultado: 'parcial' | 'completou' | 'encerrou_antes' | 'pulou', planejado = 65) => ({ slotId: 's4', planejado, resultado });

  it('contou 65 e completou, mas ele estudou 30: vira parcial e a vez volta para D. Constitucional, 30 de 65', () => {
    const depois = registrarMinutos(ciclo, 65).estado;
    const r = corrigirSessao(depois, constitucional('completou'), 30, 65)!;
    expect(r.resultado).toBe('parcial');
    expect(slotAtual(r.ciclo)?.rotulo).toBe('D. Constitucional');
    expect(faltaNoAtual(r.ciclo)).toBe(35);
  });

  it('salvou 30 de 65, mas eram 65: completa e a vez vai para Matemática', () => {
    const depois = registrarMinutos(ciclo, 30).estado;
    const r = corrigirSessao(depois, constitucional('parcial'), 65, 65)!;
    expect(r.resultado).toBe('completou');
    expect(slotAtual(r.ciclo)?.rotulo).toBe('Matemática');
    expect(r.ciclo.minutosFeitos).toBe(0);
  });

  it('parcial de 30 corrigido para 45: continua em D. Constitucional, 45 de 65', () => {
    const depois = registrarMinutos(ciclo, 30).estado;
    const r = corrigirSessao(depois, constitucional('parcial'), 45, 65)!;
    expect(r.resultado).toBe('parcial');
    expect(faltaNoAtual(r.ciclo)).toBe(20);
  });

  it('completou com 65 e corrige para 80: continua completou, o ciclo fica igual', () => {
    const depois = registrarMinutos(ciclo, 65).estado;
    expect(corrigirSessao(depois, constitucional('completou'), 80, 65)).toEqual({ ciclo: depois, resultado: 'completou' });
  });

  it('ele FINALIZOU o bloco com 20 e corrige para 25: continua "encerrou antes" e a vez não volta', () => {
    const depois = encerrarAntes(ciclo);
    expect(corrigirSessao(depois, constitucional('encerrou_antes'), 25, 65)).toEqual({ ciclo: depois, resultado: 'encerrou_antes' });
  });

  it('já tinha 30 de 65; o resto (35) completou, mas foram só 10: volta para D. Constitucional com 40 de 65', () => {
    const depois = registrarMinutos(registrarMinutos(ciclo, 30).estado, 35).estado;
    const r = corrigirSessao(depois, constitucional('completou', 35), 10, 35)!;
    expect(r.resultado).toBe('parcial');
    expect(faltaNoAtual(r.ciclo)).toBe(25);
  });

  it('vaga que não existe mais ou sessão pulada: null', () => {
    expect(corrigirSessao(ciclo, { slotId: 'nao-existe', planejado: 65, resultado: 'completou' }, 30, 65)).toBeNull();
    expect(corrigirSessao(ciclo, constitucional('pulou'), 30, 65)).toBeNull();
  });
});
