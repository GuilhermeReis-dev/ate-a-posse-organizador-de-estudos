// Tipos do "motor" do app: só dados e regras, nada de tela.
// Tudo aqui é puro (sem Firebase, sem React) para poder ser testado com dados de exemplo.

import { PareiEm } from './pareiEm';

export type Grupo = 'A' | 'B' | 'C' | 'D';
export const GRUPOS: readonly Grupo[] = ['A', 'B', 'C', 'D'];

/**
 * Quantas sessões DEPOIS da sessão da aula cada grupo vence.
 * A = na própria sessão; B = 1 depois; C = 4 depois; D = 8 depois.
 * (Na sessão n: B revisa a sessão n-1, C a n-4, D a n-8.)
 */
export const DESLOCAMENTO: Record<Grupo, number> = { A: 0, B: 1, C: 4, D: 8 };

/** Maior deslocamento: depois da última aula da fila ainda existem 8 "sessões de cauda" só de revisão. */
export const CAUDA = DESLOCAMENTO.D;

/**
 * Mínimo de questões para o Grupo A contar como feito.
 * Abaixo disso o A fica "parcial" (continua pendente) até somar o mínimo ou ele encerrar na mão
 * (registro com encerra = true, quando não há questão suficiente). Revisões (B, C, D) não têm mínimo.
 * O que veio de fora do app (importado) não muda.
 */
export const MINIMO_QUESTOES_A = 15;

export type Fonte = 'pdf' | 'site';

export interface Aula {
  /** Único dentro da matéria. Ex.: "00", "03+14", "extra-03". Nunca muda depois de criado. */
  id: string;
  /** Como o rótulo aparece: "Aula 03 + 14", "Aula 01 (I e II)". */
  rotulo: string;
  tema: string;
  /** Para matéria com numerações repetidas (ex.: Base, Extra). Nas outras: vazio. */
  curso?: string;
  /** false = aula sem questões (ex.: Nivelamento). Todos os grupos viram "não se aplica". */
  temQuestoes: boolean;
  /**
   * Partes que PRECISAM ser feitas para o grupo contar como feito
   * (ex.: duas aulas que viraram uma). Vazio = um registro basta.
   */
  partesObrigatorias?: string[];
  /** Aula laranja (baixa prioridade). Só cor na tela, sem texto. */
  baixaPrioridade: boolean;
  /** % de incidência que você digitou. null = sem dado (ex.: aula só de PDF). */
  incidencia: number | null;
  /**
   * Quando aulas juntas têm um % só ("9 e 10", "Extra 1 e 2"), o % é do CONJUNTO, não de cada aula.
   * Aqui fica o rótulo do conjunto para a tela mostrar "20,00% (9 e 10)".
   */
  incidenciaConjunto?: string;
  /** Onde fazer as questões do grupo A e das revisões (B, C, D). */
  fonteA: Fonte;
  fonteRevisao: Fonte;
  /** Caderno de questões no site (TEC). */
  caderno: {
    existe: boolean; url?: string; nome?: string;
    /** Cadernos a mais da mesma aula (ex.: um de lei seca e outro de questões). Só tela; o motor não usa. */
    outros?: { url: string; nome?: string }[];
  };
  /** Aulas que foram juntadas nesta, como eram antes (só para consulta; nunca se apaga dado). */
  juntou?: Aula[];
  /** Ligação com o app de notas (caderno no Firestore do notes-app). */
  notas?: { cadernoId?: string; titulo?: string };
  /** "Nomes no TEC": os nomes que o TEC usa para os assuntos desta aula, um por linha (ele escreve na ficha, 13/11/2026). Só tela; o motor não usa. */
  nomesTec?: string;
  obs?: string;
  /** Aula tirada da fila (ainda não estudada): fica no catálogo, nunca se apaga dado. */
  apagado?: boolean;
}

/** Um item da fila de sessões. "fantasma" = linha "—": conta como sessão, mas não tem aula nova. */
export type ItemFila =
  | { tipo: 'aula'; aulaId: string }
  | { tipo: 'fantasma'; motivo?: string };

export interface RegistroQuestoes {
  id: string;
  materiaId: string;
  aulaId: string;
  grupo: Grupo;
  /** Rótulo livre de parte (ex.: "Associação de informações"). Obrigatório só se a aula tem partesObrigatorias. */
  parte?: string;
  /** null = marcado como feito sem números (veio de fora do app, sem quantidade). */
  feitas: number | null;
  acertos: number | null;
  /** Data local AAAA-MM-DD. */
  data: string;
  fonte?: Fonte;
  /** Sessão de estudo (cronômetro) em que foi feito, se houver. */
  sessaoEstudoId?: string;
  /** Aula em que foi registrado, se ela depois foi juntada em outra. */
  aulaOriginal?: string;
  /** Observação dele sobre este registro (dá para pôr depois, no Histórico). */
  obs?: string;
  /** "Encerrar o A" / "Concluir" na mão (sem questões novas). Vem com 0 e 0. */
  encerra?: boolean;
  /**
   * "Ainda não concluir": os números somam na célula, mas ela continua pendente (em andamento).
   * Vale enquanto for o ÚLTIMO registro da célula; um registro normal (ou "Concluir") depois fecha.
   */
  naoConcluir?: boolean;
  /** Veio de fora do app (importação). */
  origem?: string;
  /** Sessão do TEC de onde veio (extensão): evita registrar a mesma sessão duas vezes. */
  tecSessao?: string;
}

export type ModoMateria =
  /** Lendo aulas novas: usa a revisão de 4 grupos. */
  | 'leitura'
  /** Terminou as aulas: modo Tática de Guerrilha (questões por tema, mais incidência primeiro). */
  | 'guerrilha';

export interface OndeParei {
  aulaId?: string;
  /** "leitura" = ainda lendo a teoria; "questoes" = as questões. */
  fase: 'leitura' | 'questoes';
  paginaInicio?: number;
  paginaFim?: number;
  obs?: string;
  data?: string;
}

export interface Materia {
  id: string;
  nome: string;
  /** Nome da aba da Tática de Guerrilha desta matéria. */
  abaGuerrilha?: string;
  modo: ModoMateria;
  /** Catálogo de aulas (inclui as que estão fora da fila). */
  aulas: Aula[];
  /** Ordem REAL de estudo. Só a parte ainda não estudada pode ser reordenada. */
  fila: ItemFila[];
  /**
   * Quantas sessões da fila já foram abertas (1 = a 1ª sessão). Pode passar do tamanho da fila:
   * as sessões de cauda (sem aula nova, só revisão) também contam.
   */
  sessaoAtual: number;
  ondeParei?: OndeParei;
  /** O último "Parei em" que ele digitou. Fica à parte do ondeParei: abrir sessão não apaga. */
  pareiEm?: PareiEm;
  /** Total de aulas do curso (para o % de avanço). */
  totalAulas?: number;
  /** Arquivada (criada por engano ou que não vale mais): sem vaga no ciclo e escondida das listas; nada é apagado. */
  arquivada?: boolean;
  /** Matéria de conta: sobra pequena de um dia anterior fecha a vaga (motor/sobra.ts). */
  deConta?: boolean;
  /** Quantas questões a matéria vale na prova (só entra na nota estimada e no "onde ganhar" se for > 0). */
  questoesProva?: number;
  /** Parte da prova (texto livre, ex.: "P1"). Vazio = prova única (um grupo só). */
  parteProva?: string;
}
