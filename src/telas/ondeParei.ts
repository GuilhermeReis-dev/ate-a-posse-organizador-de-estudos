// "Onde parei" que o APP anotou. Observação que não é de vídeo ("Vídeo: ...") não aparece.

import { Materia, OndeParei } from '../motor/tipos';

export function ondePareiDoApp(m: Materia | undefined): OndeParei | undefined {
  const op = m?.ondeParei;
  if (!op || !op.data) return undefined;
  // O app só escreve observação de vídeo ("Vídeo: ..."). Outra é resto de dado antigo: não aparece.
  if (op.obs && !op.obs.startsWith('Vídeo')) return { ...op, obs: undefined };
  return op;
}
