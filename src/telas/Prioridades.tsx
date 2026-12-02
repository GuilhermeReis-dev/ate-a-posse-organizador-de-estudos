// Prioridades: o que a prova pediria hoje e o que mais rende estudar.
// Ideias que ficam numa abinha própria dentro de Desempenho, separadas dos Gráficos.

import { useEstado } from '../dados/estado';
import { LinhaNota, notaEstimada, ondeGanhar } from '../motor/analise';
import { celulas } from '../motor/revisao';
import { Materia } from '../motor/tipos';
import { faixa, metaMateria, pct } from './faixas';
import { somaGuerrilha } from './Graficos';

const qtd = (n: number, casas = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: casas });

export function Prioridades() {
  const { estado } = useEstado();
  const ids = [...new Set(estado.ciclo.slots.map((s) => s.materiaId))];
  const noCiclo = ids.map((id) => estado.materias.find((m) => m.id === id)).filter((m): m is Materia => !!m);
  return (
    <div className="tela">
      {estado.config.mostrarNotaEstimada && <SeFosseHoje />}
      <OndeGanhar materias={noCiclo} />
    </div>
  );
}

/** Questões de cada matéria x seu % de acerto nela (4 grupos + guerrilha, o mesmo número dos Gráficos). */
function SeFosseHoje() {
  const { estado } = useEstado();
  const acertos = Object.fromEntries(estado.materias.map((m) => {
    const cs = celulas(m, estado.registros);
    const g = somaGuerrilha(m.abaGuerrilha, estado.temas, estado.registrosGuerrilha);
    const feitas = cs.reduce((s, c) => s + c.feitas, 0) + g.feitas;
    const certas = cs.reduce((s, c) => s + c.acertos, 0) + g.acertos;
    return [m.id, feitas ? certas / feitas : null];
  }));
  const n = notaEstimada(acertos, estado.materias);
  const meta = metaMateria(estado.config);
  const nomeDe = (id: string) => estado.materias.find((m) => m.id === id)?.nome ?? id;
  const semDados = n.linhas.filter((l) => l.acerto === null);
  const taxa = n.questoesComDados ? n.estimadas / n.questoesComDados : null;

  const Prova = ({ prova }: { prova: string }) => {
    const linhas: LinhaNota[] = n.linhas.filter((l) => l.prova === prova && l.acerto !== null);
    return (
      <div className="prova-bloco">
        <p className="rotulo">{prova || 'Prova'}</p>
        {linhas.length === 0 && <p className="vazio">Ainda sem dados.</p>}
        <ul className="prova-lista">
          {linhas.map((l) => (
            <li key={l.materiaId}>
              <span className="prova-nome">{nomeDe(l.materiaId)}</span>
              <span className="barra-trilho" aria-hidden>
                <span className={`barra-fill f-${faixa(l.acerto, meta)}`} style={{ width: `${(l.acerto ?? 0) * 100}%` }} />
                <span className="barra-meta" style={{ left: `${meta * 100}%` }} />
              </span>
              <span className="prova-pct">{pct(l.acerto)}</span>
              <span className="prova-qtd"><strong>≈ {qtd(l.estimadas)}</strong> de {qtd(l.questoes)}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  };

  return (
    <section className="painel">
      <h3>Se a prova fosse hoje</h3>
      <div className="nota-topo">
        <div className={`nota-numero f-${faixa(taxa, estado.config.meta)}`}>
          <strong>{n.questoesComDados ? `≈ ${Math.round(n.estimadas)}` : '—'}</strong>
          <span>questões certas, de {qtd(n.questoesComDados)}</span>
        </div>
        <div className="explica">
          <p><strong>Como ler:</strong> para cada matéria, multiplico quantas questões ela vale na prova pelo seu % de acerto. Exemplo: uma matéria que vale 20 questões, com 50% de acerto, dá cerca de 10 questões.</p>
          {semDados.length > 0 && (
            <p><strong>Ainda fora da conta ({qtd(n.questoesTotal - n.questoesComDados)} das {n.questoesTotal} questões):</strong> {semDados.map((l) => nomeDe(l.materiaId)).join(', ')}, porque ainda não têm questões registradas.</p>
          )}
          <p className="vazio">É uma estimativa: usa só o que você já estudou e o número de questões que você cadastrou para cada matéria.</p>
        </div>
      </div>
      <div className="provas">
        {n.partes.map((p) => <Prova key={p} prova={p} />)}
      </div>
    </section>
  );
}

/** O que cai muito e você ainda erra. */
function OndeGanhar({ materias }: { materias: Materia[] }) {
  const { estado } = useEstado();
  const meta = metaMateria(estado.config);
  const itens = ondeGanhar(materias, estado.registros, estado.temas, estado.registrosGuerrilha).slice(0, 10);
  const nomeDe = (id: string) => materias.find((m) => m.id === id)?.nome ?? id;
  const primeiro = itens[0];
  return (
    <section className="painel">
      <h3>Onde ganhar mais pontos</h3>
      <div className="explica">
        <p><strong>Como ler:</strong> quanto mais a aula cai e mais você erra, mais alto ela fica na lista.{primeiro && <> Na 1ª linha, <strong>+{qtd(primeiro.ganho)}</strong> quer dizer: acertando tudo nela, você ganharia cerca de {qtd(primeiro.ganho)} {primeiro.ganho < 2 ? 'questão' : 'questões'} na prova.</>}</p>
        <p className="vazio">Só entram aulas com questão feita. Matéria em guerrilha entra pelos assuntos. Quando você junta aulas e informa um % só para elas, ele é dividido entre as aulas.</p>
      </div>
      {itens.length === 0 ? <p className="vazio">Ainda não há questões registradas.</p> : (
        <ol className="ganhos">
          <li className="ganho-cab" aria-hidden>
            <span />
            <span>Aula ou assunto</span>
            <span>Cai na prova</span>
            <span>Você acerta</span>
            <span>Pode ganhar</span>
          </li>
          {itens.map((i, k) => (
            <li key={`${i.materiaId}-${i.nome}`} className="ganho">
              <span className="ganho-pos">{k + 1}</span>
              <span className="ganho-nome">
                <strong>{nomeDe(i.materiaId)} · {i.nome}</strong>
                {i.detalhe && <small>{i.detalhe}</small>}
              </span>
              <span className="ganho-dado" data-rotulo="Cai na prova">
                {i.incidencia.toLocaleString('pt-BR')}%
                {i.conjunto && <small>conjunto {i.conjunto}</small>}
              </span>
              <span className="ganho-dado" data-rotulo="Você acerta">
                <span className={`chip-pct f-${faixa(i.acerto, meta)}`}>{pct(i.acerto)}</span>
                <small>{i.feitas} questões</small>
              </span>
              <span className="ganho-dado ganho-mais" data-rotulo="Pode ganhar">
                +{qtd(i.ganho)}
                <small>{i.ganho < 2 ? 'questão' : 'questões'}</small>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
