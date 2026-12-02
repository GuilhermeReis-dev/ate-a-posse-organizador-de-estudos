import { describe, expect, it } from 'vitest';
import { chaveDaFrase, diaDoMd, lerCaderno, marcarLidoNoMd, pastaDaMateria, resumoTempos, semAcento, TempoLeitura, ultimoLido } from './cadernoErros';

// Formato do caderno de erros.
const VAZIO = `# Caderno de erros — Direito Administrativo

Reler todo dia. Uma frase por erro.

Lido em:
`;

const COM_ERROS = `# Caderno de erros — Direito Administrativo

Reler todo dia. Uma frase por erro.

Lido em: 26/11, 27/11

## Princípios da Administração

- (26/11) Legalidade para o administrador? → Só pode fazer o que a lei permite (o particular pode tudo que a lei não proíbe).

- (2x) (26/11) Publicidade é absoluta? → Não, tem exceções (sigilo).

## Atos Administrativos

## Licitações

- (3x) (27/11) Prazo do pregão? → 8 dias úteis.
`;

describe('Caderno de erros: leitura do .md', () => {
  it('arquivo como está hoje (só título e "Lido em:" vazio): nada lido, nenhum assunto', () => {
    expect(lerCaderno(VAZIO)).toEqual({ lidoEm: [], assuntos: [] });
  });

  it('arquivo vazio de verdade', () => {
    expect(lerCaderno('')).toEqual({ lidoEm: [], assuntos: [] });
  });

  it('"Lido em" vira a lista de datas', () => {
    expect(lerCaderno(COM_ERROS).lidoEm).toEqual(['26/11', '27/11']);
  });

  it('agrupa por assunto, com linha em branco entre os erros, e guarda o assunto sem erros', () => {
    const c = lerCaderno(COM_ERROS);
    expect(c.assuntos.map((a) => [a.nome, a.erros.length])).toEqual([
      ['Princípios da Administração', 2],
      ['Atos Administrativos', 0],
      ['Licitações', 1],
    ]);
  });

  it('erro simples: 1 vez, data e texto', () => {
    expect(lerCaderno(COM_ERROS).assuntos[0].erros[0]).toEqual({
      vezes: 1,
      data: '26/11',
      texto: 'Legalidade para o administrador? → Só pode fazer o que a lei permite (o particular pode tudo que a lei não proíbe).',
    });
  });

  it('"(2x)" e "(3x)" no começo viram vezes', () => {
    const c = lerCaderno(COM_ERROS);
    expect(c.assuntos[0].erros[1]).toEqual({ vezes: 2, data: '26/11', texto: 'Publicidade é absoluta? → Não, tem exceções (sigilo).' });
    expect(c.assuntos[2].erros[0].vezes).toBe(3);
  });

  it('frase quebrada em 2 linhas fica junta; quebra de linha do Windows não atrapalha', () => {
    const md = 'Lido em: 26/11\r\n\r\n## Crase\r\n\r\n- (26/11) Crase antes de verbo? →\r\n  Nunca.\r\n';
    expect(lerCaderno(md)).toEqual({
      lidoEm: ['26/11'],
      assuntos: [{ nome: 'Crase', erros: [{ vezes: 1, data: '26/11', texto: 'Crase antes de verbo? → Nunca.' }] }],
    });
  });

  it('erro sem data e fora de assunto não se perde', () => {
    const c = lerCaderno('Lido em:\n\n- Sem data → ainda aparece.\n');
    expect(c.assuntos).toEqual([{ nome: 'Sem assunto', erros: [{ vezes: 1, data: '', texto: 'Sem data → ainda aparece.' }] }]);
  });
});

// Frases inventadas, formato "[tipo] onde travei → regra. Refazer #código."
const RL = `# Caderno de erros — Raciocínio Lógico

Reler todo dia. Uma frase por erro.

Lido em:

## Associação de Informações

- [não entendi] Troquei a ordem da fila: pus a bola azul antes da verde → escreva a ordem completa (azul < verde < roxa → cinza) antes de responder. Refazer #1000001.

- (29/11) [não entendi] Contei duas vezes a mesma caixa → a caixa usada (M2 = A+B) sai da lista; risque-a antes de seguir. Refazer #1000002. (li 30/11)
`;

describe('Caderno de erros: tipo, "anotei" e "li" de cada frase (29/11/2026)', () => {
  it('"[não entendi]" no começo vira o tipo e sai do texto', () => {
    const e = lerCaderno(RL).assuntos[0].erros[0];
    expect(e.tipo).toBe('não entendi');
    expect(e.texto.startsWith('Troquei a ordem da fila')).toBe(true);
    expect(e.data).toBe('');
    expect(e.lido).toBeUndefined();
  });

  it('"(29/11)" no começo é o dia em que anotou; "(li 30/11)" no fim é o último dia em que leu', () => {
    const e = lerCaderno(RL).assuntos[0].erros[1];
    expect(e.data).toBe('29/11');
    expect(e.tipo).toBe('não entendi');
    expect(e.lido).toBe('30/11');
    expect(e.texto.endsWith('Refazer #1000002.')).toBe(true);
  });

  it('a chave da frase não muda com (2x), data, tipo ou "(li ...)"', () => {
    const a = lerCaderno('## X\n- Prazo do pregão? → 8 dias úteis.\n').assuntos[0].erros[0];
    const b = lerCaderno('## X\n- (2x) (27/11) [atenção] Prazo do pregão? → 8 dias úteis. (li 01/12)\n').assuntos[0].erros[0];
    expect(chaveDaFrase(a.texto)).toBe(chaveDaFrase(b.texto));
    expect(chaveDaFrase(a.texto)).not.toBe(chaveDaFrase('Prazo do pregão? → 5 dias úteis.'));
  });
});

describe('Caderno de erros: "Li hoje" grava no .md (29/11/2026)', () => {
  const chave0 = chaveDaFrase(lerCaderno(RL).assuntos[0].erros[0].texto);
  const chave1 = chaveDaFrase(lerCaderno(RL).assuntos[0].erros[1].texto);

  it('põe "(li 02/12)" no fim da frase e não mexe em mais nada', () => {
    const novo = marcarLidoNoMd(RL, chave0, '02/12')!;
    const antes = RL.split('\n');
    const depois = novo.split('\n');
    const i = antes.findIndex((l) => l.includes('#1000001'));
    expect(depois[i]).toBe(`${antes[i]} (li 02/12)`);
    expect(depois.filter((_, j) => j !== i)).toEqual(antes.filter((_, j) => j !== i));
    expect(lerCaderno(novo).assuntos[0].erros[0].lido).toBe('02/12');
  });

  it('troca o "(li ...)" antigo pelo novo (fica só o último dia)', () => {
    const novo = marcarLidoNoMd(RL, chave1, '02/12')!;
    expect(novo).toContain('Refazer #1000002. (li 02/12)');
    expect(novo).not.toContain('(li 30/11)');
  });

  it('frase em 2 linhas: a marca vai no fim da última linha; quebra do Windows fica', () => {
    const md = '## Crase\r\n\r\n- (26/11) Crase antes de verbo? →\r\n  Nunca.\r\n\r\n- Outra → frase.\r\n';
    const chave = chaveDaFrase('Crase antes de verbo? → Nunca.');
    expect(marcarLidoNoMd(md, chave, '01/12')).toBe(
      '## Crase\r\n\r\n- (26/11) Crase antes de verbo? →\r\n  Nunca. (li 01/12)\r\n\r\n- Outra → frase.\r\n',
    );
  });

  it('não achou a frase (foi mudada no .md): null, nada é gravado', () => {
    expect(marcarLidoNoMd(RL, chaveDaFrase('frase que não existe'), '02/12')).toBeNull();
  });

  it('desmarcar com dia de antes: volta o "(li ...)" de antes', () => {
    const marcado = marcarLidoNoMd(RL, chave1, '02/12')!;
    expect(marcarLidoNoMd(marcado, chave1, '30/11')).toBe(RL);
  });

  it('desmarcar sem dia de antes (null): tira o "(li ...)"; frase sem marca fica igual', () => {
    expect(marcarLidoNoMd(RL, chave1, null)).toContain('Refazer #1000002.\n');
    expect(marcarLidoNoMd(RL, chave1, null)).not.toContain('(li ');
    expect(marcarLidoNoMd(RL, chave0, null)).toBe(RL);
  });
});

describe('Caderno de erros: último dia em que leu (.md x app)', () => {
  it('dd/mm do .md vira data com o ano de hoje; se cairia no futuro, é do ano anterior', () => {
    expect(diaDoMd('30/11', '2026-12-02')).toBe('2026-11-30');
    expect(diaDoMd('30/12', '2027-01-03')).toBe('2026-12-30');
    expect(diaDoMd('', '2026-12-02')).toBeNull();
  });

  it('o app manda quando tem a frase (inclusive desmarcada); sem nada no app, vale o .md', () => {
    const em = '2026-12-02T10:00:00.000Z';
    expect(ultimoLido('30/11', { dia: '2026-12-01', antes: null, em }, '2026-12-02')).toBe('2026-12-01');
    expect(ultimoLido('02/12', { dia: null, antes: null, em }, '2026-12-02')).toBeNull();
    expect(ultimoLido('30/11', undefined, '2026-12-02')).toBe('2026-11-30');
    expect(ultimoLido('', undefined, '2026-12-02')).toBeNull();
  });
});

describe('Caderno de erros: tempo para ler tudo (29/11/2026)', () => {
  const t = (n: number, pasta: string, segundos: number, frases: number): TempoLeitura => ({
    id: `t${n}`, pasta, dia: `2026-12-${String(n).padStart(2, '0')}`, inicio: `2026-12-${String(n).padStart(2, '0')}T10:00:00.000Z`, segundos, frases,
  });

  it('sem leitura salva: null', () => {
    expect(resumoTempos([], 'Raciocínio Lógico')).toBeNull();
    expect(resumoTempos([t(1, 'Português', 300, 5)], 'Raciocínio Lógico')).toBeNull();
  });

  it('média das últimas 7 da matéria, a última e o tempo por frase', () => {
    const tempos = [
      t(1, 'Raciocínio Lógico', 900, 5), // a 8ª mais antiga: sai da média
      t(2, 'Raciocínio Lógico', 300, 5), t(3, 'Raciocínio Lógico', 240, 5), t(4, 'Raciocínio Lógico', 360, 6),
      t(5, 'Português', 999, 9),
      t(6, 'Raciocínio Lógico', 300, 6), t(7, 'Raciocínio Lógico', 270, 6), t(8, 'Raciocínio Lógico', 330, 6), t(9, 'Raciocínio Lógico', 300, 6),
    ];
    // Últimas 7 de RL: 300, 240, 360, 300, 270, 330, 300 = 2100 → média 300 s. Por frase: 60+48+60+50+45+55+50 = 368 / 7 ≈ 52,6 → 53.
    expect(resumoTempos([...tempos].reverse(), 'Raciocínio Lógico')).toEqual({ quantas: 7, media: 300, ultima: 300, porFrase: 53 });
  });
});

describe('Caderno de erros: matéria → pasta', () => {
  const pastas = ['Direito Administrativo', 'Direito Constitucional', 'Direito Penal', 'Português', 'Raciocínio Lógico'];

  it('sem diferença de acento e maiúscula', () => {
    expect(semAcento('Raciocínio LÓGICO')).toBe('raciocinio logico');
    expect(pastaDaMateria(pastas, ['raciocinio logico'])).toBe('Raciocínio Lógico');
  });

  it('tenta os nomes na ordem: aba da Guerrilha, depois nome da matéria', () => {
    // A aba é "Língua Portuguesa", a matéria é "Português".
    expect(pastaDaMateria(pastas, ['Língua Portuguesa', 'Português'])).toBe('Português');
    // A aba é "Direito Constitucional", a matéria é "D. Constitucional".
    expect(pastaDaMateria(pastas, ['Direito Constitucional', 'D. Constitucional'])).toBe('Direito Constitucional');
  });

  it('não achou: null', () => {
    expect(pastaDaMateria(pastas, ['Matemática'])).toBeNull();
  });
});
