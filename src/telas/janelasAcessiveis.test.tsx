// @vitest-environment jsdom
// Janelas (.alerta): Esc fecha, leitor de tela recebe aria-modal e nome, foco entra e volta.

import { act, useState } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useJanelasAcessiveis } from './janelasAcessiveis';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Teste({ fechavel = true }: { fechavel?: boolean }) {
  useJanelasAcessiveis();
  const [aberta, setAberta] = useState(false);
  return (
    <div>
      <button id="abrir" onClick={() => setAberta(true)}>Abrir</button>
      {aberta && (
        <div className="alerta" role="dialog" onClick={fechavel ? () => setAberta(false) : undefined}>
          <div className="alerta-card form" onClick={(e) => e.stopPropagation()}>
            <h3>Nova matéria</h3>
            <input id="nome" />
            <button id="ok">Salvar</button>
          </div>
        </div>
      )}
    </div>
  );
}

let raiz: Root;
let div: HTMLElement;
beforeEach(() => { div = document.createElement('div'); document.body.appendChild(div); raiz = createRoot(div); });
afterEach(() => { act(() => raiz.unmount()); div.remove(); });

async function abrir() {
  const b = document.getElementById('abrir')!;
  b.focus();
  await act(async () => { b.click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
}
const esc = () => act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });

describe('janelas acessíveis', () => {
  it('anuncia a janela, põe o foco dentro e fecha com Esc devolvendo o foco', async () => {
    await act(async () => raiz.render(<Teste />));
    await abrir();
    const j = document.querySelector('.alerta')!;
    expect(j.getAttribute('aria-modal')).toBe('true');
    expect(document.getElementById(j.getAttribute('aria-labelledby')!)?.textContent).toBe('Nova matéria');
    expect(j.contains(document.activeElement)).toBe(true);
    await esc();
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(document.querySelector('.alerta')).toBeNull();
    expect(document.activeElement?.id).toBe('abrir');
  });

  it('janela que exige escolha (sem toque-fora) não fecha com Esc', async () => {
    await act(async () => raiz.render(<Teste fechavel={false} />));
    await abrir();
    await esc();
    expect(document.querySelector('.alerta')).not.toBeNull();
  });
});
