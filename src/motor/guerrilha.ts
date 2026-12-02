// Tática de Guerrilha (modo revisão por tema, depois de terminar a matéria).
//
// Modelo da Tática de Guerrilha:
// - cada matéria tem temas com % de incidência e a base de questões da prova;
// - cada linha do "registro diário" é um dia + um assunto + feitas + acertos;
// - o quadro de cima soma tudo sozinho;
// - meta: 70% ou mais em cada tema.
//
// O app só acrescenta a SUGESTÃO do próximo tema (atacar primeiro o que mais cai).

export interface TemaGuerrilha {
  id: string;
  /** Grupo de assuntos da matéria (ex.: "Raciocínio Lógico", "Língua Portuguesa"). */
  aba: string;
  nome: string;
  /** % de incidência (ex.: 26.4). null nos temas "fora do edital". */
  incidencia: number | null;
  baseQuestoes: number;
  foraDoEdital: boolean;
  /** Ordem original. */
  ordem: number;
  /** Excluído no app: some das telas e das contas, mas o dado fica (nunca se apaga) e dá para trazer de volta. */
  apagado?: boolean;
  /** Link do caderno deste assunto no TEC. Só no app. */
  cadernoUrl?: string;
}

/** Só os assuntos que valem nas telas e nas contas (sem os excluídos). */
export const temasAtivos = (temas: TemaGuerrilha[]) => temas.filter((t) => !t.apagado);

export interface RegistroGuerrilha {
  id: string;
  temaId: string;
  data: string; // AAAA-MM-DD
  feitas: number;
  acertos: number;
  /** Sessão do TEC de onde veio (extensão): evita registrar a mesma sessão duas vezes. */
  tecSessao?: string;
}

export interface ResumoTema {
  tema: TemaGuerrilha;
  feitas: number;
  acertos: number;
  /** 0 a 1, ou null se nunca fez. */
  desempenho: number | null;
  ultimaVez: string | null;
  /** Emoji da faixa. */
  emoji: string;
}

export const META_PADRAO = 0.7;

export function emojiDesempenho(d: number | null, meta = META_PADRAO): string {
  if (d === null) return '⚪';
  if (d >= meta) return '🟢';
  if (d >= meta - 0.2) return '🟡';
  return '🔴';
}

export function resumir(temas: TemaGuerrilha[], regs: RegistroGuerrilha[], meta = META_PADRAO): ResumoTema[] {
  return temas.map((tema) => {
    const meus = regs.filter((r) => r.temaId === tema.id);
    const feitas = meus.reduce((s, r) => s + r.feitas, 0);
    const acertos = meus.reduce((s, r) => s + r.acertos, 0);
    const desempenho = feitas > 0 ? acertos / feitas : null;
    const ultimaVez = meus.reduce<string | null>((u, r) => (u === null || r.data > u ? r.data : u), null);
    return { tema, feitas, acertos, desempenho, ultimaVez, emoji: emojiDesempenho(desempenho, meta) };
  });
}

/**
 * Ordem de ataque (do primeiro ao último):
 * 1. Temas do edital ainda abaixo da meta (ou nunca feitos), do MAIS incidente para o menos.
 * 2. Temas do edital já na meta, do que está há MAIS tempo sem ver.
 * 3. Temas fora do edital ("aposta"), por base de questões.
 * Empate: ordem original.
 */
export function ordemDeAtaque(temas: TemaGuerrilha[], regs: RegistroGuerrilha[], meta = META_PADRAO): ResumoTema[] {
  const faixa = (r: ResumoTema) =>
    r.tema.foraDoEdital ? 2 : r.desempenho === null || r.desempenho < meta ? 0 : 1;
  return resumir(temas, regs, meta).sort((a, b) => {
    const fa = faixa(a);
    const fb = faixa(b);
    if (fa !== fb) return fa - fb;
    if (fa === 0) return (b.tema.incidencia ?? 0) - (a.tema.incidencia ?? 0) || a.tema.ordem - b.tema.ordem;
    if (fa === 1) return (a.ultimaVez ?? '').localeCompare(b.ultimaVez ?? '') || a.tema.ordem - b.tema.ordem;
    return b.tema.baseQuestoes - a.tema.baseQuestoes || a.tema.ordem - b.tema.ordem;
  });
}

// ---------- Volta da guerrilha ----------
// Uma "volta" = passar uma vez por todos os assuntos que importam (incidência a partir do limite,
// mais os que ele incluiu à mão, menos os que tirou), do maior % para o menor.
// Tudo calculado a partir dos registros: quando todos da volta foram feitos, começa a próxima sozinha.

export interface OpcoesVolta {
  /** % mínimo para o assunto entrar na volta (padrão 5). */
  limite?: number;
  /** Ids incluídos à mão (mesmo abaixo do limite). */
  incluir?: string[];
  /** Ids tirados à mão (mesmo acima do limite). */
  excluir?: string[];
}

export interface Volta {
  /** 1 = primeira volta. */
  numero: number;
  /** Assuntos da volta, do maior % para o menor. */
  temas: TemaGuerrilha[];
  /** Assunto id -> data em que foi feito nesta volta. */
  feitos: Map<string, string>;
  /** Primeiro assunto da volta ainda não feito (null se não há assuntos na volta). */
  proximo: TemaGuerrilha | null;
  /** Assuntos fora da volta (abaixo do limite ou tirados), do maior % para o menor. */
  fora: TemaGuerrilha[];
}

const porPct = (a: TemaGuerrilha, b: TemaGuerrilha) => (b.incidencia ?? -1) - (a.incidencia ?? -1) || a.ordem - b.ordem;

/**
 * Está na volta? Do edital: % a partir do limite. "Fora do edital" (aposta): entra quando a prova cobra muito, ou seja,
 * as questões dele são pelo menos o limite (5%) da base do edital da matéria (`baseEdital`)
 * (ex.: SQL em TI, Licitações em Administrativo). Incluir e tirar à mão valem para os dois.
 */
export function naVolta(t: TemaGuerrilha, o: OpcoesVolta = {}, baseEdital = 0): boolean {
  if (o.incluir?.includes(t.id)) return true;
  if (o.excluir?.includes(t.id)) return false;
  if (t.foraDoEdital) return baseEdital > 0 && (100 * t.baseQuestoes) / baseEdital >= (o.limite ?? 5);
  return (t.incidencia ?? 0) >= (o.limite ?? 5);
}

/** Ordem da volta: os do edital (prioridade máxima) do maior % para o menor; depois as apostas, da maior base para a menor. */
const ordemDaVolta = (a: TemaGuerrilha, b: TemaGuerrilha) =>
  Number(a.foraDoEdital) - Number(b.foraDoEdital) || (a.foraDoEdital ? b.baseQuestoes - a.baseQuestoes || a.ordem - b.ordem : porPct(a, b));

export function voltaGuerrilha(temas: TemaGuerrilha[], regs: RegistroGuerrilha[], o: OpcoesVolta = {}): Volta {
  const baseEdital = temas.filter((t) => !t.foraDoEdital).reduce((s, t) => s + t.baseQuestoes, 0);
  const daVolta = temas.filter((t) => naVolta(t, o, baseEdital)).sort(ordemDaVolta);
  const fora = temas.filter((t) => !naVolta(t, o, baseEdital) && !t.foraDoEdital).sort(porPct);
  const ids = new Set(daVolta.map((t) => t.id));
  const meus = regs.filter((r) => ids.has(r.temaId)).sort((a, b) => a.data.localeCompare(b.data));
  let numero = 1;
  let feitos = new Map<string, string>();
  for (const r of meus) {
    if (!feitos.has(r.temaId)) feitos.set(r.temaId, r.data);
    if (feitos.size === ids.size) {
      numero += 1;
      feitos = new Map();
    }
  }
  return { numero, temas: daVolta, feitos, proximo: daVolta.find((t) => !feitos.has(t.id)) ?? null, fora };
}

/**
 * O assunto da vez numa matéria em guerrilha: o que ele escolheu à mão (`escolhaId`, de `config.guerrilhaEscolha`),
 * senão o próximo da volta, senão o primeiro da volta ou de fora dela. É o mesmo no cartão do Hoje e no contorno
 * azul da aba Guerrilha (17/11/2026).
 */
export function assuntoDaVez(temas: TemaGuerrilha[], regs: RegistroGuerrilha[], o: OpcoesVolta = {}, escolhaId?: string): TemaGuerrilha | null {
  const volta = voltaGuerrilha(temas, regs, o);
  return temas.find((t) => t.id === escolhaId) ?? volta.proximo ?? volta.temas[0] ?? volta.fora[0] ?? null;
}
