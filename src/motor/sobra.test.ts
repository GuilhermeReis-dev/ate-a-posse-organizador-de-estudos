// Sobra pequena em matéria de conta.
// Caso: em 23/11 ele acordou com Geografia faltando 12 de 55 min, de um bloco parado no dia anterior.
// Matéria de conta (Geografia, Matemática, Raciocínio Lógico) com MENOS que a tolerância (padrão 15) sobrando
// de um dia anterior: no dia seguinte a vaga conta como concluída e o ciclo anda. O que foi salvo fica.

import { describe, expect, it } from 'vitest';
import { carregarDadosDeTeste } from '../testes/dadosDeTeste';
import { EstadoCiclo, SessaoEstudo, slotAtual } from './ciclo';
import { sobraParaFechar as sobra } from './sobra';

const { ciclo, materias } = carregarDadosDeTeste();
const sobraParaFechar = (e: EstadoCiclo, ses: Pick<SessaoEstudo, 'slotId' | 'inicio'>[], agora: string, tol: number) => sobra(e, ses, agora, tol, materias);
const naVaga = (slotId: string, minutosFeitos: number): EstadoCiclo => ({
  ...ciclo, indice: ciclo.slots.findIndex((s) => s.id === slotId), minutosFeitos,
});
const sessao = (slotId: string, materiaId: string, inicio: string, minutos: number, planejado: number): SessaoEstudo =>
  ({ id: inicio, slotId, materiaId, inicio, fim: inicio, minutos, planejado, tipos: [], resultado: 'parcial' });

// s3 = Geografia (55), s5 = Matemática (55), s1 = Português (60), s2 = História (75).
const contab43 = naVaga('s3', 43);
const ontem = [sessao('s3', 'geografia', '2026-11-22T21:00:00', 43, 55)];
const HOJE = '2026-11-23T08:00:00';

describe('sobra pequena em matéria de conta', () => {
  it('as matérias de conta são Geografia, Matemática e Raciocínio Lógico (História não)', () => {
    expect(materias.filter((m) => m.deConta).map((m) => m.id).sort()).toEqual(['geografia', 'matematica', 'raciocinio']);
  });

  it('caso: Geografia 43 de 55 ontem, hoje de manhã → fecha, faltavam 12', () => {
    expect(slotAtual(contab43)?.rotulo).toBe('Geografia');
    const r = sobraParaFechar(contab43, ontem, HOJE, 15);
    expect(r).toEqual({ slotId: 's3', materiaId: 'geografia', falta: 12 });
  });

  it('no mesmo dia não fecha: ele ainda pode terminar os 12 hoje', () => {
    expect(sobraParaFechar(contab43, ontem, '2026-11-22T23:30:00', 15)).toBeNull();
  });

  it('o dia vira às 3h: às 2h da manhã ainda é o mesmo dia de estudo', () => {
    expect(sobraParaFechar(contab43, ontem, '2026-11-23T02:00:00', 15)).toBeNull();
    expect(sobraParaFechar(contab43, ontem, '2026-11-23T03:30:00', 15)).not.toBeNull();
  });

  it('já estudou nesta vaga hoje: não fecha', () => {
    const comHoje = [...ontem, sessao('s3', 'geografia', '2026-11-23T07:00:00', 0, 12)];
    expect(sobraParaFechar(contab43, comHoje, HOJE, 15)).toBeNull();
  });

  it('faltando exatamente 15: não é "menos que 15", fica', () => {
    const e = naVaga('s3', 40);
    expect(sobraParaFechar(e, [sessao('s3', 'geografia', '2026-11-22T21:00:00', 40, 55)], HOJE, 15)).toBeNull();
  });

  it('Matemática 45 de 55 (faltam 10) fecha', () => {
    const e = naVaga('s5', 45);
    const r = sobraParaFechar(e, [sessao('s5', 'matematica', '2026-11-22T21:00:00', 45, 55)], HOJE, 15);
    expect(r).toEqual({ slotId: 's5', materiaId: 'matematica', falta: 10 });
  });

  it('Português 55 de 60 (não é de conta) fica', () => {
    const e = naVaga('s1', 55);
    expect(sobraParaFechar(e, [sessao('s1', 'portugues', '2026-11-22T21:00:00', 55, 60)], HOJE, 15)).toBeNull();
  });

  it('História 65 de 75 fica (não é de conta)', () => {
    const e = naVaga('s2', 65);
    expect(sobraParaFechar(e, [sessao('s2', 'historia', '2026-11-22T21:00:00', 65, 75)], HOJE, 15)).toBeNull();
  });

  it('vaga sem nada estudado (0 de 55) não fecha', () => {
    expect(sobraParaFechar(naVaga('s3', 0), [], HOJE, 15)).toBeNull();
  });

  it('sem sessão que prove de quando são os minutos: não fecha', () => {
    expect(sobraParaFechar(contab43, [], HOJE, 15)).toBeNull();
  });

  it('tolerância desligada (0) nos Ajustes: nunca fecha', () => {
    expect(sobraParaFechar(contab43, ontem, HOJE, 0)).toBeNull();
  });

  it('tolerância 10: faltando 12 fica', () => {
    expect(sobraParaFechar(contab43, ontem, HOJE, 10)).toBeNull();
  });
});
