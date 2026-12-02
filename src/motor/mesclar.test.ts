import { describe, expect, it } from 'vitest';
import { mesclarLeituras, mesclarLista, mesclarMaterias } from './mesclar';
import { Materia } from './tipos';

const item = (id: string, nota = '') => ({ id, nota });
const nada = () => false;

describe('juntar a lista daqui com a que chegou de outro aparelho', () => {
  it('sem nada só aqui: fica exatamente a que chegou (não grava de volta)', () => {
    const chegou = [item('a'), item('b')];
    expect(mesclarLista([item('b'), item('a')], chegou, nada)).toBe(chegou);
  });

  it('o que só existe aqui continua, no fim da lista', () => {
    expect(mesclarLista([item('a'), item('novo')], [item('a'), item('outro')], nada)?.map((x) => x.id)).toEqual(['a', 'outro', 'novo']);
  });

  it('mesmo registro nos dois lados: vale o que chegou, sem repetir', () => {
    const r = mesclarLista([item('a', 'daqui')], [item('a', 'de lá')], nada);
    expect(r).toEqual([item('a', 'de lá')]);
  });

  it('o que não pode voltar (desfeito, importado de fora) não volta', () => {
    const r = mesclarLista([item('desfeito'), item('novo')], [item('a')], (id) => id === 'desfeito');
    expect(r?.map((x) => x.id)).toEqual(['a', 'novo']);
  });

  it('lista vazia na nuvem não apaga o que está aqui', () => {
    expect(mesclarLista([item('a')], null, nada)).toEqual([item('a')]);
    expect(mesclarLista(undefined, null, nada)).toBeNull();
  });

  it('dois aparelhos, cada um com um a mais: depois de trocarem, a próxima troca não muda nada', () => {
    const emA = mesclarLista([item('x'), item('a')], [item('x'), item('b')], nada)!;
    const emB = mesclarLista([item('x'), item('b')], [item('x'), item('a')], nada)!;
    expect(mesclarLista(emA, emB, nada)).toBe(emB);
    expect(mesclarLista(emB, emA, nada)).toBe(emA);
  });
});

// Caso: Constitucional estava na 13ª sessão (Aula 12, lendo, pág. 15) e um aparelho com dados
// de antes de 08/11 gravou as matérias inteiras por cima. O app voltou a mostrar "Começar leitura" da Aula 12.
describe('matérias que chegam de outro aparelho: a sessão atual nunca volta para trás', () => {
  const fila = ['00', '01', '02', '03', '04', '05', '06', '07', '08', '10', '09', '11', '12', '13', '14']
    .map((aulaId) => ({ tipo: 'aula' as const, aulaId }));
  const constitucional = (sessaoAtual: number, extra: Partial<Materia> = {}): Materia =>
    ({ id: 'constitucional', nome: 'D. Constitucional', modo: 'leitura', aulas: [], fila, sessaoAtual, ...extra });
  const portugues = (sessaoAtual: number, extra: Partial<Materia> = {}): Materia =>
    ({ id: 'portugues', nome: 'Português', modo: 'leitura', aulas: [], fila: [], sessaoAtual, ...extra });
  const lendoA12: Materia['ondeParei'] = { aulaId: '12', fase: 'leitura', paginaInicio: 15, data: '2026-11-08' };

  it('chegou Constitucional na 12ª sessão e aqui está na 13ª: fica a daqui, inteira', () => {
    const daqui = [constitucional(13, { ondeParei: lendoA12 }), portugues(9)];
    const r = mesclarMaterias(daqui, [constitucional(12), portugues(9)]);
    expect(r.find((m) => m.id === 'constitucional')).toBe(daqui[0]);
    expect(r.find((m) => m.id === 'constitucional')?.ondeParei).toEqual(lendoA12);
  });

  it('nas outras matérias vale o que chegou (mesma sessão ou mais adiante)', () => {
    const chegou = [constitucional(12), portugues(10, { pareiEm: { material: 'PDF', aulaId: '09', data: '2026-11-12' } })];
    const r = mesclarMaterias([constitucional(13), portugues(9)], chegou);
    expect(r.find((m) => m.id === 'portugues')).toBe(chegou[1]);
    expect(r.map((m) => m.id)).toEqual(['constitucional', 'portugues']);
  });

  it('nenhuma atrás: devolve exatamente a lista que chegou (não grava de volta)', () => {
    const chegou = [constitucional(13), portugues(9)];
    expect(mesclarMaterias([constitucional(13), portugues(9)], chegou)).toBe(chegou);
    expect(mesclarMaterias([constitucional(12), portugues(8)], chegou)).toBe(chegou);
    expect(mesclarMaterias(undefined, chegou)).toBe(chegou);
  });

  it('matéria que só existe no que chegou entra; a que só existe aqui não volta', () => {
    const r = mesclarMaterias([constitucional(13)], [portugues(9)]);
    expect(r.map((m) => m.id)).toEqual(['portugues']);
  });
});

describe('"Li hoje" do caderno de erros: juntar dois aparelhos (29/11/2026)', () => {
  const L = (dia: string | null, em: string) => ({ dia, antes: null, em: `2026-12-${em}T10:00:00.000Z` });

  it('cada frase fica com a mudança mais recente (marcar OU desmarcar), não com o dia maior', () => {
    const daqui = { 'rl|a': L('2026-12-02', '02'), 'rl|b': L(null, '03') };
    const chegou = { 'rl|a': L('2026-12-01', '01'), 'rl|b': L('2026-12-02', '02'), 'rl|c': L('2026-12-01', '01') };
    expect(mesclarLeituras(daqui, chegou)).toEqual({ 'rl|a': L('2026-12-02', '02'), 'rl|b': L(null, '03'), 'rl|c': L('2026-12-01', '01') });
  });

  it('nada mais recente aqui: devolve exatamente o que chegou (para os aparelhos pararem de gravar)', () => {
    const chegou = { 'rl|a': L('2026-12-02', '02') };
    expect(mesclarLeituras({ 'rl|a': L('2026-12-01', '01') }, chegou)).toBe(chegou);
    expect(mesclarLeituras(undefined, chegou)).toBe(chegou);
  });

  it('chegou vazio: fica o daqui', () => {
    expect(mesclarLeituras({ 'rl|a': L('2026-12-01', '01') }, undefined)).toEqual({ 'rl|a': L('2026-12-01', '01') });
  });
});
