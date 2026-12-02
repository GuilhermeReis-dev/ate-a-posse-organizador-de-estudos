// Juntar a lista deste aparelho com a que chegou de outro, em vez de trocar uma pela outra.
// Serve para listas que só crescem (registros, sessões). Cada item é reconhecido pelo id.

import { Materia } from './tipos';

export interface ComId {
  id: string;
}

/**
 * - Item nos dois lados: vale o que chegou.
 * - Item só aqui: continua, no fim da lista, a não ser que `semVolta` diga que não pode voltar.
 * - Nada só aqui: devolve exatamente a lista que chegou. É isso que faz os aparelhos pararem de gravar:
 *   com a mesma lista de lá, não há o que mandar de volta, mesmo que a ordem seja outra.
 */
export function mesclarLista<T extends ComId>(
  daqui: T[] | null | undefined,
  chegou: T[] | null | undefined,
  semVolta: (id: string) => boolean,
): T[] | null | undefined {
  const lá = new Set((chegou ?? []).map((x) => x.id));
  const soAqui = (daqui ?? []).filter((x) => !lá.has(x.id) && !semVolta(x.id));
  return soAqui.length ? [...(chegou ?? []), ...soAqui] : chegou;
}

/**
 * Matérias que chegam de outro aparelho. A parte "matérias" é gravada inteira, então um aparelho com dados velhos
 * pode mandar uma matéria numa sessão anterior à daqui. A sessão atual só anda para a frente, então:
 * - Matéria que chegou numa sessão ANTERIOR à daqui: fica a daqui, inteira (sessão, fase, Parei em, fila).
 * - Mesma sessão ou mais adiante: vale a que chegou, como sempre.
 * - Nenhuma atrás: devolve exatamente a lista que chegou (não há o que gravar de volta).
 * Restaurar cópia de segurança não passa por aqui: lá a sessão pode voltar, de propósito.
 */
export function mesclarMaterias(daqui: Materia[] | null | undefined, chegou: Materia[]): Materia[] {
  const aqui = new Map((daqui ?? []).map((m) => [m.id, m]));
  let ficou = false;
  const lista = chegou.map((m) => {
    const local = aqui.get(m.id);
    if (!local || !(local.sessaoAtual > m.sessaoAtual)) return m;
    ficou = true;
    return local;
  });
  return ficou ? lista : chegou;
}

/**
 * "Li hoje" do caderno de erros (29/11/2026): { "pasta|chave da frase": { dia, antes, em } }. Cada frase fica com a
 * mudança mais recente (`em`) dos dois lados, seja marcar ou desmarcar (pelo dia maior, o desmarcar voltaria).
 * Nada mais recente aqui: devolve exatamente o que chegou (mesmo motivo da `mesclarLista`).
 */
export function mesclarLeituras<T extends { em: string }>(
  daqui: Record<string, T> | null | undefined,
  chegou: Record<string, T> | null | undefined,
): Record<string, T> | null | undefined {
  if (!chegou) return daqui;
  const maisNovos = Object.entries(daqui ?? {}).filter(([k, l]) => !chegou[k] || l.em > chegou[k].em);
  return maisNovos.length ? { ...chegou, ...Object.fromEntries(maisNovos) } : chegou;
}
