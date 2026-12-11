import { useEffect } from 'react';

const FOCAVEL = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
let contador = 0;

/** A janela (.alerta) de cima: a última no documento. */
function janelaDeCima(): HTMLElement | null {
  const todas = document.querySelectorAll<HTMLElement>('.alerta');
  return todas.length ? todas[todas.length - 1] : null;
}

/** Deixa a janela legível para leitor de tela: aria-modal, nome (título) e foco dentro dela. */
function preparar(el: HTMLElement) {
  if (el.dataset.preparada) return;
  el.dataset.preparada = '1';
  if (!el.hasAttribute('aria-modal')) el.setAttribute('aria-modal', 'true');
  if (!el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby')) {
    const titulo = el.querySelector<HTMLElement>('h1, h2, h3, h4, .alerta-texto');
    if (titulo) {
      if (!titulo.id) titulo.id = `janela-titulo-${++contador}`;
      el.setAttribute('aria-labelledby', titulo.id);
    }
  }
  const card = el.querySelector<HTMLElement>('.alerta-card') ?? el;
  if (!card.hasAttribute('tabindex')) card.setAttribute('tabindex', '-1');
  if (!el.contains(document.activeElement)) {
    (el as HTMLElement & { _voltar?: Element | null })._voltar = document.activeElement;
    (card.querySelector<HTMLElement>(FOCAVEL) ?? card).focus({ preventScroll: true });
  } else {
    (el as HTMLElement & { _voltar?: Element | null })._voltar = null;
  }
}

/**
 * Vale para todas as janelas (.alerta) do app: Esc fecha a de cima (igual a tocar fora dela),
 * Tab não sai da janela, o leitor de tela a anuncia e o foco volta ao botão de onde saiu.
 * Janela sem toque-fora (que exige uma escolha) não fecha com Esc.
 */
export function useJanelasAcessiveis() {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const j = janelaDeCima();
      if (!j) return;
      if (e.key === 'Escape') {
        e.stopPropagation(); // a janela do Perfil, por baixo, não fecha junto
        j.click();
      } else if (e.key === 'Tab') {
        const itens = Array.from(j.querySelectorAll<HTMLElement>(FOCAVEL)).filter((x) => x.offsetParent !== null || x === document.activeElement);
        if (!itens.length) { e.preventDefault(); return; }
        const primeiro = itens[0], ultimo = itens[itens.length - 1];
        const dentro = j.contains(document.activeElement);
        if (!dentro || (e.shiftKey && (document.activeElement === primeiro || document.activeElement === j.querySelector('.alerta-card')))) {
          e.preventDefault(); (e.shiftKey ? ultimo : primeiro).focus();
        } else if (!e.shiftKey && document.activeElement === ultimo) {
          e.preventDefault(); primeiro.focus();
        }
      }
    };
    window.addEventListener('keydown', tecla, true);

    const voltas = new Map<HTMLElement, Element | null>();
    const olhar = () => {
      document.querySelectorAll<HTMLElement>('.alerta').forEach((el) => {
        if (!el.dataset.preparada) {
          preparar(el);
          voltas.set(el, (el as HTMLElement & { _voltar?: Element | null })._voltar ?? null);
        }
      });
      voltas.forEach((alvo, el) => {
        if (!el.isConnected) {
          voltas.delete(el);
          if (alvo instanceof HTMLElement && alvo.isConnected && !janelaDeCima()) alvo.focus({ preventScroll: true });
        }
      });
    };
    const obs = new MutationObserver(olhar);
    obs.observe(document.body, { childList: true, subtree: true });
    olhar();
    return () => { window.removeEventListener('keydown', tecla, true); obs.disconnect(); };
  }, []);
}
