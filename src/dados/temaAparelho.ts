// Tema de CADA APARELHO: o celular pode estar no Noite e o PC no Leve.
// - tema: Leve, Noite ou Caveira, escolhido em Ajustes (sem escolha ainda = o tema antigo, que era o mesmo em todos).
// - auto: troca sozinho para o Noite das 19:00 às 06:00 (horários mudam em Ajustes) e volta ao Leve de manhã.
//   A Caveira nunca entra na troca automática.
// - mao: tema escolhido na mão com a troca automática ligada; vale até o próximo horário de troca.
// Fica no localStorage do aparelho (não vai para a nuvem).

import { useEffect, useState, useSyncExternalStore } from 'react';

export type Tema = 'leve' | 'noite' | 'caveira';

export interface TemaAparelho {
  tema?: Tema;
  auto?: boolean;
  /** "HH:MM" */
  inicio?: string;
  fim?: string;
  mao?: { tema: Tema; ate: number };
}

export const INICIO_PADRAO = '19:00';
export const FIM_PADRAO = '06:00';
const CHAVE = 'ciclo-estudos:tema-aparelho';

const minutosDe = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

/** Está no horário da noite? (o horário pode virar a meia-noite: 19:00 às 06:00). */
export function ehHorarioNoite(agora: Date, inicio = INICIO_PADRAO, fim = FIM_PADRAO): boolean {
  const t = agora.getHours() * 60 + agora.getMinutes();
  const i = minutosDe(inicio);
  const f = minutosDe(fim);
  if (i === f) return false;
  return i < f ? t >= i && t < f : t >= i || t < f;
}

/** Próximo horário de troca (início ou fim), como data e hora. */
export function proximaTroca(agora: Date, inicio = INICIO_PADRAO, fim = FIM_PADRAO): number {
  const candidatos = [inicio, fim].flatMap((hhmm) => {
    const d = new Date(agora);
    const min = minutosDe(hhmm);
    d.setHours(Math.floor(min / 60), min % 60, 0, 0);
    if (d.getTime() <= agora.getTime()) d.setDate(d.getDate() + 1);
    return [d.getTime()];
  });
  return Math.min(...candidatos);
}

/** O tema que vale agora neste aparelho. */
export function temaEfetivo(temaAntigo: Tema | undefined, a: TemaAparelho, agora: Date): Tema {
  const escolhido = a.tema ?? temaAntigo ?? 'leve';
  if (escolhido === 'caveira' || !a.auto) return escolhido;
  if (a.mao && agora.getTime() < a.mao.ate) return a.mao.tema;
  return ehHorarioNoite(agora, a.inicio, a.fim) ? 'noite' : 'leve';
}

// ---- guardado no aparelho, com aviso para as telas ----
const ouvintes = new Set<() => void>();
let atual: TemaAparelho = lerDoAparelho();

function lerDoAparelho(): TemaAparelho {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as TemaAparelho;
  } catch {
    return {};
  }
}

export function lerTemaAparelho(): TemaAparelho {
  return atual;
}

export function gravarTemaAparelho(campos: Partial<TemaAparelho>) {
  atual = { ...atual, ...campos };
  try {
    localStorage.setItem(CHAVE, JSON.stringify(atual));
  } catch {
    /* sem armazenamento: vale só enquanto o app está aberto */
  }
  ouvintes.forEach((f) => f());
}

/**
 * Escolha feita na mão em Ajustes. Com a troca automática ligada, Leve/Noite valem até o próximo horário de troca;
 * Caveira (ou sem troca automática) vira o tema do aparelho.
 */
export function escolherTema(t: Tema, agora = new Date()) {
  if (atual.auto && t !== 'caveira') {
    const base = atual.tema === 'caveira' ? 'leve' : atual.tema;
    gravarTemaAparelho({ tema: base ?? 'leve', mao: { tema: t, ate: proximaTroca(agora, atual.inicio, atual.fim) } });
  } else {
    gravarTemaAparelho({ tema: t, mao: undefined });
  }
}

function assinar(f: () => void) {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
}

/** Tema que vale agora (confere o relógio a cada 30 s). */
export function useTema(temaAntigo: Tema | undefined): Tema {
  const a = useSyncExternalStore(assinar, lerTemaAparelho);
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setAgora(new Date()), 30000);
    const voltou = () => setAgora(new Date());
    document.addEventListener('visibilitychange', voltou);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', voltou); };
  }, []);
  return temaEfetivo(temaAntigo, a, agora);
}

export function useTemaAparelho(): TemaAparelho {
  return useSyncExternalStore(assinar, lerTemaAparelho);
}
