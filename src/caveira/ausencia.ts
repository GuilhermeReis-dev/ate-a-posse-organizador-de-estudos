// O relógio do cronômetro é o do aparelho: sem esta regra, fechar a aba (ou o aparelho dormir) com o
// cronômetro rodando continuava contando como estudo.
// Regra: enquanto o app está aberto ele guarda um "sinal de vida". Ficou sem sinal por mais que o limite
// com o relógio rodando: o tempo para no último sinal. Conta pura, sem tela (teste em ausencia.test.ts).

/** Até 5 min sem sinal não é ausência: aba em segundo plano só acorda de vez em quando (até 1 vez por minuto). */
export const LIMITE_AUSENCIA_MS = 5 * 60000;

export interface Ausencia {
  /** Último sinal de vida: é aqui que o relógio parou. */
  parouEm: number;
  /** Quando o app voltou. */
  voltouEm: number;
}

/**
 * Devolve o relógio parado no último sinal, ou null se não houve ausência.
 * `visto` = último sinal guardado (null = não tem: cronômetro salvo antes desta regra).
 */
export function pararNaAusencia(
  s: { antes: number; desde: number | null },
  visto: number | null,
  agora: number,
  limite = LIMITE_AUSENCIA_MS,
): { antes: number; desde: null; ausencia: Ausencia } | null {
  if (!s.desde || visto == null || agora - visto <= limite) return null;
  return { antes: s.antes + Math.max(0, visto - s.desde), desde: null, ausencia: { parouEm: visto, voltouEm: agora } };
}
