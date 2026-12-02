// "Bloco inteiro": finalizou o bloco faltando pouco (menos que a tolerância dos Ajustes)?
// Conta o bloco todo. Ex.: Matemática 43 de 50, tolerância 15 → faltavam 7 → conta 50.
// com 7 min não dá para fazer uma bateria de questões.

/** Tolerância padrão (min). 0 = desligado. */
export const TOLERANCIA_PADRAO = 15;

/**
 * Minutos que contam para a sessão. Só muda quando o bloco foi FINALIZADO (não no "Parar e salvar")
 * e faltava mais que 0 e menos que a tolerância. Ex.: alvo 50, estudou 43, tolerância 15 → 50.
 */
export function minutosQueContam(estudados: number, alvo: number, tolerancia: number, finalizou: boolean): number {
  const falta = alvo - estudados;
  return finalizou && tolerancia > 0 && falta > 0 && falta < tolerancia ? alvo : estudados;
}
