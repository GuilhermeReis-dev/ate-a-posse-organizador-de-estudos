// O que cada ação do app faz com os dados, partindo de dados de teste.
// Estes testes descrevem o funcionamento de hoje. Se um quebrar, o código mudou de comportamento: não "conserte" o teste.

import { describe, expect, it, vi } from 'vitest';

// O teste não abre o Firebase: só as contas.
vi.mock('./firebase', () => ({ auth: {}, db: {} }));

import { slotAtual } from '../motor/ciclo';
import { celulas, pendentes, validarMateria } from '../motor/revisao';
import { PareiEm } from '../motor/pareiEm';
import { EstadoApp, estadoVazio, reduzirTudo as agir } from './estado';
import { carregarDadosDeTeste } from '../testes/dadosDeTeste';

const seed = carregarDadosDeTeste();
const base = (): EstadoApp => ({
  versao: 1,
  materias: seed.materias,
  registros: seed.registros,
  ciclo: seed.ciclo,
  sessoes: [],
  temas: seed.temas,
  registrosGuerrilha: seed.registrosGuerrilha,
  aulaAtual: { portugues: 8, historia: 9 },
  config: { blocosNoDia: 3, meta: 0.75, som: true, voz: true, tema: 'leve', minutosRevisao: 45 },
});
const materia = (e: EstadoApp, id: string) => e.materias.find((m) => m.id === id)!;
const questoes = (materiaId: string, aulaId: string, grupo: 'A' | 'B' | 'C' | 'D', feitas: number, acertos: number, extra = {}) =>
  ({ tipo: 'registrarQuestoes' as const, materiaId, aulaId, grupo, feitas, acertos, ...extra });
const celula = (e: EstadoApp, materiaId: string, aulaId: string, grupo: string) =>
  celulas(materia(e, materiaId), e.registros).find((c) => c.aula?.id === aulaId && c.grupo === grupo)!;

/** Português com a sessão 8 (Aula 07) toda feita. */
const portuguesFechado = () => {
  let e = agir(base(), questoes('portugues', '07', 'A', 15, 7));
  e = agir(e, questoes('portugues', '06', 'B', 0, 0));
  return e;
};

describe('registrar questões', () => {
  it('entra na célula e ', () => {
    const e = agir(base(), questoes('portugues', '07', 'A', 15, 7));
    expect(e.registros).toHaveLength(seed.registros.length + 1);
    expect(celula(e, 'portugues', '07', 'A')).toMatchObject({ status: 'feito', feitas: 15, acertos: 7 });
    expect(materia(e, 'portugues').sessaoAtual).toBe(8);
  });

  it('Grupo A abaixo de 15 continua pendente; somando 15, fica feito', () => {
    let e = agir(base(), questoes('portugues', '07', 'A', 4, 2));
    expect(celula(e, 'portugues', '07', 'A')).toMatchObject({ status: 'parcial', faltamQuestoes: 11 });
    e = agir(e, questoes('portugues', '07', 'A', 11, 5));
    expect(celula(e, 'portugues', '07', 'A')).toMatchObject({ status: 'feito', feitas: 15, acertos: 7 });
  });

  it('"Ainda não concluir" soma os números e deixa em andamento', () => {
    const e = agir(base(), questoes('portugues', '07', 'A', 20, 10, { naoConcluir: true }));
    expect(celula(e, 'portugues', '07', 'A')).toMatchObject({ status: 'parcial', emAndamento: true, feitas: 20 });
  });

  it('observação fica no registro', () => {
    const e = agir(base(), questoes('portugues', '07', 'A', 15, 7, { obs: 'errei crase' }));
    expect(e.registros[e.registros.length - 1].obs).toBe('errei crase');
  });
});

describe('Grupo A da próxima aula abre a sessão sozinho', () => {
  it('abre, aparece a B da 07 e soma 1 na aula atual', () => {
    const e = agir(portuguesFechado(), questoes('portugues', '08', 'A', 36, 22));
    const m = materia(e, 'portugues');
    expect(m.sessaoAtual).toBe(9);
    expect(m.ondeParei).toMatchObject({ aulaId: '08', fase: 'questoes' });
    expect(pendentes(m, e.registros).map((c) => `${c.grupo} ${c.aula?.id}`)).toEqual(['B 07', 'C 04']);
    expect(e.aulaAtual?.portugues).toBe(9);
  });

  it('com revisão faltando, espera; ao fazer a última, abre', () => {
    let e = agir(base(), questoes('portugues', '07', 'A', 15, 7));
    e = agir(e, questoes('portugues', '08', 'A', 36, 22));
    expect(materia(e, 'portugues').sessaoAtual).toBe(8);
    e = agir(e, questoes('portugues', '06', 'B', 0, 0));
    expect(materia(e, 'portugues').sessaoAtual).toBe(9);
  });

  it('revisão adiantada não abre sessão', () => {
    const e = agir(portuguesFechado(), questoes('portugues', '07', 'B', 10, 5));
    expect(materia(e, 'portugues').sessaoAtual).toBe(8);
  });

});

describe('desfazer nunca apaga de verdade', () => {
  it('o registro vai para a lixeira, marcado, e a célula volta', () => {
    let e = agir(base(), questoes('portugues', '07', 'A', 15, 7));
    const id = e.registros[e.registros.length - 1].id;
    e = agir(e, { tipo: 'apagarRegistro', id });
    expect(e.registros).toHaveLength(seed.registros.length);
    expect(e.lixeira?.map((r) => r.id)).toEqual([id]);
    expect(e.lixeira?.[0].apagado).toBe(true);
    expect(celula(e, 'portugues', '07', 'A').status).toBe('pendente');
  });

  it('id que não existe não muda nada', () => {
    const e = base();
    expect(agir(e, { tipo: 'apagarRegistro', id: 'nao-existe' })).toEqual(e);
  });
});

// Caso: o cronômetro contou sozinho, D. Constitucional saiu como "completou" e a vez foi para Matemática.
describe('desfazer uma sessão do cronômetro (Histórico)', () => {
  const estudar = (e: EstadoApp, minutos: number, encerrar: boolean, inicio = '2026-11-11T20:00:00') =>
    agir(e, { tipo: 'terminarEstudo', inicio, minutos, tipos: [], encerrar });

  it('a última sessão: sai do histórico, fica guardada como desfeita e o ciclo volta para D. Constitucional', () => {
    const antes = base();
    const feito = estudar(antes, 65, true);
    expect(slotAtual(feito.ciclo)?.rotulo).toBe('Matemática');
    const id = feito.sessoes[0].id;
    const e = agir(feito, { tipo: 'desfazerSessao', id });
    expect(e.sessoes).toEqual([]);
    expect(e.sessoesDesfeitas?.map((s) => s.id)).toEqual([id]);
    expect(e.sessoesDesfeitas?.[0]).toMatchObject({ apagado: true, minutos: 65, materiaId: 'constitucional' });
    expect(e.ciclo).toEqual(antes.ciclo);
  });

  it('Parar e salvar (30 de 65) desfeito: os 30 saem e a vez continua em D. Constitucional com 0 de 65', () => {
    const feito = estudar(base(), 30, false);
    const e = agir(feito, { tipo: 'desfazerSessao', id: feito.sessoes[0].id });
    expect(e.ciclo).toEqual(base().ciclo);
  });

  it('sessão antiga, com outra depois dela: sai do histórico, mas o ciclo NÃO muda', () => {
    let e = estudar(base(), 65, true);
    e = estudar(e, 55, true, '2026-11-11T21:30:00');
    const d = agir(e, { tipo: 'desfazerSessao', id: e.sessoes[0].id });
    expect(d.sessoes.map((s) => s.materiaId)).toEqual(['matematica']);
    expect(d.ciclo).toEqual(e.ciclo);
  });

  it('desfazer a última e depois a anterior: volta um passo de cada vez', () => {
    const antes = base();
    let e = estudar(antes, 65, true);
    e = estudar(e, 55, true, '2026-11-11T21:30:00');
    e = agir(e, { tipo: 'desfazerSessao', id: e.sessoes[1].id });
    expect(slotAtual(e.ciclo)?.rotulo).toBe('Matemática');
    e = agir(e, { tipo: 'desfazerSessao', id: e.sessoes[0].id });
    expect(e.ciclo).toEqual(antes.ciclo);
  });

  it('id que não existe não muda nada', () => {
    const e = estudar(base(), 65, true);
    expect(agir(e, { tipo: 'desfazerSessao', id: 'nao-existe' })).toEqual(e);
  });

  it('outro aparelho ainda tem a sessão: ela não volta para cá', () => {
    const feito = estudar(base(), 65, true);
    const e = agir(feito, { tipo: 'desfazerSessao', id: feito.sessoes[0].id });
    const d = agir(e, { tipo: 'daNuvem', campos: { sessoes: feito.sessoes } });
    expect(d.sessoes).toEqual([]);
  });

  it('desfeita em outro aparelho: sai daqui também', () => {
    const feito = estudar(base(), 65, true);
    const la = agir(feito, { tipo: 'desfazerSessao', id: feito.sessoes[0].id });
    const d = agir(feito, { tipo: 'daNuvem', campos: { sessoesDesfeitas: la.sessoesDesfeitas } });
    expect(d.sessoes).toEqual([]);
    expect(d.sessoesDesfeitas).toHaveLength(1);
  });
});

// Casos, depois do Desfazer.
describe('corrigir os minutos de uma sessão e trazer de volta uma desfeita (Histórico)', () => {
  const estudar = (e: EstadoApp, minutos: number, encerrar: boolean, inicio = '2026-11-11T20:00:00') =>
    agir(e, { tipo: 'terminarEstudo', inicio, minutos, tipos: [], encerrar });

  it('última sessão: contou 65, ele estudou 30: fica 30 (guardando os 65) e a vez volta para D. Constitucional, 30 de 65', () => {
    const feito = estudar(base(), 65, true);
    const e = agir(feito, { tipo: 'corrigirMinutosSessao', id: feito.sessoes[0].id, minutos: 30 });
    expect(e.sessoes[0]).toMatchObject({ minutos: 30, minutosAntes: 65, resultado: 'parcial' });
    expect(slotAtual(e.ciclo)?.rotulo).toBe('D. Constitucional');
    expect(e.ciclo.minutosFeitos).toBe(30);
  });

  it('corrigir duas vezes: "minutosAntes" continua com o primeiro valor', () => {
    let e = estudar(base(), 65, true);
    const id = e.sessoes[0].id;
    e = agir(e, { tipo: 'corrigirMinutosSessao', id, minutos: 30 });
    e = agir(e, { tipo: 'corrigirMinutosSessao', id, minutos: 40 });
    expect(e.sessoes[0]).toMatchObject({ minutos: 40, minutosAntes: 65 });
    expect(e.ciclo.minutosFeitos).toBe(40);
  });

  it('bloco finalizado faltando pouco (55 no relógio, contou 65) corrigido para 50: some o "no relógio"', () => {
    const feito = estudar(base(), 55, true);
    expect(feito.sessoes[0]).toMatchObject({ minutos: 65, minutosReais: 55 });
    const e = agir(feito, { tipo: 'corrigirMinutosSessao', id: feito.sessoes[0].id, minutos: 50 });
    expect(e.sessoes[0].minutosReais).toBeUndefined();
    expect(e.sessoes[0]).toMatchObject({ minutos: 50, minutosAntes: 65 });
  });

  it('sessão antiga, com outra depois: só os minutos mudam; resultado e ciclo ficam', () => {
    let e = estudar(base(), 65, true);
    e = estudar(e, 55, true, '2026-11-11T21:30:00');
    const d = agir(e, { tipo: 'corrigirMinutosSessao', id: e.sessoes[0].id, minutos: 30 });
    expect(d.sessoes[0]).toMatchObject({ minutos: 30, resultado: 'completou' });
    expect(d.ciclo).toEqual(e.ciclo);
  });

  it('zero, negativo, o mesmo valor ou id que não existe: nada muda', () => {
    const e = estudar(base(), 65, true);
    const id = e.sessoes[0].id;
    for (const minutos of [0, -5, 65, NaN]) expect(agir(e, { tipo: 'corrigirMinutosSessao', id, minutos })).toEqual(e);
    expect(agir(e, { tipo: 'corrigirMinutosSessao', id: 'nao-existe', minutos: 30 })).toEqual(e);
  });

  it('trazer de volta: a sessão volta para o tempo, com id novo, e o ciclo NÃO muda', () => {
    const feito = estudar(base(), 65, true);
    const idVelho = feito.sessoes[0].id;
    const desfeito = agir(feito, { tipo: 'desfazerSessao', id: idVelho });
    const e = agir(desfeito, { tipo: 'restaurarSessao', id: idVelho });
    expect(e.sessoes).toHaveLength(1);
    expect(e.sessoes[0]).toMatchObject({ materiaId: 'constitucional', minutos: 65, restauradaDe: idVelho });
    expect(e.sessoes[0].id).not.toBe(idVelho);
    expect(e.sessoes[0]).not.toHaveProperty('apagado');
    expect(e.ciclo).toEqual(desfeito.ciclo);
    // A desfeita continua guardada; trazer de novo não duplica.
    expect(e.sessoesDesfeitas).toHaveLength(1);
    expect(agir(e, { tipo: 'restaurarSessao', id: idVelho })).toEqual(e);
  });

  it('trazer de volta entra na ordem do dia, não no fim', () => {
    let e = estudar(base(), 65, true, '2026-11-10T09:00:00');
    e = estudar(e, 55, true, '2026-11-11T09:00:00');
    const id = e.sessoes[0].id;
    e = agir(agir(e, { tipo: 'desfazerSessao', id }), { tipo: 'restaurarSessao', id });
    expect(e.sessoes.map((s) => s.materiaId)).toEqual(['constitucional', 'matematica']);
  });

  it('a sessão trazida de volta não some quando chega a lista de desfeitas de outro aparelho', () => {
    const feito = estudar(base(), 65, true);
    const id = feito.sessoes[0].id;
    const e = agir(agir(feito, { tipo: 'desfazerSessao', id }), { tipo: 'restaurarSessao', id });
    const d = agir(e, { tipo: 'daNuvem', campos: { sessoesDesfeitas: e.sessoesDesfeitas, sessoes: feito.sessoes } });
    expect(d.sessoes.map((s) => s.restauradaDe)).toEqual([id]);
  });
});

describe('concluir e reabrir uma célula', () => {
  it('liga e desliga a marca no último registro, sem criar linha', () => {
    let e = agir(base(), questoes('portugues', '07', 'A', 20, 10));
    const n = e.registros.length;
    e = agir(e, { tipo: 'marcarConclusao', materiaId: 'portugues', aulaId: '07', grupo: 'A', concluir: false });
    expect(celula(e, 'portugues', '07', 'A').status).toBe('parcial');
    e = agir(e, { tipo: 'marcarConclusao', materiaId: 'portugues', aulaId: '07', grupo: 'A', concluir: true });
    expect(celula(e, 'portugues', '07', 'A')).toMatchObject({ status: 'feito', feitas: 20 });
    expect(e.registros).toHaveLength(n);
  });

  it('célula sem registro não muda', () => {
    const e = base();
    expect(agir(e, { tipo: 'marcarConclusao', materiaId: 'portugues', aulaId: '09', grupo: 'A', concluir: true })).toEqual(e);
  });
});

describe('abrir a próxima sessão', () => {
  it('aula nova: anda uma sessão, fase leitura e soma 1 uma vez', () => {
    const e = agir(base(), { tipo: 'abrirProximaSessao', materiaId: 'portugues' });
    const m = materia(e, 'portugues');
    expect(m.sessaoAtual).toBe(9);
    expect(m.ondeParei).toMatchObject({ aulaId: '08', fase: 'leitura' });
    expect(e.aulaAtual?.portugues).toBe(9);
  });

  it('sessão "—": anda, mas não soma aula nem muda a fase', () => {
    const inicio = base();
    inicio.materias = inicio.materias.map((m) => (m.id === 'historia' ? { ...m, sessaoAtual: 6, ondeParei: undefined } : m));
    const e = agir(inicio, { tipo: 'abrirProximaSessao', materiaId: 'historia' });
    expect(materia(e, 'historia').sessaoAtual).toBe(7);
    expect(materia(e, 'historia').ondeParei).toBeUndefined();
    expect(e.aulaAtual?.historia).toBe(9);
  });
});

describe('Parei em: só um marcador', () => {
  const parei: PareiEm = { aulaId: '09', material: 'PDF leitura normal', pagina: '12', questao: '8', data: '2026-11-05' };
  const comSessao = () => agir(base(), { tipo: 'terminarEstudo', inicio: '2026-11-05T10:00:00', minutos: 30, tipos: [], encerrar: false });

  it('fica na matéria e na sessão, sem mexer em mais nada', () => {
    const antes = comSessao();
    const sessaoId = antes.sessoes[0].id;
    const e = agir(antes, { tipo: 'pareiEm', materiaId: 'portugues', sessaoId, parei });
    const m = materia(e, 'portugues');
    expect(m.pareiEm).toEqual(parei);
    expect(e.sessoes[0].parei).toEqual(parei);
    expect(m.sessaoAtual).toBe(materia(antes, 'portugues').sessaoAtual);
    expect(m.ondeParei).toEqual(materia(antes, 'portugues').ondeParei);
    expect(e.registros).toBe(antes.registros);
    expect(e.ciclo).toBe(antes.ciclo);
  });

  it('"tirar" limpa a linha da matéria e o Histórico continua', () => {
    const antes = comSessao();
    let e = agir(antes, { tipo: 'pareiEm', materiaId: 'portugues', sessaoId: antes.sessoes[0].id, parei });
    e = agir(e, { tipo: 'pareiEm', materiaId: 'portugues', parei: null });
    expect(materia(e, 'portugues').pareiEm).toBeUndefined();
    expect(e.sessoes[0].parei).toEqual(parei);
  });

  it('abrir a próxima sessão não apaga', () => {
    let e = agir(base(), { tipo: 'pareiEm', materiaId: 'portugues', parei });
    e = agir(e, { tipo: 'abrirProximaSessao', materiaId: 'portugues' });
    expect(materia(e, 'portugues').pareiEm).toEqual(parei);
  });
});

describe('sobra pequena em matéria de conta', () => {
  // Caso: Geografia (s3) 43 de 55, parada em 22/11; ele abre o app em 23/11 de manhã.
  const parada = (): EstadoApp => {
    const ciclo = { ...seed.ciclo, indice: seed.ciclo.slots.findIndex((s) => s.id === 's3'), minutosFeitos: 0 };
    return agir({ ...base(), ciclo }, { tipo: 'terminarEstudo', inicio: '2026-11-22T21:00:00', minutos: 43, tipos: [], encerrar: false });
  };

  it('no dia seguinte: a vaga conta como concluída, o ciclo anda e o que foi salvo fica', () => {
    const antes = parada();
    expect(antes.ciclo.minutosFeitos).toBe(43);
    const e = agir(antes, { tipo: 'fecharSobra', agora: '2026-11-23T08:00:00' });
    expect(slotAtual(e.ciclo)?.rotulo).toBe('D. Constitucional');
    expect(e.ciclo.minutosFeitos).toBe(0);
    expect(e.sessoes[0]).toEqual(antes.sessoes[0]); // a sessão de 43 min não muda
    expect(e.sessoes[1]).toMatchObject({ slotId: 's3', minutos: 0, planejado: 12, resultado: 'pulou', sobra: true });
  });

  it('no mesmo dia: nada muda', () => {
    const antes = parada();
    expect(agir(antes, { tipo: 'fecharSobra', agora: '2026-11-22T23:00:00' })).toBe(antes);
  });

  it('rodar de novo não fecha a vaga seguinte (D. Constitucional não é de conta)', () => {
    const e = agir(parada(), { tipo: 'fecharSobra', agora: '2026-11-23T08:00:00' });
    expect(agir(e, { tipo: 'fecharSobra', agora: '2026-11-23T08:05:00' })).toBe(e);
  });

  it('Desfazer a sessão da sobra devolve Geografia com 43 de 55', () => {
    const e = agir(parada(), { tipo: 'fecharSobra', agora: '2026-11-23T08:00:00' });
    const d = agir(e, { tipo: 'desfazerSessao', id: e.sessoes[1].id });
    expect(slotAtual(d.ciclo)?.rotulo).toBe('Geografia');
    expect(d.ciclo.minutosFeitos).toBe(43);
  });
});

describe('cronômetro e ciclo', () => {
  const vaga = slotAtual(seed.ciclo)!;

  it('Parar e salvar: guarda os minutos e o ciclo não anda', () => {
    const e = agir(base(), { tipo: 'terminarEstudo', inicio: '2026-11-05T10:00:00', minutos: 30, tipos: [], encerrar: false });
    expect(e.ciclo.indice).toBe(seed.ciclo.indice);
    expect(e.ciclo.minutosFeitos).toBe(seed.ciclo.minutosFeitos + 30);
    expect(e.sessoes[0]).toMatchObject({ materiaId: vaga.materiaId, minutos: 30, resultado: 'parcial' });
  });

  it('Finalizar bloco antes da hora: "encerrou antes" e o ciclo anda', () => {
    const e = agir(base(), { tipo: 'terminarEstudo', inicio: '2026-11-05T10:00:00', minutos: 10, tipos: [], encerrar: true });
    expect(slotAtual(e.ciclo)?.id).not.toBe(vaga.id);
    expect(e.ciclo.minutosFeitos).toBe(0);
    expect(e.sessoes[0].resultado).toBe('encerrou_antes');
  });

  it('Bloco inteiro: "completou" e o ciclo anda', () => {
    const e = agir(base(), { tipo: 'terminarEstudo', inicio: '2026-11-05T10:00:00', minutos: vaga.minutos - seed.ciclo.minutosFeitos, tipos: [], encerrar: true });
    expect(slotAtual(e.ciclo)?.id).not.toBe(vaga.id);
    expect(e.sessoes[0].resultado).toBe('completou');
  });

  describe('finalizar faltando pouco (tolerância dos Ajustes, padrão 15)', () => {
    const falta = vaga.minutos - seed.ciclo.minutosFeitos;
    const finalizar = (e: EstadoApp, minutos: number) =>
      agir(e, { tipo: 'terminarEstudo', inicio: '2026-11-05T10:00:00', minutos, tipos: [], encerrar: true });

    it('faltando 7 (menos de 15): conta o bloco inteiro e guarda os minutos reais', () => {
      const e = finalizar(base(), falta - 7);
      expect(e.sessoes[0]).toMatchObject({ minutos: falta, minutosReais: falta - 7, resultado: 'completou' });
      expect(slotAtual(e.ciclo)?.id).not.toBe(vaga.id);
    });

    it('faltando exatamente 15: não é "menos que 15", fica o tempo real', () => {
      const e = finalizar(base(), falta - 15);
      expect(e.sessoes[0]).toMatchObject({ minutos: falta - 15, resultado: 'encerrou_antes' });
      expect(e.sessoes[0].minutosReais).toBeUndefined();
    });

    it('tolerância 10: faltando 12 fica o tempo real', () => {
      const e = finalizar(agir(base(), { tipo: 'config', campos: { toleranciaBloco: 10 } }), falta - 12);
      expect(e.sessoes[0]).toMatchObject({ minutos: falta - 12, resultado: 'encerrou_antes' });
    });

    it('desligado (0): nunca arredonda', () => {
      const e = finalizar(agir(base(), { tipo: 'config', campos: { toleranciaBloco: 0 } }), falta - 1);
      expect(e.sessoes[0]).toMatchObject({ minutos: falta - 1, resultado: 'encerrou_antes' });
    });

    it('"Parar e salvar" faltando pouco NÃO conta inteiro (o ciclo nem anda)', () => {
      const e = agir(base(), { tipo: 'terminarEstudo', inicio: '2026-11-05T10:00:00', minutos: falta - 5, tipos: [], encerrar: false });
      expect(e.sessoes[0]).toMatchObject({ minutos: falta - 5, resultado: 'parcial' });
    });

    it('revisão finalizada 40 de 45: conta 45', () => {
      const e = agir(base(), { tipo: 'terminarEstudo', inicio: '2026-11-05T10:00:00', minutos: 40, tipos: ['revisao'], encerrar: true });
      expect(e.sessoes[0]).toMatchObject({ minutos: 45, minutosReais: 40 });
    });

  });

  it('Trocar matéria: a escolhida vem para a vez e nenhuma vaga some', () => {
    const outra = seed.ciclo.slots.find((s) => s.id !== vaga.id && s.materiaId !== vaga.materiaId)!;
    const e = agir(base(), { tipo: 'trocarMateria', slotId: outra.id });
    expect(slotAtual(e.ciclo)?.id).toBe(outra.id);
    expect(e.ciclo.slots.map((s) => s.id).sort()).toEqual(seed.ciclo.slots.map((s) => s.id).sort());
  });

  it('Mudar a ordem do ciclo mantém a vez na mesma vaga', () => {
    const ids = [...seed.ciclo.slots.map((s) => s.id)].reverse();
    const e = agir(base(), { tipo: 'reordenarCiclo', slotIds: ids });
    expect(slotAtual(e.ciclo)?.id).toBe(vaga.id);
    expect(e.ciclo.slots.map((s) => s.id)).toEqual(ids);
  });

  it('Minutos: só a vaga pedida muda e 0 é recusado', () => {
    const e = agir(base(), { tipo: 'minutosVaga', slotId: vaga.id, minutos: 55 });
    expect(e.ciclo.slots.find((s) => s.id === vaga.id)?.minutos).toBe(55);
    seed.ciclo.slots.filter((s) => s.id !== vaga.id).forEach((s) => {
      expect(e.ciclo.slots.find((x) => x.id === s.id)?.minutos).toBe(s.minutos);
    });
    const nada = base();
    expect(agir(nada, { tipo: 'minutosVaga', slotId: vaga.id, minutos: 0 })).toEqual(nada);
  });
});

describe('colocar matéria em guerrilha', () => {
  it('Matemática: modo guerrilha, vaga de 55 vira 45 min e a aba da guerrilha volta a aparecer', () => {
    const antes = { ...base(), config: { ...base().config, abasOcultas: ['Matemática', 'Ética'] } };
    const e = agir(antes, { tipo: 'colocarEmGuerrilha', materiaId: 'matematica' });
    expect(materia(e, 'matematica').modo).toBe('guerrilha');
    expect(e.ciclo.slots.find((s) => s.materiaId === 'matematica')?.minutos).toBe(45);
    expect(e.config.abasOcultas).toEqual(['Ética']);
    // A fila da aula e o resto do ciclo não mudam.
    expect(materia(e, 'matematica').fila).toEqual(materia(antes, 'matematica').fila);
    expect(materia(e, 'matematica').sessaoAtual).toBe(materia(antes, 'matematica').sessaoAtual);
    seed.ciclo.slots.filter((s) => s.materiaId !== 'matematica').forEach((s) => {
      expect(e.ciclo.slots.find((x) => x.id === s.id)?.minutos).toBe(s.minutos);
    });
    expect(slotAtual(e.ciclo)?.id).toBe(slotAtual(antes.ciclo)?.id);
    // Os minutos vão para a cópia dos dados de teste, como no "Minutos por sessão".
  });

  it('Geografia: as duas vagas (55 e 50) viram 45', () => {
    const e = agir(base(), { tipo: 'colocarEmGuerrilha', materiaId: 'geografia' });
    expect(e.ciclo.slots.filter((s) => s.materiaId === 'geografia').map((s) => s.minutos)).toEqual([45, 45]);
  });

  it('Raciocínio Lógico (já em guerrilha, 45 min): nada muda', () => {
    const antes = base();
    expect(agir(antes, { tipo: 'colocarEmGuerrilha', materiaId: 'raciocinio' })).toEqual(antes);
  });
});

describe('registro do fim do bloco', () => {
  const aula = { materiaId: 'portugues', aulaId: '08', material: 'pdf' as const, paginaInicio: 3, paginaFim: 12, grupo: 'A' as const, teoriaFinalizada: false, minutos: 40 };

  it('só leitura: guarda a página e não cria questão', () => {
    const e = agir(base(), { tipo: 'registrarAula', r: { ...aula, feitas: 0, acertos: 0 } });
    expect(e.registros).toHaveLength(seed.registros.length);
    expect(e.registrosAula).toHaveLength(1);
    expect(materia(e, 'portugues').ondeParei).toMatchObject({ aulaId: '08', fase: 'leitura', paginaInicio: 12 });
  });

  it('o registro guarda a sessão do bloco', () => {
    const e = agir(base(), { tipo: 'registrarAula', r: { ...aula, feitas: 0, acertos: 0, sessaoId: 'sessao-1' } });
    expect(e.registrosAula?.[0].sessaoId).toBe('sessao-1');
  });

  it('com questões: entram na célula; teoria finalizada põe em questões', () => {
    const e = agir(base(), { tipo: 'registrarAula', r: { ...aula, feitas: 15, acertos: 9, teoriaFinalizada: true } });
    expect(celula(e, 'portugues', '08', 'A')).toMatchObject({ feitas: 15, acertos: 9 });
    expect(materia(e, 'portugues').ondeParei?.fase).toBe('questoes');
  });

  // terminou a teoria, fez poucas questões e quer continuar depois.
  it('"Ainda não concluir": as questões somam, a teoria termina e a célula fica em andamento', () => {
    const e = agir(base(), { tipo: 'registrarAula', r: { ...aula, feitas: 20, acertos: 12, teoriaFinalizada: true, naoConcluir: true } });
    expect(celula(e, 'portugues', '08', 'A')).toMatchObject({ status: 'parcial', emAndamento: true, feitas: 20, acertos: 12 });
    expect(materia(e, 'portugues').ondeParei?.fase).toBe('questoes');
    expect(e.registrosAula?.[0].naoConcluir).toBe(true);
  });

  it('sem a opção, 2 questões no Grupo A já ficam pendentes (faltam 13)', () => {
    const e = agir(base(), { tipo: 'registrarAula', r: { ...aula, feitas: 2, acertos: 1, teoriaFinalizada: true } });
    expect(celula(e, 'portugues', '08', 'A')).toMatchObject({ status: 'parcial', faltamQuestoes: 13 });
  });

  // Dor dele: já tinha terminado a teoria e o fim do bloco, salvo só com a página, devolvia a aula para Leitura.
  it('teoria já terminada: salvar só a página não devolve a aula para Leitura', () => {
    let e = agir(base(), { tipo: 'registrarAula', r: { ...aula, feitas: 0, acertos: 0, teoriaFinalizada: true } });
    expect(materia(e, 'portugues').ondeParei).toMatchObject({ aulaId: '08', fase: 'questoes' });
    e = agir(e, { tipo: 'registrarAula', r: { ...aula, paginaInicio: 12, paginaFim: 20, feitas: 0, acertos: 0, teoriaFinalizada: false } });
    expect(materia(e, 'portugues').ondeParei).toMatchObject({ aulaId: '08', fase: 'questoes', paginaInicio: 20 });
  });

  it('outra aula sem teoria terminada: volta para Leitura, como antes', () => {
    let e = agir(base(), { tipo: 'registrarAula', r: { ...aula, feitas: 0, acertos: 0, teoriaFinalizada: true } });
    e = agir(e, { tipo: 'registrarAula', r: { ...aula, aulaId: '09', feitas: 0, acertos: 0, teoriaFinalizada: false } });
    expect(materia(e, 'portugues').ondeParei).toMatchObject({ aulaId: '09', fase: 'leitura' });
  });

  // sessão atual fechada, ele leu a aula nova sem apertar "Começar leitura".
  it('leitura da aula nova com a sessão atual fechada abre a sessão, igual ao "Começar leitura"', () => {
    const e = agir(portuguesFechado(), { tipo: 'registrarAula', r: { ...aula, feitas: 0, acertos: 0 } });
    const m = materia(e, 'portugues');
    expect(m.sessaoAtual).toBe(9);
    expect(m.ondeParei).toMatchObject({ aulaId: '08', fase: 'leitura', paginaInicio: 12 });
    expect(e.aulaAtual?.portugues).toBe(9);
  });

  it('leitura com a sessão atual ainda aberta não muda a sessão', () => {
    const e = agir(base(), { tipo: 'registrarAula', r: { ...aula, feitas: 0, acertos: 0 } });
    expect(materia(e, 'portugues').sessaoAtual).toBe(8);
    expect(e.aulaAtual?.portugues).toBe(8);
  });

  it('"Ainda não concluir" vale também se as questões contam num grupo de revisão', () => {
    const e = agir(base(), { tipo: 'registrarAula', r: { ...aula, aulaId: '06', grupo: 'B', feitas: 5, acertos: 4, naoConcluir: true } });
    expect(e.registros[e.registros.length - 1]).toMatchObject({ aulaId: '06', grupo: 'B', feitas: 5, naoConcluir: true });
  });
});

describe('guerrilha', () => {
  const tema = seed.temas[0];

  it('registrar soma no assunto e acaba a escolha feita à mão', () => {
    const inicio = base();
    inicio.config = { ...inicio.config, guerrilhaEscolha: { [tema.aba]: tema.id } };
    const e = agir(inicio, { tipo: 'registrarGuerrilha', temaId: tema.id, feitas: 10, acertos: 7, data: '2026-11-01' });
    expect(e.registrosGuerrilha[e.registrosGuerrilha.length - 1]).toMatchObject({ temaId: tema.id, feitas: 10, acertos: 7, data: '2026-11-01' });
    expect(e.config.guerrilhaEscolha).toEqual({});
  });

  it('excluir só marca e dá para trazer de volta', () => {
    let e = agir(base(), { tipo: 'marcarTemaApagado', id: tema.id, apagado: true });
    expect(e.temas.find((t) => t.id === tema.id)?.apagado).toBe(true);
    expect(e.temas).toHaveLength(seed.temas.length);
    e = agir(e, { tipo: 'marcarTemaApagado', id: tema.id, apagado: false });
    expect(e.temas.find((t) => t.id === tema.id)?.apagado).toBe(false);
  });

  it('link do caderno no TEC: guarda, tira com vazio', () => {
    const campos = { nome: tema.nome, incidencia: tema.incidencia, baseQuestoes: tema.baseQuestoes, foraDoEdital: tema.foraDoEdital };
    const url = 'https://www.tecconcursos.com.br/questoes/cadernos/123456789';
    let e = agir(base(), { tipo: 'editarTema', id: tema.id, campos: { ...campos, cadernoUrl: `  ${url} ` } });
    expect(e.temas.find((t) => t.id === tema.id)?.cadernoUrl).toBe(url);
    e = agir(e, { tipo: 'editarTema', id: tema.id, campos: { ...campos, cadernoUrl: '' } });
    expect(e.temas.find((t) => t.id === tema.id)).not.toHaveProperty('cadernoUrl');
  });
});

describe('ficha da aula', () => {
  // 13/11/2026: campo "Nomes no TEC" na ficha, com os nomes que o TEC usa para os assuntos da aula.
  // Nomes do TEC para D. Administrativo, Aula 02.
  const nomes = 'Órgãos Públicos\nDesconcentração e Descentralização\nContrato de Desempenho';
  const aula02 = (e: EstadoApp) => materia(e, 'administrativo').aulas.find((a) => a.id === '02')!;

  it('Nomes no TEC: guarda o texto com as linhas, não muda o resto da aula', () => {
    const antes = base();
    const e = agir(antes, { tipo: 'editarAula', materiaId: 'administrativo', aulaId: '02', campos: { nomesTec: nomes } });
    expect(aula02(e).nomesTec).toBe(nomes);
    expect({ ...aula02(e), nomesTec: undefined }).toEqual({ ...aula02(antes), nomesTec: undefined });
    expect(e.registros).toBe(antes.registros);
  });

  it('Nomes no TEC: apagar o texto tira o campo; outra aula não ganha nada', () => {
    const com = agir(base(), { tipo: 'editarAula', materiaId: 'administrativo', aulaId: '02', campos: { nomesTec: nomes } });
    const sem = agir(com, { tipo: 'editarAula', materiaId: 'administrativo', aulaId: '02', campos: { nomesTec: undefined } });
    expect(aula02(sem).nomesTec).toBeUndefined();
    expect(materia(com, 'administrativo').aulas.find((a) => a.id === '03')!.nomesTec).toBeUndefined();
  });
});

describe('ficha da aula: nome e tema', () => {
  const aula = (e: EstadoApp, id: string) => materia(e, 'administrativo').aulas.find((a) => a.id === id)!;

  it('corrige o nome (rótulo) e o tema; o id, a ordem e o resto não mudam', () => {
    const antes = base();
    const e = agir(antes, { tipo: 'editarAula', materiaId: 'administrativo', aulaId: '02', campos: { rotulo: '  Aula 2  ', tema: ' Novo tema ' } });
    expect(aula(e, '02').rotulo).toBe('Aula 2');
    expect(aula(e, '02').tema).toBe('Novo tema');
    expect({ ...aula(e, '02'), rotulo: '', tema: '' }).toEqual({ ...aula(antes, '02'), rotulo: '', tema: '' });
    expect(materia(e, 'administrativo').aulas.map((a) => a.id)).toEqual(materia(antes, 'administrativo').aulas.map((a) => a.id));
    expect(aula(e, '03')).toEqual(aula(antes, '03'));
  });

  it('nome em branco não vale (fica o antigo); tema pode ficar vazio', () => {
    const antes = base();
    const e = agir(antes, { tipo: 'editarAula', materiaId: 'administrativo', aulaId: '02', campos: { rotulo: '   ', tema: '' } });
    expect(aula(e, '02').rotulo).toBe(aula(antes, '02').rotulo);
    expect(aula(e, '02').tema).toBe('');
  });
});

describe('dados de outro aparelho', () => {
  it('a parte que chega substitui a daqui; as outras não mudam', () => {
    const e = base();
    const d = agir(e, { tipo: 'daNuvem', campos: { sessoes: [] , aulaAtual: { portugues: 99 } } });
    expect(d.aulaAtual).toEqual({ portugues: 99 });
    expect(d.materias).toBe(e.materias);
  });

  // Caso: um aparelho com dados velhos gravou as matérias inteiras e Constitucional
  // voltou da Aula 12 (lendo) para "Começar leitura".
  it('matérias velhas chegando: a sessão atual não volta, nem a fase nem o Parei em daquela matéria', () => {
    const velho = base();
    const aqui = agir(agir(velho, { tipo: 'abrirProximaSessao', materiaId: 'constitucional' }),
      { tipo: 'pareiEm', materiaId: 'constitucional', parei: { aulaId: '12', pagina: '15', data: '2026-11-08' } });
    const sessao = materia(aqui, 'constitucional').sessaoAtual;
    expect(sessao).toBe(materia(velho, 'constitucional').sessaoAtual + 1);
    const d = agir(aqui, { tipo: 'daNuvem', campos: { materias: JSON.parse(JSON.stringify(velho.materias)) } });
    expect(materia(d, 'constitucional').sessaoAtual).toBe(sessao);
    expect(materia(d, 'constitucional').ondeParei).toMatchObject({ aulaId: '12', fase: 'leitura' });
    expect(materia(d, 'constitucional').pareiEm).toMatchObject({ aulaId: '12', pagina: '15' });
  });

  it('matéria mais adiante no que chegou: vale o que chegou', () => {
    const adiante = agir(base(), { tipo: 'abrirProximaSessao', materiaId: 'constitucional' });
    const d = agir(base(), { tipo: 'daNuvem', campos: { materias: adiante.materias } });
    expect(d.materias).toBe(adiante.materias);
  });

  it('restaurar cópia em outro aparelho continua podendo voltar a sessão (é de propósito)', () => {
    const velho = base();
    const aqui = agir(velho, { tipo: 'abrirProximaSessao', materiaId: 'constitucional' });
    const d = agir(aqui, { tipo: 'daNuvem', campos: { materias: velho.materias, restauracao: 'marca-nova' } });
    expect(materia(d, 'constitucional').sessaoAtual).toBe(materia(velho, 'constitucional').sessaoAtual);
  });

  it('Caderno de erros > "Li hoje": guarda o dia e o de antes; clicar de novo desmarca', () => {
    const chave = 'Raciocínio Lógico|abc123';
    const e1 = agir(base(), { tipo: 'lerFraseCaderno', chave, dia: '2026-12-02', antes: '2026-11-30', em: '2026-12-02T10:00:00.000Z' });
    expect(e1.leiturasCaderno).toEqual({ [chave]: { dia: '2026-12-02', antes: '2026-11-30', em: '2026-12-02T10:00:00.000Z' } });
    // Já marcado hoje: nada muda.
    expect(agir(e1, { tipo: 'lerFraseCaderno', chave, dia: '2026-12-02', antes: '2026-12-02', em: '2026-12-02T10:01:00.000Z' })).toBe(e1);
    // Desmarcar: volta o dia de antes.
    const e2 = agir(e1, { tipo: 'desmarcarFraseCaderno', chave, em: '2026-12-02T10:02:00.000Z' });
    expect(e2.leiturasCaderno![chave]).toEqual({ dia: '2026-11-30', antes: null, em: '2026-12-02T10:02:00.000Z' });
    // Desmarcar o que não está marcado: nada muda.
    expect(agir(base(), { tipo: 'desmarcarFraseCaderno', chave, em: '2026-12-02T10:02:00.000Z' }).leiturasCaderno).toBeUndefined();
  });

  it('Caderno de erros > tempo para ler tudo: guarda cada leitura; a mesma não entra 2 vezes', () => {
    const tempo = { id: 'tl-1', pasta: 'Raciocínio Lógico', dia: '2026-12-02', inicio: '2026-12-02T10:00:00.000Z', segundos: 290, frases: 5 };
    const e1 = agir(base(), { tipo: 'salvarTempoCaderno', tempo });
    expect(e1.temposCaderno).toEqual([tempo]);
    expect(agir(e1, { tipo: 'salvarTempoCaderno', tempo })).toBe(e1);
  });

  it('mudar o futuro da fila funciona; mexer no passado é recusado', () => {
    const m = seed.materias.find((x) => x.id === 'portugues')!;
    const futuro = m.fila.slice(m.sessaoAtual);
    const e = agir(base(), { tipo: 'reordenarFila', materiaId: 'portugues', futuro: [...futuro].reverse() });
    expect(materia(e, 'portugues').fila.slice(0, m.sessaoAtual)).toEqual(m.fila.slice(0, m.sessaoAtual));
    expect(materia(e, 'portugues').fila.slice(m.sessaoAtual)).toEqual([...futuro].reverse());
    const antes = base();
    expect(agir(antes, { tipo: 'reordenarFila', materiaId: 'portugues', futuro: m.fila })).toEqual(antes);
  });
});

// ---------------------------------------------------------------------------
// Versão pública: app vazio + cadastro de matérias, aulas e ciclo (etapa 2)

describe('estado vazio', () => {
  it('nasce sem matérias, registros, temas nem vagas no ciclo', () => {
    const e = estadoVazio();
    expect(e.materias).toEqual([]);
    expect(e.registros).toEqual([]);
    expect(e.temas).toEqual([]);
    expect(e.registrosGuerrilha).toEqual([]);
    expect(e.ciclo).toEqual({ slots: [], indice: 0, minutosFeitos: 0, rodada: 0 });
    expect(e.aulaAtual).toEqual({});
    expect(slotAtual(e.ciclo)).toBeNull();
  });
  it('as ações que mexem no ciclo não quebram com o ciclo vazio', () => {
    const e = estadoVazio();
    expect(agir(e, { tipo: 'pularMateria' })).toEqual(e);
    expect(agir(e, { tipo: 'fecharSobra', agora: '2026-11-23T08:00:00' })).toEqual(e);
    expect(agir(e, { tipo: 'reordenarCiclo', slotIds: [] }).ciclo.slots).toEqual([]);
  });
  it('assuntos da guerrilha funcionam sem nada antes', () => {
    let e = agir(estadoVazio(), { tipo: 'adicionarTema', aba: 'Aba X', nome: ' Assunto 1 ', incidencia: null, baseQuestoes: 0, foraDoEdital: false });
    expect(e.temas).toHaveLength(1);
    expect(e.temas[0]).toMatchObject({ aba: 'Aba X', nome: 'Assunto 1', ordem: 0 });
    const id = e.temas[0].id;
    e = agir(e, { tipo: 'editarTema', id, campos: { nome: 'Assunto A', incidencia: 5, baseQuestoes: 10, foraDoEdital: false } });
    expect(e.temas[0]).toMatchObject({ nome: 'Assunto A', incidencia: 5 });
    e = agir(e, { tipo: 'marcarTemaApagado', id, apagado: true });
    expect(e.temas).toHaveLength(1);
    expect(e.temas[0].apagado).toBe(true);
  });
});

describe('criar matéria', () => {
  const criar = (e: EstadoApp, nome: string, extra = {}) => agir(e, { tipo: 'criarMateria', nome, minutos: 60, modo: 'leitura', deConta: false, ...extra });
  it('cria vazia: id do nome sem acento, sem aulas, fila vazia, sessão 0, aba da guerrilha = nome', () => {
    const e = criar(estadoVazio(), 'Matemática Financeira', { deConta: true, questoesProva: 12, parteProva: 'P1' });
    expect(e.materias).toHaveLength(1);
    expect(e.materias[0]).toEqual({
      id: 'matematica-financeira', nome: 'Matemática Financeira', abaGuerrilha: 'Matemática Financeira', modo: 'leitura',
      aulas: [], fila: [], sessaoAtual: 0, deConta: true, questoesProva: 12, parteProva: 'P1',
    });
  });
  it('não põe a matéria no ciclo sozinha', () => {
    expect(criar(estadoVazio(), 'Português').ciclo.slots).toEqual([]);
  });
  it('id único: nome repetido ganha número; nada do que já existe muda', () => {
    let e = criar(estadoVazio(), 'Direito');
    e = criar(e, 'direito');
    e = criar(e, 'Direito!');
    expect(e.materias.map((m) => m.id)).toEqual(['direito', 'direito-2', 'direito-3']);
  });
  it('nome vazio não cria nada', () => {
    const e = estadoVazio();
    expect(criar(e, '   ')).toBe(e);
  });
  it('a matéria nova entra no ciclo com adicionarAoCiclo', () => {
    let e = criar(estadoVazio(), 'Português');
    e = agir(e, { tipo: 'adicionarAoCiclo', materiaId: 'portugues', minutos: 70 });
    expect(e.ciclo.slots).toHaveLength(1);
    expect(slotAtual(e.ciclo)).toMatchObject({ materiaId: 'portugues', minutos: 70, rotulo: 'Português' });
  });
});

describe('editar matéria', () => {
  const com = () => agir(estadoVazio(), { tipo: 'criarMateria', nome: 'Português', minutos: 70, modo: 'leitura', deConta: false });
  it('muda nome, conta, prova e aba; o id nunca muda', () => {
    const e = agir(com(), { tipo: 'editarMateria', materiaId: 'portugues', campos: { nome: 'Língua Portuguesa', deConta: true, questoesProva: 20, parteProva: 'P2', abaGuerrilha: 'LP' } });
    expect(e.materias[0]).toMatchObject({ id: 'portugues', nome: 'Língua Portuguesa', deConta: true, questoesProva: 20, parteProva: 'P2', abaGuerrilha: 'LP' });
  });
  it('o nome novo vai para o rótulo das vagas que tinham o nome antigo', () => {
    let e = agir(com(), { tipo: 'adicionarAoCiclo', materiaId: 'portugues', minutos: 70 });
    e = agir(e, { tipo: 'editarMateria', materiaId: 'portugues', campos: { nome: 'LP' } });
    expect(e.ciclo.slots[0].rotulo).toBe('LP');
  });
  it('nome vazio é recusado; matéria que não existe não muda nada', () => {
    const e = com();
    expect(agir(e, { tipo: 'editarMateria', materiaId: 'portugues', campos: { nome: ' ' } })).toBe(e);
    expect(agir(e, { tipo: 'editarMateria', materiaId: 'nada', campos: { nome: 'X' } })).toBe(e);
  });
  it('questoesProva vazio tira a matéria da conta da prova', () => {
    let e = agir(com(), { tipo: 'editarMateria', materiaId: 'portugues', campos: { questoesProva: 10 } });
    e = agir(e, { tipo: 'editarMateria', materiaId: 'portugues', campos: { questoesProva: undefined } });
    expect(e.materias[0].questoesProva).toBeUndefined();
  });
});

describe('adicionar aulas (uma por linha)', () => {
  const com = () => agir(estadoVazio(), { tipo: 'criarMateria', nome: 'Direito', minutos: 60, modo: 'leitura', deConta: false });
  const add = (e: EstadoApp, linhas: string[]) => agir(e, { tipo: 'adicionarAulas', materiaId: 'direito', linhas });
  it('cada linha vira uma aula no fim da fila, na ordem; linhas vazias são ignoradas', () => {
    const e = add(com(), ['Aula 00', '', '  Aula 01 - Princípios  ', 'Resumo final']);
    const m = materia(e, 'direito');
    expect(m.aulas.map((a) => [a.rotulo, a.tema])).toEqual([['Aula 00', ''], ['Aula 01', 'Princípios'], ['Resumo final', '']]);
    expect(m.fila).toEqual(m.aulas.map((a) => ({ tipo: 'aula', aulaId: a.id })));
    expect(m.aulas[0]).toMatchObject({ temQuestoes: true, baixaPrioridade: false, incidencia: null, fonteA: 'pdf', fonteRevisao: 'pdf', caderno: { existe: false } });
    expect(new Set(m.aulas.map((a) => a.id)).size).toBe(3);
  });
  it('uma segunda leva entra depois, com ids novos e estáveis (os antigos não mudam)', () => {
    const e1 = add(com(), ['A', 'B']);
    const ids1 = materia(e1, 'direito').aulas.map((a) => a.id);
    const e2 = add(e1, ['C']);
    const m = materia(e2, 'direito');
    expect(m.aulas.slice(0, 2).map((a) => a.id)).toEqual(ids1);
    expect(m.fila.map((f) => (f.tipo === 'aula' ? f.aulaId : '-'))).toEqual(m.aulas.map((a) => a.id));
    expect(new Set(m.aulas.map((a) => a.id)).size).toBe(3);
  });
  it('não mexe na sessão atual nem nas aulas já estudadas', () => {
    let e = add(com(), ['A', 'B']);
    e = agir(e, { tipo: 'abrirProximaSessao', materiaId: 'direito' });
    const antes = materia(e, 'direito');
    const m = materia(add(e, ['C']), 'direito');
    expect(m.sessaoAtual).toBe(antes.sessaoAtual);
    expect(m.fila.slice(0, 2)).toEqual(antes.fila);
  });
  it('a matéria fica válida para o motor', () => {
    expect(validarMateria(materia(add(com(), ['A', 'B']), 'direito'))).toEqual([]);
  });
});

describe('juntar aulas', () => {
  const com = () => agir(agir(estadoVazio(), { tipo: 'criarMateria', nome: 'Direito', minutos: 60, modo: 'leitura', deConta: false }),
    { tipo: 'adicionarAulas', materiaId: 'direito', linhas: ['Aula 10', 'Aula 11 - Tema B', 'Aula 12 - Tema C', 'Aula 13', 'Aula 14'] });
  const ids = (e: EstadoApp) => materia(e, 'direito').aulas.map((a) => a.id);
  it('junta as escolhidas numa aula nova no lugar da primeira, guardando as antigas em `juntou`', () => {
    const e0 = com();
    const [a0, a1, a2, a3, a4] = ids(e0);
    const e = agir(e0, { tipo: 'juntarAulas', materiaId: 'direito', aulaIds: [a2, a3] });
    const m = materia(e, 'direito');
    const nova = m.aulas.find((a) => a.juntou)!;
    expect(nova.rotulo).toBe('Aula 12 + 13');
    expect(nova.juntou!.map((x) => x.id)).toEqual([a2, a3]);
    expect(m.fila.map((f) => (f.tipo === 'aula' ? f.aulaId : '-'))).toEqual([a0, a1, nova.id, a4]);
    expect(m.aulas.map((a) => a.id).sort()).toEqual([a0, a1, a4, nova.id].sort());
    expect(validarMateria(m)).toEqual([]);
  });
  it('recusa (nada muda) se alguma já foi aberta', () => {
    let e = com();
    e = agir(e, { tipo: 'abrirProximaSessao', materiaId: 'direito' });
    const [a0, a1] = ids(e);
    expect(agir(e, { tipo: 'juntarAulas', materiaId: 'direito', aulaIds: [a0, a1] })).toBe(e);
  });
  it('recusa se alguma já tem registro, mesmo sem ter sido aberta', () => {
    let e = com();
    const [, a1, a2] = ids(e);
    e = agir(e, questoes('direito', a1, 'A', 5, 3));
    expect(agir(e, { tipo: 'juntarAulas', materiaId: 'direito', aulaIds: [a1, a2] })).toBe(e);
  });
  it('recusa menos de 2 aulas, aula repetida ou que não existe', () => {
    const e = com();
    const [a0, a1] = ids(e);
    expect(agir(e, { tipo: 'juntarAulas', materiaId: 'direito', aulaIds: [a0] })).toBe(e);
    expect(agir(e, { tipo: 'juntarAulas', materiaId: 'direito', aulaIds: [a0, a0] })).toBe(e);
    expect(agir(e, { tipo: 'juntarAulas', materiaId: 'direito', aulaIds: [a0, 'nada'] })).toBe(e);
    expect(agir(e, { tipo: 'juntarAulas', materiaId: 'nada', aulaIds: [a0, a1] })).toBe(e);
  });
});

describe('tirar aula da fila', () => {
  const com = () => agir(agir(estadoVazio(), { tipo: 'criarMateria', nome: 'Direito', minutos: 60, modo: 'leitura', deConta: false }),
    { tipo: 'adicionarAulas', materiaId: 'direito', linhas: ['A', 'B', 'C'] });
  const ids = (e: EstadoApp) => materia(e, 'direito').aulas.map((a) => a.id);
  it('sai da fila e fica no catálogo com apagado: true (nunca se apaga dado)', () => {
    const e0 = com();
    const [a, b, c] = ids(e0);
    const e = agir(e0, { tipo: 'tirarAula', materiaId: 'direito', aulaId: b });
    const m = materia(e, 'direito');
    expect(m.fila.map((f) => (f.tipo === 'aula' ? f.aulaId : '-'))).toEqual([a, c]);
    expect(m.aulas).toHaveLength(3);
    expect(m.aulas.find((x) => x.id === b)!.apagado).toBe(true);
    expect(validarMateria(m)).toEqual([]);
  });
  it('recusa aula já aberta', () => {
    let e = com();
    e = agir(e, { tipo: 'abrirProximaSessao', materiaId: 'direito' });
    expect(agir(e, { tipo: 'tirarAula', materiaId: 'direito', aulaId: ids(e)[0] })).toBe(e);
  });
  it('recusa aula que já tem registro', () => {
    let e = com();
    const b = ids(e)[1];
    e = agir(e, questoes('direito', b, 'A', 2, 1));
    expect(agir(e, { tipo: 'tirarAula', materiaId: 'direito', aulaId: b })).toBe(e);
  });
  it('recusa aula que não existe ou que já foi tirada', () => {
    const e0 = com();
    expect(agir(e0, { tipo: 'tirarAula', materiaId: 'direito', aulaId: 'nada' })).toBe(e0);
    const e = agir(e0, { tipo: 'tirarAula', materiaId: 'direito', aulaId: ids(e0)[2] });
    expect(agir(e, { tipo: 'tirarAula', materiaId: 'direito', aulaId: ids(e0)[2] })).toBe(e);
  });
});

describe('tirar vaga do ciclo', () => {
  const com = () => {
    let e = estadoVazio();
    for (const [id, nome] of [['a', 'A'], ['b', 'B'], ['c', 'C']]) {
      e = agir(e, { tipo: 'criarMateria', nome, minutos: 60, modo: 'leitura', deConta: false });
      e = agir(e, { tipo: 'adicionarAoCiclo', materiaId: id, minutos: 60 });
    }
    return e;
  };
  const rot = (e: EstadoApp) => e.ciclo.slots.map((s) => s.materiaId);
  it('tirar vaga antes da atual: a vez continua na mesma vaga', () => {
    let e = com();
    e = { ...e, ciclo: { ...e.ciclo, indice: 2, minutosFeitos: 20 } };
    const n = agir(e, { tipo: 'tirarDoCiclo', slotId: e.ciclo.slots[0].id });
    expect(rot(n)).toEqual(['b', 'c']);
    expect(slotAtual(n.ciclo)!.materiaId).toBe('c');
    expect(n.ciclo.minutosFeitos).toBe(20);
  });
  it('tirar vaga depois da atual: nada muda na vez', () => {
    let e = com();
    e = { ...e, ciclo: { ...e.ciclo, indice: 0, minutosFeitos: 20 } };
    const n = agir(e, { tipo: 'tirarDoCiclo', slotId: e.ciclo.slots[2].id });
    expect(rot(n)).toEqual(['a', 'b']);
    expect(n.ciclo).toMatchObject({ indice: 0, minutosFeitos: 20 });
  });
  it('tirar a vaga atual: a próxima assume, do zero', () => {
    let e = com();
    e = { ...e, ciclo: { ...e.ciclo, indice: 1, minutosFeitos: 20 } };
    const n = agir(e, { tipo: 'tirarDoCiclo', slotId: e.ciclo.slots[1].id });
    expect(rot(n)).toEqual(['a', 'c']);
    expect(slotAtual(n.ciclo)!.materiaId).toBe('c');
    expect(n.ciclo.minutosFeitos).toBe(0);
  });
  it('tirar a atual quando é a última: a vez volta para a primeira', () => {
    let e = com();
    e = { ...e, ciclo: { ...e.ciclo, indice: 2, minutosFeitos: 5 } };
    const n = agir(e, { tipo: 'tirarDoCiclo', slotId: e.ciclo.slots[2].id });
    expect(slotAtual(n.ciclo)!.materiaId).toBe('a');
    expect(n.ciclo).toMatchObject({ indice: 0, minutosFeitos: 0 });
  });
  it('tirar a única vaga deixa o ciclo vazio; as sessões antigas ficam no histórico', () => {
    let e = agir(agir(estadoVazio(), { tipo: 'criarMateria', nome: 'A', minutos: 60, modo: 'leitura', deConta: false }), { tipo: 'adicionarAoCiclo', materiaId: 'a', minutos: 60 });
    e = agir(e, { tipo: 'terminarEstudo', inicio: '2026-11-05T10:00:00', minutos: 20, tipos: [], encerrar: false });
    const n = agir(e, { tipo: 'tirarDoCiclo', slotId: e.ciclo.slots[0].id });
    expect(n.ciclo).toMatchObject({ slots: [], indice: 0, minutosFeitos: 0 });
    expect(n.sessoes).toHaveLength(1);
  });
  it('vaga que não existe: nada muda', () => {
    const e = com();
    expect(agir(e, { tipo: 'tirarDoCiclo', slotId: 'nada' })).toBe(e);
  });
});

describe('arquivar matéria', () => {
  const com = () => {
    let e = estadoVazio();
    for (const [id, nome] of [['a', 'A'], ['b', 'B']]) {
      e = agir(e, { tipo: 'criarMateria', nome, minutos: 60, modo: 'leitura', deConta: false });
      e = agir(e, { tipo: 'adicionarAoCiclo', materiaId: id, minutos: 60 });
    }
    return e;
  };
  it('marca arquivada, tira as vagas do ciclo e não apaga a matéria', () => {
    const e = com();
    const n = agir(e, { tipo: 'arquivarMateria', materiaId: 'a' });
    expect(n.materias.find((m) => m.id === 'a')).toMatchObject({ arquivada: true, nome: 'A' });
    expect(n.materias).toHaveLength(2);
    expect(n.ciclo.slots.map((s) => s.materiaId)).toEqual(['b']);
  });
  it('arquiva também a matéria que já estava fora do ciclo', () => {
    const e = com();
    const fora = agir(e, { tipo: 'tirarDoCiclo', slotId: e.ciclo.slots[0].id });
    expect(agir(fora, { tipo: 'arquivarMateria', materiaId: 'a' }).materias[0].arquivada).toBe(true);
  });
  it('desarquivar volta a matéria para a lista (sem vaga no ciclo)', () => {
    const n = agir(agir(com(), { tipo: 'arquivarMateria', materiaId: 'a' }), { tipo: 'desarquivarMateria', materiaId: 'a' });
    expect(n.materias[0].arquivada).toBeFalsy();
    expect(n.ciclo.slots.map((s) => s.materiaId)).toEqual(['b']);
  });
  it('matéria que não existe, ou já arquivada: nada muda', () => {
    const e = com();
    expect(agir(e, { tipo: 'arquivarMateria', materiaId: 'nada' })).toBe(e);
    const n = agir(e, { tipo: 'arquivarMateria', materiaId: 'a' });
    expect(agir(n, { tipo: 'arquivarMateria', materiaId: 'a' })).toBe(n);
    expect(agir(e, { tipo: 'desarquivarMateria', materiaId: 'a' })).toBe(e);
  });
  it('não perde sessões nem registros', () => {
    let e = com();
    e = agir(e, { tipo: 'terminarEstudo', inicio: '2026-11-05T10:00:00', minutos: 20, tipos: [], encerrar: false });
    const n = agir(e, { tipo: 'arquivarMateria', materiaId: 'a' });
    expect(n.sessoes).toHaveLength(e.sessoes.length);
    expect(n.registros).toEqual(e.registros);
  });
});

describe('ajustes da prova', () => {
  it('dataProva e mostrarNotaEstimada vão no config', () => {
    const e = agir(estadoVazio(), { tipo: 'config', campos: { dataProva: '2027-05-10', mostrarNotaEstimada: true } });
    expect(e.config).toMatchObject({ dataProva: '2027-05-10', mostrarNotaEstimada: true });
    expect(estadoVazio().config.mostrarNotaEstimada).toBeUndefined();
  });
});
