// Link que o Ciclo abre para o Notes mostrar o caderno (PDF) de uma aula.
// Formato (definido aqui em 11/11/2026; o Notes precisa aprender a receber):
//   notesconcurseiro://abrir?caderno=<id>
//   notesconcurseiro://abrir?caderno=<id>&grupo=<A|B|C|D>   (cartão de questões/revisão, 23/11/2026)
// O <id> é o mesmo código de caderno que o Notes manda no "Mandar para o Ciclo" (aula.notas.cadernoId).
// O Ciclo só monta o link: não lê nada do Notes nem se liga ao Firebase dele.

import { Grupo } from './tipos';

export const INICIO_LINK_NOTES = 'notesconcurseiro://abrir?';

/** O mesmo formato que o Notes aceita para o código de um caderno. */
const ID_CADERNO_NOTES = /^[A-Za-z0-9_-]{1,64}$/;

/** Lê o que ele colou na ficha: o link inteiro ou só o código. null = não serve. */
export function lerCadernoNotes(texto: string): string | null {
  const t = texto.trim();
  const id = t.startsWith(INICIO_LINK_NOTES)
    ? new URLSearchParams(t.slice(INICIO_LINK_NOTES.length)).get('caderno') ?? ''
    : t;
  return ID_CADERNO_NOTES.test(id) ? id : null;
}

/**
 * Link do botão "Abrir no Notes". null = a aula não está ligada a um caderno.
 * Com `grupo` (cartão de questões/revisão, 23/11/2026): `&grupo=B`, para o Notes já abrir o contador nesse grupo.
 */
export function linkAbrirNotes(cadernoId: string | undefined, grupo?: Grupo): string | null {
  if (!cadernoId || !ID_CADERNO_NOTES.test(cadernoId)) return null;
  return `${INICIO_LINK_NOTES}caderno=${cadernoId}${grupo ? `&grupo=${grupo}` : ''}`;
}
