// @vitest-environment jsdom
// O "i" de cada tela abre a ajuda, e os Primeiros passos aparecem com o app vazio.

import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import { ProvedorEstado } from '../dados/estado';
import { Hoje } from './Hoje';
import { AJUDA_DA_TELA } from './textosAjuda';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root;
let div: HTMLElement;

beforeEach(() => {
  localStorage.clear();
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
  window.matchMedia = window.matchMedia ?? ((() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as unknown as typeof window.matchMedia);
  div = document.createElement('div');
  document.body.appendChild(div);
  raiz = createRoot(div);
});
afterEach(() => { act(() => raiz.unmount()); div.remove(); });

const botaoI = () => [...document.querySelectorAll<HTMLButtonElement>('.ajuda-btn')].filter((b) => !b.closest('[hidden]'));
const clicar = (el: Element) => act(async () => { (el as HTMLElement).click(); });

describe('ajuda "i" por tela', () => {
  it('cada aba tem o "i", que abre e fecha a explicação', async () => {
    await act(async () => { raiz.render(<App />); });
    // Sem login nem firebase o app pede para escolher "Usar só neste aparelho".
    const local = [...document.querySelectorAll('button')].find((b) => /só neste aparelho/i.test(b.textContent ?? ''));
    if (local) await clicar(local);
    const abas = [...document.querySelectorAll<HTMLButtonElement>('nav.abas button')];
    expect(abas.map((a) => a.textContent)).toEqual(['Hoje', 'Matérias', 'Revisão', 'Guerrilha', 'Histórico', 'Desempenho']);
    const ids = ['hoje', 'materias', 'revisao', 'guerrilha', 'historico', 'desempenho'] as const;
    for (let i = 0; i < abas.length; i++) {
      await clicar(abas[i]);
      const bts = botaoI();
      expect(bts, abas[i].textContent ?? '').toHaveLength(1);
      expect(bts[0].getAttribute('aria-expanded')).toBe('false');
      await clicar(bts[0]);
      expect(botaoI()[0].getAttribute('aria-expanded')).toBe('true');
      expect(document.body.textContent).toContain(AJUDA_DA_TELA[ids[i]].titulo);
      await clicar(botaoI()[0]);
      expect(document.body.textContent).not.toContain(AJUDA_DA_TELA[ids[i]].titulo);
    }
  });

  it('os Ajustes (janela do perfil) também têm o "i" e os Primeiros passos', async () => {
    await act(async () => { raiz.render(<App />); });
    const local = [...document.querySelectorAll('button')].find((b) => /só neste aparelho/i.test(b.textContent ?? ''));
    if (local) await clicar(local);
    await clicar(document.querySelector('.perfil-btn')!);
    const janela = document.querySelector('.janela-perfil')!;
    const i = janela.querySelector<HTMLButtonElement>('.ajuda-btn')!;
    expect(i).toBeTruthy();
    await clicar(i);
    expect(janela.textContent).toContain(AJUDA_DA_TELA.ajustes.titulo);
    expect(janela.textContent).toContain('Primeiros passos');
    // Prioridades e nota estimada estão ocultas (recursosOcultos.prioridades = false).
    expect(janela.textContent).not.toContain('Como cadastrar a prova (nota estimada)');
  });
});

describe('Primeiros passos', () => {
  it('aparecem abertos no Hoje com o app vazio', async () => {
    await act(async () => { raiz.render(<ProvedorEstado><Hoje /></ProvedorEstado>); });
    const d = document.querySelector<HTMLDetailsElement>('details.primeiros-passos');
    expect(d).toBeTruthy();
    expect(d!.open).toBe(true);
    expect(d!.textContent).toContain('Nova matéria');
  });
});
