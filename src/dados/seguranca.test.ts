// Itens de segurança:
// lista de sessões abertas, "Recolocar" a matéria atrasada sem somar em dobro e versão da vez do ciclo e dos ajustes.

import { describe, expect, it, vi } from 'vitest';

vi.mock('./firebase', () => ({ auth: {}, db: {} }));

import { atrasoDaMateria } from '../motor/atraso';
import { RegistroQuestoes } from '../motor/tipos';
import { EstadoApp, reduzirTudo as agir } from './estado';
import { carregarDadosDeTeste } from '../testes/dadosDeTeste';

const seed = carregarDadosDeTeste();
const base = (): EstadoApp => ({
  versao: 1, materias: seed.materias, registros: seed.registros, ciclo: seed.ciclo, sessoes: [], temas: seed.temas,
  registrosGuerrilha: seed.registrosGuerrilha, aulaAtual: { portugues: 8, constitucional: 11 },
  config: { blocosNoDia: 3, meta: 0.75, som: true, voz: true, tema: 'leve', minutosRevisao: 45 },
});
const materia = (e: EstadoApp, id: string) => e.materias.find((m) => m.id === id)!;
const atraso = (e: EstadoApp, id: string) => atrasoDaMateria(materia(e, id), e.registros, e.registrosAula ?? [], e.aberturas ?? []);

/** O que aconteceu de verdade: ele abre a Aula 12 de Constitucional (08/11) e lê da pág. 3 à 15. */
const lendoA12 = () => {
  let e = agir(base(), { tipo: 'abrirProximaSessao', materiaId: 'constitucional' });
  e = agir(e, { tipo: 'registrarAula', r: { materiaId: 'constitucional', aulaId: '12', material: 'pdf', paginaInicio: 3, paginaFim: 15, grupo: 'A', feitas: 0, acertos: 0, teoriaFinalizada: false } });
  return e;
};
/** ...e depois a parte "matérias" volta para a de antes (o resto fica). */
const voltou = (e: EstadoApp): EstadoApp => ({ ...e, materias: base().materias });

describe('lista de sessões abertas', () => {
  it('abrir a sessão anota qual foi e quando', () => {
    const e = agir(base(), { tipo: 'abrirProximaSessao', materiaId: 'constitucional' });
    expect(e.aberturas).toHaveLength(1);
    expect(e.aberturas![0]).toMatchObject({ materiaId: 'constitucional', sessao: materia(e, 'constitucional').sessaoAtual, aulaId: '12' });
    expect(Number.isNaN(Date.parse(e.aberturas![0].em))).toBe(false);
  });

  it('sessão "—" também é anotada (sem aula)', () => {
    const inicio = base();
    inicio.materias = inicio.materias.map((m) => (m.id === 'historia' ? { ...m, sessaoAtual: 6, ondeParei: undefined } : m));
    const e = agir(inicio, { tipo: 'abrirProximaSessao', materiaId: 'historia' });
    expect(e.aberturas).toEqual([expect.objectContaining({ materiaId: 'historia', sessao: 7 })]);
    expect(e.aberturas![0].aulaId).toBeUndefined();
  });

  it('a matéria voltou e ele aperta "Começar leitura" de novo: abre, mas NÃO soma 1 outra vez', () => {
    const antes = lendoA12();
    expect(antes.aulaAtual?.constitucional).toBe(12);
    const de_novo = agir(voltou(antes), { tipo: 'abrirProximaSessao', materiaId: 'constitucional' });
    expect(materia(de_novo, 'constitucional').sessaoAtual).toBe(materia(antes, 'constitucional').sessaoAtual);
    expect(de_novo.aulaAtual?.constitucional).toBe(12);
    expect(de_novo.aberturas).toHaveLength(1);
  });

  it('as listas de dois aparelhos são juntadas', () => {
    const a = agir(base(), { tipo: 'abrirProximaSessao', materiaId: 'constitucional' });
    const b = agir(base(), { tipo: 'abrirProximaSessao', materiaId: 'portugues' });
    const d = agir(a, { tipo: 'daNuvem', campos: { aberturas: b.aberturas } });
    expect(d.aberturas!.map((x) => x.materiaId).sort()).toEqual(['constitucional', 'portugues']);
  });
});

describe('recolocar a matéria atrasada (Constitucional)', () => {
  it('o app descobre: está na Aula 11, mas a 13ª sessão (Aula 12) já tinha sido aberta', () => {
    const e = voltou(lendoA12());
    expect(atraso(e, 'constitucional')).toMatchObject({ sessaoCerta: materia(lendoA12(), 'constitucional').sessaoAtual, rotulo: 'Aula 12' });
    expect(atraso(lendoA12(), 'constitucional')).toBeNull();
    expect(atraso(base(), 'constitucional')).toBeNull();
  });

  it('Recolocar: volta para a Aula 12, lendo, na pág. 15, sem somar na "aula atual"', () => {
    const certo = lendoA12();
    const e = voltou(certo);
    const d = agir(e, { tipo: 'recolocarSessao', materiaId: 'constitucional' });
    expect(materia(d, 'constitucional').sessaoAtual).toBe(materia(certo, 'constitucional').sessaoAtual);
    expect(materia(d, 'constitucional').ondeParei).toMatchObject({ aulaId: '12', fase: 'leitura', paginaInicio: 15 });
    expect(d.aulaAtual).toEqual(e.aulaAtual);
    expect(d.registros).toBe(e.registros);
    expect(atraso(d, 'constitucional')).toBeNull();
  });

  it('dados de antes da lista de aberturas (como os dele hoje): a leitura registrada basta, e também não soma', () => {
    const e = { ...voltou(lendoA12()), aberturas: undefined };
    expect(atraso(e, 'constitucional')?.motivo).toContain('há leitura da Aula 12');
    const d = agir(e, { tipo: 'recolocarSessao', materiaId: 'constitucional' });
    expect(materia(d, 'constitucional').ondeParei).toMatchObject({ aulaId: '12', fase: 'leitura', paginaInicio: 15 });
    expect(d.aulaAtual).toEqual(e.aulaAtual);
    expect(d.aberturas).toEqual([expect.objectContaining({ materiaId: 'constitucional', aulaId: '12', recolocada: true })]);
  });

  it('sem atraso, Recolocar não faz nada', () => {
    const e = lendoA12();
    expect(agir(e, { tipo: 'recolocarSessao', materiaId: 'constitucional' })).toBe(e);
    expect(agir(e, { tipo: 'recolocarSessao', materiaId: 'nao-existe' })).toBe(e);
  });

  it('só o Grupo A da próxima registrado, sem prova de abertura (Português): abre somando 1, como o app faria', () => {
    // Sessão 8 (Aula 07) toda feita e o Grupo A da Aula 08 já lançado, mas a sessão continua na 8.
    let e = agir(base(), { tipo: 'registrarQuestoes', materiaId: 'portugues', aulaId: '07', grupo: 'A', feitas: 15, acertos: 7 });
    e = agir(e, { tipo: 'registrarQuestoes', materiaId: 'portugues', aulaId: '06', grupo: 'B', feitas: 0, acertos: 0 });
    const solto: RegistroQuestoes = { id: 'solto-1', materiaId: 'portugues', aulaId: '08', grupo: 'A', feitas: 20, acertos: 15, data: '2026-11-04' };
    e = { ...e, registros: [...e.registros, solto] };
    expect(materia(e, 'portugues').sessaoAtual).toBe(8);
    expect(atraso(e, 'portugues')).toMatchObject({ sessaoCerta: 9, motivo: 'o Grupo A da Aula 08 já tem questões' });
    const d = agir(e, { tipo: 'recolocarSessao', materiaId: 'portugues' });
    expect(materia(d, 'portugues').sessaoAtual).toBe(9);
    expect(materia(d, 'portugues').ondeParei).toMatchObject({ aulaId: '08', fase: 'questoes' });
    expect(d.aulaAtual?.portugues).toBe(9);
  });
});

describe('versão da vez do ciclo e dos ajustes', () => {
  it('mexer no ciclo neste aparelho soma 1 na versão do ciclo; nos ajustes, na dos ajustes', () => {
    let e = agir(base(), { tipo: 'pularMateria' });
    expect(e.revs).toEqual({ ciclo: 1 });
    e = agir(e, { tipo: 'pularMateria' });
    e = agir(e, { tipo: 'config', campos: { blocosNoDia: 4 } });
    expect(e.revs).toEqual({ ciclo: 2, config: 1 });
  });

  it('o que não mexe em nenhum dos dois não soma (questões, ajuste igual ao que já estava)', () => {
    let e = agir(base(), { tipo: 'registrarQuestoes', materiaId: 'portugues', aulaId: '07', grupo: 'A', feitas: 15, acertos: 7 });
    e = agir(e, { tipo: 'config', campos: { blocosNoDia: 3 } });
    expect(e.revs).toBeUndefined();
  });

  it('chegou a vez do ciclo com versão MENOR que a daqui (aparelho com dados velhos): não entra', () => {
    let aqui = base();
    for (let i = 0; i < 3; i++) aqui = agir(aqui, { tipo: 'pularMateria' });
    const velho = agir(base(), { tipo: 'pularMateria' });
    const d = agir(aqui, { tipo: 'daNuvem', campos: { ciclo: velho.ciclo }, revs: { ciclo: 1 } });
    expect(d.ciclo).toBe(aqui.ciclo);
    expect(d.revs).toEqual({ ciclo: 3 });
  });

  it('versão igual ou maior: entra e o aparelho passa a contar daquela versão', () => {
    const aqui = agir(base(), { tipo: 'pularMateria' });
    let la = base();
    for (let i = 0; i < 3; i++) la = agir(la, { tipo: 'pularMateria' });
    const d = agir(aqui, { tipo: 'daNuvem', campos: { ciclo: la.ciclo }, revs: { ciclo: 3 } });
    expect(d.ciclo).toBe(la.ciclo);
    expect(d.revs).toEqual({ ciclo: 3 });
    expect(agir(d, { tipo: 'pularMateria' }).revs).toEqual({ ciclo: 4 });
    const empate = agir(aqui, { tipo: 'daNuvem', campos: { ciclo: la.ciclo }, revs: { ciclo: 1 } });
    expect(empate.ciclo).toBe(la.ciclo);
  });

  it('sem versão (aparelho ainda com o app antigo): entra, como sempre foi', () => {
    let aqui = base();
    for (let i = 0; i < 3; i++) aqui = agir(aqui, { tipo: 'pularMateria' });
    const d = agir(aqui, { tipo: 'daNuvem', campos: { ciclo: base().ciclo } });
    expect(d.ciclo).toEqual(base().ciclo);
    expect(d.revs).toEqual({ ciclo: 3 });
  });

  it('ajustes com versão menor não entram; as outras partes do mesmo aviso entram', () => {
    let aqui = agir(base(), { tipo: 'config', campos: { blocosNoDia: 4 } });
    aqui = agir(aqui, { tipo: 'config', campos: { fonte: 'g' } });
    const d = agir(aqui, { tipo: 'daNuvem', campos: { config: { ...base().config, som: false }, aulaAtual: { portugues: 99 } }, revs: { config: 1 } });
    expect(d.config).toBe(aqui.config);
    expect(d.aulaAtual).toEqual({ portugues: 99 });
  });

  it('cópia restaurada em outro aparelho entra mesmo com versão menor', () => {
    let aqui = base();
    for (let i = 0; i < 3; i++) aqui = agir(aqui, { tipo: 'pularMateria' });
    const d = agir(aqui, { tipo: 'daNuvem', campos: { ciclo: base().ciclo, restauracao: 'marca-nova' }, revs: { ciclo: 1 } });
    expect(d.ciclo).toEqual(base().ciclo);
    expect(d.revs).toEqual({ ciclo: 1 });
  });
});
