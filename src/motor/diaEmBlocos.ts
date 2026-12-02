// Blocos do cronômetro caveira, montados pelo CICLO: cada bloco é a próxima matéria do ciclo, com o tempo dela.
//   - O 1º bloco vem só com o que FALTA (se ontem parou em 30 de 70, o bloco é de 40 min).
//   - Matéria em modo guerrilha (terminada) vira bloco de revisão (violeta, ↻), com o tempo de revisão (45 min).
// Na tela não dá mais para tocar no bloco e trocar leitura <-> revisão.
// `alternarTipo` ficou só para os testes da conta (ciclo.test.ts); nenhuma tela chama.

import { EstadoCiclo, proximasVagas } from './ciclo';
import { Materia } from './tipos';
import { makePlan, Plano, TipoBloco } from '../caveira/plano';

export interface BlocoDoDia {
  slotId: string;
  materiaId: string;
  rotulo: string;
  minutos: number;
  tipo: TipoBloco;
  /** Tempo do bloco como leitura (o que a vaga do ciclo pede). Volta a ser este ao desfazer a revisão. */
  minutosLeitura: number;
}

export const MINUTOS_REVISAO_PADRAO = 45;

/** Troca o bloco entre leitura e revisão (cor + tempo). Sem uso nas telas desde 27/10/2026. */
export function alternarTipo(b: BlocoDoDia, minutosRevisao = MINUTOS_REVISAO_PADRAO): BlocoDoDia {
  return b.tipo === 'leitura'
    ? { ...b, tipo: 'revisao', minutos: minutosRevisao }
    : { ...b, tipo: 'leitura', minutos: b.minutosLeitura };
}

export function montarDia(e: EstadoCiclo, materias: Materia[], blocos: number): BlocoDoDia[] {
  return proximasVagas(e, blocos).map(({ slot, minutos }) => {
    const m = materias.find((x) => x.id === slot.materiaId);
    return {
      slotId: slot.id,
      materiaId: slot.materiaId,
      rotulo: slot.rotulo,
      minutos,
      minutosLeitura: minutos,
      tipo: m?.modo === 'guerrilha' ? 'revisao' : 'leitura',
    };
  });
}

export function planoDoDia(blocos: BlocoDoDia[]): Plano {
  return makePlan(blocos.map((b) => Math.round(b.minutos * 60)));
}
