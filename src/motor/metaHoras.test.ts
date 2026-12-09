import { describe, expect, it } from 'vitest';
import { carregarDadosDeTeste } from '../testes/dadosDeTeste';
import { registrarMinutos } from './ciclo';
import { blocosFeitosNoDia, diaDeEstudo, metaDoDia, minutosNoDia, montarPorConfig, textoHoras } from './metaHoras';

// Ciclo dos dados de teste, começando em D. Constitucional:
// D. Constitucional 65, Matemática 55, D. Administrativo 75, Geografia (2) 50, Raciocínio Lógico 45, Português 60...
const { ciclo } = carregarDadosDeTeste();

describe('horas no dia', () => {
  it('4h: 4 blocos, a meta cai em Geografia (2) com 45 de 50 min', () => {
    const m = metaDoDia(ciclo, 240);
    expect(m.blocos).toBe(4); // 65 + 55 + 75 = 195; + 50 = 245
    expect(m.marcaMin).toBe(240);
    expect(m.indiceBloco).toBe(3);
    expect(m.minutosNoBloco).toBe(45);
    expect(m.noFim).toBe(false);
  });

  it('o 1º bloco é o que falta: parou em 30 de 65 no D. Constitucional, 4h vão até Raciocínio Lógico (25 de 45)', () => {
    const e = registrarMinutos(ciclo, 30).estado; // faltam 35
    const m = metaDoDia(e, 240);
    expect(m.blocos).toBe(5); // 35 + 55 + 75 + 50 = 215; + 45 = 260
    expect(m.indiceBloco).toBe(4);
    expect(m.minutosNoBloco).toBe(25);
  });

  it('o que já estudou hoje conta: 4h de meta com 1h feita = 3h (3 blocos, 60 de 75 no D. Administrativo)', () => {
    const m = metaDoDia(ciclo, 240, 60);
    expect(m.faltaMin).toBe(180);
    expect(m.blocos).toBe(3); // 65 + 55 = 120; 180 - 120 = 60
    expect(m.minutosNoBloco).toBe(60);
  });

  it('meta caindo bem no fim de um bloco: não pergunta nada, o dia acaba ali', () => {
    const m = metaDoDia(ciclo, 195); // 65 + 55 + 75
    expect(m.blocos).toBe(3);
    expect(m.noFim).toBe(true);
  });

  it('meta já batida hoje: nenhum bloco, sem marca', () => {
    const m = metaDoDia(ciclo, 240, 250);
    expect(m.faltaMin).toBe(0);
    expect(m.blocos).toBe(0);
    expect(m.marcaMin).toBeNull();
  });

  it('meta que não cabe no limite de blocos: monta o limite, sem marca', () => {
    const m = metaDoDia(ciclo, 24 * 60, 0, 3);
    expect(m.blocos).toBe(3);
    expect(m.marcaMin).toBeNull();
  });

  it('texto das horas', () => {
    expect(textoHoras(240)).toBe('4h');
    expect(textoHoras(270)).toBe('4h30');
    expect(textoHoras(45)).toBe('45 min');
  });

  it('minutos de hoje: só as sessões que começaram hoje', () => {
    const ses = [
      { inicio: '2026-11-06T09:00:00-03:00', minutos: 70 },
      { inicio: '2026-11-06T14:00:00-03:00', minutos: 30 },
      { inicio: '2026-11-05T20:00:00-03:00', minutos: 50 },
    ];
    expect(minutosNoDia(ses, '2026-11-06')).toBe(100);
  });

  it('Ajustes: por blocos fica como sempre; por horas usa a meta; meta batida volta aos blocos', () => {
    expect(montarPorConfig(ciclo, { blocosNoDia: 3 }, 0)).toEqual({ blocos: 3, meta: null });
    expect(montarPorConfig(ciclo, { blocosNoDia: 3, diaPor: 'horas', horasNoDia: 4 }, 0).blocos).toBe(4);
    const batida = montarPorConfig(ciclo, { blocosNoDia: 3, diaPor: 'horas', horasNoDia: 4 }, 240);
    expect(batida.blocos).toBe(3);
    expect(batida.meta?.faltaMin).toBe(0);
  });
});

// "coloco 5 blocos, faço 3, salvo e saio; à noite ele volta para 5".
// Os blocos do dia só voltam ao todo quando o dia vira, às 3h da manhã.
describe('dia de estudo vira às 3h', () => {
  it('sessão das 2h da manhã ainda é do dia anterior; das 3h já é do dia novo', () => {
    expect(diaDeEstudo('2026-11-19T02:59:00-03:00')).toBe('2026-11-18');
    expect(diaDeEstudo('2026-11-19T03:00:00-03:00')).toBe('2026-11-19');
    expect(diaDeEstudo('2026-11-19T23:30:00-03:00')).toBe('2026-11-19');
  });

  it('minutos de hoje contam até as 3h do dia seguinte', () => {
    const ses = [
      { inicio: '2026-11-19T09:00:00-03:00', minutos: 70 },
      { inicio: '2026-11-20T01:30:00-03:00', minutos: 45 }, // madrugada: ainda é o dia 19
      { inicio: '2026-11-19T02:00:00-03:00', minutos: 50 }, // madrugada do 19: é o dia 18
    ];
    expect(minutosNoDia(ses, '2026-11-19')).toBe(115);
  });

  it('blocos feitos hoje: só os que andaram o ciclo (completou ou encerrou antes)', () => {
    const ses = [
      { inicio: '2026-11-19T08:00:00-03:00', resultado: 'completou' as const },
      { inicio: '2026-11-19T09:30:00-03:00', resultado: 'encerrou_antes' as const },
      { inicio: '2026-11-19T11:00:00-03:00', resultado: 'completou' as const },
      { inicio: '2026-11-19T12:30:00-03:00', resultado: 'parcial' as const }, // Parar e salvar: o bloco continua
      { inicio: '2026-11-19T13:00:00-03:00', resultado: 'pulou' as const },
      { inicio: '2026-11-18T20:00:00-03:00', resultado: 'completou' as const }, // ontem
    ];
    expect(blocosFeitosNoDia(ses, '2026-11-19')).toBe(3);
  });

  it('5 blocos no dia com 3 feitos: à noite o cronômetro monta os 2 que faltam, não 5', () => {
    expect(montarPorConfig(ciclo, { blocosNoDia: 5 }, 0, 3)).toEqual({ blocos: 2, meta: null });
  });

  it('5 blocos feitos (ou mais): o dia acabou; se abrir de novo, monta os 5 de novo', () => {
    expect(montarPorConfig(ciclo, { blocosNoDia: 5 }, 0, 5).blocos).toBe(5);
    expect(montarPorConfig(ciclo, { blocosNoDia: 5 }, 0, 6).blocos).toBe(5);
  });

  it('por horas, os blocos feitos não mudam a conta (quem conta são os minutos)', () => {
    expect(montarPorConfig(ciclo, { blocosNoDia: 3, diaPor: 'horas', horasNoDia: 4 }, 0, 2).blocos).toBe(4);
  });
});

describe('matéria única no ciclo', () => {
  const unica = { ...ciclo, slots: ciclo.slots.filter((s) => s.materiaId === ciclo.slots[0].materiaId).slice(0, 1) };
  it('começa com 1 bloco, não com os 3 do padrão', () => {
    expect(montarPorConfig({ ...unica, indice: 0 }, { blocosNoDia: 3 }, 0).blocos).toBe(1);
  });
  it('se a pessoa escolheu os blocos, vale o número dela', () => {
    expect(montarPorConfig({ ...unica, indice: 0 }, { blocosNoDia: 3, blocosEscolhido: true }, 0).blocos).toBe(3);
  });
  it('com mais de uma matéria, segue o padrão de 3', () => {
    expect(montarPorConfig(ciclo, { blocosNoDia: 3 }, 0).blocos).toBe(3);
  });
});
