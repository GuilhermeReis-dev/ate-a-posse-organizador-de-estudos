// Revisão de 4 grupos.
//
// REGRA-CHAVE (foi aqui que a versão antiga bugou):
// a conta é pela POSIÇÃO NA FILA de sessões (1ª, 2ª, 3ª...), NUNCA pelo número da aula.
//
//   Na sessão n:  A = aula nova da sessão n
//                 B = revisão da aula da sessão n-1
//                 C = revisão da aula da sessão n-4
//                 D = revisão da aula da sessão n-8
//
// Exemplo: fila = 00, 01, 02, 03, 04, 05, —, 07, 08, 06, 09 ...
//   10ª sessão (aula 06): B = 9ª (aula 08), C = 6ª (aula 05), D = 2ª (aula 01).
//   11ª sessão (aula 09): B = 10ª (aula 06), C = 7ª ("—": não se aplica), D = 3ª (aula 02).
//
// Cada item da fila tem exatamente 4 células: A na sessão p, B em p+1, C em p+4, D em p+8.
// Depois da última aula ainda há até 8 sessões de "cauda" (sem aula nova, só revisões).

import {
  Aula,
  CAUDA,
  DESLOCAMENTO,
  Grupo,
  GRUPOS,
  ItemFila,
  Materia,
  MINIMO_QUESTOES_A,
  RegistroQuestoes,
} from './tipos';

export type StatusCelula =
  | 'feito'
  | 'pulado' // feito com 0 e 0 (decidiu pular, ex.: aula de baixa incidência)
  | 'parcial' // aula com partes obrigatórias e só parte delas feita
  | 'pendente' // já venceu (sessão de vencimento <= sessão atual) e não foi feito
  | 'futuro' // ainda não venceu
  | 'nao_se_aplica'; // linha "—" ou aula sem questões

export interface Celula {
  /** Posição (1-based) do item da fila que esta célula revisa. */
  posicao: number;
  grupo: Grupo;
  /** Sessão em que esta célula vence = posicao + deslocamento do grupo. */
  vence: number;
  item: ItemFila;
  aula?: Aula;
  status: StatusCelula;
  feitas: number;
  acertos: number;
  /** Partes obrigatórias que ainda faltam (só quando status = 'parcial' ou 'pendente'). */
  faltam: string[];
  /** Grupo A abaixo do mínimo: quantas questões faltam (só quando status = 'parcial'). */
  faltamQuestoes?: number;
  /** Ele marcou "ainda não concluir" no último registro (status = 'parcial'). */
  emAndamento?: boolean;
}

export interface LinhaTabela {
  /** Número da sessão (1-based). */
  sessao: number;
  /** Item novo desta sessão (A). null nas sessões de cauda. */
  novo: ItemFila | null;
  celulas: Partial<Record<Grupo, Celula>>;
}

// ---------------------------------------------------------------------------
// validação

export function validarMateria(m: Materia): string[] {
  const erros: string[] = [];
  const ids = new Set<string>();
  for (const a of m.aulas) {
    if (ids.has(a.id)) erros.push(`Aula com id repetido no catálogo: "${a.id}".`);
    ids.add(a.id);
  }
  const naFila = new Set<string>();
  m.fila.forEach((it, i) => {
    if (it.tipo !== 'aula') return;
    if (!ids.has(it.aulaId)) erros.push(`Sessão ${i + 1}: aula "${it.aulaId}" não existe no catálogo.`);
    if (naFila.has(it.aulaId)) erros.push(`Sessão ${i + 1}: aula "${it.aulaId}" aparece duas vezes na fila.`);
    naFila.add(it.aulaId);
  });
  if (!Number.isInteger(m.sessaoAtual) || m.sessaoAtual < 0) erros.push('sessaoAtual precisa ser inteiro >= 0.');
  if (m.sessaoAtual > m.fila.length + CAUDA) erros.push('sessaoAtual passou do fim da cauda.');
  return erros;
}

// ---------------------------------------------------------------------------
// núcleo

/** Última sessão que existe para esta fila (última aula + cauda). */
export function ultimaSessao(fila: ItemFila[]): number {
  return fila.length === 0 ? 0 : fila.length + CAUDA;
}

/** Qual posição da fila o grupo g revisa na sessão n (ou null se não existe). */
export function posicaoRevisada(fila: ItemFila[], sessao: number, g: Grupo): number | null {
  const p = sessao - DESLOCAMENTO[g];
  return p >= 1 && p <= fila.length ? p : null;
}

function indexarRegistros(registros: RegistroQuestoes[], materiaId: string) {
  const mapa = new Map<string, RegistroQuestoes[]>();
  for (const r of registros) {
    if (r.materiaId !== materiaId) continue;
    const k = `${r.aulaId}|${r.grupo}`;
    const lista = mapa.get(k);
    if (lista) lista.push(r);
    else mapa.set(k, [r]);
  }
  return mapa;
}

function montarCelula(
  m: Materia,
  aulas: Map<string, Aula>,
  regs: Map<string, RegistroQuestoes[]>,
  posicao: number,
  g: Grupo,
): Celula {
  const item = m.fila[posicao - 1];
  const vence = posicao + DESLOCAMENTO[g];
  const base = { posicao, grupo: g, vence, item, feitas: 0, acertos: 0, faltam: [] as string[] };

  if (item.tipo === 'fantasma') return { ...base, status: 'nao_se_aplica' };
  const aula = aulas.get(item.aulaId);
  if (!aula || !aula.temQuestoes) return { ...base, aula, status: 'nao_se_aplica' };

  const lista = regs.get(`${aula.id}|${g}`) ?? [];
  const feitas = lista.reduce((s, r) => s + (r.feitas ?? 0), 0);
  const acertos = lista.reduce((s, r) => s + (r.acertos ?? 0), 0);
  const obrig = aula.partesObrigatorias ?? [];
  const faltam = obrig.filter((p) => !lista.some((r) => r.parte === p));
  const comPrazo = { ...base, aula, feitas, acertos, faltam };

  if (lista.length > 0 && faltam.length === 0) {
    // Pulado = todos os registros com 0 feitas (0 e 0). Registro sem números (null) conta como feito.
    const pulado = lista.every((r) => r.feitas === 0 && !r.encerra);
    // "Ainda não concluir" no último registro: continua pendente, com os números somados.
    if (lista[lista.length - 1].naoConcluir) return { ...comPrazo, status: 'parcial', emAndamento: true };
    // Grupo A abaixo do mínimo continua pendente, a não ser que ele encerre na mão.
    // Registro sem números ou vindo de fora do app conta como antes (feito).
    const deFora = lista.some((r) => r.feitas === null || !!r.origem || r.id.startsWith('imp-'));
    if (g === 'A' && !pulado && !deFora && !lista.some((r) => r.encerra) && feitas < MINIMO_QUESTOES_A) {
      return { ...comPrazo, status: 'parcial', faltamQuestoes: MINIMO_QUESTOES_A - feitas };
    }
    return { ...comPrazo, status: pulado ? 'pulado' : 'feito' };
  }
  if (lista.length > 0) return { ...comPrazo, status: 'parcial' };
  return { ...comPrazo, status: vence <= m.sessaoAtual ? 'pendente' : 'futuro' };
}

/** Todas as células da matéria (4 por item da fila). */
export function celulas(m: Materia, registros: RegistroQuestoes[]): Celula[] {
  const aulas = new Map(m.aulas.map((a) => [a.id, a]));
  const regs = indexarRegistros(registros, m.id);
  const out: Celula[] = [];
  for (let p = 1; p <= m.fila.length; p++) {
    for (const g of GRUPOS) out.push(montarCelula(m, aulas, regs, p, g));
  }
  return out;
}

/** A tabela "Revisão de 4 Grupos" de baixo, sessão por sessão, com o status de cada célula. */
export function tabela(m: Materia, registros: RegistroQuestoes[]): LinhaTabela[] {
  const todas = celulas(m, registros);
  const porChave = new Map(todas.map((c) => [`${c.posicao}|${c.grupo}`, c]));
  const linhas: LinhaTabela[] = [];
  for (let n = 1; n <= ultimaSessao(m.fila); n++) {
    const linha: LinhaTabela = { sessao: n, novo: n <= m.fila.length ? m.fila[n - 1] : null, celulas: {} };
    for (const g of GRUPOS) {
      const p = posicaoRevisada(m.fila, n, g);
      if (p !== null) linha.celulas[g] = porChave.get(`${p}|${g}`);
    }
    linhas.push(linha);
  }
  return linhas;
}

const ORDEM_GRUPO: Record<Grupo, number> = { A: 0, B: 1, C: 2, D: 3 };

/** O que já venceu e falta fazer (pendente ou parcial), do mais antigo para o mais novo. */
export function pendentes(m: Materia, registros: RegistroQuestoes[]): Celula[] {
  return celulas(m, registros)
    .filter((c) => c.vence <= m.sessaoAtual && (c.status === 'pendente' || c.status === 'parcial'))
    .sort((a, b) => a.vence - b.vence || ORDEM_GRUPO[a.grupo] - ORDEM_GRUPO[b.grupo]);
}

/**
 * O que aparece no "Hoje". Matéria em modo guerrilha não mostra pendências de 4 grupos:
 * a decisÃ£o Ã© que, ao terminar uma matéria, vai direto para a Tática de Guerrilha
 *. A tabela de 4 grupos continua existindo para consulta.
 */
export function pendentesParaHoje(m: Materia, registros: RegistroQuestoes[]): Celula[] {
  return m.modo === 'guerrilha' ? [] : pendentes(m, registros);
}

/**
 * Grupo A da aula da sessão atual já feito, nulo (0 e 0) ou começado (abaixo do mínimo de 15):
 * a teoria dessa aula terminou.
 */
export function teoriaFinalizada(m: Materia, registros: RegistroQuestoes[]): boolean {
  const a = celulas(m, registros).find((c) => c.posicao === m.sessaoAtual && c.grupo === 'A');
  return a?.status === 'feito' || a?.status === 'pulado' || (a?.status === 'parcial' && a.faltamQuestoes !== undefined);
}

/** Lendo a teoria da aula atual: as questões e revisões da sessão atual esperam. */
export function emLeitura(m: Materia, registros: RegistroQuestoes[]): boolean {
  if (m.modo === 'guerrilha') return false;
  // Matéria que ainda não abriu nenhuma sessão (aula nova): começa em Leitura, não em Questões.
  if (m.sessaoAtual === 0 && !m.ondeParei?.fase) return true;
  return m.ondeParei?.fase === 'leitura' && !teoriaFinalizada(m, registros);
}

/**
 * O que fazer agora, na ordem: linha da tabela e, na linha, A → B → C → D. É o "Próximo passo" do Hoje e do fim do bloco.
 * Em leitura, só as atrasadas de sessões anteriores.
 */
export function proximosPassos(m: Materia, registros: RegistroQuestoes[]): Celula[] {
  const lendo = emLeitura(m, registros);
  return pendentesParaHoje(m, registros).filter((c) => !lendo || c.vence < m.sessaoAtual);
}

/**
 * O "próximo" da tabela da Revisão: a primeira célula que falta, linha por linha e, na linha, A → B → C → D.
 * Em andamento, A abaixo de 15 e parte faltando também contam. A Revisão não esconde nada por leitura nem por guerrilha.
 */
export function proximaCelula(linhas: LinhaTabela[]): Celula | null {
  for (const l of linhas) {
    for (const g of GRUPOS) {
      const c = l.celulas[g];
      if (c?.status === 'pendente' || c?.status === 'parcial') return c;
    }
  }
  return null;
}

/** Células que vencem exatamente na sessão n (o que a sessão n "pede"). */
export function celulasDaSessao(m: Materia, registros: RegistroQuestoes[], n: number): Celula[] {
  return celulas(m, registros)
    .filter((c) => c.vence === n)
    .sort((a, b) => ORDEM_GRUPO[a.grupo] - ORDEM_GRUPO[b.grupo]);
}

export interface ResumoProximaSessao {
  /** Número da próxima sessão (sessaoAtual + 1), ou null se a matéria acabou (fila + cauda). */
  sessao: number | null;
  /** Aula nova (A) da próxima sessão. null = sessão fantasma ou de cauda (só revisão). */
  aulaNova: Aula | null;
  fantasma: boolean;
  /** Revisões que a próxima sessão vai pedir (B, C, D), já com status. */
  revisoes: Celula[];
}

export function proximaSessao(m: Materia, registros: RegistroQuestoes[]): ResumoProximaSessao {
  const n = m.sessaoAtual + 1;
  if (n > ultimaSessao(m.fila)) return { sessao: null, aulaNova: null, fantasma: false, revisoes: [] };
  const item = n <= m.fila.length ? m.fila[n - 1] : null;
  const aulaNova = item && item.tipo === 'aula' ? m.aulas.find((a) => a.id === item.aulaId) ?? null : null;
  const revisoes = celulasDaSessao(m, registros, n).filter((c) => c.grupo !== 'A');
  return { sessao: n, aulaNova, fantasma: item?.tipo === 'fantasma', revisoes };
}

/** A sessão atual está "fechada" quando tudo que venceu até ela foi feito/pulado/não se aplica. */
export function sessaoAtualFechada(m: Materia, registros: RegistroQuestoes[]): boolean {
  return pendentes(m, registros).length === 0;
}

/**
 * Ele já registrou o Grupo A da próxima sessão e a atual está fechada: a próxima já começou.
 * Só aula nova da fila: sessão "—", cauda e guerrilha continuam como antes.
 */
export function proximaJaComecou(m: Materia, registros: RegistroQuestoes[]): boolean {
  if (m.modo === 'guerrilha' || !sessaoAtualFechada(m, registros)) return false;
  const a = celulas(m, registros).find((c) => c.posicao === m.sessaoAtual + 1 && c.grupo === 'A');
  return a?.status === 'feito' || a?.status === 'pulado' || a?.status === 'parcial';
}

/**
 * Sessão atual fechada, nada a fazer e a próxima traz aula nova: o próximo passo é ler essa aula
 * (o cartão "Leitura" com "Começar leitura" do Hoje). Devolve a aula, ou null.
 * O fim do bloco usa isto para abrir a tela da leitura, não a da revisão.
 */
export function leituraDaProxima(m: Materia, registros: RegistroQuestoes[]): Aula | null {
  if (m.modo === 'guerrilha' || !sessaoAtualFechada(m, registros) || proximosPassos(m, registros).length > 0) return null;
  return proximaSessao(m, registros).aulaNova;
}

/** Abre a próxima sessão (devolve uma cópia). Pendências que sobrarem continuam como atrasadas. */
export function abrirProximaSessao(m: Materia): Materia {
  if (m.sessaoAtual >= ultimaSessao(m.fila)) return m;
  return { ...m, sessaoAtual: m.sessaoAtual + 1 };
}

/**
 * Para a importação: menor sessão atual compatível com o que já foi feito
 * (a maior sessão de vencimento entre as células feitas/puladas/parciais).
 */
export function sessaoAtualPelosRegistros(m: Materia, registros: RegistroQuestoes[]): number {
  const semPrazo = { ...m, sessaoAtual: 0 };
  let max = 0;
  for (const c of celulas(semPrazo, registros)) {
    if (c.status === 'feito' || c.status === 'pulado' || c.status === 'parcial') max = Math.max(max, c.vence);
  }
  return max;
}

/**
 * Reordena só a parte da fila ainda não estudada (posições > sessaoAtual).
 * Reordenar o que já foi estudado mudaria as contas de revisão do passado: é proibido.
 */
export function reordenarFuturo(m: Materia, novaOrdemFuturo: ItemFila[]): Materia {
  const passado = m.fila.slice(0, Math.min(m.sessaoAtual, m.fila.length));
  const futuro = m.fila.slice(passado.length);
  const chave = (it: ItemFila) => (it.tipo === 'aula' ? `a:${it.aulaId}` : 'fantasma');
  const a = futuro.map(chave).sort().join(',');
  const b = novaOrdemFuturo.map(chave).sort().join(',');
  if (a !== b) throw new Error('A nova ordem precisa ter exatamente os mesmos itens ainda não estudados.');
  return { ...m, fila: [...passado, ...novaOrdemFuturo] };
}

/** Desempenho (0 a 1) somando as células. null se nada foi feito. */
export function desempenho(cs: Celula[]): number | null {
  const feitas = cs.reduce((s, c) => s + c.feitas, 0);
  const acertos = cs.reduce((s, c) => s + c.acertos, 0);
  return feitas > 0 ? acertos / feitas : null;
}

/** Texto curto para a tela: "Aula 06" ou "—". */
export function rotuloItem(m: Materia, it: ItemFila | null): string {
  if (!it) return '';
  if (it.tipo === 'fantasma') return '—';
  return m.aulas.find((a) => a.id === it.aulaId)?.rotulo ?? it.aulaId;
}
