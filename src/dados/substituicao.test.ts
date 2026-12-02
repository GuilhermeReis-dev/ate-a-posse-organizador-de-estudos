import { describe, expect, it } from 'vitest';
import { EstadoCiclo, pular } from '../motor/ciclo';
import { acompanharSubstituicao, desfazerSubstituicao, substituir } from './substituicao';

// Ciclo de exemplo. Vez de agora: Geografia (2).
const vaga = (id: string, rotulo: string) => ({ id, materiaId: id, rotulo, minutos: 60 });
const SLOTS = [
  vaga('hist', 'História'), vaga('geo', 'Geografia'), vaga('port', 'Português'), vaga('mat', 'Matemática'),
  vaga('const', 'D. Constitucional'), vaga('geo2', 'Geografia (2)'), vaga('adm', 'D. Administrativo'), vaga('rl', 'Raciocínio Lógico'),
];
const inicio = () => ({ ciclo: { slots: SLOTS, indice: 5, minutosFeitos: 20, rodada: 3 } as EstadoCiclo, substituicao: null });
const vez = (e: { ciclo: EstadoCiclo }) => e.ciclo.slots[e.ciclo.indice % e.ciclo.slots.length].rotulo;
/** Termina a vez atual (o ciclo anda) e aplica o acompanhamento, como o app faz depois de cada ação. */
const anda = <T extends { ciclo: EstadoCiclo }>(e: T) => acompanharSubstituicao({ ...e, ciclo: pular(e.ciclo) });

describe('Substituir matéria (só nesta volta)', () => {
  it('Português agora no lugar de Geografia (2); ela entra no lugar do Português; depois volta ao normal', () => {
    let e = substituir(inicio(), 'port');
    expect(vez(e)).toBe('Português');
    const visto: string[] = [vez(e)];
    for (let i = 0; i < 8; i++) { e = anda(e); visto.push(vez(e)); }
    // Esta volta: Port (agora) → Adm → RL → Hist → Geo → Geografia (2) (no lugar do Português) → Mat → Const …
    expect(visto.slice(0, 8)).toEqual([
      'Português', 'D. Administrativo', 'Raciocínio Lógico', 'História', 'Geografia',
      'Geografia (2)', 'Matemática', 'D. Constitucional',
    ]);
    // Passou a Geografia (2): ordem original de volta e a substituição acabou.
    expect(e.substituicao).toBeNull();
    expect(e.ciclo.slots.map((s) => s.id)).toEqual(SLOTS.map((s) => s.id));
    // Volta seguinte (ordem normal): depois de Constitucional vem Geografia (2), no lugar de sempre.
    expect(visto[8]).toBe('Geografia (2)');
  });

  it('a Geografia (2) recupera os 20 min que já tinha feito quando chega a vez dela', () => {
    let e = substituir(inicio(), 'port');
    expect(e.ciclo.minutosFeitos).toBe(0);
    while (vez(e) !== 'Geografia (2)') e = anda(e);
    expect(e.ciclo.minutosFeitos).toBe(20);
  });

  it('desfazer enquanto ainda está no Português: tudo volta como estava', () => {
    const e = desfazerSubstituicao(substituir(inicio(), 'port'));
    expect(vez(e)).toBe('Geografia (2)');
    expect(e.ciclo.minutosFeitos).toBe(20);
    expect(e.ciclo.slots.map((s) => s.id)).toEqual(SLOTS.map((s) => s.id));
    expect(e.substituicao).toBeNull();
  });

  it('só uma substituição por vez', () => {
    const e = substituir(inicio(), 'port');
    expect(substituir(e, 'mat')).toBe(e);
  });
});
