// A conta do cronômetro caveira não pode mudar na mudança de app.
// Tabela de referência (4 blocos, leitura 70, revisão 45).
import { describe, expect, it } from 'vitest';
import { fmtClock, fmtDur, makePlan, simplePlan, spokenDur, visualCaveira } from './plano';

const L = 70 * 60;
const R = 45 * 60;
const avisos = (d: number[]) => makePlan(d).marks.map((ms) => fmtClock(ms / 1000, true).slice(0, -3));

describe('cronômetro caveira (portado)', () => {
  it('tabela do README', () => {
    expect(avisos([L, L, L, L])).toEqual(['1:10', '2:20', '3:30', '4:40']);
    expect(avisos([R, L, L, L])).toEqual(['0:45', '1:55', '3:05', '4:15']);
    expect(avisos([L, R, L, L])).toEqual(['1:10', '1:55', '3:05', '4:15']);
    expect(avisos([L, L, R, L])).toEqual(['1:10', '2:20', '3:05', '4:15']);
    expect(avisos([L, L, L, R])).toEqual(['1:10', '2:20', '3:30', '4:15']);
  });

  it('modo simples: 1 h com aviso a cada 15 min = 4 partes', () => {
    expect(simplePlan(3600, 900).durations).toEqual([900, 900, 900, 900]);
    expect(simplePlan(3600, 1500).durations).toEqual([1500, 1500, 600]);
  });

  it('textos', () => {
    expect(fmtDur(4200)).toBe('1h10');
    expect(fmtDur(2700)).toBe('45 min');
    expect(spokenDur(4200)).toBe('1 hora e 10 minutos');
  });

  it('caveira: inteira no começo, 7 rachaduras e olhos apagados no fim', () => {
    expect(visualCaveira(0, 4).rachaduras).toBe(0);
    expect(visualCaveira(2, 4).rachaduras).toBe(3);
    const morta = visualCaveira(4, 4);
    expect(morta.rachaduras).toBe(7);
    expect(morta.life).toBe(0);
    expect(morta.bone).toBe('rgb(160, 154, 140)');
  });
});
