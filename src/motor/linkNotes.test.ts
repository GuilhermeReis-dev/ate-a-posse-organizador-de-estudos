// Link que abre um caderno no Notes: só sai com um código de caderno que o Notes aceita.

import { describe, expect, it } from 'vitest';
import { lerCadernoNotes, linkAbrirNotes } from './linkNotes';

describe('ler o que ele cola na ficha', () => {
  it('link inteiro do Notes', () => {
    expect(lerCadernoNotes('notesconcurseiro://abrir?caderno=mB3x_9-Qa')).toBe('mB3x_9-Qa');
  });

  it('só o código do caderno', () => {
    expect(lerCadernoNotes('mB3x_9-Qa')).toBe('mB3x_9-Qa');
  });

  it('espaço em volta não atrapalha', () => {
    expect(lerCadernoNotes('  notesconcurseiro://abrir?caderno=abc123 \n')).toBe('abc123');
  });

  it.each([
    ['vazio', ''],
    ['só espaço', '   '],
    ['link de site', 'https://www.tecconcursos.com.br/questoes/cadernos/123456789'],
    ['link do Notes sem caderno', 'notesconcurseiro://abrir'],
    ['link do Notes com caderno vazio', 'notesconcurseiro://abrir?caderno='],
    ['outro comando do Notes', 'notesconcurseiro://apagar?caderno=abc123'],
    ['código com espaço no meio', 'abc 123'],
    ['código com sinal estranho', 'abc<script>'],
    ['código grande demais', 'a'.repeat(65)],
  ])('não serve: %s', (_nome, texto) => {
    expect(lerCadernoNotes(texto)).toBeNull();
  });
});

describe('montar o link do botão', () => {
  it('aula ligada a um caderno', () => {
    expect(linkAbrirNotes('mB3x_9-Qa')).toBe('notesconcurseiro://abrir?caderno=mB3x_9-Qa');
  });

  it('o link montado é lido de volta', () => {
    expect(lerCadernoNotes(linkAbrirNotes('cad1')!)).toBe('cad1');
  });

  it('aula sem caderno não tem link', () => {
    expect(linkAbrirNotes(undefined)).toBeNull();
    expect(linkAbrirNotes('')).toBeNull();
  });

  // 23/11/2026: o cartão de revisão manda o grupo, para o Notes já abrir com o contador no grupo certo.
  it('cartão de revisão: o link leva o grupo', () => {
    expect(linkAbrirNotes('mB3x_9-Qa', 'C')).toBe('notesconcurseiro://abrir?caderno=mB3x_9-Qa&grupo=C');
  });

  it('link com grupo continua sendo lido na ficha', () => {
    expect(lerCadernoNotes(linkAbrirNotes('cad1', 'D')!)).toBe('cad1');
  });

  it('sem grupo (cartão de leitura), o link fica como antes', () => {
    expect(linkAbrirNotes('cad1', undefined)).toBe('notesconcurseiro://abrir?caderno=cad1');
  });

  it('código ruim guardado não vira link', () => {
    expect(linkAbrirNotes('abc 123')).toBeNull();
    expect(linkAbrirNotes('x"onclick="y')).toBeNull();
  });
});
