// Matéria "atrasada": o app está numa sessão ANTERIOR à que os próprios dados mostram.
// Caso: Constitucional estava na 13ª sessão (Aula 12, lendo, pág. 15) e voltou para a 12ª, porque
// um aparelho com dados velhos gravou as matérias por cima. A leitura da Aula 12 continuava registrada.
// Aqui só se DESCOBRE e se calcula o conserto. Quem decide é ele, num botão: nada muda sozinho.

import { proximaJaComecou, rotuloItem, teoriaFinalizada, ultimaSessao } from './revisao';
import { Aula, Materia, OndeParei, RegistroQuestoes } from './tipos';

/** Cada vez que uma sessão da fila é aberta. Lista que só cresce: é a prova de onde a matéria já chegou. */
export interface Abertura {
  id: string;
  materiaId: string;
  /** Número da sessão aberta (1 = a 1ª). */
  sessao: number;
  /** Aula nova dessa sessão (sessão "—" e cauda não têm). */
  aulaId?: string;
  /** Quando foi aberta (data e hora). */
  em: string;
  /** Veio do botão "Recolocar", não de "Começar leitura". */
  recolocada?: boolean;
}

/** Um fim de bloco de leitura (o que o app guarda em `registrosAula`). */
export interface LeituraFeita {
  materiaId: string;
  aulaId?: string;
  grupo?: string;
  /** AAAA-MM-DD */
  data: string;
  paginaInicio?: number;
  paginaFim?: number;
  teoriaFinalizada?: boolean;
}

export interface Atraso {
  materiaId: string;
  /** Sessão em que a matéria deveria estar. */
  sessaoCerta: number;
  /** Aula nova dessa sessão (null em sessão "—" ou de cauda). */
  aula: Aula | null;
  /** Nome para a tela: "Aula 12", "—" ou "só revisões". */
  rotulo: string;
  /** A prova, numa frase: "há leitura da Aula 12 registrada em 08/11". */
  motivo: string;
}

const dia = (data: string) => {
  const [, m, d] = data.slice(0, 10).split('-');
  return `${d}/${m}`;
};

const aulaNa = (m: Materia, sessao: number) => {
  const it = m.fila[sessao - 1];
  return it?.tipo === 'aula' ? it.aulaId : undefined;
};

const posicaoDa = (m: Materia, aulaId: string) => m.fila.findIndex((i) => i.tipo === 'aula' && i.aulaId === aulaId) + 1;

const nomeDa = (m: Materia, sessao: number) => (sessao > m.fila.length ? 'só revisões' : rotuloItem(m, m.fila[sessao - 1]));

/** Esta sessão já foi aberta antes (está na lista de aberturas, com a mesma aula)? */
export function jaAberta(aberturas: Abertura[], m: Materia, sessao: number): boolean {
  return aberturas.some((a) => a.materiaId === m.id && a.sessao === sessao && a.aulaId === aulaNa(m, sessao));
}

/** Há leitura (fim de bloco, Grupo A) registrada para a aula desta sessão ou de uma sessão mais adiante? */
export function leituraApartirDe(leituras: LeituraFeita[], m: Materia, sessao: number): boolean {
  return leituras.some((l) => l.materiaId === m.id && !!l.aulaId && (l.grupo ?? 'A') === 'A' && posicaoDa(m, l.aulaId) >= sessao);
}

/**
 * A matéria está numa sessão anterior à que os dados mostram? Devolve onde ela deveria estar, ou null.
 * Provas aceitas, da mais forte para a mais fraca:
 * 1. a lista de aberturas diz que uma sessão mais adiante já foi aberta (e a fila continua igual naquele ponto);
 * 2. há leitura registrada (fim de bloco, Grupo A) de uma aula que está depois da sessão atual;
 * 3. a sessão está fechada e o Grupo A da próxima já tem questões (o app teria aberto sozinho).
 * Matéria em guerrilha não entra: nela a sessão não aparece no Hoje.
 */
export function atrasoDaMateria(m: Materia, registros: RegistroQuestoes[], leituras: LeituraFeita[], aberturas: Abertura[]): Atraso | null {
  if (m.modo === 'guerrilha') return null;
  const fim = ultimaSessao(m.fila);
  let alvo = m.sessaoAtual;
  let motivo = '';
  for (const a of aberturas) {
    if (a.materiaId !== m.id || a.sessao <= alvo || a.sessao > fim) continue;
    if (aulaNa(m, a.sessao) !== a.aulaId) continue; // a fila mudou naquele ponto: não dá para confiar
    alvo = a.sessao;
    motivo = `a sessão ${a.sessao} (${nomeDa(m, a.sessao)}) foi aberta em ${dia(a.em)}`;
  }
  for (const l of leituras) {
    if (l.materiaId !== m.id || !l.aulaId || (l.grupo ?? 'A') !== 'A') continue;
    const p = posicaoDa(m, l.aulaId);
    if (p <= alvo) continue;
    alvo = p;
    motivo = `há leitura da ${nomeDa(m, p)} registrada em ${dia(l.data)}`;
  }
  while (alvo < fim && proximaJaComecou({ ...m, sessaoAtual: alvo }, registros)) {
    alvo++;
    motivo = `o Grupo A da ${nomeDa(m, alvo)} já tem questões`;
  }
  if (alvo <= m.sessaoAtual) return null;
  const aulaId = aulaNa(m, alvo);
  return { materiaId: m.id, sessaoCerta: alvo, aula: m.aulas.find((a) => a.id === aulaId) ?? null, rotulo: nomeDa(m, alvo), motivo };
}

/**
 * O "onde parei" certo para a aula de uma sessão recolocada: a página do último fim de bloco de leitura dessa aula,
 * e a fase em Questões se a teoria já terminou (marcado no fim do bloco, ou o Grupo A já tem questões).
 */
export function ondePareiRecolocado(m: Materia, registros: RegistroQuestoes[], leituras: LeituraFeita[], hoje: string): OndeParei | undefined {
  const aulaId = aulaNa(m, m.sessaoAtual);
  if (!aulaId) return m.ondeParei;
  const daAula = leituras.filter((l) => l.materiaId === m.id && l.aulaId === aulaId && (l.grupo ?? 'A') === 'A');
  const ultima = daAula[daAula.length - 1];
  const terminou = daAula.some((l) => l.teoriaFinalizada) || teoriaFinalizada(m, registros);
  const pagina = ultima?.paginaFim ?? ultima?.paginaInicio;
  return { aulaId, fase: terminou ? 'questoes' : 'leitura', ...(pagina !== undefined ? { paginaInicio: pagina } : {}), data: ultima?.data ?? hoje };
}
