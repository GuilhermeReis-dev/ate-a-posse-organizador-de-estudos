// Contas de análise. Só leem os dados; não mudam a revisão nem o ciclo.
// - questões da prova: vêm da matéria (`questoesProva`, `parteProva`); sem `questoesProva` > 0 a matéria fica fora.
// - notaEstimada: questões da matéria x % de acerto dela.
// - ondeGanhar: onde estão mais questões a ganhar (quanto cai x quanto erra).
// - previsaoTermino: quando a matéria acaba, no ritmo real de aulas.
// - resumoPeriodo: minutos, dias e questões de um período.

import { SessaoEstudo } from './ciclo';
import { RegistroGuerrilha, TemaGuerrilha } from './guerrilha';
import { celulas } from './revisao';
import { Materia, RegistroQuestoes } from './tipos';

export const doApp = (id: string) => !id.startsWith('imp-') && !id.startsWith('gue-');

export interface LinhaNota {
  materiaId: string;
  /** Parte da prova (texto livre; '' = prova única). */
  prova: string;
  questoes: number;
  /** 0 a 1, ou null se não tem questão registrada. */
  acerto: number | null;
  estimadas: number;
}

export interface NotaEstimada {
  linhas: LinhaNota[];
  /** Partes da prova na ordem em que aparecem ('' = prova única). */
  partes: string[];
  /** Questões estimadas, só das matérias com dados. */
  estimadas: number;
  questoesComDados: number;
  questoesTotal: number;
}

/** `acertos`: matéria -> % de acerto (0 a 1) ou null, o mesmo número de "Por matéria" nos Gráficos. */
export function notaEstimada(acertos: Record<string, number | null | undefined>, materias: Materia[]): NotaEstimada {
  const linhas: LinhaNota[] = materias.filter((m) => (m.questoesProva ?? 0) > 0).map((m) => {
    const acerto = acertos[m.id] ?? null;
    const questoes = m.questoesProva!;
    return { materiaId: m.id, prova: m.parteProva?.trim() ?? '', questoes, acerto, estimadas: acerto === null ? 0 : questoes * acerto };
  });
  const comDados = linhas.filter((l) => l.acerto !== null);
  return {
    linhas,
    partes: [...new Set(linhas.map((l) => l.prova))],
    estimadas: comDados.reduce((s, l) => s + l.estimadas, 0),
    questoesComDados: comDados.reduce((s, l) => s + l.questoes, 0),
    questoesTotal: linhas.reduce((s, l) => s + l.questoes, 0),
  };
}

export interface ItemGanho {
  materiaId: string;
  nome: string;
  /** Tema da aula (vazio em assunto de guerrilha). */
  detalhe: string;
  incidencia: number;
  conjunto?: string;
  acerto: number;
  feitas: number;
  /** Questões da prova que ainda dá para ganhar aqui. */
  ganho: number;
}

/**
 * Onde estão mais questões a ganhar: questões da matéria x parte que cai aqui x parte que você erra.
 * Quando aulas juntas têm um % só ("14 a 19"), o % do conjunto é dividido entre elas.
 * Matéria em guerrilha conta pelos assuntos; as outras, pelas aulas. Só entra o que já tem questão feita.
 */
export function ondeGanhar(
  materias: Materia[], registros: RegistroQuestoes[], temas: TemaGuerrilha[], regsGuerrilha: RegistroGuerrilha[],
): ItemGanho[] {
  const itens: ItemGanho[] = [];
  for (const m of materias) {
    const q = m.questoesProva;
    if (!q || q <= 0) continue;
    if (m.modo === 'guerrilha') {
      for (const t of temas) {
        if (t.aba !== m.abaGuerrilha || t.apagado || t.foraDoEdital || !t.incidencia) continue;
        const rs = regsGuerrilha.filter((r) => r.temaId === t.id);
        const feitas = rs.reduce((s, r) => s + r.feitas, 0);
        if (!feitas) continue;
        const acerto = rs.reduce((s, r) => s + r.acertos, 0) / feitas;
        itens.push({ materiaId: m.id, nome: t.nome, detalhe: '', incidencia: t.incidencia, acerto, feitas, ganho: q * (t.incidencia / 100) * (1 - acerto) });
      }
      continue;
    }
    const cs = celulas(m, registros);
    const chave = (txt?: string) => txt?.split(' (')[0];
    for (const a of m.aulas) {
      if (!a.incidencia) continue;
      const daAula = cs.filter((c) => c.aula?.id === a.id);
      const feitas = daAula.reduce((s, c) => s + c.feitas, 0);
      if (!feitas) continue;
      const acerto = daAula.reduce((s, c) => s + c.acertos, 0) / feitas;
      const noConjunto = a.incidenciaConjunto ? m.aulas.filter((x) => chave(x.incidenciaConjunto) === chave(a.incidenciaConjunto)).length : 1;
      itens.push({
        materiaId: m.id, nome: `${a.rotulo}${a.curso ? ` (${a.curso})` : ''}`, detalhe: a.tema, incidencia: a.incidencia,
        conjunto: chave(a.incidenciaConjunto), acerto, feitas, ganho: q * (a.incidencia / 100 / noConjunto) * (1 - acerto),
      });
    }
  }
  return itens.filter((i) => i.ganho > 0).sort((x, y) => y.ganho - x.ganho);
}

const DIA = 86400000;
const emDia = (data: string) => Date.UTC(Number(data.slice(0, 4)), Number(data.slice(5, 7)) - 1, Number(data.slice(8, 10)));
export const somarDias = (data: string, n: number) => new Date(emDia(data) + n * DIA).toISOString().slice(0, 10);
/**
 * Dias que faltam para a prova (negativo = a prova já passou; 0 = é hoje). `null` se não há data válida.
 * As datas são AAAA-MM-DD; `hoje` entra como parâmetro (nada de relógio escondido).
 */
export function diasAteProva(dataProva: string | undefined, hoje: string): number | null {
  if (!dataProva || !/^\d{4}-\d{2}-\d{2}$/.test(dataProva)) return null;
  const d = new Date(emDia(dataProva));
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== dataProva) return null;
  return Math.round((emDia(dataProva) - emDia(hoje)) / DIA);
}
/** Data local (AAAA-MM-DD) de um horário ISO. */
export const diaLocal = (iso: string) => new Date(iso).toLocaleDateString('sv-SE');

export type Previsao =
  | { tipo: 'guerrilha' }
  | { tipo: 'fim' }
  | { tipo: 'semRitmo'; faltam: number }
  | { tipo: 'data'; data: string; faltam: number; aulasPorSemana: number };

/**
 * Ritmo = aulas diferentes com Grupo A registrado no app nos últimos 28 dias (no mínimo 7 dias de conta).
 * `inicio`: primeiro dia de estudo no app (o que veio de fora do app não tem o dia real).
 */
export function previsaoTermino(
  m: Materia, aulasFaltam: number, registros: RegistroQuestoes[], inicio: string, hoje: string,
): Previsao {
  if (m.modo === 'guerrilha') return { tipo: 'guerrilha' };
  if (aulasFaltam <= 0) return { tipo: 'fim' };
  const desde = inicio > somarDias(hoje, -27) ? inicio : somarDias(hoje, -27);
  const dias = Math.max(7, Math.round((emDia(hoje) - emDia(desde)) / DIA) + 1);
  const aulas = new Set(registros
    .filter((r) => r.materiaId === m.id && r.grupo === 'A' && doApp(r.id) && !r.origem && r.data >= desde)
    .map((r) => r.aulaId));
  if (aulas.size === 0) return { tipo: 'semRitmo', faltam: aulasFaltam };
  const porDia = aulas.size / dias;
  return { tipo: 'data', data: somarDias(hoje, Math.ceil(aulasFaltam / porDia)), faltam: aulasFaltam, aulasPorSemana: porDia * 7 };
}

export interface ResumoPeriodo { minutos: number; dias: number; feitas: number; acertos: number }

/** De `de` até `ate` (AAAA-MM-DD, os dois inclusive). O que veio de fora do app não entra: não tem o dia real. */
export function resumoPeriodo(
  sessoes: SessaoEstudo[], registros: RegistroQuestoes[], regsGuerrilha: RegistroGuerrilha[], de: string, ate: string,
): ResumoPeriodo {
  const dentro = (d: string) => d >= de && d <= ate;
  const ses = sessoes.filter((s) => s.minutos > 0 && dentro(diaLocal(s.inicio)));
  const qs = [
    ...registros.filter((r) => doApp(r.id) && !r.origem && dentro(r.data)),
    ...regsGuerrilha.filter((r) => doApp(r.id) && dentro(r.data)),
  ];
  return {
    minutos: ses.reduce((s, x) => s + x.minutos, 0),
    dias: new Set(ses.map((s) => diaLocal(s.inicio))).size,
    feitas: qs.reduce((s, r) => s + (r.feitas ?? 0), 0),
    acertos: qs.reduce((s, r) => s + (r.acertos ?? 0), 0),
  };
}

/**
 * Registro de aula de uma sessão do cronômetro. Pela ligação gravada; sem ela (registros antigos), por matéria, dia e minutos.
 * Registro já ligado a outra sessão nunca é pego por engano.
 */
export function registroDaSessao<R extends { materiaId: string; data: string; minutos?: number; sessaoId?: string }>(s: SessaoEstudo, registros: R[]): R | undefined {
  return registros.find((r) => r.sessaoId === s.id)
    ?? registros.find((r) => !r.sessaoId && r.materiaId === s.materiaId && r.data === diaLocal(s.fim) && r.minutos === s.minutos);
}

/**
 * Questões registradas num dia numa matéria, por qualquer caminho (Hoje, Revisão, TEC, Notes, fim do bloco).
 * O fim do bloco de revisão mostra esta lista para ele não lançar duas vezes (07/11/2026).
 * Fora: o que veio de fora do app e o "Concluir"/"Encerrar" sem questões. A nula (0 e 0) entra.
 */
export function registradoNoDia(materiaId: string, registros: RegistroQuestoes[], dia: string): RegistroQuestoes[] {
  return registros.filter((r) => r.materiaId === materiaId && r.data === dia && doApp(r.id) && !r.origem && !r.encerra && r.feitas !== null);
}

export interface UltimaObservacao { id: string; texto: string; data: string; aulaId?: string }

/**
 * Última observação que ele escreveu nesta matéria, de qualquer aula (substitui o antigo "Onde parei", 04/11/2026).
 * Só anotação dele: a nota automática da importação não entra. Mesmo dia: vale a do fim do bloco.
 */
export function ultimaObservacao(materiaId: string, sessoes: SessaoEstudo[], registros: RegistroQuestoes[]): UltimaObservacao | null {
  const itens: UltimaObservacao[] = [
    ...registros.filter((r) => r.materiaId === materiaId && r.obs && doApp(r.id) && !r.origem).map((r) => ({ id: r.id, texto: r.obs!, data: r.data, aulaId: r.aulaId })),
    ...sessoes.filter((s) => s.materiaId === materiaId && s.obs).map((s) => ({ id: s.id, texto: s.obs!, data: diaLocal(s.inicio), aulaId: s.aulaId })),
  ];
  return itens.reduce<UltimaObservacao | null>((melhor, i) => (!melhor || i.data >= melhor.data ? i : melhor), null);
}
