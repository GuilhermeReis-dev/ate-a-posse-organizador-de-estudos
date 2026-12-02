// Gráficos: desempenho nas questões dos 4 grupos + Tática de Guerrilha, só das matérias do ciclo.
// Geral: total "como numa prova só com essas matérias", por grupo (A, B, C, D e Guerrilha) e por matéria.
// Tocar numa matéria: o total dela, cada grupo e a Guerrilha. Meta e cores em ./faixas.
// A guerrilha entra desde 29/10/2026: soma os registros da aba da matéria.
// Pizza ou barras: preferência em Ajustes (config.formaGrafico); o botão da matéria troca a mesma preferência.

import { useState } from 'react';
import { useEstado } from '../dados/estado';
import { Celula, celulas } from '../motor/revisao';
import { GRUPOS, Materia } from '../motor/tipos';
import { RegistroGuerrilha, TemaGuerrilha, temasAtivos } from '../motor/guerrilha';
import { faixa, LIMITE_MEDIO, metaMateria, pct } from './faixas';
import { GraficosTempo } from './GraficosTempo';

interface Soma { feitas: number; acertos: number; d: number | null }

function somar(cs: Celula[]): Soma {
  const feitas = cs.reduce((s, c) => s + c.feitas, 0);
  const acertos = cs.reduce((s, c) => s + c.acertos, 0);
  return { feitas, acertos, d: feitas > 0 ? acertos / feitas : null };
}

const juntar = (...ss: Soma[]): Soma => {
  const feitas = ss.reduce((t, s) => t + s.feitas, 0);
  const acertos = ss.reduce((t, s) => t + s.acertos, 0);
  return { feitas, acertos, d: feitas > 0 ? acertos / feitas : null };
};

/** Questões da Tática de Guerrilha de uma aba (matéria), somadas. */
export function somaGuerrilha(aba: string | undefined, temas: TemaGuerrilha[], regs: RegistroGuerrilha[]): Soma {
  if (!aba) return { feitas: 0, acertos: 0, d: null };
  const ids = new Set(temasAtivos(temas).filter((t) => t.aba === aba).map((t) => t.id));
  const daAba = regs.filter((r) => ids.has(r.temaId));
  return juntar(...daAba.map((r) => ({ feitas: r.feitas ?? 0, acertos: r.acertos ?? 0, d: null })));
}

// Fora da matéria: "x feitas · y acertos". Os erros só aparecem dentro da matéria.
const legendaSoma = (s: Soma, comErros = false) =>
  (s.feitas ? `${s.feitas} feitas · ${s.acertos} acertos${comErros ? ` · ${s.feitas - s.acertos} erros` : ''}` : 'sem questões');

export function Graficos() {
  const { estado, agir } = useEstado();
  // Meta geral (75%) no desempenho geral e por grupo de todas as matérias; meta da matéria (70%) em cada matéria.
  const meta = estado.config.meta;
  const metaMat = metaMateria(estado.config);
  const forma = estado.config.formaGrafico ?? 'barras';
  const setForma = (f: 'barras' | 'pizza') => agir({ tipo: 'config', campos: { formaGrafico: f } });
  const [aberta, setAberta] = useState<string | null>(null);

  const ids = [...new Set(estado.ciclo.slots.map((s) => s.materiaId))];
  const materias = ids.map((id) => estado.materias.find((m) => m.id === id)).filter((m): m is Materia => !!m);
  const porMateria = materias.map((m) => ({
    m, cs: celulas(m, estado.registros), g: somaGuerrilha(m.abaGuerrilha, estado.temas, estado.registrosGuerrilha),
  }));
  const todas = porMateria.flatMap((x) => x.cs);
  const guerrilhaTotal = juntar(...porMateria.map((x) => x.g));
  const total = juntar(somar(todas), guerrilhaTotal);
  const m = porMateria.find((x) => x.m.id === aberta);

  const Escolha = () => (
    <div className="seg seg-pequeno">
      <button className="seg-btn" aria-pressed={forma === 'barras'} onClick={() => setForma('barras')}>Barras</button>
      <button className="seg-btn" aria-pressed={forma === 'pizza'} onClick={() => setForma('pizza')}>Pizza</button>
    </div>
  );

  if (m) {
    const meta = metaMat; // dentro da matéria vale a meta da matéria
    const t = somar(m.cs);
    const grupos = GRUPOS.map((g) => ({ id: g, nome: `Grupo ${g}`, s: somar(m.cs.filter((c) => c.grupo === g)) }));
    const temGuerrilha = m.m.modo === 'guerrilha' || m.g.feitas > 0;
    return (
      <div className="tela tela-media">
        <button className="btn voltar" onClick={() => setAberta(null)}>← Todas as matérias</button>
        <section className="painel">
          <h3>{m.m.nome}{m.m.modo === 'guerrilha' && <span className="selo-guerrilha">Guerrilha</span>}</h3>
          <Destaque titulo="Desempenho na matéria" s={juntar(t, m.g)} meta={meta} comErros />
          {temGuerrilha && <p className="vazio">Soma os 4 grupos e a Tática de Guerrilha.</p>}
        </section>
        <section className="painel">
          <div className="titulo-linha">
            <h3>Por grupo de revisão</h3>
            <Escolha />
          </div>
          {forma === 'barras'
            ? <Barras linhas={grupos} meta={meta} />
            : (
              <div className="pizzas">
                <Pizza nome={temGuerrilha ? 'Total dos 4 grupos' : 'Total'} fracao={t.d} centro={pct(t.d)} legenda={legendaSoma(t, true)} cor={`f-${faixa(t.d, meta)}`} grande />
                {grupos.map((g) => (
                  <Pizza key={g.id} nome={g.nome} fracao={g.s.d} centro={pct(g.s.d)} legenda={legendaSoma(g.s, true)} cor={`f-${faixa(g.s.d, meta)}`} />
                ))}
              </div>
            )}
        </section>
        {temGuerrilha && (
          <section className="painel">
            <h3>Guerrilha</h3>
            <p className="vazio">Questões anotadas na Tática de Guerrilha ({m.m.abaGuerrilha}).</p>
            {forma === 'barras'
              ? <Barras linhas={[{ id: 'g', nome: 'Tática de Guerrilha', s: m.g }]} meta={meta} />
              : (
                <div className="pizzas">
                  <Pizza nome="Tática de Guerrilha" fracao={m.g.d} centro={pct(m.g.d)} legenda={legendaSoma(m.g, true)} cor={`f-${faixa(m.g.d, meta)}`} grande />
                </div>
              )}
          </section>
        )}
        <Legenda meta={meta} />
      </div>
    );
  }

  const grupos = GRUPOS.map((g) => ({ id: g as string, nome: `Grupo ${g}`, s: somar(todas.filter((c) => c.grupo === g)) }));
  const linhasMat = porMateria.map((x) => ({ id: x.m.id, nome: x.m.nome, s: juntar(somar(x.cs), x.g), guerrilha: x.m.modo === 'guerrilha' }));
  return (
    <div className="tela tela-media">
      <section className="painel">
        <div className="titulo-linha">
          <h3>Desempenho geral</h3>
          <Escolha />
        </div>
        <Destaque titulo="Como numa prova só com essas matérias" s={total} meta={meta} />
        <p className="vazio">Soma todas as questões dos 4 grupos e da Tática de Guerrilha das matérias do ciclo.</p>
      </section>
      <section className="painel">
        <h3>Por grupo de revisão (todas as matérias)</h3>
        {forma === 'barras'
          ? <Barras linhas={grupos} meta={meta} />
          : (
            <div className="pizzas">
              {grupos.map((g) => <Pizza key={g.id} nome={g.nome} fracao={g.s.d} centro={pct(g.s.d)} legenda={legendaSoma(g.s)} cor={`f-${faixa(g.s.d, meta)}`} />)}
            </div>
          )}
      </section>
      <section className="painel">
        <h3>Por matéria</h3>
        <p className="vazio">Toque numa matéria para ver os grupos dela. Meta por matéria: {pct(metaMat)}.</p>
        {forma === 'barras'
          ? <Barras linhas={linhasMat} meta={metaMat} onEscolher={setAberta} />
          : (
            <div className="pizzas">
              {linhasMat.map((x) => (
                <Pizza key={x.id} nome={x.nome} selo={x.guerrilha ? 'Guerrilha' : undefined} fracao={x.s.d} centro={pct(x.s.d)} legenda={legendaSoma(x.s)} cor={`f-${faixa(x.s.d, metaMat)}`} onClick={() => setAberta(x.id)} />
              ))}
            </div>
          )}
      </section>
      <Legenda meta={meta} />
      <p className="legenda vazio">Desempenho geral: meta {pct(meta)} · cada matéria: meta {pct(metaMat)}</p>
      <GraficosTempo forma={forma} />
    </div>
  );
}

function Destaque({ titulo, s, meta, comErros }: { titulo: string; s: Soma; meta: number; comErros?: boolean }) {
  return (
    <div className={`destaque f-${faixa(s.d, meta)}`}>
      <span className="destaque-num">{pct(s.d)}</span>
      <span className="destaque-txt">
        {titulo}
        <small>{s.feitas ? `${s.feitas} feitas · ${s.acertos} acertos${comErros ? ` · ${s.feitas - s.acertos} erros` : ''} · meta ${pct(meta)}` : 'nenhuma questão registrada'}</small>
      </span>
    </div>
  );
}

/** Barras horizontais: nome, barra com o risco da meta, % e acertos/feitas. */
function Barras({ linhas, meta, onEscolher }: {
  linhas: { id: string; nome: string; s: Soma; guerrilha?: boolean }[]; meta: number; onEscolher?: (id: string) => void;
}) {
  return (
    <ul className="barras">
      {linhas.map(({ id, nome, s, guerrilha }) => {
        const conteudo = (
          <>
            <span className="barra-nome">{nome}{guerrilha && <span className="selo-guerrilha">Guerrilha</span>}</span>
            <span className="barra-trilho" title={s.feitas ? `${s.acertos}/${s.feitas} · ${pct(s.d)}` : 'sem questões'}>
              <span className={`barra-fill f-${faixa(s.d, meta)}`} style={{ width: `${(s.d ?? 0) * 100}%` }} />
              <span className="barra-meta" style={{ left: `${meta * 100}%` }} />
            </span>
            <span className="barra-pct">{pct(s.d)}</span>
            <span className="barra-qtd">{s.feitas ? `${s.acertos}/${s.feitas}` : '—'}</span>
          </>
        );
        return (
          <li key={id}>
            {onEscolher ? <button className="barra-linha" onClick={() => onEscolher(id)}>{conteudo}</button> : <div className="barra-linha">{conteudo}</div>}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Pizza (rosca): a fatia colorida é a fração (acertos, ou parte do tempo); o resto fica cinza.
 * `cor` é a classe que define --f (faixa de desempenho ou a cor do tempo).
 */
export function Pizza({ nome, fracao, centro, legenda, cor, grande, onClick, selo }: {
  nome: string; fracao: number | null; centro: string; legenda: string; cor: string; grande?: boolean; onClick?: () => void;
  /** Selinho ao lado do nome (ex.: "guerrilha"). */
  selo?: string;
}) {
  const r = 40;
  const volta = 2 * Math.PI * r;
  const parte = (fracao ?? 0) * volta;
  const corpo = (
    <>
      <svg viewBox="0 0 100 100" role="img" aria-label={`${nome}: ${centro}`}>
        <circle cx="50" cy="50" r={r} className="pizza-fundo" />
        {fracao !== null && fracao > 0 && (
          <circle cx="50" cy="50" r={r} className={`pizza-acerto ${cor}`}
            strokeDasharray={`${parte} ${volta - parte}`} transform="rotate(-90 50 50)" />
        )}
        <text x="50" y="50" className="pizza-pct">{centro}</text>
      </svg>
      <figcaption><span>{nome}{selo && <span className="selo-guerrilha">{selo}</span>}</span><small>{legenda}</small></figcaption>
    </>
  );
  return (
    <figure className={`pizza${grande ? ' grande' : ''}`}>
      {onClick ? <button className="pizza-botao" onClick={onClick}>{corpo}</button> : corpo}
    </figure>
  );
}

function Legenda({ meta }: { meta: number }) {
  return (
    <p className="legenda legenda-faixas">
      <span><i className="f-ruim" /> abaixo de {pct(LIMITE_MEDIO)}</span>
      <span><i className="f-medio" /> {pct(LIMITE_MEDIO)} a {Math.round(meta * 100) - 1}%</span>
      <span><i className="f-bom" /> meta {pct(meta)} ou mais</span>
      <span><i className="risco" /> risco = meta</span>
    </p>
  );
}
