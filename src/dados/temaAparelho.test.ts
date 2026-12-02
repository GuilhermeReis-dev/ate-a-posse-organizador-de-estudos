// Tema Noite automático (29/10/2026): 19:00 às 06:00, volta ao Leve de manhã, Caveira fica fora.

import { describe, expect, it } from 'vitest';
import { ehHorarioNoite, proximaTroca, temaEfetivo } from './temaAparelho';

const as = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(2026, 9, 29, h, m);
};

describe('horário da noite (19:00 às 06:00)', () => {
  it('liga às 19:00 e desliga às 06:00, passando da meia-noite', () => {
    expect(['18:59', '19:00', '23:30', '00:00', '05:59', '06:00', '12:00'].map((h) => ehHorarioNoite(as(h)))).toEqual(
      [false, true, true, true, true, false, false],
    );
  });
  it('horário que não passa da meia-noite também funciona (ex.: 13:00 às 15:00)', () => {
    expect([ehHorarioNoite(as('14:00'), '13:00', '15:00'), ehHorarioNoite(as('16:00'), '13:00', '15:00')]).toEqual([true, false]);
  });
  it('próxima troca: às 20:00 é 06:00 do dia seguinte; às 10:00 é 19:00 do mesmo dia', () => {
    expect(new Date(proximaTroca(as('20:00'))).toString()).toBe(new Date(2026, 9, 30, 6, 0).toString());
    expect(new Date(proximaTroca(as('10:00'))).toString()).toBe(new Date(2026, 9, 29, 19, 0).toString());
  });
});

describe('tema que vale no aparelho', () => {
  it('sem troca automática: o escolhido (ou o antigo, se ainda não escolheu neste aparelho)', () => {
    expect(temaEfetivo('caveira', {}, as('22:00'))).toBe('caveira');
    expect(temaEfetivo('leve', { tema: 'noite' }, as('10:00'))).toBe('noite');
  });
  it('com troca automática: Noite de noite, Leve de dia', () => {
    expect(temaEfetivo('leve', { tema: 'leve', auto: true }, as('22:00'))).toBe('noite');
    expect(temaEfetivo('leve', { tema: 'leve', auto: true }, as('07:00'))).toBe('leve');
  });
  it('Caveira nunca troca sozinha', () => {
    expect(temaEfetivo('leve', { tema: 'caveira', auto: true }, as('22:00'))).toBe('caveira');
  });
  it('escolha na mão vale até a próxima troca', () => {
    const mao = { tema: 'leve' as const, ate: new Date(2026, 9, 30, 6, 0).getTime() };
    expect(temaEfetivo('leve', { tema: 'leve', auto: true, mao }, as('22:00'))).toBe('leve');
    expect(temaEfetivo('leve', { tema: 'leve', auto: true, mao }, new Date(2026, 9, 30, 6, 1))).toBe('leve');
    expect(temaEfetivo('leve', { tema: 'leve', auto: true, mao }, new Date(2026, 9, 30, 19, 30))).toBe('noite');
  });
});
