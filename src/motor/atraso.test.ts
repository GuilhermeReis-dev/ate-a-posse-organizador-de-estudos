// Matéria "atrasada": o app numa sessão anterior à que os dados mostram.
// Caso: em 08/11 ele abriu a 13ª sessão (Aula 12) e leu da pág. 3 à 15.
// Um aparelho com dados velhos gravou as matérias por cima e o app voltou para a 12ª sessão (Aula 11).

import { describe, expect, it } from 'vitest';
import { Abertura, atrasoDaMateria, jaAberta, LeituraFeita, leituraApartirDe, ondePareiRecolocado } from './atraso';
import { Aula, Materia, RegistroQuestoes } from './tipos';

// Fila de Constitucional (a Aula 10 foi estudada antes da 09).
const ordem = ['00', '01', '02', '03', '04', '05', '06', '07', '08', '10', '09', '11', '12', '13', '14'];
const constitucional = (sessaoAtual: number, extra: Partial<Materia> = {}): Materia => ({
  id: 'constitucional', nome: 'D. Constitucional', modo: 'leitura', sessaoAtual,
  aulas: ordem.map((id) => ({ id, rotulo: `Aula ${id}`, tema: '', temQuestoes: true, baixaPrioridade: false, incidencia: null }) as unknown as Aula),
  fila: ordem.map((aulaId) => ({ tipo: 'aula' as const, aulaId })),
  ...extra,
});
const leituraDa12: LeituraFeita = { materiaId: 'constitucional', aulaId: '12', grupo: 'A', data: '2026-11-08', paginaInicio: 3, paginaFim: 15, teoriaFinalizada: false };
const aberturaDa13: Abertura = { id: 'a1', materiaId: 'constitucional', sessao: 13, aulaId: '12', em: '2026-11-08T23:01:53.727Z' };
const semRegistros: RegistroQuestoes[] = [];

describe('descobrir a matéria atrasada', () => {
  it('sem nenhuma prova, não há atraso', () => {
    expect(atrasoDaMateria(constitucional(12), semRegistros, [], [])).toBeNull();
    expect(atrasoDaMateria(constitucional(13), semRegistros, [leituraDa12], [aberturaDa13])).toBeNull();
  });

  it('a lista de aberturas diz que a 13ª sessão já foi aberta: a matéria deveria estar na Aula 12', () => {
    const a = atrasoDaMateria(constitucional(12), semRegistros, [], [aberturaDa13])!;
    expect(a).toMatchObject({ materiaId: 'constitucional', sessaoCerta: 13, rotulo: 'Aula 12' });
    expect(a.aula?.id).toBe('12');
    expect(a.motivo).toBe('a sessão 13 (Aula 12) foi aberta em 08/11');
  });

  it('sem a lista (dados de antes de 12/11): a leitura registrada da Aula 12 já prova', () => {
    const a = atrasoDaMateria(constitucional(12), semRegistros, [leituraDa12], [])!;
    expect(a.sessaoCerta).toBe(13);
    expect(a.motivo).toBe('há leitura da Aula 12 registrada em 08/11');
  });

  it('voltou mais de uma sessão: vale a mais adiante', () => {
    const outra: Abertura = { id: 'a2', materiaId: 'constitucional', sessao: 14, aulaId: '13', em: '2026-11-11T12:00:00.000Z' };
    expect(atrasoDaMateria(constitucional(12), semRegistros, [leituraDa12], [aberturaDa13, outra])?.sessaoCerta).toBe(14);
  });

  it('abertura que não bate com a fila de agora (a ordem mudou naquele ponto) não conta', () => {
    const errada: Abertura = { ...aberturaDa13, aulaId: '14' };
    expect(atrasoDaMateria(constitucional(12), semRegistros, [], [errada])).toBeNull();
  });

  it('leitura de aula que já passou, revisão e outra matéria não contam', () => {
    const passada: LeituraFeita = { ...leituraDa12, aulaId: '09' };
    const revisao: LeituraFeita = { ...leituraDa12, grupo: 'B' };
    const outraMateria: LeituraFeita = { ...leituraDa12, materiaId: 'portugues' };
    expect(atrasoDaMateria(constitucional(12), semRegistros, [passada, revisao, outraMateria], [])).toBeNull();
  });

  it('matéria em guerrilha não entra', () => {
    expect(atrasoDaMateria(constitucional(12, { modo: 'guerrilha' }), semRegistros, [leituraDa12], [aberturaDa13])).toBeNull();
  });

  it('jaAberta e leituraApartirDe: as provas de que a sessão já tinha sido aberta', () => {
    const m = constitucional(12);
    expect(jaAberta([aberturaDa13], m, 13)).toBe(true);
    expect(jaAberta([aberturaDa13], m, 14)).toBe(false);
    expect(jaAberta([{ ...aberturaDa13, aulaId: '14' }], m, 13)).toBe(false);
    expect(leituraApartirDe([leituraDa12], m, 13)).toBe(true);
    expect(leituraApartirDe([leituraDa12], m, 14)).toBe(false);
  });
});

describe('onde ele estava na aula recolocada', () => {
  it('lendo: volta a página do último fim de bloco (15) e a fase Leitura', () => {
    expect(ondePareiRecolocado(constitucional(13), semRegistros, [leituraDa12], '2026-11-12'))
      .toEqual({ aulaId: '12', fase: 'leitura', paginaInicio: 15, data: '2026-11-08' });
  });

  it('teoria terminada no fim do bloco: fase Questões', () => {
    const terminou: LeituraFeita = { ...leituraDa12, data: '2026-11-10', paginaInicio: 15, paginaFim: 30, teoriaFinalizada: true };
    expect(ondePareiRecolocado(constitucional(13), semRegistros, [leituraDa12, terminou], '2026-11-12'))
      .toEqual({ aulaId: '12', fase: 'questoes', paginaInicio: 30, data: '2026-11-10' });
  });

  it('Grupo A da aula já com questões: fase Questões, mesmo sem fim de bloco', () => {
    const a: RegistroQuestoes = { id: 'r1', materiaId: 'constitucional', aulaId: '12', grupo: 'A', feitas: 4, acertos: 4, data: '2026-11-11' };
    expect(ondePareiRecolocado(constitucional(13), [a], [], '2026-11-12')).toEqual({ aulaId: '12', fase: 'questoes', data: '2026-11-12' });
  });
});
