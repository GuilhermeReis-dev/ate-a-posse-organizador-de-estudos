// Caderno de erros: lê o "Caderno de erros.md" de uma matéria (na pasta escolhida pela pessoa).
// Formato: linha "Lido em: 26/11, 27/11", assuntos "## Assunto",
// erros "- (2x) (26/11) [tipo] Pergunta → resposta. (li 30/11)".
// 29/11/2026: "[tipo]" (RL), o dia em que anotou "(26/11)" e o último dia em que leu "(li 30/11)", que o botão
// "Li hoje" grava no fim da frase (marcarLidoNoMd). É a única coisa que o app escreve no .md.

export interface ErroCaderno {
  vezes: number;
  /** Dia em que anotou ("26/11"), ou '' se a frase não tem. */
  data: string;
  texto: string;
  /** "[não entendi]" no começo da frase (formato de RL). */
  tipo?: string;
  /** Último dia em que leu, gravado pelo "Li hoje": "(li 30/11)" no fim da frase. */
  lido?: string;
}
export interface AssuntoCaderno { nome: string; erros: ErroCaderno[] }

/**
 * "Li hoje" de uma frase, no app: o dia marcado (null = desmarcado e sem dia de antes), o dia de antes da marca
 * (para o clique de novo desmarcar) e quando mudou (`em`, ISO; entre aparelhos vale a mudança mais recente).
 */
export interface LeituraFrase { dia: string | null; antes: string | null; em: string }

/** Uma leitura do caderno inteiro, cronometrada ("Começar a leitura" → "Terminei"). */
export interface TempoLeitura { id: string; pasta: string; dia: string; inicio: string; segundos: number; frases: number }
export interface Caderno { lidoEm: string[]; assuntos: AssuntoCaderno[] }

const DATA = String.raw`\d{1,2}\/\d{1,2}(?:\/\d{2,4})?`;
const LIDO_NO_FIM = new RegExp(String.raw`\s*\(li:?\s*(${DATA})\)\s*$`, 'i');

/** Cada frase com a linha onde termina (para o "Li hoje" saber onde escrever). */
function frases(linhas: string[]): { lidoEm: string[]; assuntos: AssuntoCaderno[]; fim: Map<ErroCaderno, number> } {
  const lidoEm: string[] = [];
  const assuntos: AssuntoCaderno[] = [];
  const fim = new Map<ErroCaderno, number>();
  let atual: AssuntoCaderno | null = null;
  let ultimo: ErroCaderno | null = null;
  linhas.forEach((bruta, i) => {
    const linha = bruta.trim();
    if (!linha) return;
    const lido = /^lido em:(.*)$/i.exec(linha);
    if (lido) {
      lidoEm.push(...lido[1].split(',').map((d) => d.trim()).filter(Boolean));
      ultimo = null;
      return;
    }
    const titulo = /^##\s+(.+)$/.exec(linha);
    if (titulo && !linha.startsWith('###')) {
      atual = { nome: titulo[1].trim(), erros: [] };
      assuntos.push(atual);
      ultimo = null;
      return;
    }
    if (linha.startsWith('#')) { ultimo = null; return; } // título do arquivo
    const item = /^[-*]\s+(.*)$/.exec(linha);
    if (item) {
      let resto = item[1];
      let vezes = 1;
      let data = '';
      let tipo: string | undefined;
      for (;;) {
        const v = /^\((\d+)x\)\s*/i.exec(resto);
        if (v) { vezes = Number(v[1]); resto = resto.slice(v[0].length); continue; }
        const d = new RegExp(String.raw`^\((${DATA})\)\s*`).exec(resto);
        if (d && !data) { data = d[1]; resto = resto.slice(d[0].length); continue; }
        const t = /^\[([^\]]+)\]\s*/.exec(resto);
        if (t && !tipo) { tipo = t[1].trim(); resto = resto.slice(t[0].length); continue; }
        break;
      }
      if (!atual) { atual = { nome: 'Sem assunto', erros: [] }; assuntos.push(atual); }
      ultimo = { vezes, data, texto: resto.trim() };
      if (tipo) ultimo.tipo = tipo;
      atual.erros.push(ultimo);
      fim.set(ultimo, i);
      return;
    }
    // Continuação da frase (a frase pode ter 2 linhas). Texto solto sem frase antes (ex.: "Reler todo dia") é ignorado.
    if (ultimo) { ultimo.texto = `${ultimo.texto} ${linha}`; fim.set(ultimo, i); }
  });
  // "(li 30/11)" fica no fim da frase inteira (depois de juntar as linhas).
  for (const a of assuntos) {
    for (const e of a.erros) {
      const l = LIDO_NO_FIM.exec(e.texto);
      if (l) { e.lido = l[1]; e.texto = e.texto.slice(0, l.index).trim(); }
    }
  }
  return { lidoEm, assuntos, fim };
}

export function lerCaderno(md: string): Caderno {
  const { lidoEm, assuntos } = frases(md.split(/\r?\n/));
  return { lidoEm, assuntos };
}

/** Minúsculas, sem acento e sem espaço sobrando: para ligar o nome da matéria ao nome da pasta. */
export function semAcento(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Identifica a frase (para guardar o "li" no app). Sai do texto já sem (2x), data, tipo e "(li ...)":
 * errar de novo ou ler não muda a chave; mudar o texto da frase muda.
 */
export function chaveDaFrase(texto: string): string {
  let h = 0x811c9dc5; // FNV-1a, 32 bits
  for (const c of semAcento(texto)) {
    h ^= c.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/**
 * "Li hoje": devolve o .md com "(li dd/mm)" no fim da frase (troca o "(li ...)" que já houver). Só muda essa linha.
 * `ddmm` null (desmarcar sem dia de antes) tira o "(li ...)".
 * Devolve null = a frase não está mais no arquivo (foi mudada): nada a gravar.
 */
export function marcarLidoNoMd(md: string, chave: string, ddmm: string | null): string | null {
  const quebra = md.includes('\r\n') ? '\r\n' : '\n';
  const linhas = md.split(/\r?\n/);
  const { assuntos, fim } = frases(linhas);
  const alvo = assuntos.flatMap((a) => a.erros).find((e) => chaveDaFrase(e.texto) === chave);
  if (!alvo) return null;
  const i = fim.get(alvo)!;
  const sem = linhas[i].replace(LIDO_NO_FIM, '');
  linhas[i] = ddmm ? `${sem.trimEnd()} (li ${ddmm})` : sem;
  return linhas.join(quebra);
}

/** "30/11" do .md vira "2026-11-30" (ano de hoje; se cairia depois de hoje, é do ano anterior). '' = null. */
export function diaDoMd(ddmm: string, hoje: string): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/.exec(ddmm.trim());
  if (!m) return null;
  const doisDig = (n: string) => n.padStart(2, '0');
  if (m[3]) return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${doisDig(m[2])}-${doisDig(m[1])}`;
  const ano = Number(hoje.slice(0, 4));
  const dia = `${ano}-${doisDig(m[2])}-${doisDig(m[1])}`;
  return dia > hoje ? `${ano - 1}-${doisDig(m[2])}-${doisDig(m[1])}` : dia;
}

/**
 * Último dia em que leu a frase. O app manda quando já tem a frase (mesmo desmarcada: assim o desmarcar funciona
 * mesmo se o .md não pôde ser gravado); sem nada no app, vale o "(li 30/11)" do .md.
 */
export function ultimoLido(doMd: string | undefined, doApp: LeituraFrase | undefined, hoje: string): string | null {
  if (doApp) return doApp.dia;
  return doMd ? diaDoMd(doMd, hoje) : null;
}

/** "AAAA-MM-DD" → "dd/mm", como fica no .md. */
export const ddmm = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

/**
 * Tempo para ler o caderno inteiro, da matéria: média das últimas 7 leituras, a última e o tempo por frase
 * (média de segundos/frases, para comparar quando o caderno cresce). Segundos inteiros. null = nenhuma leitura.
 */
export function resumoTempos(
  tempos: TempoLeitura[], pasta: string,
): { quantas: number; media: number; ultima: number; porFrase: number } | null {
  const daPasta = tempos.filter((t) => t.pasta === pasta).sort((a, b) => (a.inicio < b.inicio ? -1 : 1)).slice(-7);
  if (!daPasta.length) return null;
  const media = Math.round(daPasta.reduce((s, t) => s + t.segundos, 0) / daPasta.length);
  const porFrase = Math.round(daPasta.reduce((s, t) => s + t.segundos / Math.max(1, t.frases), 0) / daPasta.length);
  return { quantas: daPasta.length, media, ultima: daPasta[daPasta.length - 1].segundos, porFrase };
}

/** A pasta da matéria: o primeiro nome (aba da Guerrilha, depois nome da matéria) que bate com uma pasta. */
export function pastaDaMateria(pastas: string[], nomes: string[]): string | null {
  for (const n of nomes) {
    const achou = pastas.find((p) => semAcento(p) === semAcento(n));
    if (achou) return achou;
  }
  return null;
}
