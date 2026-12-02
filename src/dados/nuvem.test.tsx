// @vitest-environment jsdom
// Dois aparelhos de mentira ligados a uma nuvem de mentira, usando o useNuvem e as ações de verdade.
// Nada aqui toca o Firebase nem os dados dele.

import { act, useReducer } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const nuvem = vi.hoisted(() => {
  type Parte = Map<string, unknown>;
  interface Aparelho {
    nome: string;
    online: boolean;
    cache: Parte;
    pendentes: Parte[];
    ouvinte?: (snap: unknown) => void;
    ultimaVisao?: string;
  }
  /** Como o Firestore: ao ler de volta, as chaves vêm em ordem. */
  const copiar = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(copiar);
    if (v && typeof v === 'object') {
      return Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, copiar(x)]));
    }
    return v;
  };
  const estado = {
    servidor: new Map<string, unknown>() as Parte,
    aparelhos: new Map<string, Aparelho>(),
    atual: '',
    gravacoes: 0,
  };
  const aparelho = (nome: string) => {
    let a = estado.aparelhos.get(nome);
    if (!a) {
      a = { nome, online: true, cache: new Map(estado.servidor), pendentes: [] };
      estado.aparelhos.set(nome, a);
    }
    return a;
  };
  const visao = (a: Aparelho) => {
    const v = new Map(a.cache);
    a.pendentes.forEach((lote) => lote.forEach((x, k) => v.set(k, x)));
    return v;
  };
  const gravar = (lote: Parte) => {
    estado.gravacoes++;
    aparelho(estado.atual).pendentes.push(lote);
  };
  return { estado, aparelho, visao, gravar, copiar };
});

vi.mock('./firebase', () => ({ auth: {}, db: {} }));
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_: unknown, cb: (u: unknown) => void) => { cb({ uid: 'teste' }); return () => {}; },
}));
vi.mock('firebase/firestore', () => ({
  collection: () => ({}),
  doc: (...p: string[]) => ({ parte: p[p.length - 1] }),
  serverTimestamp: () => 'agora',
  setDoc: (ref: { parte: string }, d: { v: unknown; rev?: number }) => {
    const lote = new Map<string, unknown>([[ref.parte, nuvem.copiar(d.v)]]);
    if (d.rev !== undefined) lote.set(`${ref.parte}#rev`, d.rev);
    nuvem.gravar(lote);
    return Promise.resolve();
  },
  writeBatch: () => {
    const lote = new Map<string, unknown>();
    return {
      set: (ref: { parte: string }, d: { v: unknown; rev?: number }) => {
        lote.set(ref.parte, nuvem.copiar(d.v));
        if (d.rev !== undefined) lote.set(`${ref.parte}#rev`, d.rev);
      },
      commit: () => { nuvem.gravar(lote); return Promise.resolve(); },
    };
  },
  onSnapshot: (_c: unknown, _o: unknown, ok: (s: unknown) => void) => {
    const a = nuvem.aparelho(nuvem.estado.atual);
    a.ouvinte = ok;
    a.ultimaVisao = undefined;
    return () => { a.ouvinte = undefined; };
  },
}));

import { EstadoApp, reduzirTudo } from './estado';
import { carregarDadosDeTeste } from '../testes/dadosDeTeste';
import { PARTES, useNuvem } from './nuvem';

type Acao = Parameters<typeof reduzirTudo>[1];

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const seed = carregarDadosDeTeste();
const base = (): EstadoApp => JSON.parse(JSON.stringify({
  versao: 1, materias: seed.materias, registros: seed.registros, ciclo: seed.ciclo, sessoes: [], temas: seed.temas,
  registrosGuerrilha: seed.registrosGuerrilha, aulaAtual: { portugues: 8 },
  config: { blocosNoDia: 3, meta: 0.75, som: true, voz: true, tema: 'leve', minutosRevisao: 45 },
}));

interface Tela { nome: string; estado: EstadoApp; agir: (a: Acao) => void; raiz: Root }

function App({ inicial, tela }: { inicial: EstadoApp; tela: Tela }) {
  const [estado, agir] = useReducer(reduzirTudo, inicial);
  useNuvem(estado as EstadoApp & Record<string, unknown>, (campos, revs) => agir({ tipo: 'daNuvem', campos, revs } as Acao));
  tela.estado = estado;
  tela.agir = agir;
  return null;
}

/** Entrega gravações e avisos até ninguém mais ter o que fazer. Se ficarem gravando para sempre, o teste quebra. */
function rodar() {
  const { estado } = nuvem;
  for (let volta = 0; volta < 100; volta++) {
    let algo = false;
    for (const a of estado.aparelhos.values()) {
      if (!a.online) continue;
      while (a.pendentes.length) {
        a.pendentes.shift()!.forEach((v, k) => estado.servidor.set(k, v));
        algo = true;
      }
    }
    for (const a of estado.aparelhos.values()) {
      if (a.online) a.cache = new Map(estado.servidor);
      if (!a.ouvinte) continue;
      const v = nuvem.visao(a);
      const texto = JSON.stringify([...v.entries()].sort(([x], [y]) => x.localeCompare(y)));
      if (texto === a.ultimaVisao) continue;
      a.ultimaVisao = texto;
      algo = true;
      const ouvinte = a.ouvinte;
      act(() => {
        estado.atual = a.nome;
        ouvinte({
          empty: v.size === 0,
          metadata: { fromCache: !a.online },
          forEach: (fn: (d: { id: string; data: () => { v: unknown; rev?: number } }) => void) => v.forEach((x, id) => {
            if (!id.endsWith('#rev')) fn({ id, data: () => ({ v: nuvem.copiar(x), rev: v.get(`${id}#rev`) as number | undefined }) });
          }),
        });
      });
    }
    if (!algo) return;
  }
  throw new Error('os aparelhos não param de gravar um em cima do outro');
}

function abrir(nome: string, inicial: EstadoApp): Tela {
  const tela = { nome } as Tela;
  nuvem.aparelho(nome);
  act(() => {
    nuvem.estado.atual = nome;
    tela.raiz = createRoot(document.createElement('div'));
    tela.raiz.render(<App inicial={inicial} tela={tela} />);
  });
  rodar();
  return tela;
}
function fechar(tela: Tela) {
  act(() => { nuvem.estado.atual = tela.nome; tela.raiz.unmount(); });
  nuvem.estado.aparelhos.delete(tela.nome);
}
const fazer = (tela: Tela, a: unknown) => {
  act(() => { nuvem.estado.atual = tela.nome; tela.agir(a as Acao); });
  rodar();
};
const internet = (tela: Tela, ligada: boolean) => {
  nuvem.aparelho(tela.nome).online = ligada;
  rodar();
};
const nuvemEstado = (parte: string) => (nuvem.estado.servidor.get(parte) ?? []) as { id: string }[];
const ids = (l: { id: string }[] | null | undefined) => (l ?? []).map((x) => x.id).sort();
const questoes = (feitas: number) => ({ tipo: 'registrarQuestoes', materiaId: 'portugues', aulaId: '07', grupo: 'A', feitas, acertos: 1 });
const ultimo = (t: Tela) => t.estado.registros[t.estado.registros.length - 1];

function igualEmTudo(...telas: Tela[]) {
  for (const parte of ['registros', 'lixeira', 'sessoes', 'registrosGuerrilha', 'registrosAula'] as const) {
    for (const t of telas) expect(ids(t.estado[parte] as { id: string }[]), `${t.nome} ${parte}`).toEqual(ids(nuvemEstado(parte)));
  }
}

beforeEach(() => {
  nuvem.estado.servidor = new Map();
  nuvem.estado.aparelhos = new Map();
  const e = base() as unknown as Record<string, unknown>;
  PARTES.forEach((p) => nuvem.estado.servidor.set(p, nuvem.copiar(e[p] ?? null)));
});

describe('dois aparelhos', () => {
  it('um sem internet, o outro ligado: os registros dos dois ficam', () => {
    const a = abrir('PC', base());
    const b = abrir('celular', base());
    internet(a, false);
    fazer(a, questoes(11));
    const doPC = ultimo(a).id;
    fazer(b, questoes(22));
    const doCelular = ultimo(b).id;
    internet(a, true);
    expect(ids(nuvemEstado('registros'))).toEqual(expect.arrayContaining([doPC, doCelular]));
    igualEmTudo(a, b);
  });

  it('o mesmo vale para sessão, registro de aula e guerrilha', () => {
    const a = abrir('PC', base());
    const b = abrir('celular', base());
    const tema = seed.temas[0].id;
    const aula = { materiaId: 'portugues', minutos: 10, feitas: 0, acertos: 0, grupo: 'A' };
    internet(a, false);
    fazer(a, { tipo: 'registrarAula', r: aula });
    fazer(a, { tipo: 'registrarGuerrilha', temaId: tema, feitas: 3, acertos: 2 });
    fazer(a, { tipo: 'pularMateria' });
    fazer(b, { tipo: 'registrarAula', r: aula });
    fazer(b, { tipo: 'registrarGuerrilha', temaId: tema, feitas: 5, acertos: 2 });
    fazer(b, { tipo: 'pularMateria' });
    internet(a, true);
    expect(nuvemEstado('registrosAula')).toHaveLength(2);
    expect(nuvemEstado('sessoes')).toHaveLength(2);
    expect(nuvemEstado('registrosGuerrilha')).toHaveLength(seed.registrosGuerrilha.length + 2);
    igualEmTudo(a, b);
  });

  it('registro feito e aparelho fechado antes de enviar: ao abrir de novo, continua e sobe', () => {
    const a = abrir('PC', base());
    internet(a, false);
    fazer(a, questoes(11));
    const guardado = JSON.parse(JSON.stringify(a.estado)) as EstadoApp;
    const id = ultimo(a).id;
    fechar(a);
    const b = abrir('celular', base());
    fazer(b, questoes(22));
    const c = abrir('PC de novo', guardado);
    expect(ids(c.estado.registros)).toContain(id);
    expect(ids(nuvemEstado('registros'))).toContain(id);
    igualEmTudo(b, c);
  });

  it('desfeito em um aparelho não volta pelo outro, nem com o outro sem internet', () => {
    const a = abrir('PC', base());
    const b = abrir('celular', base());
    fazer(a, questoes(11));
    const id = ultimo(a).id;
    internet(a, false);
    fazer(a, questoes(33));
    const novo = ultimo(a).id;
    fazer(b, { tipo: 'apagarRegistro', id });
    internet(a, true);
    for (const t of [a, b]) {
      expect(ids(t.estado.registros)).not.toContain(id);
      expect(ids(t.estado.registros)).toContain(novo);
      expect(ids(t.estado.lixeira)).toContain(id);
    }
    igualEmTudo(a, b);
  });

  it('o mesmo registro nos dois: não repete e vale o que chegou', () => {
    const a = abrir('PC', base());
    const b = abrir('celular', base());
    fazer(a, questoes(11));
    const id = ultimo(a).id;
    fazer(b, { tipo: 'anotar', alvo: 'questoes', id, obs: 'do celular' });
    expect(a.estado.registros.filter((r) => r.id === id)).toHaveLength(1);
    expect(a.estado.registros.find((r) => r.id === id)?.obs).toBe('do celular');
  });

  it('uso normal, os dois ligados: uma gravação por registro, sem ficar regravando', () => {
    const a = abrir('PC', base());
    const b = abrir('celular', base());
    nuvem.estado.gravacoes = 0;
    fazer(a, { tipo: 'registrarGuerrilha', temaId: seed.temas[0].id, feitas: 3, acertos: 2 });
    expect(nuvem.estado.gravacoes).toBe(1);
    expect(ids(b.estado.registrosGuerrilha)).toEqual(ids(a.estado.registrosGuerrilha));
  });
});

// Caso. Em 08/11 ele abriu a Aula 12 de Constitucional (13ª sessão, lendo). Um aparelho que não
// abria o app desde antes disso gravou as matérias velhas por cima, e o Hoje voltou a mostrar "Começar leitura".
describe('aparelho com dados velhos não faz a matéria voltar', () => {
  const constitucional = (e: { materias: EstadoApp['materias'] }) => e.materias.find((m) => m.id === 'constitucional')!;
  const naNuvem = () => constitucional({ materias: nuvem.estado.servidor.get('materias') as EstadoApp['materias'] });
  /** Dados guardados antes (uma aula com outro %). */
  const antigo = (): EstadoApp => {
    const e = base();
    e.materias = e.materias.map((m) => (m.id !== 'penal' ? m : { ...m, aulas: m.aulas.map((a) => (a.id === '07' ? { ...a, incidencia: 33.33 } : a)) }));
    return e;
  };
  /** O celular guardou os dados de agora e ficou fechado: o que ele tem é o que estava no aparelho. */
  const celularFechado = () => {
    nuvem.estado.servidor.set('materias', nuvem.copiar(antigo().materias));
    nuvem.aparelho('celular').online = false;
  };

  it('sem internet, com dados velhos, mexe em outra matéria: Constitucional não volta e a mudança dele fica', () => {
    celularFechado();
    const pc = abrir('PC', antigo());
    fazer(pc, { tipo: 'abrirProximaSessao', materiaId: 'constitucional' });
    const sessao = constitucional(pc.estado).sessaoAtual;

    const celular = abrir('celular', antigo());
    fazer(celular, { tipo: 'pareiEm', materiaId: 'portugues', parei: { aulaId: '07', pagina: '40', data: '2026-11-12' } });
    expect(constitucional(celular.estado).sessaoAtual).toBe(sessao - 1);
    internet(celular, true);

    for (const t of [pc, celular]) {
      expect(constitucional(t.estado).sessaoAtual, t.nome).toBe(sessao);
      expect(constitucional(t.estado).ondeParei, t.nome).toMatchObject({ aulaId: '12', fase: 'leitura' });
      expect(t.estado.materias.find((m) => m.id === 'portugues')?.pareiEm, t.nome).toMatchObject({ pagina: '40' });
    }
    expect(naNuvem().sessaoAtual).toBe(sessao);
  });

  it('sem internet o app continua funcionando com o que está guardado', () => {
    celularFechado();
    const celular = abrir('celular', antigo());
    fazer(celular, questoes(11));
    expect(ids(celular.estado.registros)).toContain(ultimo(celular).id);
    internet(celular, true);
    expect(ids(nuvemEstado('registros'))).toContain(ultimo(celular).id);
  });
});

describe('vez do ciclo e ajustes: aparelho com dados velhos não passa por cima', () => {
  const pular = { tipo: 'pularMateria' };
  /** O celular fica fechado, com o que tinha guardado. */
  const celularFechado = () => { nuvem.aparelho('celular').online = false; };

  it('o PC andou 3 vezes no ciclo; o celular, com dados velhos e sem internet, andou 1: vale a vez do PC', () => {
    celularFechado();
    const pc = abrir('PC', base());
    for (let i = 0; i < 3; i++) fazer(pc, pular);
    const vez = pc.estado.ciclo.indice;
    const celular = abrir('celular', base());
    fazer(celular, pular);
    internet(celular, true);
    for (const t of [pc, celular]) expect(t.estado.ciclo.indice, t.nome).toBe(vez);
    expect((nuvem.estado.servidor.get('ciclo') as { indice: number }).indice).toBe(vez);
    // O que cada um registrou continua: as 4 sessões (puladas) estão nos dois e na nuvem.
    expect(nuvemEstado('sessoes')).toHaveLength(4);
    igualEmTudo(pc, celular);
  });

  it('quem andou mais vale, mesmo sendo o que estava sem internet', () => {
    celularFechado();
    const pc = abrir('PC', base());
    fazer(pc, pular);
    const celular = abrir('celular', base());
    for (let i = 0; i < 3; i++) fazer(celular, pular);
    const vez = celular.estado.ciclo.indice;
    internet(celular, true);
    for (const t of [pc, celular]) expect(t.estado.ciclo.indice, t.nome).toBe(vez);
  });

  it('ajustes: o PC mudou duas coisas, o celular velho mudou uma: ficam os do PC', () => {
    celularFechado();
    const pc = abrir('PC', base());
    fazer(pc, { tipo: 'config', campos: { blocosNoDia: 5 } });
    fazer(pc, { tipo: 'config', campos: { fonte: 'g' } });
    const celular = abrir('celular', base());
    fazer(celular, { tipo: 'config', campos: { som: false } });
    internet(celular, true);
    for (const t of [pc, celular]) {
      expect(t.estado.config.blocosNoDia, t.nome).toBe(5);
      expect(t.estado.config.fonte, t.nome).toBe('g');
      expect(t.estado.config.som, t.nome).toBe(true);
    }
    expect((nuvem.estado.servidor.get('config') as { blocosNoDia: number }).blocosNoDia).toBe(5);
  });

  it('aparelho ainda com o app antigo (grava sem versão): a vez dele entra, como sempre foi', () => {
    const pc = abrir('PC', base());
    for (let i = 0; i < 3; i++) fazer(pc, pular);
    const antigo = { ...(nuvem.copiar(base().ciclo) as object), indice: 5 };
    nuvem.estado.servidor.set('ciclo', antigo);
    nuvem.estado.servidor.delete('ciclo#rev');
    rodar();
    expect(pc.estado.ciclo.indice).toBe(5);
  });

  it('cópia restaurada num aparelho com versão menor entra nos outros mesmo assim', () => {
    const pc = abrir('PC', base());
    const celular = abrir('celular', base());
    internet(celular, false);
    for (let i = 0; i < 3; i++) fazer(pc, pular);
    fazer(celular, { tipo: 'restaurarCopia', campos: JSON.parse(JSON.stringify(base())) });
    internet(celular, true);
    for (const t of [pc, celular]) expect(t.estado.ciclo.indice, t.nome).toBe(base().ciclo.indice);
  });

  it('uso normal, os dois ligados: a vez anda nos dois e ninguém fica regravando', () => {
    const pc = abrir('PC', base());
    const celular = abrir('celular', base());
    fazer(pc, pular);
    fazer(celular, pular);
    nuvem.estado.gravacoes = 0;
    fazer(pc, pular);
    expect(nuvem.estado.gravacoes).toBe(1);
    expect(celular.estado.ciclo).toEqual(pc.estado.ciclo);
    expect(celular.estado.revs).toEqual(pc.estado.revs);
  });
});

describe('lista de sessões abertas em dois aparelhos', () => {
  it('cada um abre uma sessão sem internet: as duas ficam anotadas nos dois', () => {
    const pc = abrir('PC', base());
    const celular = abrir('celular', base());
    internet(celular, false);
    fazer(pc, { tipo: 'abrirProximaSessao', materiaId: 'constitucional' });
    fazer(celular, { tipo: 'abrirProximaSessao', materiaId: 'portugues' });
    internet(celular, true);
    const materias = (t: Tela) => (t.estado.aberturas ?? []).map((a) => a.materiaId).sort();
    for (const t of [pc, celular]) expect(materias(t), t.nome).toEqual(['constitucional', 'portugues']);
    // E nenhuma das duas matérias voltou: cada uma fica na sessão mais adiante.
    for (const t of [pc, celular]) {
      expect(t.estado.materias.find((m) => m.id === 'constitucional')!.sessaoAtual, t.nome).toBe(pc.estado.materias.find((m) => m.id === 'constitucional')!.sessaoAtual);
      expect(t.estado.materias.find((m) => m.id === 'portugues')!.sessaoAtual, t.nome).toBe(base().materias.find((m) => m.id === 'portugues')!.sessaoAtual + 1);
    }
  });
});

describe('restaurar uma cópia de segurança', () => {
  const copia = () => JSON.parse(JSON.stringify(base())) as EstadoApp;

  it('o que veio depois da cópia sai dos dois aparelhos e não volta', () => {
    const a = abrir('PC', base());
    const b = abrir('celular', base());
    fazer(a, questoes(11));
    const depoisDaCopia = ultimo(a).id;
    fazer(a, { tipo: 'restaurarCopia', campos: copia() });
    for (const t of [a, b]) expect(ids(t.estado.registros)).not.toContain(depoisDaCopia);
    expect(ids(nuvemEstado('registros'))).not.toContain(depoisDaCopia);
    igualEmTudo(a, b);
  });

  it('aparelho fechado, com os dados antigos guardados: ao abrir, fica com a cópia', () => {
    const a = abrir('PC', base());
    fazer(a, questoes(11));
    const depoisDaCopia = ultimo(a).id;
    const b = abrir('celular', base());
    const guardadoNoCelular = JSON.parse(JSON.stringify(b.estado)) as EstadoApp;
    fechar(b);
    fazer(a, { tipo: 'restaurarCopia', campos: copia() });
    const c = abrir('celular de novo', guardadoNoCelular);
    expect(ids(c.estado.registros)).not.toContain(depoisDaCopia);
    expect(ids(nuvemEstado('registros'))).not.toContain(depoisDaCopia);
    igualEmTudo(a, c);
  });

  it('registro desfeito depois da cópia volta a valer, nos dois', () => {
    const a = abrir('PC', base());
    const b = abrir('celular', base());
    fazer(a, questoes(11));
    const antes = JSON.parse(JSON.stringify(a.estado)) as EstadoApp;
    const id = ultimo(a).id;
    fazer(b, { tipo: 'apagarRegistro', id });
    fazer(a, { tipo: 'restaurarCopia', campos: antes });
    for (const t of [a, b]) {
      expect(ids(t.estado.registros)).toContain(id);
      expect(ids(t.estado.lixeira)).not.toContain(id);
    }
  });

  it('depois de restaurar, a junção continua valendo para os registros novos', () => {
    const a = abrir('PC', base());
    const b = abrir('celular', base());
    fazer(a, { tipo: 'restaurarCopia', campos: copia() });
    internet(a, false);
    fazer(a, questoes(11));
    const doPC = ultimo(a).id;
    fazer(b, questoes(22));
    const doCelular = ultimo(b).id;
    internet(a, true);
    expect(ids(nuvemEstado('registros'))).toEqual(expect.arrayContaining([doPC, doCelular]));
    igualEmTudo(a, b);
  });
});
