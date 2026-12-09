// Revisão: por aula (A, B, C, D e total) ou por sessão (tabela de baixo).
// Tocar numa célula: ver os registros, lançar valor (fez e esqueceu de anotar), marcar nula (0 e 0) ou desfazer.
// A ficha da aula e a ordem da fila ficam em Matérias (AulasMateria.tsx), desde 11/11/2026.

import { useState } from 'react';
import { useEstado } from '../dados/estado';
import { slotAtual } from '../motor/ciclo';
import { Celula, celulas, LinhaTabela, tabela, proximaCelula } from '../motor/revisao';
import { Aula, Grupo, GRUPOS, Materia } from '../motor/tipos';
import { faixa, metaMateria, pct } from './faixas';

export function Revisao({ materiaInicial }: { materiaInicial?: string } = {}) {
  const { estado } = useEstado();
  // Só as matérias que estão no ciclo, na ordem do ciclo.
  const ids = [...new Set(estado.ciclo.slots.map((s) => s.materiaId))];
  const materias = ids.map((id) => estado.materias.find((m) => m.id === id)).filter((m): m is Materia => !!m);
  // Abre na matéria da vez no ciclo (a mesma do Hoje), a não ser que o fim do bloco tenha pedido outra.
  const [id, setId] = useState(materiaInicial ?? slotAtual(estado.ciclo)?.materiaId ?? materias[0]?.id);
  const [visao, setVisaoEstado] = useState<'aula' | 'sessao'>(() => {
    try { return localStorage.getItem('revisao:visao') === 'sessao' ? 'sessao' : 'aula'; } catch { return 'aula'; }
  });
  const setVisao = (v: 'aula' | 'sessao') => {
    setVisaoEstado(v);
    try { localStorage.setItem('revisao:visao', v); } catch { /* sem armazenamento */ }
  };
  const [aberta, setAberta] = useState<{ posicao: number; grupo: Celula['grupo'] } | null>(null);
  const m = materias.find((x) => x.id === id) ?? materias[0];
  if (!m) return <p className="vazio">Nenhuma matéria no ciclo ainda. Cadastre suas matérias na aba Matérias.</p>;
  const linhas = tabela(m, estado.registros);
  const celulaProxima = proximaCelula(linhas);
  const proximo = celulaProxima ? chave(celulaProxima) : null;
  // A célula aberta é sempre lida de novo da tabela: depois de lançar, ela já mostra o novo status.
  const celula = aberta ? linhas.flatMap((l) => Object.values(l.celulas)).find((c) => c?.posicao === aberta.posicao && c.grupo === aberta.grupo) : undefined;

  return (
    <div className="tela tela-media">
      <div className="seg">
        {materias.map((x) => (
          <button key={x.id} aria-pressed={x.id === m.id} className="seg-btn" onClick={() => setId(x.id)}>{x.nome}</button>
        ))}
      </div>
      <section className="painel">
        <div className="titulo-linha">
          <h3>{m.nome}{m.modo === 'guerrilha' ? ' · Tática de Guerrilha' : ` · sessão atual ${m.sessaoAtual}`}</h3>
          <div className="seg seg-pequeno">
            <button className="seg-btn" aria-pressed={visao === 'aula'} onClick={() => setVisao('aula')}>Por aula</button>
            <button className="seg-btn" aria-pressed={visao === 'sessao'} onClick={() => setVisao('sessao')}>Por sessão</button>
          </div>
        </div>
        {m.modo === 'guerrilha' && <p className="vazio">Matéria em Tática de Guerrilha: a tabela fica só para consulta e não aparece no Hoje.</p>}
        {visao === 'aula'
          ? <PorAula m={m} proximo={proximo} onAbrir={setAberta} />
          : <PorSessao m={m} linhas={linhas} proximo={proximo} onAbrir={setAberta} />}
        <p className="legenda">
          <span className="f-bom leg">75%+</span> <span className="f-medio leg">60–74%</span> <span className="f-ruim leg">abaixo de 60%</span>{' '}
          <span className="st-pulado">nula</span> <span className="st-proximo">próximo</span> <span className="st-futuro">futuro</span> <span className="st-nao_se_aplica">não se aplica</span>
        </p>
        <p className="vazio">Toque numa célula para lançar valor, marcar como nula ou desfazer.</p>
        <p className="vazio">A ficha e a ordem das aulas ficam em Matérias: toque na matéria e em "Adicionar e organizar aulas".</p>
      </section>

      {celula && <DialogoCelula m={m} c={celula} onFechar={() => setAberta(null)} />}
    </div>
  );
}

type Abrir = (x: { posicao: number; grupo: Grupo }) => void;

const chave = (c: Celula) => `${c.posicao}-${c.grupo}`;

/** Célula ainda não terminada no app: em andamento ou A abaixo do mínimo. Fica branca, sem cor de %. */
const naoTerminada = (c: Celula) => !!c.emAndamento || c.faltamQuestoes !== undefined;

/** Classe de status na tela: "pendente" vira "próximo" (só um) ou fica neutra como as futuras. */
const classeStatus = (c: Celula, proximo: string | null) =>
  c.status === 'pendente' || naoTerminada(c) ? (chave(c) === proximo ? 'st-proximo' : 'st-futuro') : `st-${c.status}`;

/** Cor da célula pelo % (verde/amarelo/vermelho); verde sem números conta como na meta. */
function corCelula(c: Celula, meta: number): string {
  if (naoTerminada(c)) return '';
  const comNumeros = (c.status === 'feito' || c.status === 'parcial') && c.feitas > 0;
  return comNumeros ? ` f-${faixa(c.acertos / c.feitas, meta)}` : c.status === 'feito' ? ' f-bom' : '';
}

/** "- 7,50%" ao lado da aula; aula sem % mostra "- sem dado" (13/11/2026). % de conjunto: a explicação fica no title. */
function Incidencia({ aula }: { aula: Aula }) {
  if (aula.incidencia === null) {
    return <span className="aula-inc" title="Nenhum assunto com % cai nesta aula">{' '}- sem dado</span>;
  }
  return (
    <span className="aula-inc" title={aula.incidenciaConjunto ? `Incidência do conjunto: ${aula.incidenciaConjunto}` : 'Incidência da aula'}>
      {' '}- {aula.incidencia.toLocaleString('pt-BR')}%
    </span>
  );
}

/** "Por aula": Cada aula com A, B, C, D e o total depois das revisões. */
function PorAula({ m, proximo, onAbrir }: { m: Materia; proximo: string | null; onAbrir: Abrir }) {
  const { estado } = useEstado();
  const meta = metaMateria(estado.config);
  const cs = celulas(m, estado.registros);
  const porAula = new Map<string, Partial<Record<Grupo, Celula>>>();
  for (const c of cs) {
    if (!c.aula) continue;
    const x = porAula.get(c.aula.id) ?? {};
    if (!x[c.grupo]) x[c.grupo] = c;
    porAula.set(c.aula.id, x);
  }
  const soma = (lista: Celula[]) => {
    const f = lista.reduce((s, c) => s + c.feitas, 0);
    const a = lista.reduce((s, c) => s + c.acertos, 0);
    return { f, a, d: f > 0 ? a / f : null };
  };
  const comAula = cs.filter((c) => c.aula);
  const geral = soma(comAula);

  return (
    <div className="tabela-rolagem">
      <table className="tabela-aula">
        <thead>
          <tr><th>Aula</th>{GRUPOS.map((g) => <th key={g}>{g}</th>)}<th>Total</th></tr>
        </thead>
        <tbody>
          {m.aulas.filter((a) => !a.apagado).map((aula) => {
            const x = porAula.get(aula.id);
            const t = soma(Object.values(x ?? {}).filter((c): c is Celula => !!c));
            // Mesma regra do "Por sessão": a aula fica verde quando o Grupo A dela já foi feito, nulo ou começado.
            const lida = x?.A?.status === 'feito' || x?.A?.status === 'pulado' || x?.A?.status === 'parcial';
            return (
              <tr key={aula.id} className={aula.baixaPrioridade ? 'laranja' : ''}>
                <th className={`aula-nome${lida ? ' lida' : ''}`} title={aula.tema}>
                  {aula.rotulo.replace('Aula ', '')}<Incidencia aula={aula} />{aula.curso ? <small>{aula.curso}</small> : null}<small className="aula-tema">{aula.tema}</small>
                </th>
                {GRUPOS.map((g) => {
                  const c = x?.[g];
                  if (!c || c.status === 'nao_se_aplica') return <td key={g} className="st-nao_se_aplica">—</td>;
                  const comNumeros = c.feitas > 0;
                  const txt = c.status === 'pulado' ? 'nula' : comNumeros ? pct(c.acertos / c.feitas) : c.status === 'feito' ? '✓' : chave(c) === proximo ? 'próximo' : '';
                  return (
                    <td key={g} className={`${classeStatus(c, proximo)}${corCelula(c, meta)}`}>
                      <button className="cel" title={`${aula.rotulo} · grupo ${g}`} onClick={() => onAbrir({ posicao: c.posicao, grupo: g })}>
                        <span className="cel-pct">{txt}</span>
                        {comNumeros && <small className="cel-num">{c.acertos}/{c.feitas}</small>}
                        {c.emAndamento && <small className="cel-num">em andamento</small>}
                      </button>
                    </td>
                  );
                })}
                <td className={`col-total${t.f ? ` f-${faixa(t.d, meta)}` : ''}`}>
                  <span className="cel-pct">{t.f ? pct(t.d) : '—'}</span>
                  {t.f > 0 && <small className="cel-num">{t.a}/{t.f}</small>}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th>Total</th>
            {GRUPOS.map((g) => {
              const t = soma(comAula.filter((c) => c.grupo === g));
              return (
                <td key={g} className={t.f ? `f-${faixa(t.d, meta)}` : ''}>
                  <span className="cel-pct">{pct(t.d)}</span>{t.f > 0 && <small className="cel-num">{t.a}/{t.f}</small>}
                </td>
              );
            })}
            <td className={`col-total${geral.f ? ` f-${faixa(geral.d, meta)}` : ''}`}>
              <span className="cel-pct">{pct(geral.d)}</span>{geral.f > 0 && <small className="cel-num">{geral.a}/{geral.f}</small>}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/** "Por sessão": o que cada sessão pede. */
function PorSessao({ m, linhas, proximo, onAbrir }: { m: Materia; linhas: LinhaTabela[]; proximo: string | null; onAbrir: Abrir }) {
  const { estado } = useEstado();
  return (
    <table className="tabela4">
      <thead><tr><th>Aula</th>{GRUPOS.map((g) => <th key={g}>{g}</th>)}</tr></thead>
      <tbody>
        {linhas.map((l) => {
          const a = l.celulas.A;
          const lida = !!a && (a.status === 'feito' || a.status === 'pulado' || a.status === 'parcial');
          const rotA = l.novo === null ? '' : l.novo.tipo === 'fantasma' ? '—' : (a?.aula?.rotulo ?? '').replace('Aula ', '');
          return (
            <tr key={l.sessao} className={l.sessao === m.sessaoAtual && m.modo !== 'guerrilha' ? 'atual' : ''}>
              <th className={`aula-nome col-aula${lida ? ' lida' : ''}`} title={`${l.sessao}ª sessão`}>
                {a?.aula && l.novo?.tipo === 'aula'
                  ? <>{rotA}<Incidencia aula={a.aula} /></>
                  : rotA}
                {a?.aula?.tema && l.novo?.tipo === 'aula' ? <small className="aula-tema">{a.aula.tema}</small> : null}
              </th>
              {GRUPOS.map((g) => {
                const c = l.celulas[g];
                if (!c) return <td key={g} className="st-vazio" />;
                const rot = c.item.tipo === 'fantasma' ? '—' : (c.aula?.rotulo ?? '').replace('Aula ', '');
                const comNumeros = (c.status === 'feito' || c.status === 'parcial') && c.feitas > 0;
                const classe = `${classeStatus(c, proximo)}${corCelula(c, metaMateria(estado.config))}${c.aula?.baixaPrioridade ? ' laranja' : ''}`;
                if (c.status === 'nao_se_aplica') return <td key={g} className={classe} title={c.aula?.tema}>{rot}</td>;
                return (
                  <td key={g} className={classe}>
                    <button className="cel" title={`${c.aula?.rotulo} · ${c.aula?.tema}`}
                      onClick={() => onAbrir({ posicao: c.posicao, grupo: c.grupo })}>
                      {rot}
                      {comNumeros && <><small className="cel-num cel-pct-s">{pct(c.acertos / c.feitas)}</small><small className="cel-num">{c.acertos}/{c.feitas}</small></>}
                      {c.emAndamento ?<small className="cel-num">em andamento</small> : chave(c) === proximo && <small className="cel-num">próximo</small>}
                    </button>
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const STATUS: Record<Celula['status'], string> = {
  feito: 'feito', pulado: 'nula (0 e 0)', parcial: 'parcial', pendente: 'pendente', futuro: 'ainda não venceu', nao_se_aplica: 'não se aplica',
};

function DialogoCelula({ m, c, onFechar }: { m: Materia; c: Celula; onFechar: () => void }) {
  const { estado, agir } = useEstado();
  const aula = c.aula!;
  const regs = estado.registros.filter((r) => r.materiaId === m.id && r.aulaId === aula.id && r.grupo === c.grupo);
  const partes = aula.partesObrigatorias ?? [];
  const [parte, setParte] = useState(c.faltam[0] ?? partes[0]);
  const [feitas, setFeitas] = useState('');
  const [acertos, setAcertos] = useState('');
  const [naoConcluir, setNaoConcluir] = useState(false);
  const f = Number(feitas);
  const a = Number(acertos);
  const valido = feitas !== '' && acertos !== '' && f > 0 && a <= f;
  const lancar = (fe: number, ac: number, extra: { naoConcluir?: boolean; encerra?: boolean } = {}) => {
    agir({ tipo: 'registrarQuestoes', materiaId: m.id, aulaId: aula.id, grupo: c.grupo, feitas: fe, acertos: ac, parte: partes.length ? parte : undefined, ...extra });
    setFeitas('');
    setAcertos('');
  };
  // Salvar escondido: ao fechar ou tocar fora, o que ficou preenchido é lançado.
  // Só "Ainda não concluir" ligado, sem números: reabre a célula (fica em andamento) com 0 e 0.
  const fecharSalvando = () => {
    if (valido) lancar(f, a, { naoConcluir });
    else if (naoConcluir && feitas === '' && acertos === '' && !c.emAndamento && regs.length > 0) {
      agir({ tipo: 'marcarConclusao', materiaId: m.id, aulaId: aula.id, grupo: c.grupo, concluir: false });
    }
    onFechar();
  };

  // % de cada lançamento só aparece quando há 2 ou mais com números (com 1 só, o chip de cima já diz o mesmo).
  const lancamentos = regs.filter((r) => r.feitas !== null && r.feitas > 0 && !r.encerra);

  return (
    <div className="alerta" role="dialog" onClick={fecharSalvando}>
      <div className="alerta-card form" onClick={(e) => e.stopPropagation()}>
        <p className="rotulo">{m.nome} · grupo {c.grupo} · vence na {c.vence}ª sessão</p>
        <h3>{aula.rotulo}{aula.curso ? ` (${aula.curso})` : ''} — {aula.tema}</h3>
        <p className="chips">
          <span className={`chip st-${c.status}`}>{c.emAndamento ? 'em andamento' : c.faltamQuestoes !== undefined ? `faltam ${c.faltamQuestoes} para 15` : STATUS[c.status]}</span>
          {c.feitas > 0 && <span className="chip">{c.acertos}/{c.feitas} · {Math.round((c.acertos / c.feitas) * 100)}%</span>}
        </p>

        {regs.length > 0 && (
          <ul className="regs">
            {regs.map((r) => (
              <li key={r.id}>
                <span className="num">{r.feitas === null ? 'feito (sem números)' : r.encerra ? 'concluído na mão' : r.feitas === 0 && r.naoConcluir ? 'reaberta' : r.feitas === 0 ? 'nula' : `${r.acertos}/${r.feitas}${lancamentos.length >= 2 ? ` · ${pct((r.acertos ?? 0) / r.feitas)}` : ''}`}</span>
                {r.naoConcluir && <span className="vazio"> · ainda não concluir</span>}
                {r.parte && <span className="vazio"> · {r.parte}</span>}
                <span className="vazio"> · {r.data.split('-').reverse().join('/')}</span>
                <button className="btn pequeno" onClick={() => agir({ tipo: 'apagarRegistro', id: r.id })}>Desfazer</button>
              </li>
            ))}
          </ul>
        )}

        <p className="rotulo" style={{ marginTop: 14 }}>Lançar valor</p>
        {partes.length > 0 && (
          <select value={parte} onChange={(e) => setParte(e.target.value)}>
            {partes.map((p) => <option key={p}>{p}</option>)}
          </select>
        )}
        <div className="grid2">
          <label>Feitas<input inputMode="numeric" value={feitas} onChange={(e) => setFeitas(e.target.value.replace(/\D/g, ''))} /></label>
          <label>Acertos<input inputMode="numeric" value={acertos} onChange={(e) => setAcertos(e.target.value.replace(/\D/g, ''))} /></label>
        </div>
        {feitas !== '' && acertos !== '' && a > f && <p className="aviso-baixa">Acertos não pode ser maior que feitas.</p>}
        <label className="chave">
          <span>Ainda não concluir<small>Os números somam, mas a célula continua pendente</small></span>
          <input type="checkbox" role="switch" checked={naoConcluir} onChange={(e) => setNaoConcluir(e.target.checked)} />
        </label>
        <div className="controles">
          <button className="btn primario" disabled={!valido} onClick={() => lancar(f, a, { naoConcluir })}>Lançar valor</button>
          <button className="btn" onClick={() => lancar(0, 0)}>Marcar nula</button>
          <button className="btn" onClick={fecharSalvando}>Fechar</button>
        </div>
        {c.emAndamento && (
          <button className="btn concluir" onClick={() => { agir({ tipo: 'marcarConclusao', materiaId: m.id, aulaId: aula.id, grupo: c.grupo, concluir: true }); onFechar(); }}>
            ✓ Concluir agora
          </button>
        )}
        {!c.emAndamento && c.faltamQuestoes !== undefined && (
          <button className="btn concluir" onClick={() => { lancar(0, 0, { encerra: true }); onFechar(); }}>
            ✓ Encerrar o Grupo A (não tem questão suficiente)
          </button>
        )}
      </div>
    </div>
  );
}
