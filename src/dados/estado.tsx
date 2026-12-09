// Estado do app + ações. Guarda no Firestore (nuvem.tsx) com login Google e, como cópia, no navegador (localStorage).

import { createContext, ReactNode, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { useTema } from './temaAparelho';
import { EstadoCiclo, SlotCiclo, encerrarAntes, pular, registrarMinutos, SessaoEstudo, slotAtual, TipoSessao, corrigirSessao, voltarSessao } from '../motor/ciclo';
import { RegistroGuerrilha, TemaGuerrilha } from '../motor/guerrilha';
import { mesclarLeituras, mesclarLista, mesclarMaterias } from '../motor/mesclar';
import { minutosQueContam, TOLERANCIA_PADRAO } from '../motor/blocoInteiro';
import { PareiEm } from '../motor/pareiEm';
import { abrirProximaSessao, leituraDaProxima, proximaJaComecou, reordenarFuturo } from '../motor/revisao';
import { Abertura, atrasoDaMateria, jaAberta, leituraApartirDe, ondePareiRecolocado } from '../motor/atraso';
import { Aula, Grupo, ItemFila, Materia, ModoMateria, OndeParei, RegistroQuestoes } from '../motor/tipos';
import { sobraParaFechar } from '../motor/sobra';
import { LeituraFrase, TempoLeitura } from '../motor/cadernoErros';
import { Nuvem, nuvemConfirmada, REV_DA_PARTE, Revs, useNuvem } from './nuvem';
import { acompanharSubstituicao, desfazerSubstituicao, Substituicao, substituir } from './substituicao';

/** Leve = claro e limpo (padrão). Caveira = escuro, visual do Cronômetro Caveira. */
/** Tema antigo (era o mesmo em todos os aparelhos). Hoje cada aparelho escolhe o seu: ./temaAparelho. */
export type Tema = 'leve' | 'noite' | 'caveira';

export interface EstadoApp {
  versao: 1;
  materias: Materia[];
  registros: RegistroQuestoes[];
  /** Registros desfeitos. Nunca se apaga de verdade: saem da conta e ficam aqui. */
  lixeira?: (RegistroQuestoes & { apagado: true; apagadoEm: string })[];
  ciclo: EstadoCiclo;
  sessoes: SessaoEstudo[];
  /** Sessões desfeitas no Histórico. Nunca se apaga de verdade: saem da conta do tempo e ficam aqui. */
  sessoesDesfeitas?: (SessaoEstudo & { apagado: true; apagadoEm: string })[];
  temas: TemaGuerrilha[];
  registrosGuerrilha: RegistroGuerrilha[];
  /** Registro de cada bloco do cronômetro: o que estudou (PDF ou vídeo), páginas, questões, teoria finalizada. */
  registrosAula?: RegistroAula[];
  /** Aula atual de cada matéria. Soma 1 sozinho ao começar sessão com aula nova. */
  aulaAtual?: Record<string, number>;
  /**
   * Substituição de matéria (em teste): só nesta volta do ciclo, a matéria escolhida (agora) troca de lugar
   * com a da vez (trocada). Quando a trocada passa pela vez dela, a ordem volta ao normal sozinha.
   */
  substituicao?: Substituicao | null;
  /** Marca da última cópia de segurança restaurada. Mudou: o aparelho fica com o que chegou, sem juntar. */
  restauracao?: string | null;
  /**
   * Cada sessão da fila que foi aberta, com a data (12/11/2026). Lista que só cresce e é juntada entre aparelhos:
   * é a prova de onde cada matéria já chegou, mesmo que a parte "matérias" seja gravada por cima.
   */
  aberturas?: Abertura[];
  /**
   * Caderno de erros, "Li hoje" (29/11/2026): o último dia em que ele leu cada frase, por "pasta|chave da frase"
   * (`chaveDaFrase`), com o dia de antes (clicar de novo desmarca). O mesmo dia também vai para o fim da frase no .md
   * ("(li 30/11)"). Juntado pela mudança mais recente (`em`).
   */
  leiturasCaderno?: Record<string, LeituraFrase>;
  /** Caderno de erros: cada leitura do caderno inteiro cronometrada (29/11/2026). Lista que só cresce. */
  temposCaderno?: TempoLeitura[];
  /**
   * Versão da vez do ciclo e dos ajustes neste aparelho (soma 1 a cada mudança feita aqui). Não é uma parte da
   * nuvem: vai junto no documento de cada uma (`nuvem.tsx`, REV_DA_PARTE).
   */
  revs?: Record<string, number>;
  config: {
    blocosNoDia: number;
    /** A pessoa mexeu em "Blocos no dia": vale o número dela mesmo com uma matéria só no ciclo (senão, 1 bloco). */
    blocosEscolhido?: boolean;
    meta: number; som: boolean; voz: boolean; tema: Tema; minutosRevisao: number;
    /**
     * Meta POR MATÉRIA (verde = "mínimo feliz"): padrão 70%. A `meta` (75%) fica só para o desempenho geral.
     */
    metaMateria?: number;
    /** Mostrar a "Nota estimada" em Desempenho > Prioridades (padrão: desligado). */
    mostrarNotaEstimada?: boolean;
    /** Data da prova (AAAA-MM-DD), para contar os dias que faltam (`diasAteProva`). */
    dataProva?: string;
    /**
     * Finalizar bloco faltando MENOS que estes minutos conta o bloco inteiro (padrão 15; 0 = desligado).
     *      */
    toleranciaBloco?: number;
    /** Montar o dia do cronômetro por número de blocos (padrão) ou por horas. */
    diaPor?: 'blocos' | 'horas';
    /** Horas no dia (ex.: 4 ou 4,5), quando `diaPor` é 'horas'. O que já estudou hoje conta. */
    horasNoDia?: number;
    /** Abas da Tática de Guerrilha escondidas na tela (dá para mostrar de novo). */
    abasOcultas?: string[];
    /** Voz do cronômetro: nome da voz do aparelho (vazio = padrão), tom (0,5–1,5) e velocidade (0,7–1,4). */
    vozNome?: string;
    vozTom?: number;
    vozVelocidade?: number;
    /** Som no fim do bloco: sirene (padrão) ou a música escolhida (arquivo guardado em cada aparelho). */
    somFim?: 'sirene' | 'musica';
    /** Guerrilha: assunto escolhido à mão para a próxima vez, por aba (some quando ele registra esse assunto). */
    guerrilhaEscolha?: Record<string, string>;
    /** Volta da guerrilha: % mínimo para entrar (padrão 5) e assuntos incluídos/tirados à mão. */
    guerrilhaVolta?: { limite?: number; incluir?: string[]; excluir?: string[] };
    /** Tamanho da letra: p = pequeno (o original), m = médio (padrão), g = grande. */
    fonte?: 'p' | 'm' | 'g';
    /** Recursos em teste (liga/desliga em Ajustes). */
    testeSubstituir?: boolean;
    /** Hoje: "Depois deste" (próximas tarefas e próxima sessão) fechado. Vale para todas as matérias. */
    ocultarDepois?: boolean;
    /** Preferência dos gráficos de desempenho e tempo por matéria. */
    formaGrafico?: 'barras' | 'pizza';
    /** Como o grupo aparece no cartão do Hoje: "C", "Revisão Grupo C" ou "Revisão C". */
    rotuloGrupo?: 'letra' | 'revisao-grupo' | 'revisao';
  };
}

type Acao =
  | { tipo: 'registrarQuestoes'; materiaId: string; aulaId: string; grupo: Grupo; feitas: number; acertos: number; parte?: string; sessaoEstudoId?: string; obs?: string; encerra?: boolean; naoConcluir?: boolean; tecSessao?: string }
  /** Observação numa sessão do ciclo ou num registro de questões (dá para pôr depois, no Histórico). */
  | { tipo: 'anotar'; alvo: 'sessao' | 'questoes'; id: string; obs: string; aulaId?: string }
  | { tipo: 'apagarRegistro'; id: string }
  /** Histórico > Desfazer: a sessão sai do tempo estudado; se for a última, o ciclo volta como estava antes dela. */
  | { tipo: 'desfazerSessao'; id: string }
  /** Histórico > Corrigir minutos: o tempo certo da sessão. Na última sessão, o ciclo é refeito com o tempo novo. */
  | { tipo: 'corrigirMinutosSessao'; id: string; minutos: number }
  /** Histórico > Sessões desfeitas > Trazer de volta: a sessão volta para o tempo estudado. O ciclo não muda. */
  | { tipo: 'restaurarSessao'; id: string }
  /** Marcador de onde voltar. parei = null tira da tela; o que ficou no Histórico continua lá. */
  | { tipo: 'pareiEm'; materiaId: string; sessaoId?: string; parei: PareiEm | null }
  /**
   * "Ainda não concluir" / "Concluir agora" numa célula que já tem registro: liga ou desliga a marca no ÚLTIMO
   * registro da célula (não cria linha nova).
   */
  | { tipo: 'marcarConclusao'; materiaId: string; aulaId: string; grupo: Grupo; concluir: boolean }
  /** semSoma: a sessão já tinha sido aberta antes (recolocar): não soma 1 na "aula atual" de novo. */
  | { tipo: 'abrirProximaSessao'; materiaId: string; semSoma?: boolean }
  /** Aviso "matéria atrasada" > Recolocar: põe a matéria na sessão que os dados mostram. */
  | { tipo: 'recolocarSessao'; materiaId: string }
  | { tipo: 'ondeParei'; materiaId: string; ondeParei: OndeParei }
  | { tipo: 'editarAula'; materiaId: string; aulaId: string; campos: Partial<Materia['aulas'][number]> }
  | { tipo: 'terminarEstudo'; inicio: string; minutos: number; tipos: TipoSessao[]; aulaId?: string; obs?: string; encerrar: boolean }
  | { tipo: 'pularMateria' }
  /** Sobra pequena em matéria de conta, de um dia anterior: a vaga conta como concluída (motor/sobra.ts, 23/11/2026). */
  | { tipo: 'fecharSobra'; agora: string }
  | { tipo: 'trocarMateria'; slotId: string }
  | { tipo: 'reordenarCiclo'; slotIds: string[] }
  | { tipo: 'minutosVaga'; slotId: string; minutos: number }
  | { tipo: 'substituirMateria'; slotId: string }
  | { tipo: 'desfazerSubstituicao' }
  | { tipo: 'aulaAtual'; materiaId: string; valor: number }
  | { tipo: 'adicionarAoCiclo'; materiaId: string; minutos: number }
  /** Cadastro: cria a matéria vazia (sem aulas, fila vazia, sessão 0). Não põe no ciclo: use `adicionarAoCiclo`. `minutos` é o tempo da vaga que a tela vai criar; aqui não é guardado. */
  | { tipo: 'criarMateria'; nome: string; minutos: number; modo: ModoMateria; deConta: boolean; questoesProva?: number; parteProva?: string }
  /** O id nunca muda. `undefined` num campo opcional (questoesProva, parteProva, abaGuerrilha, deConta) tira o valor. */
  | { tipo: 'editarMateria'; materiaId: string; campos: { nome?: string; deConta?: boolean; questoesProva?: number; parteProva?: string; abaGuerrilha?: string } }
  /** Cada linha vira uma aula nova no fim da fila. "Aula 01 - Tema" => rótulo "Aula 01", tema "Tema"; sem " - " => rótulo = a linha. */
  | { tipo: 'adicionarAulas'; materiaId: string; linhas: string[] }
  /** Junta 2 ou mais aulas ainda não abertas e sem registro numa só (rótulo "Aula 12 + 13"). Recusa se alguma já foi aberta. */
  | { tipo: 'juntarAulas'; materiaId: string; aulaIds: string[] }
  /** Tira da fila uma aula ainda não aberta e sem registro; ela fica no catálogo com `apagado: true`. */
  | { tipo: 'tirarAula'; materiaId: string; aulaId: string }
  /** Tira a vaga do ciclo; a vez continua coerente (sessões antigas ficam no histórico). */
  | { tipo: 'tirarDoCiclo'; slotId: string }
  /** Matéria criada por engano: tira todas as vagas do ciclo e marca `arquivada`. Nada é apagado; `desarquivarMateria` desfaz. */
  | { tipo: 'arquivarMateria'; materiaId: string }
  | { tipo: 'desarquivarMateria'; materiaId: string }
  /** Matérias > tocar na matéria > "Colocar em guerrilha" (17/11/2026): modo guerrilha, 45 min em toda vaga dela e a aba da guerrilha volta a aparecer. */
  | { tipo: 'colocarEmGuerrilha'; materiaId: string }
  /** Caderno de erros > "Li hoje" numa frase (29/11/2026). `chave` = "pasta|chave da frase"; `dia` = AAAA-MM-DD. */
  | { tipo: 'lerFraseCaderno'; chave: string; dia: string; antes: string | null; em: string }
  /** Clicar de novo no "✓ li hoje": volta o dia de antes. */
  | { tipo: 'desmarcarFraseCaderno'; chave: string; em: string }
  /** Caderno de erros > "Terminei" (ou a última frase marcada) com o cronômetro da leitura ligado. */
  | { tipo: 'salvarTempoCaderno'; tempo: TempoLeitura }
  | { tipo: 'adicionarTema'; aba: string; nome: string; incidencia: number | null; baseQuestoes: number; foraDoEdital: boolean }
  /** `cadernoUrl` vazio tira o link; sem o campo, o link fica como está. */
  | { tipo: 'editarTema'; id: string; campos: { nome: string; incidencia: number | null; baseQuestoes: number; foraDoEdital: boolean; cadernoUrl?: string } }
  /** Excluir ou trazer de volta: só marca (nunca se apaga dado). */
  | { tipo: 'marcarTemaApagado'; id: string; apagado: boolean }
  | { tipo: 'ocultarAba'; aba: string; ocultar: boolean }
  | { tipo: 'registrarAula'; r: Omit<RegistroAula, 'id' | 'data'> }
  | { tipo: 'reordenarFila'; materiaId: string; futuro: ItemFila[] }
  | { tipo: 'registrarGuerrilha'; temaId: string; feitas: number; acertos: number; data?: string; tecSessao?: string }
  | { tipo: 'config'; campos: Partial<EstadoApp['config']> }
  | { tipo: 'daNuvem'; campos: Partial<EstadoApp>; revs?: Revs }
  | { tipo: 'restaurarCopia'; campos: Partial<EstadoApp> }
  /** Apagar os dados deste aparelho: o app volta vazio. */
  | { tipo: 'zerarTudo' };


const CHAVE = 'ciclo-estudos:v1';

export interface RegistroAula {
  id: string;
  data: string;
  materiaId: string;
  aulaId?: string;
  material: 'pdf' | 'video';
  paginaInicio?: number;
  paginaFim?: number;
  /** Vídeo: até onde assistiu (ex.: "vídeo 3, 12 min"). */
  video?: string;
  grupo: Grupo;
  feitas: number;
  acertos: number;
  teoriaFinalizada: boolean;
  /** "Ainda não concluir" nas questões do bloco: somam na célula, mas ela continua pendente (07/11/2026). */
  naoConcluir?: boolean;
  minutos?: number;
  /** Sessão do cronômetro deste bloco. Registros antigos não têm: o Histórico acha por dia e minutos. */
  sessaoId?: string;
}

const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const novoId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Estado de um aparelho novo: vazio. Ele cadastra matérias, aulas e ciclo pelo app. */
export function estadoVazio(): EstadoApp {
  return {
    versao: 1,
    materias: [],
    registros: [],
    ciclo: { slots: [], indice: 0, minutosFeitos: 0, rodada: 0 },
    sessoes: [],
    temas: [],
    registrosGuerrilha: [],
    aulaAtual: {},
    config: { blocosNoDia: 3, meta: 0.75, som: true, voz: false, tema: 'leve', minutosRevisao: 45 },
  };
}

function inicial(): EstadoApp {
  try {
    const salvo = localStorage.getItem(CHAVE);
    if (salvo) {
      const e = JSON.parse(salvo) as EstadoApp;
      // Meta passou de 70% para 75% em 26/10/2026.
      const config = e.config.meta === 0.7 ? { ...e.config, meta: 0.75 } : e.config;
      return { ...e, config, aulaAtual: e.aulaAtual ?? {} };
    }
  } catch {
    /* sem armazenamento: começa vazio */
  }
  return estadoVazio();
}

/**
 * Chegou algo de outro aparelho. Listas que só crescem são juntadas, para um aparelho não apagar o que o outro
 * registrou. O resto (ciclo, ajustes) fica com o que chegou. Nas matérias vale o que chegou, menos na que chegou numa sessão anterior
 * à daqui: essa fica como está aqui (a sessão atual nunca volta para trás; 12/11/2026).
 */
function juntarDaNuvem(e: EstadoApp, chegou: Partial<EstadoApp>, revsChegou: Revs = {}): EstadoApp {
  // Versão de cada parte que chegou com versão (vez do ciclo e ajustes).
  let revs = e.revs;
  const adotar = (chave: string, rev: number) => { if (rev !== (revs?.[chave] ?? 0)) revs = { ...revs, [chave]: rev }; };
  if (chegou.restauracao && chegou.restauracao !== e.restauracao) {
    // Cópia restaurada em outro aparelho: fica tudo como chegou, com as versões de lá.
    for (const [parte, chave] of Object.entries(REV_DA_PARTE)) {
      const rev = revsChegou[parte as keyof Revs];
      if (rev !== undefined) adotar(chave, rev);
    }
    return { ...e, ...chegou, revs };
  }
  // Vez do ciclo e ajustes: o que chega com versão MENOR que a daqui veio de um aparelho com dados velhos e não entra.
  // Sem versão (app antigo) ou com versão igual ou maior: entra, como sempre.
  const campos = { ...chegou };
  for (const [p, chave] of Object.entries(REV_DA_PARTE)) {
    const parte = p as keyof Revs & keyof EstadoApp;
    if (!(parte in campos)) continue;
    const rev = revsChegou[parte];
    if (rev === undefined) continue;
    if (rev < (e.revs?.[chave] ?? 0)) delete campos[parte];
  }
  for (const [p, chave] of Object.entries(REV_DA_PARTE)) {
    const rev = revsChegou[p as keyof Revs];
    if (rev !== undefined && p in campos) adotar(chave, Math.max(rev, revs?.[chave] ?? 0));
  }
  const nunca = () => false;
  const lixeira = 'lixeira' in campos ? (mesclarLista(e.lixeira, campos.lixeira, nunca) as EstadoApp['lixeira']) : e.lixeira;
  const desfeitos = new Set((lixeira ?? []).map((r) => r.id));
  const novo = { ...e, ...campos, lixeira, revs };
  if (campos.materias) novo.materias = mesclarMaterias(e.materias, campos.materias);
  if ('leiturasCaderno' in campos) novo.leiturasCaderno = mesclarLeituras(e.leiturasCaderno, campos.leiturasCaderno) ?? undefined;
  if ('temposCaderno' in campos) novo.temposCaderno = mesclarLista(e.temposCaderno, campos.temposCaderno, () => false) as EstadoApp['temposCaderno'];
  if ('aberturas' in campos) novo.aberturas = mesclarLista(e.aberturas, campos.aberturas, nunca) as EstadoApp['aberturas'];
  const registros = 'registros' in campos ? (mesclarLista(e.registros, campos.registros, nunca) as EstadoApp['registros']) : e.registros;
  // Desfeito em outro aparelho: sai daqui mesmo que a lista de registros ainda não saiba.
  novo.registros = registros.some((r) => desfeitos.has(r.id)) ? registros.filter((r) => !desfeitos.has(r.id)) : registros;
  if ('sessoesDesfeitas' in campos) novo.sessoesDesfeitas = mesclarLista(e.sessoesDesfeitas, campos.sessoesDesfeitas, nunca) as EstadoApp['sessoesDesfeitas'];
  if ('sessoes' in campos) novo.sessoes = mesclarLista(e.sessoes, campos.sessoes, nunca) as EstadoApp['sessoes'];
  // Sessão desfeita (aqui ou em outro aparelho) não volta, mesmo que uma lista antiga ainda a traga.
  const sessoesFora = new Set((novo.sessoesDesfeitas ?? []).map((s) => s.id));
  if (novo.sessoes.some((s) => sessoesFora.has(s.id))) novo.sessoes = novo.sessoes.filter((s) => !sessoesFora.has(s.id));
  if ('registrosGuerrilha' in campos) novo.registrosGuerrilha = mesclarLista(e.registrosGuerrilha, campos.registrosGuerrilha, nunca) as EstadoApp['registrosGuerrilha'];
  if ('registrosAula' in campos) novo.registrosAula = mesclarLista(e.registrosAula, campos.registrosAula, nunca) as EstadoApp['registrosAula'];
  return novo;
}

export const reduzirTudo = (e: EstadoApp, a: Acao): EstadoApp => carimbar(e, acompanharSubstituicao(reduzir(e, a)), a);

/** Partes que cada versão cobre: a substituição anda junto com a vez do ciclo. */
const PARTES_DA_REV: Record<string, (keyof EstadoApp)[]> = { ciclo: ['ciclo', 'substituicao'], config: ['config'] };

/**
 * Mudança feita NESTE aparelho na vez do ciclo ou nos ajustes: soma 1 na versão. O que chega de outro aparelho
 * não passa por aqui (a versão vem junto, em `juntarDaNuvem`).
 */
function carimbar(antes: EstadoApp, depois: EstadoApp, a: Acao): EstadoApp {
  if (a.tipo === 'daNuvem' || depois === antes) return depois;
  let revs = depois.revs;
  for (const [chave, partes] of Object.entries(PARTES_DA_REV)) {
    const mudou = partes.some((p) => depois[p] !== antes[p] && JSON.stringify(depois[p] ?? null) !== JSON.stringify(antes[p] ?? null));
    if (mudou) revs = { ...revs, [chave]: (revs?.[chave] ?? 0) + 1 };
  }
  return revs === depois.revs ? depois : { ...depois, revs };
}

/**
 * Grupo A da próxima sessão registrado com a atual fechada: abre a próxima, igual ao botão "Começar próxima sessão".
 * A fase fica em questões: ele já está nas questões dessa aula, não na leitura.
 */
function abrirSeJaComecou(e: EstadoApp, materiaId: string): EstadoApp {
  const m = e.materias.find((x) => x.id === materiaId);
  if (!m || !proximaJaComecou(m, e.registros)) return e;
  const aberta = reduzir(e, { tipo: 'abrirProximaSessao', materiaId });
  if (aberta === e) return e;
  const materias = aberta.materias.map((x) => (x.id === materiaId && x.ondeParei ? { ...x, ondeParei: { ...x.ondeParei, fase: 'questoes' as const } } : x));
  return abrirSeJaComecou({ ...aberta, materias }, materiaId);
}

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** Id da matéria a partir do nome: sem acento, minúsculo, com hífen; único entre as que já existem. */
function idDaMateria(nome: string, existentes: Materia[]): string {
  const base = semAcento(nome).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'materia';
  const usados = new Set(existentes.map((m) => m.id));
  let id = base;
  for (let n = 2; usados.has(id); n++) id = `${base}-${n}`;
  return id;
}
/** A aula não está na fila, já foi aberta (a sessão dela passou) ou tem registro: não pode ser tirada nem juntada. */
export function aulaJaUsada(e: EstadoApp, m: Materia, aulaId: string): boolean {
  const pos = m.fila.findIndex((it) => it.tipo === 'aula' && it.aulaId === aulaId);
  if (pos < 0 || pos + 1 <= m.sessaoAtual) return true;
  return e.registros.some((r) => r.materiaId === m.id && r.aulaId === aulaId)
    || (e.registrosAula ?? []).some((r) => r.materiaId === m.id && r.aulaId === aulaId)
    || (e.lixeira ?? []).some((r) => r.materiaId === m.id && r.aulaId === aulaId);
}

function reduzir(e: EstadoApp, a: Acao): EstadoApp {
  switch (a.tipo) {
    case 'registrarQuestoes': {
      const r: RegistroQuestoes = {
        id: novoId(),
        materiaId: a.materiaId,
        aulaId: a.aulaId,
        grupo: a.grupo,
        parte: a.parte,
        feitas: a.feitas,
        acertos: a.acertos,
        data: hoje(),
        sessaoEstudoId: a.sessaoEstudoId,
        ...(a.obs ? { obs: a.obs } : {}),
        ...(a.encerra ? { encerra: true } : {}),
        ...(a.naoConcluir ? { naoConcluir: true } : {}),
        ...(a.tecSessao ? { tecSessao: a.tecSessao } : {}),
      };
      return abrirSeJaComecou({ ...e, registros: [...e.registros, r] }, a.materiaId);
    }
    case 'anotar': {
      const obs = a.obs || undefined;
      if (a.alvo === 'questoes') return { ...e, registros: e.registros.map((r) => (r.id === a.id ? { ...r, obs } : r)) };
      return { ...e, sessoes: e.sessoes.map((s) => (s.id === a.id ? { ...s, obs, ...(a.aulaId ? { aulaId: a.aulaId } : {}) } : s)) };
    }
    case 'marcarConclusao': {
      const daCelula = e.registros.filter((r) => r.materiaId === a.materiaId && r.aulaId === a.aulaId && r.grupo === a.grupo);
      const ultimo = daCelula[daCelula.length - 1];
      if (!ultimo) return e;
      // Linha "0 e 0 · ainda não concluir" (jeito antigo de reabrir): ao concluir, sai para a lixeira.
      if (a.concluir && ultimo.naoConcluir && ultimo.feitas === 0 && daCelula.length > 1) return abrirSeJaComecou(reduzir(e, { tipo: 'apagarRegistro', id: ultimo.id }), a.materiaId);
      const novo = { ...ultimo, naoConcluir: a.concluir ? undefined : true };
      return abrirSeJaComecou({ ...e, registros: e.registros.map((r) => (r.id === ultimo.id ? novo : r)) }, a.materiaId);
    }
    case 'pareiEm': {
      // Só o marcador: não muda fase, sessão nem revisão.
      const { parei } = a;
      return {
        ...e,
        materias: e.materias.map((m) => {
          if (m.id !== a.materiaId) return m;
          const { pareiEm: _antigo, ...resto } = m;
          return parei ? { ...resto, pareiEm: parei } : resto;
        }),
        sessoes: parei && a.sessaoId ? e.sessoes.map((s) => (s.id === a.sessaoId ? { ...s, parei } : s)) : e.sessoes,
      };
    }
    case 'apagarRegistro': {
      const r = e.registros.find((x) => x.id === a.id);
      if (!r) return e;
      const apagado = { ...r, apagado: true as const, apagadoEm: new Date().toISOString() };
      return { ...e, registros: e.registros.filter((x) => x.id !== a.id), lixeira: [...(e.lixeira ?? []), apagado] };
    }
    case 'desfazerSessao': {
      const s = e.sessoes.find((x) => x.id === a.id);
      if (!s) return e;
      // Só a ÚLTIMA sessão devolve o ciclo: depois de uma mais antiga o ciclo já seguiu outro caminho.
      const ultima = e.sessoes[e.sessoes.length - 1].id === a.id;
      const ciclo = (ultima && voltarSessao(e.ciclo, s)) || e.ciclo;
      const desfeita = { ...s, apagado: true as const, apagadoEm: new Date().toISOString() };
      return { ...e, ciclo, sessoes: e.sessoes.filter((x) => x.id !== a.id), sessoesDesfeitas: [...(e.sessoesDesfeitas ?? []), desfeita] };
    }
    case 'corrigirMinutosSessao': {
      const s = e.sessoes.find((x) => x.id === a.id);
      const minutos = Math.round(a.minutos);
      if (!s || s.resultado === 'pulou' || !(minutos > 0) || minutos === s.minutos) return e;
      // Só a ÚLTIMA sessão refaz o ciclo (mesma regra do desfazer). Nas outras só o tempo muda.
      const ultima = e.sessoes[e.sessoes.length - 1].id === a.id;
      const alvo = s.tipos.includes('revisao') ? Math.min(s.planejado, e.config.minutosRevisao ?? 45) : s.planejado;
      const refeito = ultima ? corrigirSessao(e.ciclo, s, minutos, alvo) : null;
      // O valor corrigido é o que ele diz que estudou: o "no relógio" do bloco inteiro deixa de valer.
      const { minutosReais: _relogio, ...semRelogio } = s;
      const nova: SessaoEstudo = { ...semRelogio, minutos, minutosAntes: s.minutosAntes ?? s.minutos, ...(refeito ? { resultado: refeito.resultado } : {}) };
      return { ...e, ciclo: refeito?.ciclo ?? e.ciclo, sessoes: e.sessoes.map((x) => (x.id === a.id ? nova : x)) };
    }
    case 'restaurarSessao': {
      const d = (e.sessoesDesfeitas ?? []).find((x) => x.id === a.id);
      if (!d || e.sessoes.some((x) => x.restauradaDe === a.id)) return e;
      // Volta com id NOVO: o antigo continua na lista de desfeitas (é ela que impede a sessão de voltar de outro
      // aparelho). A desfeita some da tela porque existe uma sessão com `restauradaDe` igual ao id dela.
      const { apagado: _a, apagadoEm: _em, ...resto } = d;
      const volta: SessaoEstudo = { ...resto, id: novoId(), restauradaDe: d.id };
      const sessoes = [...e.sessoes, volta].sort((x, y) => x.inicio.localeCompare(y.inicio));
      const registrosAula = e.registrosAula?.map((r) => (r.sessaoId === d.id ? { ...r, sessaoId: volta.id } : r));
      return { ...e, sessoes, ...(registrosAula ? { registrosAula } : {}) };
    }
    case 'abrirProximaSessao': {
      const antes = e.materias.find((m) => m.id === a.materiaId);
      if (!antes) return e;
      const depois = abrirProximaSessao(antes);
      if (depois.sessaoAtual <= antes.sessaoAtual) return e; // fim da fila e da cauda: nada a abrir
      const item = depois.fila[depois.sessaoAtual - 1];
      const aulaId = item?.tipo === 'aula' ? item.aulaId : undefined;
      // Fica anotado que esta sessão foi aberta (e quando). Se já estava anotado, ela já tinha sido aberta antes
      // e a matéria voltou: abre de novo, mas não soma 1 na "aula atual" outra vez.
      const repetida = jaAberta(e.aberturas ?? [], antes, depois.sessaoAtual);
      const abertura: Abertura = { id: novoId(), materiaId: a.materiaId, sessao: depois.sessaoAtual, ...(aulaId ? { aulaId } : {}), em: new Date().toISOString(), ...(a.semSoma ? { recolocada: true } : {}) };
      const novo = {
        ...e,
        materias: e.materias.map((m) => (m.id === a.materiaId ? depois : m)),
        aberturas: repetida ? e.aberturas : [...(e.aberturas ?? []), abertura],
      };
      // Aula nova: soma 1 na aula atual da matéria.
      if (item?.tipo !== 'aula') return novo;
      // "Onde parei" do app vai para a aula nova, em leitura: as pendências esperam a teoria terminar.
      const ondeParei: OndeParei = { aulaId: item.aulaId, fase: 'leitura', data: hoje() };
      const materias = novo.materias.map((m) => (m.id === a.materiaId ? { ...m, ondeParei } : m));
      if (repetida || a.semSoma) return { ...novo, materias };
      const aulaAtual = { ...novo.aulaAtual, [a.materiaId]: (novo.aulaAtual?.[a.materiaId] ?? 0) + 1 };
      return { ...novo, materias, aulaAtual };
    }
    case 'recolocarSessao': {
      // A conta é refeita aqui (não vem da tela): a matéria vai para a sessão que os próprios dados mostram.
      const m0 = e.materias.find((m) => m.id === a.materiaId);
      const atraso = m0 && atrasoDaMateria(m0, e.registros, e.registrosAula ?? [], e.aberturas ?? []);
      if (!m0 || !atraso) return e;
      let novo = e;
      for (let s = m0.sessaoAtual + 1; s <= atraso.sessaoCerta; s++) {
        // Sessão com prova de que já foi aberta (lista de aberturas, ou leitura registrada dela ou de uma adiante):
        // a "aula atual" já foi somada naquela vez. Sem prova (só o Grupo A da próxima registrado): soma, como o app faria.
        const semSoma = jaAberta(e.aberturas ?? [], m0, s) || leituraApartirDe(e.registrosAula ?? [], m0, s);
        novo = reduzir(novo, { tipo: 'abrirProximaSessao', materiaId: a.materiaId, semSoma });
      }
      // Fase e página da aula em que ele estava: do último fim de bloco de leitura dela.
      const materias = novo.materias.map((m) => {
        if (m.id !== a.materiaId) return m;
        const ondeParei = ondePareiRecolocado(m, novo.registros, novo.registrosAula ?? [], hoje());
        return ondeParei ? { ...m, ondeParei } : m;
      });
      return { ...novo, materias };
    }
    case 'aulaAtual':
      return { ...e, aulaAtual: { ...e.aulaAtual, [a.materiaId]: Math.max(0, a.valor) } };
    case 'adicionarAoCiclo': {
      const m = e.materias.find((x) => x.id === a.materiaId);
      if (!m || a.minutos <= 0) return e;
      const slot = { id: novoId(), materiaId: m.id, rotulo: m.nome, minutos: a.minutos };
      return {
        ...e,
        ciclo: { ...e.ciclo, slots: [...e.ciclo.slots, slot] },
        substituicao: null,
        aulaAtual: { ...e.aulaAtual, [m.id]: e.aulaAtual?.[m.id] ?? 0 },
      };
    }
    case 'criarMateria': {
      const nome = a.nome.trim();
      if (!nome) return e;
      const m: Materia = {
        id: idDaMateria(nome, e.materias), nome, abaGuerrilha: nome, modo: a.modo, aulas: [], fila: [], sessaoAtual: 0, deConta: !!a.deConta,
        ...(a.questoesProva && a.questoesProva > 0 ? { questoesProva: a.questoesProva } : {}),
        ...(a.parteProva?.trim() ? { parteProva: a.parteProva.trim() } : {}),
      };
      return { ...e, materias: [...e.materias, m] };
    }
    case 'editarMateria': {
      const m0 = e.materias.find((x) => x.id === a.materiaId);
      if (!m0) return e;
      const { nome: nomeNovo, ...resto } = a.campos;
      const nome = nomeNovo === undefined ? m0.nome : nomeNovo.trim();
      if (!nome) return e;
      const m: Materia = { ...m0, nome };
      for (const k of ['deConta', 'questoesProva', 'parteProva', 'abaGuerrilha'] as const) {
        if (!(k in resto)) continue;
        const v = resto[k];
        if (v === undefined || v === '' || v === 0) delete m[k];
        else (m as unknown as Record<string, unknown>)[k] = typeof v === 'string' ? v.trim() : v;
      }
      // A vaga do ciclo que mostrava o nome antigo passa a mostrar o novo.
      const slots = e.ciclo.slots.map((s) => (s.materiaId === m.id && s.rotulo === m0.nome ? { ...s, rotulo: nome } : s));
      return { ...e, materias: e.materias.map((x) => (x.id === m.id ? m : x)), ciclo: { ...e.ciclo, slots } };
    }
    case 'adicionarAulas': {
      const m = e.materias.find((x) => x.id === a.materiaId);
      if (!m) return e;
      const usados = new Set(m.aulas.map((x) => x.id));
      let n = m.aulas.length;
      const novas: Aula[] = [];
      for (const bruta of a.linhas) {
        const linha = bruta.trim();
        if (!linha) continue;
        const corte = linha.indexOf(' - ');
        const rotulo = corte > 0 ? linha.slice(0, corte).trim() : linha;
        const tema = corte > 0 ? linha.slice(corte + 3).trim() : '';
        let id: string;
        do { id = `a${++n}`; } while (usados.has(id));
        usados.add(id);
        novas.push({ id, rotulo, tema, temQuestoes: true, baixaPrioridade: false, incidencia: null, fonteA: 'pdf', fonteRevisao: 'pdf', caderno: { existe: false } });
      }
      if (!novas.length) return e;
      const fila: ItemFila[] = [...m.fila, ...novas.map((x) => ({ tipo: 'aula' as const, aulaId: x.id }))];
      return { ...e, materias: e.materias.map((x) => (x.id === m.id ? { ...x, aulas: [...x.aulas, ...novas], fila } : x)) };
    }
    case 'juntarAulas': {
      const m = e.materias.find((x) => x.id === a.materiaId);
      if (!m || a.aulaIds.length < 2 || new Set(a.aulaIds).size !== a.aulaIds.length) return e;
      const velhas = a.aulaIds.map((id) => m.aulas.find((x) => x.id === id));
      if (velhas.some((x) => !x || x.apagado) || a.aulaIds.some((id) => aulaJaUsada(e, m, id))) return e;
      const antigas = velhas as Aula[];
      const numeros = antigas.map((x) => /^Aula\s+(.+)$/i.exec(x.rotulo)?.[1]);
      const rotulo = numeros.every(Boolean) ? `Aula ${numeros.join(' + ')}` : antigas.map((x) => x.rotulo).join(' + ');
      const base = a.aulaIds.join('+');
      let id = base;
      for (let n = 2; m.aulas.some((x) => x.id === id); n++) id = `${base}-${n}`;
      const nova: Aula = {
        id, rotulo, tema: antigas.map((x) => x.tema).filter(Boolean).join(' + '),
        temQuestoes: antigas.some((x) => x.temQuestoes), baixaPrioridade: antigas.every((x) => x.baixaPrioridade), incidencia: null,
        fonteA: antigas[0].fonteA, fonteRevisao: antigas[0].fonteRevisao, caderno: { existe: false }, juntou: antigas,
      };
      // A aula nova fica no lugar da que vem primeiro na fila; as outras saem da fila.
      const naFila = (it: ItemFila) => it.tipo === 'aula' && a.aulaIds.includes(it.aulaId);
      const primeira = m.fila.findIndex(naFila);
      const fila: ItemFila[] = [];
      m.fila.forEach((it, i) => {
        if (i === primeira) fila.push({ tipo: 'aula', aulaId: id });
        else if (!naFila(it)) fila.push(it);
      });
      const catalogo = [...m.aulas.filter((x) => !a.aulaIds.includes(x.id)), nova];
      return { ...e, materias: e.materias.map((x) => (x.id === m.id ? { ...x, aulas: catalogo, fila } : x)) };
    }
    case 'tirarAula': {
      const m = e.materias.find((x) => x.id === a.materiaId);
      const aula = m?.aulas.find((x) => x.id === a.aulaId);
      if (!m || !aula || aula.apagado || aulaJaUsada(e, m, a.aulaId)) return e;
      const fila = m.fila.filter((it) => !(it.tipo === 'aula' && it.aulaId === a.aulaId));
      const aulas = m.aulas.map((x) => (x.id === a.aulaId ? { ...x, apagado: true } : x));
      return { ...e, materias: e.materias.map((x) => (x.id === m.id ? { ...x, aulas, fila } : x)) };
    }
    case 'tirarDoCiclo': {
      const k = e.ciclo.slots.findIndex((s) => s.id === a.slotId);
      if (k < 0) return e;
      const slots = e.ciclo.slots.filter((s) => s.id !== a.slotId);
      const atual = e.ciclo.indice % e.ciclo.slots.length;
      let indice = atual;
      let minutosFeitos = e.ciclo.minutosFeitos;
      if (k < atual) indice = atual - 1;
      else if (k === atual) { indice = atual >= slots.length ? 0 : atual; minutosFeitos = 0; }
      if (!slots.length) { indice = 0; minutosFeitos = 0; }
      return { ...e, ciclo: { ...e.ciclo, slots, indice, minutosFeitos }, substituicao: null };
    }
    case 'arquivarMateria': {
      const m = e.materias.find((x) => x.id === a.materiaId);
      if (!m || m.arquivada) return e;
      let n = e;
      for (const s of e.ciclo.slots.filter((x) => x.materiaId === m.id)) n = reduzir(n, { tipo: 'tirarDoCiclo', slotId: s.id });
      return { ...n, materias: n.materias.map((x) => (x.id === m.id ? { ...x, arquivada: true } : x)) };
    }
    case 'desarquivarMateria': {
      const m = e.materias.find((x) => x.id === a.materiaId);
      if (!m || !m.arquivada) return e;
      return { ...e, materias: e.materias.map((x) => (x.id === m.id ? { ...x, arquivada: false } : x)) };
    }
    case 'lerFraseCaderno': {
      // Já marcada nesse dia: nada muda (o "antes" fica o de verdade).
      if (e.leiturasCaderno?.[a.chave]?.dia === a.dia) return e;
      return { ...e, leiturasCaderno: { ...e.leiturasCaderno, [a.chave]: { dia: a.dia, antes: a.antes, em: a.em } } };
    }
    case 'desmarcarFraseCaderno': {
      const l = e.leiturasCaderno?.[a.chave];
      if (!l?.dia) return e;
      return { ...e, leiturasCaderno: { ...e.leiturasCaderno, [a.chave]: { dia: l.antes, antes: null, em: a.em } } };
    }
    case 'salvarTempoCaderno': {
      if ((e.temposCaderno ?? []).some((t) => t.id === a.tempo.id)) return e;
      return { ...e, temposCaderno: [...(e.temposCaderno ?? []), a.tempo] };
    }
    case 'colocarEmGuerrilha': {
      // Ele aperta o botão: é o pedido para mudar o tempo (45 min).
      const m = e.materias.find((x) => x.id === a.materiaId);
      if (!m) return e;
      const MIN = 45;
      const mudar = e.ciclo.slots.filter((s) => s.materiaId === m.id && s.minutos !== MIN);
      const ocultas = e.config.abasOcultas ?? [];
      const reexibir = !!m.abaGuerrilha && ocultas.includes(m.abaGuerrilha);
      if (m.modo === 'guerrilha' && !mudar.length && !reexibir) return e;
      return {
        ...e,
        materias: e.materias.map((x) => (x.id === m.id ? { ...x, modo: 'guerrilha' } : x)),
        ciclo: { ...e.ciclo, slots: e.ciclo.slots.map((s) => (s.materiaId === m.id ? { ...s, minutos: MIN } : s)) },
        config: reexibir ? { ...e.config, abasOcultas: ocultas.filter((x) => x !== m.abaGuerrilha) } : e.config,
      };
    }
    case 'ondeParei':
      return { ...e, materias: e.materias.map((m) => (m.id === a.materiaId ? { ...m, ondeParei: a.ondeParei } : m)) };
    case 'editarAula': {
      const campos = { ...a.campos };
      // Nome (rótulo) e tema: sem espaços nas pontas; nome em branco não vale (fica o antigo).
      if (typeof campos.rotulo === 'string') {
        const r = campos.rotulo.trim();
        if (r) campos.rotulo = r; else delete campos.rotulo;
      }
      if (typeof campos.tema === 'string') campos.tema = campos.tema.trim();
      return {
        ...e,
        materias: e.materias.map((m) =>
          m.id !== a.materiaId ? m : { ...m, aulas: m.aulas.map((x) => (x.id === a.aulaId ? { ...x, ...campos } : x)) },
        ),
      };
    }
    case 'terminarEstudo': {
      const slot = slotAtual(e.ciclo);
      if (!slot) return e;
      const planejado = slot.minutos - e.ciclo.minutosFeitos;
      // Finalizou faltando pouco (menos que a tolerância dos Ajustes): conta o bloco inteiro.
      const alvo = a.tipos.includes('revisao') ? (e.config.minutosRevisao ?? 45) : planejado;
      const minutos = minutosQueContam(a.minutos, alvo, e.config.toleranciaBloco ?? TOLERANCIA_PADRAO, a.encerrar);
      const inteiro = minutos !== a.minutos;
      let ciclo: EstadoCiclo;
      let resultado: SessaoEstudo['resultado'];
      if (a.encerrar) {
        const r = registrarMinutos(e.ciclo, minutos);
        ciclo = r.resultado === 'completou' ? r.estado : encerrarAntes(e.ciclo);
        // bloco de revisão (45 min) que chegou ao fim também conta como completo
        resultado = r.resultado === 'completou' || a.tipos.includes('revisao') ? 'completou' : 'encerrou_antes';
      } else {
        const r = registrarMinutos(e.ciclo, a.minutos);
        ciclo = r.estado;
        resultado = r.resultado;
      }
      const s: SessaoEstudo = {
        id: novoId(),
        slotId: slot.id,
        materiaId: slot.materiaId,
        inicio: a.inicio,
        fim: new Date().toISOString(),
        minutos,
        ...(inteiro ? { minutosReais: a.minutos } : {}),
        planejado,
        tipos: a.tipos,
        aulaId: a.aulaId,
        obs: a.obs,
        resultado,
      };
      return { ...e, ciclo, sessoes: [...e.sessoes, s] };
    }
    case 'pularMateria': {
      const slot = slotAtual(e.ciclo);
      if (!slot) return e;
      const agora = new Date().toISOString();
      const s: SessaoEstudo = {
        id: novoId(), slotId: slot.id, materiaId: slot.materiaId, inicio: agora, fim: agora,
        minutos: 0, planejado: slot.minutos - e.ciclo.minutosFeitos, tipos: [], resultado: 'pulou',
      };
      return { ...e, ciclo: pular(e.ciclo), sessoes: [...e.sessoes, s] };
    }
    case 'fecharSobra': {
      // A conta é refeita aqui (não confia na tela). O que foi salvo fica; o ciclo anda e fica uma sessão de 0 min
      // ("pulou", com `sobra`) para o Histórico mostrar e o Desfazer poder devolver a vaga.
      const r = sobraParaFechar(e.ciclo, e.sessoes, a.agora, e.config.toleranciaBloco ?? TOLERANCIA_PADRAO, e.materias);
      if (!r) return e;
      const s: SessaoEstudo = {
        id: novoId(), slotId: r.slotId, materiaId: r.materiaId, inicio: a.agora, fim: a.agora,
        minutos: 0, planejado: r.falta, tipos: [], resultado: 'pulou', sobra: true,
      };
      return { ...e, ciclo: encerrarAntes(e.ciclo), sessoes: [...e.sessoes, s] };
    }
    case 'minutosVaga':
      // Só quando ele muda (nunca mudar o tempo de uma matéria sem ele pedir): tempo de estudo de uma vaga do ciclo.
      if (!(a.minutos > 0)) return e;
      return { ...e, ciclo: { ...e.ciclo, slots: e.ciclo.slots.map((s) => (s.id === a.slotId ? { ...s, minutos: a.minutos } : s)) } };
    case 'reordenarCiclo': {
      // A vez continua na mesma vaga (mesma matéria e minutos já feitos); só a ordem das outras muda.
      const atualId = e.ciclo.slots[e.ciclo.indice % e.ciclo.slots.length]?.id;
      const slots = a.slotIds.map((id) => e.ciclo.slots.find((s) => s.id === id)).filter((s): s is SlotCiclo => !!s);
      if (slots.length !== e.ciclo.slots.length) return e;
      return { ...e, ciclo: { ...e.ciclo, slots, indice: Math.max(0, slots.findIndex((s) => s.id === atualId)) }, substituicao: null };
    }
    case 'substituirMateria':
      return substituir(e, a.slotId);
    case 'desfazerSubstituicao':
      return desfazerSubstituicao(e);
    case 'trocarMateria': {
      // A vaga escolhida vem para a vez de agora; a atual vai para o lugar dela.
      // Assim nenhuma matéria é pulada: só a ordem do ciclo muda. Os minutos parciais
      // da atual ficam no histórico e a escolhida começa do zero.
      const atual = e.ciclo.indice % e.ciclo.slots.length;
      const alvo = e.ciclo.slots.findIndex((s) => s.id === a.slotId);
      if (alvo < 0 || alvo === atual) return e;
      const slots = [...e.ciclo.slots];
      [slots[atual], slots[alvo]] = [slots[alvo], slots[atual]];
      return { ...e, ciclo: { ...e.ciclo, slots, indice: atual, minutosFeitos: 0 }, substituicao: null };
    }
    case 'registrarGuerrilha': {
      const r: RegistroGuerrilha = { id: novoId(), temaId: a.temaId, data: a.data || hoje(), feitas: a.feitas, acertos: a.acertos, ...(a.tecSessao ? { tecSessao: a.tecSessao } : {}) };
      // Registrou o assunto escolhido à mão: a escolha acaba e volta a sugestão do app.
      const escolha = Object.fromEntries(Object.entries(e.config.guerrilhaEscolha ?? {}).filter(([, t]) => t !== a.temaId));
      return { ...e, config: { ...e.config, guerrilhaEscolha: escolha }, registrosGuerrilha: [...e.registrosGuerrilha, r] };
    }
    case 'adicionarTema': {
      const ordem = Math.max(-1, ...e.temas.filter((t) => t.aba === a.aba).map((t) => t.ordem)) + 1;
      const t: TemaGuerrilha = {
        id: `${a.aba}#novo-${novoId()}`, aba: a.aba, nome: a.nome.trim(), incidencia: a.incidencia,
        baseQuestoes: a.baseQuestoes, foraDoEdital: a.foraDoEdital, ordem,
      };
      return { ...e, temas: [...e.temas, t] };
    }
    case 'editarTema': {
      const nome = a.campos.nome.trim();
      return {
        ...e,
        temas: e.temas.map((t) => {
          if (t.id !== a.id) return t;
          const { cadernoUrl, ...campos } = a.campos;
          const novo: TemaGuerrilha = { ...t, ...campos, nome };
          if (cadernoUrl !== undefined) {
            const url = cadernoUrl.trim();
            if (url) novo.cadernoUrl = url;
            else delete novo.cadernoUrl;
          }
          return novo;
        }),
      };
    }
    case 'marcarTemaApagado': {
      const escolha = Object.fromEntries(Object.entries(e.config.guerrilhaEscolha ?? {}).filter(([, t]) => t !== a.id));
      return {
        ...e,
        config: { ...e.config, guerrilhaEscolha: escolha },
        temas: e.temas.map((t) => (t.id === a.id ? { ...t, apagado: a.apagado } : t)),
      };
    }
    case 'registrarAula': {
      const r: RegistroAula = { ...a.r, id: novoId(), data: hoje() };
      // Sessão atual fechada e ele leu a aula nova da próxima sem apertar "Começar leitura": abre a sessão antes,
      // igual ao botão. Senão o "onde parei" ia para a aula nova com a sessão parada na anterior.
      const antes = e.materias.find((x) => x.id === r.materiaId);
      const abrir = !!antes && !!r.aulaId && leituraDaProxima(antes, e.registros)?.id === r.aulaId;
      let novo: EstadoApp = abrir ? reduzir(e, { tipo: 'abrirProximaSessao', materiaId: r.materiaId }) : e;
      novo = { ...novo, registrosAula: [...(novo.registrosAula ?? []), r] };
      // Questões feitas no bloco contam na célula da aula (grupo escolhido; A na leitura).
      if (r.aulaId && r.feitas > 0) novo = reduzir(novo, { tipo: 'registrarQuestoes', materiaId: r.materiaId, aulaId: r.aulaId, grupo: r.grupo, feitas: r.feitas, acertos: r.acertos, naoConcluir: r.naoConcluir });
      // "Onde parei" do app: aula, página onde parou, (Q) se a teoria terminou.
      const m = novo.materias.find((x) => x.id === r.materiaId);
      if (m && r.aulaId) {
        // Teoria desta aula já estava terminada: o registro não devolve a aula para Leitura sozinho (10/11/2026).
        // Para voltar de propósito, ele usa "Fase: Leitura" no Hoje.
        const jaQuestoes = m.ondeParei?.fase === 'questoes' && m.ondeParei.aulaId === r.aulaId;
        const ondeParei: OndeParei = {
          aulaId: r.aulaId,
          fase: r.teoriaFinalizada || jaQuestoes ? 'questoes' : 'leitura',
          paginaInicio: r.material === 'pdf' ? r.paginaFim ?? r.paginaInicio : undefined,
          obs: r.material === 'video' ? `Vídeo: ${r.video ?? ''}`.trim() : undefined,
          data: r.data,
        };
        novo = { ...novo, materias: novo.materias.map((x) => (x.id === m.id ? { ...x, ondeParei } : x)) };
      }
      return novo;
    }
    case 'reordenarFila': {
      // Uma fila só por matéria: a Revisão e a Matéria leem daqui. Só o futuro muda (reordenarFuturo).
      try {
        return { ...e, materias: e.materias.map((m) => (m.id === a.materiaId ? reordenarFuturo(m, a.futuro) : m)) };
      } catch {
        return e;
      }
    }
    case 'ocultarAba': {
      const atuais = e.config.abasOcultas ?? [];
      const abasOcultas = a.ocultar ? [...new Set([...atuais, a.aba])] : atuais.filter((x) => x !== a.aba);
      return { ...e, config: { ...e.config, abasOcultas } };
    }
    case 'config':
      return { ...e, config: { ...e.config, ...a.campos } };
    case 'daNuvem':
      return juntarDaNuvem(e, a.campos, a.revs);
    case 'restaurarCopia':
      return { ...e, ...a.campos, restauracao: novoId() };
    case 'zerarTudo':
      return estadoVazio();
  }
}

const Ctx = createContext<{ estado: EstadoApp; agir: (a: Acao) => void; nuvem: Nuvem } | null>(null);

export function ProvedorEstado({ children }: { children: ReactNode }) {
  const [estado, agir] = useReducer(reduzirTudo, undefined, inicial);
  const tema = useTema(estado.config.tema);
  useEffect(() => { document.documentElement.dataset.tema = tema; }, [tema]);
  useEffect(() => {
    document.documentElement.dataset.fonte = estado.config.fonte ?? 'm';
    try {
      localStorage.setItem(CHAVE, JSON.stringify(estado));
    } catch {
      /* sem armazenamento */
    }
  }, [estado]);
  const nuvem = useNuvem(estado as EstadoApp & Record<string, unknown>, (campos, revs) => agir({ tipo: 'daNuvem', campos, revs }));
  // Só roda em cima dos dados de verdade: sem login, ou depois que a nuvem respondeu.
  const podeMudar = nuvemConfirmada(nuvem);
  const estadoRef = useRef(estado);
  estadoRef.current = estado;
  // matéria de conta parada num dia anterior faltando menos que a tolerância (padrão 15)
  // conta como concluída e o ciclo anda (motor/sobra.ts). Não é mudança única: confere ao abrir, ao voltar para a
  // tela e a cada 5 min (o dia vira às 3h). Só com os dados confirmados pela nuvem e com o cronômetro fechado
  // (os blocos dele foram montados com a vez de agora).
  useEffect(() => {
    if (!podeMudar) return;
    const conferir = () => {
      if (document.visibilityState !== 'visible') return;
      try { if (localStorage.getItem('ciclo-estudos:cronometro')) return; } catch { /* sem armazenamento */ }
      const e = estadoRef.current;
      const agora = new Date().toISOString();
      if (sobraParaFechar(e.ciclo, e.sessoes, agora, e.config.toleranciaBloco ?? TOLERANCIA_PADRAO, e.materias)) agir({ tipo: 'fecharSobra', agora });
    };
    conferir();
    document.addEventListener('visibilitychange', conferir);
    const t = window.setInterval(conferir, 5 * 60000);
    return () => {
      document.removeEventListener('visibilitychange', conferir);
      clearInterval(t);
    };
  }, [podeMudar, estado.ciclo.indice, estado.ciclo.minutosFeitos]); // eslint-disable-line react-hooks/exhaustive-deps
  const valor = useMemo(() => ({ estado, agir, nuvem }), [estado, nuvem]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useEstado() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useEstado fora do ProvedorEstado');
  return c;
}
