// Faixas de desempenho, cores por percentual:
// vermelho abaixo de 60%, amarelo de 60% até a meta, verde a partir da meta (75%).

export type Faixa = 'nunca' | 'ruim' | 'medio' | 'bom';

export const LIMITE_MEDIO = 0.6;

/** Meta por matéria (verde a partir daqui): 70%. A meta geral continua em config.meta (75%). */
export const META_MATERIA_PADRAO = 0.7;
export const metaMateria = (c: { metaMateria?: number }) => c.metaMateria ?? META_MATERIA_PADRAO;

export function faixa(d: number | null, meta: number): Faixa {
  if (d === null) return 'nunca';
  if (d >= meta) return 'bom';
  if (d >= LIMITE_MEDIO) return 'medio';
  return 'ruim';
}

export const EMOJI: Record<Faixa, string> = { nunca: '⚪', ruim: '🔴', medio: '🟡', bom: '🟢' };

export const pct = (d: number | null) => (d === null ? '—' : `${Math.round(d * 100)}%`);
