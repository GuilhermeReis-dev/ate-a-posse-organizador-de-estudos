// "Parei em": onde voltar no material, digitado por ele no fim do bloco.
// É só um marcador: não conta questão, não muda fase, não abre sessão, não mexe em revisão.
// A questão aqui é a do meio do PDF, que não entra em nenhuma conta.

export interface PareiEm {
  aulaId?: string;
  /** Texto livre, ex.: "PDF leitura normal". */
  material?: string;
  pagina?: string;
  questao?: string;
  /** AAAA-MM-DD */
  data: string;
}

export interface CamposParei { aulaId: string; material: string; pagina: string; questao: string }

/**
 * null = nada muda: nem página nem questão, e aula e material iguais aos que já vieram preenchidos.
 * `anterior`: o "Parei em" atual da matéria, de onde vêm os campos preenchidos.
 */
export function montarParei(c: CamposParei, anterior: PareiEm | undefined, data: string): PareiEm | null {
  const material = c.material.trim();
  const pagina = c.pagina.trim();
  const questao = c.questao.trim();
  const trocou = anterior ? material !== (anterior.material ?? '') || c.aulaId !== (anterior.aulaId ?? '') : !!material;
  if (!pagina && !questao && !trocou) return null;
  return {
    ...(c.aulaId ? { aulaId: c.aulaId } : {}),
    ...(material ? { material } : {}),
    ...(pagina ? { pagina } : {}),
    ...(questao ? { questao } : {}),
    data,
  };
}

export interface CamposRegistro {
  aulaId: string; material: 'pdf' | 'video'; pagIni: string; pagFim: string; video: string; questao: string;
}

/**
 * Parei em tirado dos campos do registro da leitura (: página e questão não aparecem mais duas vezes).
 * PDF: a página final (ou a inicial, se só ela) e a questão do meio do PDF. Vídeo: o "até onde assistiu" vira o material.
 * null = nada preenchido, o Parei em que já existe fica como está.
 */
export function pareiDoRegistro(c: CamposRegistro, data: string): PareiEm | null {
  const questao = c.questao.trim();
  if (c.material === 'video') {
    const video = c.video.trim();
    if (!video && !questao) return null;
    return { ...(c.aulaId ? { aulaId: c.aulaId } : {}), ...(video ? { material: video } : {}), ...(questao ? { questao } : {}), data };
  }
  const pagina = c.pagFim.trim() || c.pagIni.trim();
  if (!pagina && !questao) return null;
  return { ...(c.aulaId ? { aulaId: c.aulaId } : {}), ...(pagina ? { pagina } : {}), ...(questao ? { questao } : {}), data };
}

/** Página inicial que já vem preenchida: a do Parei em, se for a mesma aula; senão, a que o app anotou. */
export function paginaParaContinuar(parei: PareiEm | undefined, aulaId: string | undefined, paginaDoApp: number | undefined): string {
  if (parei?.pagina && parei.aulaId && parei.aulaId === aulaId) return parei.pagina;
  return paginaDoApp ? String(paginaDoApp) : '';
}

/**
 * O Parei em aparece neste cartão? Só no cartão da aula em que foi salvo.
 * Parei em antigo, sem aula guardada, continua aparecendo em qualquer cartão.
 */
export function pareiNoCartao(p: PareiEm | undefined, aulaDoCartao: string | undefined): boolean {
  if (!p) return false;
  if (!p.aulaId) return true;
  return p.aulaId === aulaDoCartao;
}

/** "Aula 09 · PDF leitura normal · pág. 12 · questão 8" */
export function textoParei(p: PareiEm, rotuloAula?: string): string {
  return [rotuloAula, p.material, p.pagina && `pág. ${p.pagina}`, p.questao && `questão ${p.questao}`].filter(Boolean).join(' · ');
}

/**
 * Linha do Parei em dentro do cartão da aula no Hoje: só página e questão.
 * A aula só aparece quando não é a do cartão; o material só quando não há página nem questão.
 */
export function textoPareiCartao(p: PareiEm, aulaDoCartao?: string, rotuloAula?: string): string {
  const onde = [p.pagina && `Página ${p.pagina}`, p.questao && `Questão ${p.questao}`].filter(Boolean) as string[];
  if (!onde.length && p.material) onde.push(p.material);
  const outraAula = p.aulaId && p.aulaId !== aulaDoCartao ? rotuloAula : undefined;
  return [outraAula, ...onde].filter(Boolean).join(' · ');
}
