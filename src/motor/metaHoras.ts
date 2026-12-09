// "Horas no dia".
//
// Em vez de dizer quantos blocos quer, ele diz quantas horas quer estudar (ex.: 4h).
// O app monta os blocos do ciclo até passar das horas e marca, em amarelo, o ponto onde a meta cai.
// Ex.: começando em Matéria A (60), Matéria B (60), Matéria C (60), Matéria D (80):
//   4h = 240 min → 4 blocos; a meta cai em Matéria D, com 60 de 80 min.
// O que ele já estudou hoje conta: estudou 1h de manhã, à tarde faltam 3h.
// Chegando na marca, o cronômetro pergunta se continua até o fim do bloco ou para ali.

import { diaLocal } from './analise';
import { EstadoCiclo, proximasVagas, SessaoEstudo } from './ciclo';

/** Limite de blocos que a meta pode montar (para não fazer uma lista sem fim). */
export const MAX_BLOCOS_META = 20;

export interface MetaDoDia {
  /** Minutos que ainda faltam hoje para a meta (meta - já estudado hoje). */
  faltaMin: number;
  /** Quantos blocos o cronômetro monta. */
  blocos: number;
  /** Onde a meta cai, em minutos desde o começo do cronômetro. null = já batida ou não coube. */
  marcaMin: number | null;
  /** Em qual bloco (0 = o primeiro) a meta cai. */
  indiceBloco: number | null;
  /** Minutos dentro desse bloco em que a meta cai (ex.: 50 de 60). */
  minutosNoBloco: number | null;
  /** A meta cai bem no fim do último bloco (não precisa perguntar: o dia acaba ali). */
  noFim: boolean;
}

/**
 * Blocos para estudar `metaMin` no dia, já tendo estudado `jaHojeMin`.
 * Pega as próximas vagas do ciclo (a 1ª é o que falta da matéria atual) até a soma alcançar o que falta.
 * Meta já batida hoje: 0 blocos, sem marca (quem chama decide o que mostrar).
 */
export function metaDoDia(e: EstadoCiclo, metaMin: number, jaHojeMin = 0, max = MAX_BLOCOS_META): MetaDoDia {
  const faltaMin = Math.max(0, Math.round(metaMin - jaHojeMin));
  const vazio = { faltaMin, blocos: 0, marcaMin: null, indiceBloco: null, minutosNoBloco: null, noFim: false };
  if (faltaMin <= 0) return vazio;
  let soma = 0;
  const vagas = proximasVagas(e, max);
  for (let i = 0; i < vagas.length; i++) {
    const antes = soma;
    soma += vagas[i].minutos;
    if (soma >= faltaMin) {
      return { faltaMin, blocos: i + 1, marcaMin: faltaMin, indiceBloco: i, minutosNoBloco: faltaMin - antes, noFim: soma === faltaMin };
    }
  }
  // Não coube em `max` blocos: monta o máximo, sem marca.
  return { ...vazio, blocos: vagas.length };
}

/** 240 → "4h", 270 → "4h30", 45 → "45 min". */
export function textoHoras(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (!h) return `${m} min`;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

/** Hora em que o dia de estudo vira: estudar à 1h da manhã ainda conta para o dia anterior. */
export const HORA_VIRADA_DIA = 3;

/** Dia de estudo (AAAA-MM-DD, hora do aparelho) de um momento: antes das 3h é o dia anterior. */
export function diaDeEstudo(iso: string): string {
  return diaLocal(new Date(new Date(iso).getTime() - HORA_VIRADA_DIA * 3600000).toISOString());
}

/** Minutos que contam já estudados no dia de estudo `dia` (AAAA-MM-DD), somando as sessões que começaram nele. */
export function minutosNoDia(sessoes: Pick<SessaoEstudo, 'inicio' | 'minutos'>[], dia: string): number {
  return sessoes.reduce((t, s) => t + (diaDeEstudo(s.inicio) === dia ? s.minutos : 0), 0);
}

/**
 * Blocos já terminados no dia de estudo `dia`: sessões que andaram o ciclo (completou ou "Terminei por hoje").
 * "Parar e salvar" (parcial) não conta: o bloco continua. Pular a vaga não conta: não houve estudo.
 */
export function blocosFeitosNoDia(sessoes: Pick<SessaoEstudo, 'inicio' | 'resultado'>[], dia: string): number {
  return sessoes.filter((s) => (s.resultado === 'completou' || s.resultado === 'encerrou_antes') && diaDeEstudo(s.inicio) === dia).length;
}

/**
 * Como o dia é montado, pelos Ajustes: por blocos (o de sempre) ou por horas.
 * Por blocos, os já feitos hoje saem da conta (5 no dia, 3 feitos = 2); com todos feitos, volta ao todo.
 * Por horas com a meta já batida hoje: volta aos "Blocos no dia", sem marca.
 */
export function montarPorConfig(
  e: EstadoCiclo,
  config: { blocosNoDia: number; blocosEscolhido?: boolean; diaPor?: 'blocos' | 'horas'; horasNoDia?: number },
  jaHojeMin: number,
  jaHojeBlocos = 0,
): { blocos: number; meta: MetaDoDia | null } {
  // Com uma matéria só no ciclo e sem a pessoa ter escolhido os blocos, o padrão é 1 bloco (não 3 horas da mesma matéria).
  const total = new Set(e.slots.map((s) => s.materiaId)).size === 1 && !config.blocosEscolhido ? 1 : config.blocosNoDia;
  if (config.diaPor !== 'horas' || !config.horasNoDia) {
    const faltam = total - jaHojeBlocos;
    return { blocos: faltam > 0 ? faltam : total, meta: null };
  }
  const meta = metaDoDia(e, config.horasNoDia * 60, jaHojeMin);
  return meta.blocos ? { blocos: meta.blocos, meta } : { blocos: total, meta };
}
