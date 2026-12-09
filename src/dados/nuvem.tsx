// Sincronização com o Firestore.
// Cada parte do estado vira um documento em users/{uid}/dados/{parte} = { v: valor }.
// - Mudou no app: grava só as partes que mudaram.
// - Mudou em outro aparelho: chega pelo onSnapshot; as listas são juntadas (estado.tsx) e o resto substitui a parte.
// - Ao abrir, o primeiro aviso pode vir só do que estava guardado no aparelho (dados velhos). O app já funciona com
//   eles, mas `confirmada` só liga quando a nuvem responde: as mudanças únicas esperam por isso.
// - Primeira vez (nuvem vazia): pergunta antes de enviar os dados deste aparelho.

import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, doc, onSnapshot, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';
import { apagarCadastro, auth, confirmarIdentidade, db, sair } from './firebase';

/** Partes do estado que vão para a nuvem (o cronômetro rodando fica só no aparelho). */
export const PARTES = [
  'materias', 'registros', 'lixeira', 'ciclo', 'sessoes', 'sessoesDesfeitas', 'temas', 'registrosGuerrilha',
  'registrosAula', 'aulaAtual', 'config', 'substituicao', 'restauracao', 'aberturas',
  'leiturasCaderno', 'temposCaderno',
] as const;
export type Parte = (typeof PARTES)[number];

/**
 * Partes que não são listas e levam um número de versão (`rev`) junto no documento: a vez do ciclo (com a
 * substituição, que anda junto) e os ajustes. Cada mudança feita no aparelho soma 1. Chegou de outro aparelho com
 * versão MENOR que a daqui: não entra (aquele aparelho estava com dados velhos) e a daqui é gravada de volta.
 * Documento sem versão (aparelho ainda com o app antigo): entra, como sempre foi.
 */
export const REV_DA_PARTE: Partial<Record<Parte, 'ciclo' | 'config'>> = { ciclo: 'ciclo', substituicao: 'ciclo', config: 'config' };
export type Revs = Partial<Record<Parte, number>>;

export type Situacao = 'carregando' | 'fora' | 'local' | 'importar' | 'pronto';

export interface Nuvem {
  situacao: Situacao;
  /**
   * A nuvem já respondeu nesta abertura do app. Enquanto é falso, o que está na tela é só o que estava guardado
   * no aparelho, que pode ser velho.
   */
  confirmada: boolean;
  usuario: User | null;
  /** Usar sem entrar: os dados ficam só neste aparelho. */
  usarLocal: () => void;
  /** Primeira vez: envia os dados deste aparelho para a nuvem. */
  importar: () => Promise<void>;
  /**
   * Confirma a conta no Google, apaga todas as partes da nuvem e o cadastro de login. Se a identidade não for
   * confirmada (erro de nome `ErroIdentidade`) ou os dados não forem apagados, lança e nada muda (continua conectado).
   * Se só o cadastro falhar, os dados já sumiram: sai da conta e devolve `cadastroApagado: false`, sem lançar.
   */
  apagarNuvem: () => Promise<{ cadastroApagado: boolean }>;
  erro: string | null;
}

export function useNuvem<T extends Record<Parte, unknown>>(estado: T, receber: (campos: Partial<T>, revs: Revs) => void): Nuvem {
  const [usuario, setUsuario] = useState<User | null>(null);
  // Sem Firebase configurado (auth nulo): direto no modo "só neste aparelho".
  const [situacao, setSituacao] = useState<Situacao>(auth ? 'carregando' : 'local');
  const [erro, setErro] = useState<string | null>(null);
  const [confirmada, setConfirmada] = useState(false);
  /** Último JSON visto (gravado ou recebido) de cada parte: evita gravar de volta o que acabou de chegar. */
  const ultimo = useRef<Partial<Record<Parte, string>>>({});
  /** Última versão vista (gravada ou recebida) das partes que têm versão. */
  const ultimoRev = useRef<Revs>({});
  const revDe = (parte: Parte) => {
    const chave = REV_DA_PARTE[parte];
    return chave ? (estadoRef.current as { revs?: Record<string, number> }).revs?.[chave] ?? 0 : undefined;
  };
  const documento = (parte: Parte, json: string) => {
    const rev = revDe(parte);
    ultimoRev.current[parte] = rev;
    return { v: JSON.parse(json), em: serverTimestamp(), ...(rev !== undefined ? { rev } : {}) };
  };
  /** Desliga o envio automático (durante e depois de apagar a nuvem). */
  const envioParado = useRef(false);
  const estadoRef = useRef(estado);
  estadoRef.current = estado;

  useEffect(() => !auth ? undefined : onAuthStateChanged(auth, (u) => {
    setUsuario(u);
    if (u) envioParado.current = false;
    let local = false;
    try { local = localStorage.getItem('nuvem:local') === '1'; } catch { /* sem armazenamento */ }
    setSituacao(u ? 'carregando' : local ? 'local' : 'fora');
  }), []);

  // Escuta a nuvem.
  useEffect(() => {
    if (!usuario || !db) return;
    ultimo.current = {};
    ultimoRev.current = {};
    setConfirmada(false);
    // includeMetadataChanges: sem isso, se a nuvem responder igual ao que estava guardado, o aviso não vem de novo
    // e o app nunca saberia que a nuvem respondeu.
    return onSnapshot(collection(db, 'users', usuario.uid, 'dados'), { includeMetadataChanges: true }, (snap) => {
      if (snap.empty) {
        // Vazio só no cache (primeira vez sem internet): espera a resposta do servidor.
        if (!snap.metadata.fromCache) setSituacao('importar');
        return;
      }
      const campos: Partial<T> = {};
      const revs: Revs = {};
      let mudou = false;
      snap.forEach((d) => {
        const parte = d.id as Parte;
        if (!PARTES.includes(parte)) return;
        const v = d.data().v;
        const rev = REV_DA_PARTE[parte] ? (d.data().rev as number | undefined) : undefined;
        const json = JSON.stringify(v);
        // Mesmo conteúdo com outra versão também conta: o aparelho precisa saber em que versão a nuvem está.
        if (json !== ultimo.current[parte] || rev !== ultimoRev.current[parte]) {
          ultimo.current[parte] = json;
          ultimoRev.current[parte] = rev;
          (campos as Record<string, unknown>)[parte] = v;
          if (rev !== undefined) revs[parte] = rev;
          mudou = true;
        }
      });
      if (mudou) receber(campos, revs);
      setSituacao('pronto');
      if (!snap.metadata.fromCache) setConfirmada(true);
    }, (e) => setErro(String(e.message ?? e)));
  }, [usuario]); // eslint-disable-line react-hooks/exhaustive-deps

  // Grava o que mudou.
  useEffect(() => {
    if (!usuario || !db || situacao !== 'pronto' || envioParado.current) return;
    const bd = db;
    const mudou: [Parte, string][] = [];
    for (const parte of PARTES) {
      const json = JSON.stringify(estado[parte] ?? null);
      if (json === ultimo.current[parte]) continue;
      ultimo.current[parte] = json;
      mudou.push([parte, json]);
    }
    if (!mudou.length) return;
    const local = (parte: Parte) => doc(bd, 'users', usuario.uid, 'dados', parte);
    // Tudo junto: o outro aparelho nunca vê metade de uma mudança (ex.: registro desfeito, cópia restaurada).
    const lote = writeBatch(db);
    for (const [parte, json] of mudou) lote.set(local(parte), documento(parte, json));
    lote.commit().catch(() => {
      // Uma parte grande demais recusa o lote inteiro: grava uma a uma, para as outras não ficarem presas.
      for (const [parte, json] of mudou) {
        setDoc(local(parte), documento(parte, json)).catch((e) => setErro(String(e.message ?? e)));
      }
    });
  }, [estado, usuario, situacao]);

  const importar = async () => {
    if (!usuario || !db) return;
    const lote = writeBatch(db);
    for (const parte of PARTES) {
      const json = JSON.stringify(estadoRef.current[parte] ?? null);
      ultimo.current[parte] = json;
      lote.set(doc(db, 'users', usuario.uid, 'dados', parte), documento(parte, json));
    }
    await lote.commit();
    setSituacao('pronto');
    setConfirmada(true);
  };

  const apagarNuvem = async (): Promise<{ cadastroApagado: boolean }> => {
    if (!usuario || !db) return { cadastroApagado: false };
    try {
      await confirmarIdentidade();
    } catch {
      const e = new Error('Não deu para confirmar a conta no Google.');
      e.name = 'ErroIdentidade';
      throw e;
    }
    envioParado.current = true;
    try {
      const lote = writeBatch(db);
      for (const parte of PARTES) lote.delete(doc(db, 'users', usuario.uid, 'dados', parte));
      await lote.commit();
    } catch (e) {
      envioParado.current = false;
      throw e;
    }
    // Segue parado: nada mais é enviado. Um novo login recomeça tudo.
    try {
      await apagarCadastro(); // apagar o usuário já encerra a sessão
      return { cadastroApagado: true };
    } catch {
      await sair();
      return { cadastroApagado: false };
    }
  };

  const usarLocal = () => {
    try { localStorage.setItem('nuvem:local', '1'); } catch { /* sem armazenamento */ }
    setSituacao('local');
  };

  return { situacao, confirmada, usuario, usarLocal, importar, apagarNuvem, erro };
}

/**
 * As "mudanças únicas" nos dados só rodam em cima dos dados de verdade: sem login ("só neste aparelho") ou depois
 * que a nuvem respondeu. Nunca em cima do que estava guardado no aparelho.
 */
export const nuvemConfirmada = (n: Pick<Nuvem, 'situacao' | 'confirmada'>) =>
  n.situacao === 'local' || (n.situacao === 'pronto' && n.confirmada);

/** Limite do Firestore por documento (1 MiB), menos uma folga para o envelope do documento. */
export const LIMITE_DOC = 1024 * 1024 - 2048;
/** A partir daqui o app avisa no topo. */
export const LIMITE_AVISO = 0.8;

export const NOME_PARTE: Record<Parte, string> = {
  materias: 'Matérias e aulas', registros: 'Registros de questões', lixeira: 'Registros desfeitos', ciclo: 'Ciclo',
  sessoes: 'Sessões do cronômetro', sessoesDesfeitas: 'Sessões desfeitas', temas: 'Temas da guerrilha', registrosGuerrilha: 'Registros da guerrilha',
  registrosAula: 'Registros de aula', aulaAtual: 'Aula atual', config: 'Ajustes',
  substituicao: 'Substituição de matéria', restauracao: 'Marca da cópia restaurada', aberturas: 'Sessões abertas',
  leiturasCaderno: 'Caderno de erros: dias lidos', temposCaderno: 'Caderno de erros: tempo de leitura',
};

/** Quanto cada parte ocupa do limite da nuvem (0 a 1), da maior para a menor. */
export function usoDaNuvem(estado: Record<string, unknown>): { parte: Parte; bytes: number; uso: number }[] {
  const enc = new TextEncoder();
  return PARTES.map((parte) => {
    const bytes = enc.encode(JSON.stringify(estado[parte] ?? null)).length;
    return { parte, bytes, uso: bytes / LIMITE_DOC };
  }).sort((a, b) => b.uso - a.uso);
}
