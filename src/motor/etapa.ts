// Etapa da aula: UMA regra só que diz em que ponto da aula a matéria está.
// Antes, o Hoje e o fim do bloco adivinhavam cada um do seu jeito, juntando sessão atual, fase anotada,
// registros do Grupo A e pendências. Agora os dois perguntam aqui.
// Não muda a regra dos 4 grupos: só lê o que revisao.ts já calcula.

import { Celula, emLeitura, pendentesParaHoje, proximaSessao, proximosPassos, sessaoAtualFechada } from './revisao';
import { Aula, Materia, RegistroQuestoes } from './tipos';

export type TipoEtapa =
  /** Sessão atual fechada; a próxima traz aula nova, ainda não começada ("Começar leitura"). */
  | 'aulaNova'
  /** Lendo a teoria da aula atual. */
  | 'leitura'
  /** Teoria terminada; falta fazer (ou completar) o Grupo A da aula atual. */
  | 'questoesA'
  /** Grupo A resolvido; faltam revisões (B, C, D). */
  | 'revisoes'
  /** Sessão atual fechada; a próxima é "—" ou cauda: só revisões ("Começar revisões"). */
  | 'soRevisoes'
  /** Matéria na Tática de Guerrilha. */
  | 'guerrilha'
  /** Fila e cauda terminadas: nada a fazer. */
  | 'fim';

export interface Etapa {
  tipo: TipoEtapa;
  /** Aula da vez: a que ele lê, faz o Grupo A ou acabou de fechar. */
  aula: Aula | null;
  /** Grupo A da aula atual já tem questões, mas abaixo do mínimo. */
  comecado: boolean;
  /** Quantas questões faltam no Grupo A (só quando começado). */
  faltamQuestoes?: number;
  /** Pendências de sessões anteriores (venceram antes da sessão atual). */
  atrasadas: Celula[];
  /** O que fazer agora, na ordem do Hoje (proximosPassos). */
  passos: Celula[];
}

export function etapaDaMateria(m: Materia, registros: RegistroQuestoes[]): Etapa {
  const vazio = { aula: null, comecado: false, atrasadas: [], passos: [] };
  if (m.modo === 'guerrilha') return { tipo: 'guerrilha', ...vazio };

  const passos = proximosPassos(m, registros);
  const pend = pendentesParaHoje(m, registros);
  const atrasadas = pend.filter((c) => c.vence < m.sessaoAtual);
  const item = m.fila[m.sessaoAtual - 1];
  const aulaDaSessao = item?.tipo === 'aula' ? m.aulas.find((a) => a.id === item.aulaId) ?? null : null;

  if (emLeitura(m, registros)) return { tipo: 'leitura', aula: aulaDaSessao, comecado: false, atrasadas, passos };

  if (sessaoAtualFechada(m, registros)) {
    const prox = proximaSessao(m, registros);
    if (prox.sessao === null) return { tipo: 'fim', ...vazio };
    return { tipo: prox.aulaNova ? 'aulaNova' : 'soRevisoes', aula: prox.aulaNova, comecado: false, atrasadas, passos };
  }

  const a = pend.find((c) => c.posicao === m.sessaoAtual && c.grupo === 'A');
  if (a) {
    return { tipo: 'questoesA', aula: a.aula ?? aulaDaSessao, comecado: a.status === 'parcial', faltamQuestoes: a.faltamQuestoes, atrasadas, passos };
  }
  return { tipo: 'revisoes', aula: aulaDaSessao, comecado: false, atrasadas, passos };
}

export type TelaFim =
  /** "O que você estudou?": página, Parei em e "Terminou a teoria?". */
  | 'leitura'
  /** Questões do Grupo A ou de uma revisão: feitas, acertos, "Ainda não concluir". */
  | 'questoes'
  /** Lendo, mas com revisão atrasada: o bloco pode ter sido um ou outro. Pergunta, não adivinha. */
  | 'perguntar'
  | 'guerrilha';

/** Qual tela o fim do bloco abre para esta etapa. */
export function telaFimDoBloco(e: Etapa): TelaFim {
  if (e.tipo === 'guerrilha') return 'guerrilha';
  if (e.tipo === 'aulaNova') return 'leitura';
  if (e.tipo === 'leitura') return e.atrasadas.length > 0 ? 'perguntar' : 'leitura';
  return 'questoes';
}

/** A etapa numa frase curta, para a tela. */
export function textoEtapa(e: Etapa): string {
  switch (e.tipo) {
    case 'aulaNova': return 'Aula nova · leitura ainda não começou';
    case 'leitura': return 'Lendo a teoria';
    case 'questoesA':
      if (!e.comecado) return 'Teoria terminada · falta o Grupo A';
      return e.faltamQuestoes !== undefined
        ? `Grupo A começado · faltam ${e.faltamQuestoes} ${e.faltamQuestoes === 1 ? 'questão' : 'questões'}`
        : 'Grupo A em andamento';
    case 'revisoes': return 'Grupo A feito · faltam revisões';
    case 'soRevisoes': return 'Sem aula nova · só revisões';
    case 'guerrilha': return 'Tática de Guerrilha';
    case 'fim': return 'Matéria terminada';
  }
}

/** Passo aceso na linha "Leitura → Questões (A) → Revisões". null = nenhum (guerrilha, fim). */
export function passoDaEtapa(e: Etapa): 'leitura' | 'questoes' | 'revisoes' | null {
  if (e.tipo === 'aulaNova' || e.tipo === 'leitura') return 'leitura';
  if (e.tipo === 'questoesA') return 'questoes';
  if (e.tipo === 'revisoes' || e.tipo === 'soRevisoes') return 'revisoes';
  return null;
}
