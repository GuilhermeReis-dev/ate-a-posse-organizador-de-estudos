// @vitest-environment jsdom
// Sem Firebase configurado (auth e db nulos): o app fica "só neste aparelho" e não chama nada do Firebase.

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';

const chamadas = vi.hoisted(() => ({ n: 0 }));

vi.mock('./firebase', () => ({ auth: null, db: null, firebaseConfigurado: false }));
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: () => { chamadas.n++; return () => {}; },
}));
vi.mock('firebase/firestore', () => ({
  collection: () => { chamadas.n++; return {}; },
  doc: () => { chamadas.n++; return {}; },
  serverTimestamp: () => { chamadas.n++; return 'agora'; },
  setDoc: () => { chamadas.n++; return Promise.resolve(); },
  writeBatch: () => { chamadas.n++; return { set: () => {}, commit: () => Promise.resolve() }; },
  onSnapshot: () => { chamadas.n++; return () => {}; },
}));

import { nuvemConfirmada, useNuvem } from './nuvem';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('sem Firebase configurado', () => {
  it('fica no modo só neste aparelho e não chama o Firebase', async () => {
    let n: ReturnType<typeof useNuvem> | undefined;
    const estado = {} as Parameters<typeof useNuvem>[0];
    function App() { n = useNuvem(estado, () => {}); return null; }
    const raiz = createRoot(document.createElement('div'));
    await act(async () => { raiz.render(<App />); });
    expect(n?.situacao).toBe('local');
    expect(n?.usuario).toBeNull();
    expect(nuvemConfirmada(n!)).toBe(true);
    expect(chamadas.n).toBe(0);
    await act(async () => { raiz.unmount(); });
  });
});
