// @vitest-environment jsdom
// O gate `nuvemConfirmada` com o `fecharSobra`: nada que grave dados roda antes de a nuvem responder.
// Aqui o ProvedorEstado de verdade roda com uma nuvem de mentira que a gente liga e desliga.

import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({ nuvem: { situacao: 'pronto', confirmada: false, usuario: null, usarLocal: () => {}, importar: () => {}, erro: null } as Record<string, unknown> }));

vi.mock('./firebase', () => ({ auth: {}, db: {} }));
vi.mock('./nuvem', async (original) => ({
  ...(await original<typeof import('./nuvem')>()),
  useNuvem: () => fake.nuvem,
}));

import { EstadoApp, ProvedorEstado, useEstado } from './estado';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Matéria de conta (Geografia) com 48 de 60 min feitos ontem: no dia seguinte a sobra pequena fecha a vaga. */
const comSobra = (): EstadoApp => ({
  versao: 1,
  materias: [{ id: 'conta', nome: 'Conta', modo: 'leitura', aulas: [], fila: [], sessaoAtual: 0, deConta: true }],
  registros: [],
  ciclo: { slots: [{ id: 's1', materiaId: 'conta', rotulo: 'Conta', minutos: 60 }, { id: 's2', materiaId: 'conta', rotulo: 'Conta 2', minutos: 60 }], indice: 0, minutosFeitos: 48, rodada: 0 },
  sessoes: [{ id: 'x', slotId: 's1', materiaId: 'conta', inicio: '2020-01-01T21:00:00', fim: '2020-01-01T21:48:00', minutos: 48, planejado: 60, tipos: [], resultado: 'parcial' }],
  temas: [],
  registrosGuerrilha: [],
  config: { blocosNoDia: 3, meta: 0.75, som: true, voz: false, tema: 'leve', minutosRevisao: 45 },
});

let raiz: Root;
let div: HTMLElement;
let estado: EstadoApp;
function Espia() { estado = useEstado().estado; return null; }
const montar = () => act(async () => { raiz.render(<ProvedorEstado><Espia /></ProvedorEstado>); });

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('ciclo-estudos:v1', JSON.stringify(comSobra()));
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
  window.matchMedia = window.matchMedia ?? ((() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as unknown as typeof window.matchMedia);
  div = document.createElement('div');
  document.body.appendChild(div);
  raiz = createRoot(div);
});
afterEach(() => { act(() => raiz.unmount()); div.remove(); });

describe('gate nuvemConfirmada x fecharSobra', () => {
  it('logado e a nuvem ainda não respondeu: a sobra NÃO é fechada (nada grava dados velhos)', async () => {
    fake.nuvem = { ...fake.nuvem, situacao: 'pronto', confirmada: false };
    await montar();
    expect(estado.sessoes).toHaveLength(1);
    expect(estado.ciclo).toMatchObject({ indice: 0, minutosFeitos: 48 });
  });

  it('ainda carregando (nem pronto): também não fecha', async () => {
    fake.nuvem = { ...fake.nuvem, situacao: 'carregando', confirmada: false };
    await montar();
    expect(estado.sessoes).toHaveLength(1);
  });

  it('a nuvem respondeu: a sobra fecha uma vez e o ciclo anda', async () => {
    fake.nuvem = { ...fake.nuvem, situacao: 'pronto', confirmada: false };
    await montar();
    expect(estado.sessoes).toHaveLength(1);
    fake.nuvem = { ...fake.nuvem, situacao: 'pronto', confirmada: true };
    await montar();
    expect(estado.sessoes).toHaveLength(2);
    expect(estado.sessoes[1]).toMatchObject({ sobra: true, resultado: 'pulou', planejado: 12 });
    expect(estado.ciclo).toMatchObject({ indice: 1, minutosFeitos: 0 });
  });

  it('sem login (só neste aparelho): não há nuvem para esperar, fecha direto', async () => {
    fake.nuvem = { ...fake.nuvem, situacao: 'local', confirmada: false };
    await montar();
    expect(estado.sessoes).toHaveLength(2);
    expect(estado.ciclo.indice).toBe(1);
  });
});
