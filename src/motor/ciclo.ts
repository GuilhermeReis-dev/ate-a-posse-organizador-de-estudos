// Ciclo de estudos (a lista de matérias do ciclo).
//
// Regras:
// - O ciclo é uma lista de "vagas" (slots), cada uma com uma matéria e os minutos dela.
//   A mesma matéria pode aparecer duas vezes (Geografia e Geografia (2)).
// - Estudar MENOS que o tempo da vaga NÃO anda o ciclo: fica salvo "30 de 70 min"
//   e da próxima vez o app continua na mesma matéria, faltando 40 min.
// - Completou o tempo => o ciclo anda para a próxima vaga. Minutos a mais NÃO passam
//   para a próxima matéria (cada matéria começa do zero).
// - Também dá para encerrar a vaga antes (botão "Terminei por hoje com esta matéria")
//   ou pular a vaga. Tudo fica no histórico.

import { PareiEm } from './pareiEm';

export interface SlotCiclo {
  id: string;
  materiaId: string;
  /** Texto da tela, ex.: "Geografia (2)". */
  rotulo: string;
  minutos: number;
}

export interface EstadoCiclo {
  slots: SlotCiclo[];
  /** Índice da vaga atual em `slots`. */
  indice: number;
  /** Minutos já estudados na vaga atual (o "30" de "30 de 70"). */
  minutosFeitos: number;
  /** Quantas voltas completas no ciclo. */
  rodada: number;
}

export type TipoSessao = 'leitura' | 'questoes' | 'revisao' | 'guerrilha';

/** Uma sessão de estudo (uma vez que o cronômetro rodou para uma matéria). Vai para o histórico. */
export interface SessaoEstudo {
  id: string;
  slotId: string;
  materiaId: string;
  /** ISO com fuso. */
  inicio: string;
  fim: string;
  /** Minutos realmente estudados (pausas não contam). */
  minutos: number;
  /** Minutos que a vaga pedia quando a sessão começou (o que faltava). */
  planejado: number;
  tipos: TipoSessao[];
  aulaId?: string;
  obs?: string;
  /** "Parei em" digitado no fim deste bloco (aparece no Histórico). */
  parei?: PareiEm;
  /**
   * Minutos de verdade no relógio, quando o bloco foi finalizado faltando menos que a tolerância
   * e por isso `minutos` conta o bloco inteiro (motor/blocoInteiro.ts). Sem este campo: `minutos` é o real.
   */
  minutosReais?: number;
  /** Minutos que a sessão tinha antes de ele corrigir à mão no Histórico (guarda o primeiro valor). */
  minutosAntes?: number;
  /** Sessão trazida de volta da lista de desfeitas: o id da desfeita. */
  restauradaDe?: string;
  /**
   * Vaga fechada sozinha por sobra pequena em matéria de conta (motor/sobra.ts, 23/11/2026): sessão de 0 min,
   * `resultado` 'pulou', `planejado` = o que faltava. Desfazer devolve a vaga com os minutos de antes.
   */
  sobra?: true;
  /** Como a sessão terminou para o ciclo. */
  resultado: 'parcial' | 'completou' | 'encerrou_antes' | 'pulou';
}

export function slotAtual(e: EstadoCiclo): SlotCiclo | null {
  return e.slots.length ? e.slots[e.indice % e.slots.length] : null;
}

export function faltaNoAtual(e: EstadoCiclo): number {
  const s = slotAtual(e);
  return s ? Math.max(0, s.minutos - e.minutosFeitos) : 0;
}

function avancar(e: EstadoCiclo): EstadoCiclo {
  const prox = e.indice + 1;
  const volta = prox >= e.slots.length;
  return { ...e, indice: volta ? 0 : prox, minutosFeitos: 0, rodada: e.rodada + (volta ? 1 : 0) };
}

/** Soma minutos na vaga atual. Se completou, anda. Devolve o novo estado e o que aconteceu. */
export function registrarMinutos(
  e: EstadoCiclo,
  minutos: number,
): { estado: EstadoCiclo; resultado: 'parcial' | 'completou' } {
  const s = slotAtual(e);
  if (!s) return { estado: e, resultado: 'parcial' };
  const total = e.minutosFeitos + Math.max(0, minutos);
  if (total >= s.minutos) return { estado: avancar(e), resultado: 'completou' };
  return { estado: { ...e, minutosFeitos: total }, resultado: 'parcial' };
}

/** "Terminei por hoje com esta matéria": anda o ciclo mesmo sem completar o tempo. */
export function encerrarAntes(e: EstadoCiclo): EstadoCiclo {
  return avancar(e);
}

/** Pula a vaga atual sem estudar. */
export function pular(e: EstadoCiclo): EstadoCiclo {
  return avancar(e);
}

/**
 * As próximas k vagas a partir da atual. A primeira vem com o que FALTA (não o total).
 * É isso que vira os blocos do cronômetro caveira no "Dia em blocos".
 */
export function proximasVagas(e: EstadoCiclo, k: number): { slot: SlotCiclo; minutos: number }[] {
  const out: { slot: SlotCiclo; minutos: number }[] = [];
  if (!e.slots.length) return out;
  for (let i = 0; i < k; i++) {
    const slot = e.slots[(e.indice + i) % e.slots.length];
    out.push({ slot, minutos: i === 0 ? faltaNoAtual(e) : slot.minutos });
  }
  return out;
}

/**
 * Desfazer uma sessão: devolve o ciclo como estava ANTES dela (a vez volta para a vaga da sessão, com os
 * minutos que ela já tinha). Só faz sentido para a última sessão: depois dela o ciclo já seguiu outro caminho.
 * A conta sai do que a sessão guardou: `planejado` é o que faltava na vaga quando ela começou.
 * Vaga que não existe mais: null (não dá para voltar).
 */
export function voltarSessao(e: EstadoCiclo, s: Pick<SessaoEstudo, 'slotId' | 'planejado' | 'resultado'>): EstadoCiclo | null {
  const indice = e.slots.findIndex((x) => x.id === s.slotId);
  if (indice < 0) return null;
  const andou = s.resultado !== 'parcial';
  // A última vaga andou para a primeira: aquela volta completa também é desfeita.
  const deuAVolta = andou && indice === e.slots.length - 1;
  return {
    ...e,
    indice,
    minutosFeitos: Math.max(0, e.slots[indice].minutos - s.planejado),
    rodada: Math.max(0, e.rodada - (deuAVolta ? 1 : 0)),
  };
}

/**
 * Corrigir os minutos da ÚLTIMA sessão (ex.: o relógio contou 70, ele estudou 30): refaz o que ela fez no ciclo.
 * `alvo` = minutos que completam o bloco (o que faltava na vaga; no bloco de revisão, o tempo da revisão).
 * - chegou no alvo: "completou" e o ciclo fica uma vaga depois da dela;
 * - ficou abaixo e ele tinha FINALIZADO o bloco antes da hora ("encerrou antes"): continua assim, o ciclo não muda;
 * - ficou abaixo nos outros casos: vira "parcial" e a vez volta para a vaga dela, com os minutos certos.
 * Vaga que não existe mais: null (só os minutos mudam).
 */
export function corrigirSessao(
  e: EstadoCiclo,
  s: Pick<SessaoEstudo, 'slotId' | 'planejado' | 'resultado'>,
  minutos: number,
  alvo: number,
): { ciclo: EstadoCiclo; resultado: SessaoEstudo['resultado'] } | null {
  const antes = voltarSessao(e, s);
  if (!antes || s.resultado === 'pulou') return null;
  if (minutos >= alvo) return { ciclo: avancar(antes), resultado: 'completou' };
  if (s.resultado === 'encerrou_antes') return { ciclo: e, resultado: 'encerrou_antes' };
  return { ciclo: { ...antes, minutosFeitos: antes.minutosFeitos + Math.max(0, minutos) }, resultado: 'parcial' };
}
