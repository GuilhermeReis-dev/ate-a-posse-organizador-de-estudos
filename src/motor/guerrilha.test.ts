import { describe, expect, it } from 'vitest';
import { carregarDadosDeTeste } from '../testes/dadosDeTeste';
import { assuntoDaVez, ordemDeAtaque, RegistroGuerrilha, resumir, TemaGuerrilha, temasAtivos, voltaGuerrilha } from './guerrilha';

const { temas, registrosGuerrilha } = carregarDadosDeTeste();
const rl = temas.filter((t) => t.aba === 'Raciocínio Lógico');

describe('Tática de Guerrilha', () => {
  it('soma igual ao quadro de cima dos dados de teste (RL: 41 feitas, 30 acertos)', () => {
    const r = resumir(rl, registrosGuerrilha);
    expect(r.reduce((s, x) => s + x.feitas, 0)).toBe(41);
    expect(r.reduce((s, x) => s + x.acertos, 0)).toBe(30);
    const arg = r.find((x) => x.tema.nome === 'Assunto 1 de Raciocínio Lógico')!;
    expect(arg.desempenho).toBeCloseTo(8 / 12);
  });

  it('ordem de ataque: abaixo da meta por incidência; depois os que já bateram a meta', () => {
    const nomes = ordemDeAtaque(rl, registrosGuerrilha).map((x) => x.tema.nome);
    expect(nomes.slice(0, 4)).toEqual([
      'Assunto 1 de Raciocínio Lógico', // 25,9% e 8/12
      'Assunto 3 de Raciocínio Lógico', // 16,9% e 9/14
      'Assunto 4 de Raciocínio Lógico', // 6,1%, nunca feito
      'Assunto 6 de Raciocínio Lógico', // 6,1%, nunca feito
    ]);
    expect(nomes.slice(-2)).toEqual(['Assunto 2 de Raciocínio Lógico', 'Assunto 5 de Raciocínio Lógico']);
  });

  it('temas "fora do edital" vão para o fim', () => {
    const mat = temas.filter((t) => t.aba === 'Matemática');
    const ordem = ordemDeAtaque(mat, []);
    expect(ordem[0].tema.nome).toBe('Assunto 1 de Matemática'); // 29%, o maior do edital
    expect(ordem.slice(-5).every((x) => x.tema.foraDoEdital)).toBe(true);
  });

  it('os 11 grupos de dados de teste vieram', () => {
    expect(new Set(temas.map((t) => t.aba)).size).toBe(11);
  });
});

describe('Volta da guerrilha (passar por todos os assuntos que importam, do maior % para o menor)', () => {
  it('RL: já fez 4 assuntos (1, 2, 3 e 5) -> próximo é o Assunto 4', () => {
    const v = voltaGuerrilha(rl, registrosGuerrilha);
    expect(v.numero).toBe(1);
    expect(v.temas.map((t) => t.incidencia)).toEqual([25.9, 24.4, 16.9, 16.2, 6.1, 6.1]);
    expect(v.feitos.size).toBe(4);
    expect(v.proximo?.nome).toBe('Assunto 4 de Raciocínio Lógico');
    expect(v.fora.every((t) => (t.incidencia ?? 0) < 5)).toBe(true);
  });

  it('feitos todos da volta, começa a volta 2 pelo maior %', () => {
    const extra = ['Raciocínio Lógico#3', 'Raciocínio Lógico#5'].map((temaId, i) => ({ id: `x${i}`, temaId, data: '2026-10-25', feitas: 5, acertos: 4 }));
    const v = voltaGuerrilha(rl, [...registrosGuerrilha, ...extra]);
    expect(v.numero).toBe(2);
    expect(v.feitos.size).toBe(0);
    expect(v.proximo?.nome).toBe('Assunto 1 de Raciocínio Lógico');
  });

  // Assunto "fora do edital" que a prova cobra muito entra na volta com prioridade normal:
  // depois de todos os do edital, antes dos pequenos (que já ficam fora da volta). Mesmo limite (5% da base da matéria).
  it('TI: o 1º assunto fora do edital (51 de 265) entra na volta logo depois dos assuntos do edital', () => {
    const ti = temasAtivos(temas).filter((t) => t.aba === 'Tecnologia da Informação');
    const v = voltaGuerrilha(ti, []);
    const doEdital = v.temas.filter((t) => !t.foraDoEdital);
    const apostas = v.temas.filter((t) => t.foraDoEdital);
    expect(v.temas.slice(0, doEdital.length)).toEqual(doEdital); // edital primeiro
    expect(doEdital[0].nome).toBe('Assunto 1 de Tecnologia da Informação'); // 25,4%, o maior do edital
    expect(apostas[0].nome).toBe('Assunto 26 de Tecnologia da Informação'); // a primeira aposta (51 questões)
    expect(apostas.map((t) => t.baseQuestoes)).toEqual([51, 25, 15]); // 5% de 265 = 13,25
    expect(v.temas.some((t) => t.nome === 'Assunto 29 de Tecnologia da Informação')).toBe(false); // 12 de 265: pequena, fica fora
    expect(v.fora.some((t) => t.foraDoEdital)).toBe(false); // "fora da volta" continua só com os pequenos do edital
  });

  it('Administrativo: as apostas entram no fim da volta; Raciocínio (sem apostas) não muda', () => {
    const adm = voltaGuerrilha(temasAtivos(temas).filter((t) => t.aba === 'Direito Administrativo'), []);
    const apostas = adm.temas.filter((t) => t.foraDoEdital).map((t) => t.nome);
    expect(apostas[0]).toBe('Assunto 12 de Direito Administrativo'); // 59 questões
    expect(apostas[1]).toBe('Assunto 13 de Direito Administrativo'); // 37 questões
    expect(adm.temas.findIndex((t) => t.foraDoEdital)).toBe(adm.temas.filter((t) => !t.foraDoEdital).length);
    expect(voltaGuerrilha(rl, registrosGuerrilha).temas.map((t) => t.incidencia)).toEqual([25.9, 24.4, 16.9, 16.2, 6.1, 6.1]);
  });

  it('aposta tirada à mão sai da volta', () => {
    const ti = temasAtivos(temas).filter((t) => t.aba === 'Tecnologia da Informação');
    const aposta = ti.find((t) => t.nome === 'Assunto 26 de Tecnologia da Informação')!;
    expect(voltaGuerrilha(ti, [], { excluir: [aposta.id] }).temas.some((t) => t.id === aposta.id)).toBe(false);
  });

  it('incluir e tirar à mão mudam quem está na volta', () => {
    const v = voltaGuerrilha(rl, registrosGuerrilha, { incluir: ['Raciocínio Lógico#9'], excluir: ['Raciocínio Lógico#3'] });
    expect(v.temas.some((t) => t.id === 'Raciocínio Lógico#9')).toBe(true);
    expect(v.temas.some((t) => t.id === 'Raciocínio Lógico#3')).toBe(false);
    expect(v.proximo?.nome).toBe('Assunto 6 de Raciocínio Lógico');
  });
});

describe('assunto excluído', () => {
  const tema = (id: string, incidencia: number, apagado = false): TemaGuerrilha =>
    ({ id, aba: 'X', nome: id, incidencia, baseQuestoes: 1, foraDoEdital: false, ordem: 0, apagado });
  const reg = (temaId: string): RegistroGuerrilha => ({ id: temaId, temaId, data: '2026-11-02', feitas: 5, acertos: 5 });

  it('sai da lista e da volta; o registro dele não conta', () => {
    const temas = [tema('a', 20), tema('b', 10, true), tema('c', 8)];
    expect(temasAtivos(temas).map((t) => t.id)).toEqual(['a', 'c']);
    const v = voltaGuerrilha(temasAtivos(temas), [reg('b'), reg('a')]);
    expect(v.temas.map((t) => t.id)).toEqual(['a', 'c']);
    expect([...v.feitos.keys()]).toEqual(['a']);
    expect(v.proximo?.id).toBe('c');
  });
});

describe('Assunto da vez (o mesmo no Hoje e na aba Guerrilha)', () => {
  it('RL sem escolha: é o próximo da volta (Assunto 4)', () => {
    expect(assuntoDaVez(rl, registrosGuerrilha)?.nome).toBe('Assunto 4 de Raciocínio Lógico');
  });

  it('RL com o Assunto 1 escolhido à mão: é o Assunto 1', () => {
    const arg = rl.find((t) => t.nome === 'Assunto 1 de Raciocínio Lógico')!;
    expect(assuntoDaVez(rl, registrosGuerrilha, {}, arg.id)?.nome).toBe('Assunto 1 de Raciocínio Lógico');
  });

  it('escolha de um assunto que não existe mais: volta para o próximo da volta', () => {
    expect(assuntoDaVez(rl, registrosGuerrilha, {}, 'nao-existe')?.nome).toBe('Assunto 4 de Raciocínio Lógico');
  });

  it('matéria sem assuntos: nenhum', () => {
    expect(assuntoDaVez([], [])).toBeNull();
  });
});

// Aula do edital com 0 questão no base de questões vira assunto sem %, no fim da lista do edital e fora da volta.
describe('Temas do edital sem questão no base de questões', () => {
  const sq = temas.filter((t) => t.id.includes('#novo-b-'));
  const aba = (nome: string) => temas.filter((t) => t.aba === nome);

  it('os dados de teste trazem os 15 temas, do edital, sem % e com base 0 (a soma da base não muda)', () => {
    expect(sq).toHaveLength(15);
    for (const t of sq) expect(t).toMatchObject({ incidencia: null, baseQuestoes: 0, foraDoEdital: false });
    expect(aba('Matemática').filter((t) => !t.foraDoEdital).reduce((s, t) => s + t.baseQuestoes, 0)).toBe(186);
    expect(aba('Geografia').filter((t) => !t.foraDoEdital).reduce((s, t) => s + t.baseQuestoes, 0)).toBe(535);
  });

  it('não entram na volta (nem como aposta), nem mudam a volta das outras', () => {
    const v = voltaGuerrilha(aba('Matemática'), []);
    expect(v.temas.some((t) => t.id.includes('#novo-b-'))).toBe(false);
    expect(v.fora.some((t) => t.nome === 'Assunto 20 de Matemática')).toBe(true);
  });
});
