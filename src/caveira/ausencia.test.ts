// Caso: ele saiu de casa com o cronômetro rodando. No dia seguinte o app contou a noite
// inteira como estudo e deu os blocos como terminados. Regra nova: app fechado (ou aparelho dormindo) por
// mais que o limite = o relógio para no último instante em que o app deu sinal de vida.
import { describe, expect, it } from 'vitest';
import { LIMITE_AUSENCIA_MS, pararNaAusencia } from './ausencia';

const MIN = 60000;
const T0 = Date.parse('2026-11-11T20:00:00-03:00');

describe('cronômetro: o app ficou fechado com o relógio rodando', () => {
  it('fechou aos 25 min de bloco e abriu no dia seguinte: conta só os 25 min e fica parado', () => {
    const r = pararNaAusencia({ antes: 0, desde: T0 }, T0 + 25 * MIN, T0 + 14 * 60 * MIN);
    expect(r).toEqual({ antes: 25 * MIN, desde: null, ausencia: { parouEm: T0 + 25 * MIN, voltouEm: T0 + 14 * 60 * MIN } });
  });

  it('soma com o que já tinha contado antes de uma pausa', () => {
    const r = pararNaAusencia({ antes: 10 * MIN, desde: T0 }, T0 + 5 * MIN, T0 + 60 * MIN);
    expect(r?.antes).toBe(15 * MIN);
  });

  it('recarregar a página ou sumir por pouco tempo (até o limite) não para nada', () => {
    expect(pararNaAusencia({ antes: 0, desde: T0 }, T0 + 25 * MIN, T0 + 25 * MIN + 3000)).toBeNull();
    expect(pararNaAusencia({ antes: 0, desde: T0 }, T0 + 25 * MIN, T0 + 25 * MIN + LIMITE_AUSENCIA_MS)).toBeNull();
  });

  it('relógio pausado: nada muda, por mais tempo que passe', () => {
    expect(pararNaAusencia({ antes: 25 * MIN, desde: null }, T0, T0 + 14 * 60 * MIN)).toBeNull();
  });

  it('sem o último sinal guardado (cronômetro salvo pela versão antiga): nada muda', () => {
    expect(pararNaAusencia({ antes: 0, desde: T0 }, null, T0 + 14 * 60 * MIN)).toBeNull();
  });

  it('último sinal antes da retomada (relógio do aparelho mexido): para sem somar tempo negativo', () => {
    const r = pararNaAusencia({ antes: 10 * MIN, desde: T0 }, T0 - MIN, T0 + 60 * MIN);
    expect(r?.antes).toBe(10 * MIN);
  });
});
