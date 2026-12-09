// @vitest-environment jsdom
// Quem acabou de criar uma matéria precisa achar onde pôr as aulas.

import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProvedorEstado } from '../dados/estado';
import { Guerrilha, Materias } from './Outras';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root;
let div: HTMLElement;

beforeEach(() => {
  localStorage.clear();
  window.matchMedia = window.matchMedia ?? ((() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as unknown as typeof window.matchMedia);
  div = document.createElement('div');
  document.body.appendChild(div);
  raiz = createRoot(div);
});
afterEach(() => { act(() => raiz.unmount()); div.remove(); });

const botao = (texto: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto);
const clicar = (texto: string) => act(async () => { botao(texto)!.click(); });
const janela = () => document.querySelector('[role=dialog]')!;

async function criarEAbrir(modo: 'Lendo aulas' | 'Guerrilha') {
  await act(async () => { raiz.render(<ProvedorEstado><Materias /></ProvedorEstado>); });
  await clicar('Nova matéria');
  const nome = janela().querySelector<HTMLInputElement>('input[type=text]')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(nome, 'Direito');
    nome.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await clicar(modo);
  await clicar('Criar matéria');
  await clicar('Direito');
}

describe('adicionar aulas numa matéria nova', () => {
  it('matéria sem aulas mostra o botão "Adicionar aulas", que abre o campo de colar', async () => {
    await criarEAbrir('Lendo aulas');
    expect(botao('Adicionar aulas')).toBeTruthy();
    expect(janela().textContent).toContain('ainda não tem aulas');
    expect(janela().querySelector('[aria-label="Mais uma"]')).toBeNull();
    await clicar('Adicionar aulas');
    expect(janela().querySelector('textarea')).toBeTruthy();
  });

  it('matéria em Guerrilha explica que usa assuntos e não manda colar aulas', async () => {
    await criarEAbrir('Guerrilha');
    expect(botao('Adicionar aulas')).toBeUndefined();
    expect(janela().textContent).toContain('aba Guerrilha');
    await clicar('Adicionar e organizar aulas');
    expect(janela().querySelector('textarea')).toBeNull();
    expect(janela().textContent).toContain('aba Guerrilha');
    expect(janela().textContent).not.toContain('Cole a lista acima');
    expect(botao('Juntar')).toBeUndefined();
  });

  it('matéria nova em Guerrilha, ainda sem assunto, aparece na aba Guerrilha com "+ Adicionar assunto"', async () => {
    await criarEAbrir('Guerrilha');
    await act(async () => { raiz.render(<ProvedorEstado><Guerrilha /></ProvedorEstado>); });
    expect(botao('Direito')).toBeTruthy();
    expect(botao('+ Adicionar assunto')).toBeTruthy();
    expect(document.body.textContent).not.toContain('Nenhuma matéria em guerrilha ainda');
  });

  it('matéria com aulas diz "Em que aula você está", "0 de 1" junto, e o botão fala em adicionar', async () => {
    await criarEAbrir('Lendo aulas');
    await clicar('Adicionar aulas');
    const campo = janela().querySelector('textarea')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(campo, 'Aula 01 - Tema');
      campo.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await clicar('Adicionar (1)');
    await clicar('Fechar');
    await clicar('Direito');
    expect(janela().textContent).toContain('Em que aula você está');
    expect(janela().querySelector('.contador .num')!.textContent).toBe('0 de 1');
    expect(botao('Adicionar e organizar aulas')).toBeTruthy();
  });
});
