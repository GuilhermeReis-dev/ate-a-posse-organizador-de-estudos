// Música do fim do bloco: a música escolhida pela pessoa, guardada só neste aparelho (IndexedDB).
// O app não traz nenhuma música; ele escolhe o arquivo.

const BANCO = 'ciclo-musica';
const LOJA = 'arquivos';

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const r = indexedDB.open(BANCO, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(LOJA);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}

async function operar<T>(modo: IDBTransactionMode, f: (l: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await abrir();
  return new Promise((ok, erro) => {
    const r = f(db.transaction(LOJA, modo).objectStore(LOJA));
    r.onsuccess = () => ok(r.result as T);
    r.onerror = () => erro(r.error);
  });
}

export async function salvarMusica(arquivo: File) {
  await operar('readwrite', (l) => l.put({ nome: arquivo.name, blob: arquivo }, 'fim'));
}

export async function lerMusica(): Promise<{ nome: string; blob: Blob } | null> {
  try {
    return (await operar<{ nome: string; blob: Blob } | undefined>('readonly', (l) => l.get('fim'))) ?? null;
  } catch {
    return null;
  }
}

export async function apagarMusica() {
  await operar('readwrite', (l) => l.delete('fim'));
}
