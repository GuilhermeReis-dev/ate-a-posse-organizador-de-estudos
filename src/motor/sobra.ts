// Sobra pequena em matéria de conta.
//
// Em matéria que exige conta, poucos minutos não dão para uma bateria de questões. Se a vaga ficou parada
// num dia anterior faltando MENOS que a tolerância dos Ajustes (a mesma do "Finalizar bloco faltando pouco",
// padrão 15), no dia seguinte ela conta como concluída e o ciclo anda. O que foi salvo fica como estava.
// Ex.: matéria de conta com 48 de 60 min feitos ontem → faltavam 12 → a vez vai para a próxima vaga.
// Nas outras matérias nada muda: continua "faltam N" na mesma matéria.

import { faltaNoAtual, EstadoCiclo, SessaoEstudo, slotAtual } from './ciclo';
import { diaDeEstudo } from './metaHoras';
import { Materia } from './tipos';

/**
 * A vaga atual deve ser fechada por sobra pequena? Só quando:
 * - a matéria é de conta (`Materia.deConta`);
 * - já tem minutos feitos e falta mais que 0 e MENOS que a tolerância (0 = desligado);
 * - a última sessão nesta vaga é de um dia de estudo anterior a `agora` (o dia vira às 3h).
 * Sem sessão que mostre de quando são os minutos, não fecha.
 */
export function sobraParaFechar(
  e: EstadoCiclo,
  sessoes: Pick<SessaoEstudo, 'slotId' | 'inicio'>[],
  agora: string,
  tolerancia: number,
  materias: Pick<Materia, 'id' | 'deConta'>[],
): { slotId: string; materiaId: string; falta: number } | null {
  const slot = slotAtual(e);
  if (!slot || !materias.find((m) => m.id === slot.materiaId)?.deConta) return null;
  const falta = faltaNoAtual(e);
  if (!(e.minutosFeitos > 0) || !(tolerancia > 0) || !(falta > 0) || !(falta < tolerancia)) return null;
  const daVaga = sessoes.filter((s) => s.slotId === slot.id);
  if (!daVaga.length) return null;
  const ultima = daVaga.reduce((a, b) => (new Date(b.inicio) > new Date(a.inicio) ? b : a));
  if (diaDeEstudo(ultima.inicio) >= diaDeEstudo(agora)) return null;
  return { slotId: slot.id, materiaId: slot.materiaId, falta };
}
