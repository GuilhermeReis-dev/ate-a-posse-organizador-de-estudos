// @vitest-environment jsdom
// "Apagar meus dados da nuvem": apaga todas as partes, sai da conta, não regrava depois e, com erro, não sai.
// Firestore e login de mentira.

import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  apagados: [] as string[],
  gravados: [] as string[],
  sair: vi.fn(async () => {}),
  falharCommit: false,
  snapAtual: null as null | ((snap: unknown) => void),
}));

vi.mock('./firebase', () => ({ auth: {}, db: {}, sair: m.sair }));
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_a: unknown, cb: (u: unknown) => void) => { cb({ uid: 'u1', email: 'a@b.c' }); return () => {}; },
}));
vi.mock('firebase/firestore', () => ({
  collection: () => ({}),
  doc: (_db: unknown, ...caminho: string[]) => ({ caminho: caminho.join('/') }),
  serverTimestamp: () => 0,
  setDoc: async (d: { caminho: string }) => { m.gravados.push(d.caminho); },
  onSnapshot: (_c: unknown, _o: unknown, cb: (snap: unknown) => void) => {
    m.snapAtual = cb;
    const docs = [{ id: 'materias', data: () => ({ v: [] }) }];
    cb({ empty: false, metadata: { fromCache: false }, forEach: (f: (d: unknown) => void) => docs.forEach(f) });
    return () => {};
  },
  writeBatch: () => {
    const apagar: string[] = [];
    const gravar: string[] = [];
    return {
      delete: (d: { caminho: string }) => { apagar.push(d.caminho); },
      set: (d: { caminho: string }) => { gravar.push(d.caminho); },
      commit: async () => {
        if (m.falharCommit) throw new Error('sem permissão');
        m.apagados.push(...apagar);
        m.gravados.push(...gravar);
      },
    };
  },
}));

import { Nuvem, PARTES, useNuvem } from './nuvem';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const base = () => Object.fromEntries(PARTES.map((p) => [p, [] as unknown])) as Record<(typeof PARTES)[number], unknown>;
let raiz: Root;
let div: HTMLElement;
let nuvem: Nuvem;
let estado = base();
function Espia() { nuvem = useNuvem(estado, () => {}); return null; }
const montar = () => act(async () => { raiz.render(<Espia />); });

beforeEach(() => {
  m.apagados.length = 0; m.gravados.length = 0; m.falharCommit = false; m.sair.mockClear();
  estado = base();
  div = document.createElement('div');
  document.body.appendChild(div);
  raiz = createRoot(div);
});
afterEach(() => { act(() => raiz.unmount()); div.remove(); });

describe('apagarNuvem', () => {
  it('apaga todas as partes de users/{uid}/dados e depois sai da conta', async () => {
    await montar();
    await act(async () => { await nuvem.apagarNuvem(); });
    expect(m.apagados.sort()).toEqual(PARTES.map((p) => `users/u1/dados/${p}`).sort());
    expect(m.sair).toHaveBeenCalledTimes(1);
  });

  it('não regrava nada depois de apagar, mesmo que o estado mude', async () => {
    await montar();
    await act(async () => { await nuvem.apagarNuvem(); });
    m.gravados.length = 0;
    estado = { ...base(), materias: [{ id: 'x' }] };
    await montar();
    expect(m.gravados).toEqual([]);
  });

  it('com erro ao apagar: mostra a mensagem e NÃO sai da conta', async () => {
    await montar();
    m.falharCommit = true;
    await act(async () => { await expect(nuvem.apagarNuvem()).rejects.toThrow('sem permissão'); });
    expect(m.sair).not.toHaveBeenCalled();
    expect(m.apagados).toEqual([]);
  });

  it('com erro, o envio automático volta a funcionar', async () => {
    await montar();
    m.falharCommit = true;
    await act(async () => { await nuvem.apagarNuvem().catch(() => {}); });
    m.falharCommit = false;
    m.gravados.length = 0;
    estado = { ...base(), materias: [{ id: 'x' }] };
    await montar();
    expect(m.gravados).toContain('users/u1/dados/materias');
  });
});
