// Dados fictícios só para os testes (mesma forma de um estado de verdade, com números e nomes inventados).
// O arquivo dadosDeTeste.json é inventado de ponta a ponta (matérias neutras, números sorteados com semente fixa).

import dadosBrutos from './dadosDeTeste.json';
import { EstadoCiclo } from '../motor/ciclo';
import { RegistroGuerrilha, TemaGuerrilha } from '../motor/guerrilha';
import { sessaoAtualPelosRegistros, validarMateria } from '../motor/revisao';
import { Materia, RegistroQuestoes } from '../motor/tipos';

export interface DadosDeTeste {
  materias: Materia[];
  registros: RegistroQuestoes[];
  ciclo: EstadoCiclo;
  temas: TemaGuerrilha[];
  registrosGuerrilha: RegistroGuerrilha[];
}

/** Dados de prova e de conta das matérias de teste (no app de verdade ele é quem cadastra). */
const PROVA_DE_TESTE: Record<string, { parteProva: string; questoesProva: number }> = {
  portugues: { parteProva: 'P1', questoesProva: 20 },
  etica: { parteProva: 'P1', questoesProva: 5 },
  ti: { parteProva: 'P1', questoesProva: 25 },
  matematica: { parteProva: 'P1', questoesProva: 20 },
  raciocinio: { parteProva: 'P1', questoesProva: 10 },
  geografia: { parteProva: 'P2', questoesProva: 15 },
  administrativo: { parteProva: 'P2', questoesProva: 25 },
  constitucional: { parteProva: 'P2', questoesProva: 10 },
  penal: { parteProva: 'P2', questoesProva: 15 },
  historia: { parteProva: 'P2', questoesProva: 10 },
  biologia: { parteProva: 'P2', questoesProva: 5 },
};
const DE_CONTA_DE_TESTE = ['geografia', 'matematica', 'raciocinio'];

/** Sessão atual = a maior entre a última sessão com registro e a sessão da aula do "onde parei". */
export function calcularSessaoAtual(m: Materia, registros: RegistroQuestoes[]): number {
  const pelosRegistros = sessaoAtualPelosRegistros(m, registros);
  const aulaOnde = m.ondeParei?.aulaId;
  const posOnde = aulaOnde ? m.fila.findIndex((it) => it.tipo === 'aula' && it.aulaId === aulaOnde) + 1 : 0;
  return Math.max(pelosRegistros, posOnde);
}

export function carregarDadosDeTeste(): DadosDeTeste {
  const s = dadosBrutos as unknown as {
    materias: (Omit<Materia, 'sessaoAtual'> & { sessaoAtual: number | null })[];
    registros: RegistroQuestoes[];
    ciclo: EstadoCiclo;
    temas: TemaGuerrilha[];
    registrosGuerrilha: RegistroGuerrilha[];
  };
  // Cópia profunda: cada chamada devolve objetos novos, como um estado de verdade.
  const c = JSON.parse(JSON.stringify(s)) as typeof s;
  const temas = c.temas;
  const materias = c.materias.map((m) => {
    const base = { ...m, sessaoAtual: 0, ...PROVA_DE_TESTE[m.id], deConta: DE_CONTA_DE_TESTE.includes(m.id) } as Materia;
    const pronta = { ...base, sessaoAtual: calcularSessaoAtual(base, c.registros) };
    const erros = validarMateria(pronta);
    if (erros.length) throw new Error(`Dados de teste inválidos em ${m.nome}: ${erros.join(' ')}`);
    return pronta;
  });
  return { materias, registros: c.registros, ciclo: c.ciclo, temas, registrosGuerrilha: c.registrosGuerrilha };
}
