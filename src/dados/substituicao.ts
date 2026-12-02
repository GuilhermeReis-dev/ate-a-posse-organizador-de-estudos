// Substituir matéria (em teste): estudar outra matéria agora sem mudar a ordem do ciclo de vez.
// Só nesta volta, a matéria escolhida vem para a vez de agora e a da vez vai para o lugar dela.
// Quando a da vez passa pelo lugar novo, a ordem volta à original sozinha (ninguém perde a vez).
// Sem React e sem Firebase: dá para testar (substituicao.test.ts).

import type { SlotCiclo } from '../motor/ciclo';
import type { EstadoApp } from './estado';

export interface Substituicao {
  /** Vaga que passou a ser a da vez agora. */
  agoraSlotId: string;
  /** Vaga que era a da vez e foi para o lugar da escolhida. */
  trocadaSlotId: string;
  /** Ordem das vagas antes da troca (volta a ela no fim). */
  ordemOriginal: string[];
  /** Minutos que a trocada já tinha feito; voltam quando chegar a vez dela. */
  minutosGuardados: number;
  /** A trocada já chegou na vez dela (no lugar novo). */
  chegou: boolean;
  em: string;
}

type ComCiclo = Pick<EstadoApp, 'ciclo' | 'substituicao'>;

export function substituir<T extends ComCiclo>(e: T, slotId: string, agora = new Date()): T {
  if (e.substituicao) return e; // uma de cada vez
  const n = e.ciclo.slots.length;
  const atual = e.ciclo.indice % n;
  const alvo = e.ciclo.slots.findIndex((s) => s.id === slotId);
  if (alvo < 0 || alvo === atual) return e;
  const trocada = e.ciclo.slots[atual];
  const slots = [...e.ciclo.slots];
  [slots[atual], slots[alvo]] = [slots[alvo], slots[atual]];
  return {
    ...e,
    ciclo: { ...e.ciclo, slots, indice: atual, minutosFeitos: 0 },
    substituicao: {
      agoraSlotId: slotId, trocadaSlotId: trocada.id, ordemOriginal: e.ciclo.slots.map((s) => s.id),
      minutosGuardados: e.ciclo.minutosFeitos, chegou: false, em: agora.toISOString(),
    },
  };
}

const naOrdem = (ids: string[], slots: SlotCiclo[]) =>
  ids.map((id) => slots.find((s) => s.id === id)).filter((s): s is SlotCiclo => !!s);

/** Só enquanto a escolhida ainda é a da vez: volta a ordem e a vez para a trocada (com os minutos dela). */
export function desfazerSubstituicao<T extends ComCiclo>(e: T): T {
  const sub = e.substituicao;
  if (!sub) return e;
  const slots = naOrdem(sub.ordemOriginal, e.ciclo.slots);
  if (slots.length !== e.ciclo.slots.length) return { ...e, substituicao: null };
  const indice = Math.max(0, slots.findIndex((s) => s.id === sub.trocadaSlotId));
  return { ...e, ciclo: { ...e.ciclo, slots, indice, minutosFeitos: sub.minutosGuardados }, substituicao: null };
}

/**
 * Depois de cada ação: quando a trocada chega na vez dela, devolve os minutos guardados;
 * quando ela passa (o ciclo anda), a ordem volta à original, sem mudar a vez de ninguém.
 */
export function acompanharSubstituicao<T extends ComCiclo>(e: T): T {
  const sub = e.substituicao;
  if (!sub || !e.ciclo.slots.length) return e;
  const atual = e.ciclo.slots[e.ciclo.indice % e.ciclo.slots.length];
  if (!sub.chegou && atual.id === sub.trocadaSlotId) {
    return { ...e, ciclo: { ...e.ciclo, minutosFeitos: Math.max(e.ciclo.minutosFeitos, sub.minutosGuardados) }, substituicao: { ...sub, chegou: true } };
  }
  if (sub.chegou && atual.id !== sub.trocadaSlotId) {
    const slots = naOrdem(sub.ordemOriginal, e.ciclo.slots);
    if (slots.length !== e.ciclo.slots.length) return { ...e, substituicao: null };
    return { ...e, ciclo: { ...e.ciclo, slots, indice: slots.findIndex((s) => s.id === atual.id) }, substituicao: null };
  }
  return e;
}
