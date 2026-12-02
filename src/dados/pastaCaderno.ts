// Pasta do caderno de erros no PC: o Chrome deixa o app ler uma pasta escolhida pela pessoa
// (File System Access API). O "handle" da pasta fica no IndexedDB deste aparelho, para não
// escolher de novo. Não vai para a nuvem. A leitura do texto está em motor/cadernoErros.ts.
// 29/11/2026: o "Li hoje" grava o arquivo (`gravarArquivoCaderno`), com o texto de `marcarLidoNoMd`: só a marca
// "(li dd/mm)" no fim da frase. O Chrome pede, uma vez, para deixar o app editar a pasta (`pedirEdicao`).

type Permissao = 'granted' | 'denied' | 'prompt';
type Modo = 'read' | 'readwrite';
interface Pasta {
  kind: 'directory';
  name: string;
  values(): AsyncIterable<{ kind: 'file' | 'directory'; name: string }>;
  getDirectoryHandle(nome: string): Promise<Pasta>;
  getFileHandle(nome: string): Promise<{
    getFile(): Promise<File>;
    createWritable(): Promise<{ write(texto: string): Promise<void>; close(): Promise<void> }>;
  }>;
  queryPermission(o: { mode: Modo }): Promise<Permissao>;
  requestPermission(o: { mode: Modo }): Promise<Permissao>;
}
type JanelaComPasta = Window & { showDirectoryPicker?: (o?: { mode?: 'read'; id?: string }) => Promise<Pasta> };

export const ARQUIVO_CADERNO = 'Caderno de erros.md';
const BANCO = 'ciclo-caderno-erros';
const LOJA = 'pasta';
const CHAVE = 'cadernos';

export function navegadorLePasta(): boolean {
  return typeof window !== 'undefined' && typeof (window as JanelaComPasta).showDirectoryPicker === 'function';
}

function abrirBanco(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const r = indexedDB.open(BANCO, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(LOJA);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}

async function naLoja<T>(modo: IDBTransactionMode, fazer: (l: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await abrirBanco();
  return new Promise((ok, erro) => {
    const r = fazer(db.transaction(LOJA, modo).objectStore(LOJA));
    r.onsuccess = () => { ok(r.result as T); db.close(); };
    r.onerror = () => { erro(r.error); db.close(); };
  });
}

export async function pastaGuardada(): Promise<Pasta | null> {
  try { return (await naLoja<Pasta | undefined>('readonly', (l) => l.get(CHAVE))) ?? null; } catch { return null; }
}

/** Abre a janela do Chrome para escolher a pasta e guarda a escolha. */
export async function escolherPasta(): Promise<Pasta> {
  const p = await (window as JanelaComPasta).showDirectoryPicker!({ mode: 'read', id: 'cadernos-de-erros' });
  await naLoja('readwrite', (l) => l.put(p, CHAVE));
  return p;
}

export async function esquecerPasta(): Promise<void> {
  await naLoja('readwrite', (l) => l.delete(CHAVE));
}

/** 'granted' = já pode ler; 'prompt' = precisa de um clique ("Permitir ler a pasta"). */
export function permissao(p: Pasta): Promise<Permissao> { return p.queryPermission({ mode: 'read' }); }
export function pedirPermissao(p: Pasta): Promise<Permissao> { return p.requestPermission({ mode: 'read' }); }

/** Para o "Li hoje": pede (com o clique da pessoa) para editar a pasta. Já permitido: não pergunta de novo. */
export async function pedirEdicao(p: Pasta): Promise<boolean> {
  if ((await p.queryPermission({ mode: 'readwrite' })) === 'granted') return true;
  return (await p.requestPermission({ mode: 'readwrite' })) === 'granted';
}

export async function subpastas(p: Pasta): Promise<string[]> {
  const nomes: string[] = [];
  for await (const e of p.values()) if (e.kind === 'directory') nomes.push(e.name);
  return nomes.sort();
}

/** Lê de novo, do disco, o "Caderno de erros.md" da subpasta (sempre o mais novo). null = não tem o arquivo. */
export async function lerArquivoCaderno(p: Pasta, subpasta: string): Promise<string | null> {
  try {
    const arq = await (await p.getDirectoryHandle(subpasta)).getFileHandle(ARQUIVO_CADERNO);
    return await (await arq.getFile()).text();
  } catch {
    return null;
  }
}

/** Grava o "Caderno de erros.md" da subpasta (só usado pelo "Li hoje", com o texto lido de novo um instante antes). */
export async function gravarArquivoCaderno(p: Pasta, subpasta: string, texto: string): Promise<void> {
  const arq = await (await p.getDirectoryHandle(subpasta)).getFileHandle(ARQUIVO_CADERNO);
  const w = await arq.createWritable();
  await w.write(texto);
  await w.close();
}

export type { Pasta };
