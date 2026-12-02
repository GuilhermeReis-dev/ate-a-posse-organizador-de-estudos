// Etapa da aula: a regra única que diz em que ponto da aula ele está.
// Dor dele: "nunca dá pra confiar 100% se o app sabe que estou em leitura, ou que terminei a leitura
// mas não fiz o Grupo A". O Hoje e o fim do bloco passam a perguntar a mesma função.

import { describe, expect, it } from 'vitest';
import { carregarDadosDeTeste } from '../testes/dadosDeTeste';
import { etapaDaMateria, telaFimDoBloco, textoEtapa } from './etapa';
import { abrirProximaSessao } from './revisao';
import { Materia, RegistroQuestoes } from './tipos';

const d = carregarDadosDeTeste();
const materia = (id: string) => d.materias.find((m) => m.id === id)!;
/** Português dos dados de teste: sessão 8 (Aula 07), com o A da 07 e o B da 06 por fazer. */
const portugues = (fase: 'leitura' | 'questoes'): Materia => ({ ...materia('portugues'), ondeParei: { aulaId: '07', fase, data: '2026-11-10' } });
const reg = (aulaId: string, grupo: 'A' | 'B', feitas: number, acertos: number): RegistroQuestoes =>
  ({ id: `t-${aulaId}-${grupo}-${feitas}`, materiaId: 'portugues', aulaId, grupo, feitas, acertos, data: '2026-11-10' }) as RegistroQuestoes;

describe('etapa da aula', () => {
  it('lendo a teoria: etapa leitura, e o fim do bloco abre a tela de leitura', () => {
    const e = etapaDaMateria(portugues('leitura'), d.registros);
    expect(e.tipo).toBe('leitura');
    expect(e.aula?.id).toBe('07');
    expect(e.atrasadas).toHaveLength(0);
    expect(telaFimDoBloco(e)).toBe('leitura');
    expect(textoEtapa(e)).toBe('Lendo a teoria');
  });

  // A falha que ele descreveu: terminou a leitura, mas ainda não fez o Grupo A.
  // Antes, o fim do bloco abria a tela de LEITURA (com "Teoria finalizada?" desligada).
  it('teoria terminada e Grupo A por fazer: etapa questões do A, e o fim do bloco pede só as questões', () => {
    const e = etapaDaMateria(portugues('questoes'), d.registros);
    expect(e.tipo).toBe('questoesA');
    expect(e.comecado).toBe(false);
    expect(e.aula?.id).toBe('07');
    expect(telaFimDoBloco(e)).toBe('questoes');
    expect(textoEtapa(e)).toBe('Teoria terminada · falta o Grupo A');
  });

  it('Grupo A começado (4 de 15): continua nas questões do A, mesmo com "leitura" anotado', () => {
    const e = etapaDaMateria(portugues('leitura'), [...d.registros, reg('07', 'A', 4, 3)]);
    expect(e.tipo).toBe('questoesA');
    expect(e.comecado).toBe(true);
    expect(telaFimDoBloco(e)).toBe('questoes');
    expect(textoEtapa(e)).toBe('Grupo A começado · faltam 11 questões');
  });

  it('Grupo A feito e revisão por fazer: etapa revisões', () => {
    const e = etapaDaMateria(portugues('questoes'), [...d.registros, reg('07', 'A', 15, 7)]);
    expect(e.tipo).toBe('revisoes');
    expect(e.passos[0]).toMatchObject({ grupo: 'B' });
    expect(telaFimDoBloco(e)).toBe('questoes');
    expect(textoEtapa(e)).toBe('Grupo A feito · faltam revisões');
  });

  it('sessão fechada: a etapa é a aula nova, ainda não começada (leitura da Aula 08)', () => {
    const e = etapaDaMateria(portugues('questoes'), [...d.registros, reg('07', 'A', 15, 7), reg('06', 'B', 0, 0)]);
    expect(e.tipo).toBe('aulaNova');
    expect(e.aula?.id).toBe('08');
    expect(telaFimDoBloco(e)).toBe('leitura');
    expect(textoEtapa(e)).toBe('Aula nova · leitura ainda não começou');
  });

  // Antes, o fim do bloco abria direto "Registrar a revisão", mesmo que ele tivesse lido a teoria no bloco.
  it('lendo a aula nova com revisão atrasada: o fim do bloco pergunta o que ele fez', () => {
    const m: Materia = { ...abrirProximaSessao(materia('portugues')), ondeParei: { aulaId: '08', fase: 'leitura', data: '2026-11-10' } };
    const e = etapaDaMateria(m, d.registros);
    expect(e.tipo).toBe('leitura');
    expect(e.aula?.id).toBe('08');
    expect(e.atrasadas.length).toBeGreaterThan(0);
    expect(e.atrasadas.every((c) => c.vence < m.sessaoAtual)).toBe(true);
    expect(telaFimDoBloco(e)).toBe('perguntar');
  });

  it('matéria em guerrilha não tem etapa de aula', () => {
    const rl = d.materias.find((m) => m.nome === 'Raciocínio Lógico')!;
    expect(rl.modo).toBe('guerrilha');
    const e = etapaDaMateria(rl, d.registros);
    expect(e.tipo).toBe('guerrilha');
    expect(telaFimDoBloco(e)).toBe('guerrilha');
  });
});
