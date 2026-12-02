// Link que a extensão Concurseiro Draw abre para registrar no Ciclo o que foi feito num caderno do TEC.
// Formato (combinado com a sessão da extensão, 04/11/2026):
//   #registrar?v=1&caderno=<id>&sessao=c<id>-<inicio>&feitas=<n>&acertos=<n>&inicio=<ms>&fim=<ms>&nome=<texto>
// Do Notes (botão "Mandar para o Ciclo", 04/11/2026):
//   #registrar?v=2&origem=notes&caderno=<id>&sessao=<código>&grupo=<A-D>&feitas=<n>&acertos=<n>&erros=<n>&total=<n>&semMarca=<n>&nome=<texto>&pasta=<texto>
//   Lá cada questão conta pela PRIMEIRA resposta da rodada: refazer para reaprender não muda o número.
// feitas e acertos são o TOTAL da sessão: o Ciclo guarda o que já registrou daquela sessão e sugere o resto.
// Nada aqui salva: a tela mostra os números e a pessoa confirma.

import { RegistroGuerrilha } from './guerrilha';
import { pendentes } from './revisao';
import { Grupo, Materia, RegistroQuestoes } from './tipos';

export interface DadosLinkTec {
  origem: 'tec' | 'notes';
  caderno: string;
  sessao: string;
  feitas: number;
  acertos: number;
  inicio?: number;
  fim?: number;
  nome?: string;
  /** Notes: grupo da rodada. */
  grupo?: Grupo;
  /** Notes: só para mostrar. */
  total?: number;
  semMarca?: number;
  pasta?: string;
}

export type LeituraLink = { ok: true; dados: DadosLinkTec } | { ok: false; erro: string };

const LIMITE_QUESTOES = 5000;

/** null = o endereço não é um link de registro. */
export function lerLinkTec(hash: string): LeituraLink | null {
  if (!hash.startsWith('#registrar?')) return null;
  const q = new URLSearchParams(hash.slice('#registrar?'.length));
  const v = q.get('v');
  const doNotes = v === '2' && q.get('origem') === 'notes';
  if (v !== '1' && !doNotes) return { ok: false, erro: 'Este link veio de uma versão que o app não conhece.' };
  const caderno = q.get('caderno') ?? '';
  const sessao = q.get('sessao') ?? '';
  const inteiro = (nome: string) => (/^\d+$/.test(q.get(nome) ?? '') ? Number(q.get(nome)) : null);
  if (doNotes) {
    if (!/^[\w-]{1,64}$/.test(caderno) || !/^[\w-]{1,80}$/.test(sessao)) return { ok: false, erro: 'O link não diz direito qual é o caderno.' };
    const grupo = q.get('grupo');
    if (grupo !== 'A' && grupo !== 'B' && grupo !== 'C' && grupo !== 'D') return { ok: false, erro: 'O link não diz qual é o grupo.' };
    const feitas = inteiro('feitas');
    const acertos = inteiro('acertos');
    const erros = inteiro('erros');
    if (feitas === null || acertos === null || erros === null || feitas > LIMITE_QUESTOES) return { ok: false, erro: 'Os números de questões do link não fazem sentido.' };
    if (acertos + erros !== feitas) return { ok: false, erro: `O Notes mandou ${feitas} feitas, mas ${acertos} acertos e ${erros} erros. Confira no Notes e registre à mão.` };
    return {
      ok: true,
      dados: {
        origem: 'notes', caderno, sessao: `notes-${sessao}`, feitas, acertos, grupo,
        total: inteiro('total') ?? undefined,
        semMarca: inteiro('semMarca') ?? undefined,
        nome: q.get('nome')?.slice(0, 80) || undefined,
        pasta: q.get('pasta')?.slice(0, 80) || undefined,
      },
    };
  }
  if (!/^\d+$/.test(caderno) || !new RegExp(`^c${caderno}-\\d+$`).test(sessao)) return { ok: false, erro: 'O link não diz direito qual é o caderno.' };
  const feitas = inteiro('feitas');
  const acertos = inteiro('acertos');
  if (feitas === null || acertos === null || feitas > LIMITE_QUESTOES) return { ok: false, erro: 'Os números de questões do link não fazem sentido.' };
  // Pode acontecer de verdade: o TEC ainda não foi conferido com questão resolvida de novo. Não corrige sozinho.
  if (acertos > feitas) return { ok: false, erro: `O TEC mandou mais acertos (${acertos}) que feitas (${feitas}). Confira no TEC e registre à mão.` };
  return {
    ok: true,
    dados: {
      origem: 'tec', caderno, sessao, feitas, acertos,
      inicio: inteiro('inicio') ?? undefined,
      fim: inteiro('fim') ?? undefined,
      nome: q.get('nome')?.slice(0, 80) || undefined,
    },
  };
}

const ID_CADERNO = /\/cadernos\/(\d+)(?:\D|$)/;

/** Aulas ligadas a este caderno do TEC. Pode ser nenhuma ou mais de uma: quem escolhe é ele. */
export function aulasDoCaderno(materias: Materia[], caderno: string): { materiaId: string; aulaId: string }[] {
  const achadas: { materiaId: string; aulaId: string }[] = [];
  for (const m of materias) {
    for (const a of m.aulas) {
      if (!a.caderno.existe) continue;
      const links = [a.caderno.url, ...(a.caderno.outros ?? []).map((o) => o.url)];
      if (links.some((u) => u && ID_CADERNO.exec(u)?.[1] === caderno)) achadas.push({ materiaId: m.id, aulaId: a.id });
    }
  }
  return achadas;
}

/** Aula ligada a este caderno do Notes (ele escolhe na 1ª vez; o app lembra). */
export function aulasDoCadernoNotes(materias: Materia[], caderno: string): { materiaId: string; aulaId: string }[] {
  return materias.flatMap((m) => m.aulas.filter((a) => a.notas?.cadernoId === caderno).map((a) => ({ materiaId: m.id, aulaId: a.id })));
}

/** O que ainda não foi registrado desta sessão do TEC. Registro desfeito não conta (fica na lixeira). */
export function faltaRegistrar(
  sessao: string, feitas: number, acertos: number, registros: RegistroQuestoes[], regsGuerrilha: RegistroGuerrilha[],
): { feitas: number; acertos: number; jaFeitas: number } {
  const meus = [...registros, ...regsGuerrilha].filter((r) => r.tecSessao === sessao);
  const jaFeitas = meus.reduce((s, r) => s + (r.feitas ?? 0), 0);
  const jaAcertos = meus.reduce((s, r) => s + (r.acertos ?? 0), 0);
  const f = Math.max(0, feitas - jaFeitas);
  return { feitas: f, acertos: Math.min(f, Math.max(0, acertos - jaAcertos)), jaFeitas };
}

/** Grupo mais antigo ainda pendente desta aula; sem pendência, null (ele escolhe). */
export function grupoSugerido(m: Materia, aulaId: string, registros: RegistroQuestoes[]): Grupo | null {
  return pendentes(m, registros).find((c) => c.aula?.id === aulaId)?.grupo ?? null;
}

/**
 * O grupo escolhido não está pendente nesta aula, mas outro está: devolve esse grupo para a tela avisar
 * (ex.: veio C, mas o pendente é o D). Não troca nada sozinho: quem escolhe é ele (12/11/2026).
 */
export function grupoPendenteDiferente(m: Materia, aulaId: string, grupoDoLink: Grupo, registros: RegistroQuestoes[]): Grupo | null {
  const certo = grupoParaNotes(m, aulaId, grupoDoLink, registros);
  return certo !== grupoDoLink ? certo : null;
}

/**
 * Grupo que já vem marcado na tela do Notes.
 * Se o grupo do Notes está pendente nesta aula, fica ele. Se não está (já feito, pulado ou ainda não venceu)
 * e outro grupo da aula está pendente, vem o pendente. Sem nada pendente, fica o do Notes.
 * Só marca na tela: nada é salvo sem ele apertar Salvar, e ele pode trocar.
 */
export function grupoParaNotes(m: Materia, aulaId: string, grupoDoLink: Grupo, registros: RegistroQuestoes[]): Grupo {
  const daAula = pendentes(m, registros).filter((c) => c.aula?.id === aulaId);
  if (daAula.some((c) => c.grupo === grupoDoLink)) return grupoDoLink;
  return daAula[0]?.grupo ?? grupoDoLink;
}
