// Três telas: Matérias, Guerrilha e Ajustes. O que cada uma mostra está no SPEC.md (5.3, 5.5 e 5.8).

import { useEffect, useState } from 'react';
import { configurarVoz, falar, pararAlarme, prepararAudio, prepararMusica, tocarParte, vozesPt } from '../caveira/som';
import { apagarMusica, lerMusica, salvarMusica } from '../caveira/musica';
import { useEstado } from '../dados/estado';
import { escolherTema, FIM_PADRAO, gravarTemaAparelho, INICIO_PADRAO, useTema, useTemaAparelho } from '../dados/temaAparelho';
import { porIncidencia, TemaDetalhe } from './GuerrilhaTema';
import { CadernoErros } from './CadernoErros';
import { RECURSOS_OCULTOS } from '../recursosOcultos';
import { assuntoDaVez, temasAtivos } from '../motor/guerrilha';
import { slotAtual } from '../motor/ciclo';
import { Materia } from '../motor/tipos';
import { diaLocal, Previsao, previsaoTermino } from '../motor/analise';
import { faixa, metaMateria, pct } from './faixas';
import { Pizza, somaGuerrilha } from './Graficos';
import { AulasMateria } from './AulasMateria';
import { entrarComGoogle, firebaseConfigurado, sair } from '../dados/firebase';
import { LIMITE_AVISO, LIMITE_DOC, NOME_PARTE, PARTES, usoDaNuvem } from '../dados/nuvem';
import type { EstadoApp } from '../dados/estado';
import { TOLERANCIA_PADRAO } from '../motor/blocoInteiro';
import { blocosFeitosNoDia, diaDeEstudo, HORA_VIRADA_DIA, minutosNoDia, montarPorConfig, textoHoras } from '../motor/metaHoras';
import { proximasVagas } from '../motor/ciclo';
import { NOME_APP } from '../nomeApp';
import { PrimeirosPassos } from './Ajuda';
import { TUTORIAL_NOTA_ESTIMADA } from './textosAjuda';

/** Matérias: o "Ciclo de estudo atual". Uma linha por vaga do ciclo. */
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function textoPrevisao(p: Previsao): string {
  if (p.tipo === 'guerrilha') return '—';
  if (p.tipo === 'fim') return 'Terminou';
  if (p.tipo === 'semRitmo') return 'Sem ritmo';
  return `≈ ${MESES[Number(p.data.slice(5, 7)) - 1]}/${p.data.slice(2, 4)}`;
}

function tituloPrevisao(p: Previsao): string {
  if (p.tipo === 'guerrilha') return 'Matéria em Tática de Guerrilha';
  if (p.tipo === 'fim') return 'Todas as aulas já foram abertas';
  if (p.tipo === 'semRitmo') return `Faltam ${p.faltam} aulas. Ainda não há Grupo A registrado no app nos últimos 28 dias.`;
  return `Faltam ${p.faltam} aulas · ${p.aulasPorSemana.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} por semana · ${p.data.split('-').reverse().join('/')}`;
}

export function Materias() {
  const { estado, agir } = useEstado();
  const [editando, setEditando] = useState<string | null>(null);
  const [adicionando, setAdicionando] = useState(false);
  const [ordem, setOrdem] = useState<string | null>(null);
  const [ordemCiclo, setOrdemCiclo] = useState(false);
  const [nova, setNova] = useState(false);
  // Matéria recém-criada que ainda vai para o ciclo: guardamos os ids de antes e os minutos.
  const [entrando, setEntrando] = useState<{ antes: string[]; minutos: number } | null>(null);
  useEffect(() => {
    if (!entrando) return;
    const criada = estado.materias.find((m) => !entrando.antes.includes(m.id));
    if (!criada) return;
    agir({ tipo: 'adicionarAoCiclo', materiaId: criada.id, minutos: entrando.minutos });
    setEntrando(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entrando, estado.materias]);
  const notaLigada = RECURSOS_OCULTOS.prioridades && !!estado.config.mostrarNotaEstimada;
  const atual = estado.ciclo.slots.length ? estado.ciclo.indice % estado.ciclo.slots.length : -1;
  const totalMin = estado.ciclo.slots.reduce((s, x) => s + x.minutos, 0);
  const noCiclo = new Set(estado.ciclo.slots.map((s) => s.materiaId));
  const fora = estado.materias.filter((m) => !noCiclo.has(m.id) && !m.arquivada);
  const arquivadas = estado.materias.filter((m) => m.arquivada);
  const vagaEditando = estado.ciclo.slots.find((s) => s.id === editando);
  const mEditando = estado.materias.find((m) => m.id === vagaEditando?.materiaId);
  const hoje = new Date().toLocaleDateString('sv-SE');
  const inicioNoApp = estado.sessoes.filter((s) => s.minutos > 0).map((s) => diaLocal(s.inicio)).sort()[0] ?? hoje;
  const previsaoDe = (m: Materia, faltam: number) => previsaoTermino(m, faltam, estado.registros, inicioNoApp, hoje);

  return (
    <div className="tela">
      <section className="painel">
        <h3>Ciclo de estudo atual</h3>
        {estado.substituicao && <p className="aviso-baixa">Substituição em teste ativa: a ordem abaixo está trocada só nesta volta e volta ao normal sozinha (veja no Hoje).</p>}
        {estado.ciclo.slots.length === 0 && (
          <p className="vazio">{estado.materias.length === 0 ? 'Nenhuma matéria ainda. Toque em Nova matéria para começar.' : 'O ciclo está vazio. Toque em Adicionar matéria ao ciclo.'}</p>
        )}
        {estado.ciclo.slots.length > 0 && <div className="tabela-rolagem">
          <table className="tabela-ciclo">
            <thead>
              <tr>
                <th>Matéria</th>
                <th><span className="longo">Minutos</span><span className="curto">Min</span></th>
                <th><span className="longo">Total de aulas</span><span className="curto">Total</span></th>
                <th><span className="longo">Aula atual</span><span className="curto">Atual</span></th>
                <th>%</th>
                <th title="Previsão pelo seu ritmo de aulas">Termina</th>
                <th className="col-avanco">Avanço</th>
              </tr>
            </thead>
            <tbody>
              {estado.ciclo.slots.map((s, i) => {
                const m = estado.materias.find((x) => x.id === s.materiaId);
                const total = m?.totalAulas ?? m?.aulas.filter((a) => !a.apagado).length ?? 0;
                const lidas = Math.min(estado.aulaAtual?.[s.materiaId] ?? 0, total || Infinity);
                const pct = total ? Math.round((lidas / total) * 100) : 0;
                return (
                  <tr key={s.id} className={i === atual ? 'atual' : ''} onClick={() => setEditando(s.id)}>
                    <td className="nome">
                      <button className="link-linha">{s.rotulo}</button>
                      {i === atual && <span className="chip">Agora</span>}
                      {m?.modo === 'guerrilha' && <span className="chip revisao">Guerrilha</span>}
                    </td>
                    <td className="num">{s.minutos}</td>
                    <td className="num">{total}</td>
                    <td className="num">{lidas}</td>
                    <td className="num"><strong>{pct}%</strong></td>
                    <td className="num" title={m && total ? tituloPrevisao(previsaoDe(m, total - lidas)) : 'Ainda sem aulas cadastradas'}>{!m ? '—' : !total ? 'Sem aulas' : textoPrevisao(previsaoDe(m, total - lidas))}</td>
                    <td className="col-avanco">
                      <span className="avanco" aria-label={`${pct}% das aulas`}>
                        {Array.from({ length: 10 }, (_, k) => <i key={k} className={pct >= (k + 1) * 10 ? 'on' : ''} />)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr><td>Total do ciclo</td><td className="num">{totalMin}</td><td colSpan={5} className="vazio">{Math.floor(totalMin / 60)}h{String(totalMin % 60).padStart(2, '0')} por volta</td></tr>
            </tfoot>
          </table>
        </div>}
        {estado.ciclo.slots.length > 0 && <>
        <p className="vazio">A aula atual soma 1 sozinha quando você começa uma sessão com aula nova. Toque numa matéria para corrigir.</p>
        <p className="vazio">"Termina" é uma previsão pelo seu ritmo: aulas com Grupo A registrado no app nos últimos 28 dias. Com pouco tempo de uso, ela muda bastante.</p>
        </>}
        <div className="controles">
          <button className="btn primario" onClick={() => setNova(true)}>Nova matéria</button>
          {estado.ciclo.slots.length > 1 && <button className="btn" onClick={() => setOrdemCiclo(true)}>Mudar ordem do ciclo</button>}
          {fora.length > 0 && <button className="btn" onClick={() => setAdicionando(true)}>Adicionar matéria ao ciclo</button>}
        </div>
        {arquivadas.length > 0 && (
          <details className="arquivadas">
            <summary>Arquivadas ({arquivadas.length})</summary>
            <p className="vazio">Matérias arquivadas ficam guardadas, mas fora do ciclo e das listas. Para usar de novo, toque em Desarquivar e depois em Adicionar matéria ao ciclo.</p>
            <ul>
              {arquivadas.map((m) => (
                <li key={m.id}>{m.nome} <button className="btn" onClick={() => agir({ tipo: 'desarquivarMateria', materiaId: m.id })}>Desarquivar</button></li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {mEditando && vagaEditando && (
        <EditarAulaAtual
          nome={vagaEditando.rotulo}
          minutos={vagaEditando.minutos}
          total={mEditando.totalAulas ?? mEditando.aulas.filter((a) => !a.apagado).length}
          valor={estado.aulaAtual?.[mEditando.id] ?? 0}
          onSalvar={(valor, minutos) => {
            if (valor !== (estado.aulaAtual?.[mEditando.id] ?? 0)) agir({ tipo: 'aulaAtual', materiaId: mEditando.id, valor });
            if (minutos !== vagaEditando.minutos) agir({ tipo: 'minutosVaga', slotId: vagaEditando.id, minutos });
            setEditando(null);
          }}
          onOrdem={() => { setOrdem(mEditando.id); setEditando(null); }}
          emGuerrilha={mEditando.modo === 'guerrilha'}
          onGuerrilha={() => { agir({ tipo: 'colocarEmGuerrilha', materiaId: mEditando.id }); setEditando(null); }}
          materia={mEditando}
          notaLigada={notaLigada}
          onCampos={(campos) => agir({ tipo: 'editarMateria', materiaId: mEditando.id, campos })}
          onTirar={() => { agir({ tipo: 'tirarDoCiclo', slotId: vagaEditando.id }); setEditando(null); }}
          onArquivar={() => { agir({ tipo: 'arquivarMateria', materiaId: mEditando.id }); setEditando(null); }}
          onFechar={() => setEditando(null)}
        />
      )}
      {ordem && estado.materias.find((x) => x.id === ordem) && (
        <AulasMateria m={estado.materias.find((x) => x.id === ordem)!} onFechar={() => setOrdem(null)} />
      )}
      {ordemCiclo && <OrdemCiclo onFechar={() => setOrdemCiclo(false)} />}
      {nova && (
        <NovaMateria
          notaLigada={notaLigada}
          onCriar={(c) => {
            setEntrando({ antes: estado.materias.map((m) => m.id), minutos: c.minutos });
            agir({ tipo: 'criarMateria', ...c });
            setNova(false);
          }}
          onFechar={() => setNova(false)}
        />
      )}
      {adicionando && (
        <AdicionarMateria
          opcoes={fora.map((m) => ({ id: m.id, nome: m.nome, total: m.totalAulas ?? m.aulas.filter((a) => !a.apagado).length }))}
          onAdicionar={(materiaId, minutos) => { agir({ tipo: 'adicionarAoCiclo', materiaId, minutos }); setAdicionando(false); }}
          onFechar={() => setAdicionando(false)}
        />
      )}
    </div>
  );
}

/** Ordem das matérias no ciclo. Vale para todas as abas (Hoje, Revisão, Gráficos). */
function OrdemCiclo({ onFechar }: { onFechar: () => void }) {
  const { estado, agir } = useEstado();
  const atualId = estado.ciclo.slots[estado.ciclo.indice % estado.ciclo.slots.length]?.id;
  const [slots, setSlots] = useState(estado.ciclo.slots);
  const mover = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= slots.length) return;
    const x = [...slots];
    [x[i], x[j]] = [x[j], x[i]];
    setSlots(x);
  };
  const mudou = slots.some((s, i) => s.id !== estado.ciclo.slots[i].id);
  return (
    <div className="alerta" role="dialog" onClick={onFechar}>
      <div className="alerta-card form" onClick={(e) => e.stopPropagation()}>
        <p className="rotulo">Ciclo de estudo</p>
        <h3>Mudar a ordem</h3>
        <p className="vazio">A matéria da vez continua a mesma; a próxima passa a ser a que vier logo depois dela.</p>
        <ul className="lista-ordem">
          {slots.map((s, i) => (
            <li key={s.id}>
              <span className="item-troca-pos">{i + 1}ª</span>
              <span className="ordem-nome">{s.rotulo}<small>{s.minutos} min{s.id === atualId ? ' · agora' : ''}</small></span>
              <button className="btn pequeno" disabled={i === 0} onClick={() => mover(i, -1)} aria-label={`Subir ${s.rotulo}`}>↑</button>
              <button className="btn pequeno" disabled={i === slots.length - 1} onClick={() => mover(i, 1)} aria-label={`Descer ${s.rotulo}`}>↓</button>
            </li>
          ))}
        </ul>
        <div className="controles">
          <button className="btn primario" disabled={!mudou} onClick={() => { agir({ tipo: 'reordenarCiclo', slotIds: slots.map((s) => s.id) }); onFechar(); }}>Salvar ordem</button>
          <button className="btn" onClick={onFechar}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

function EditarAulaAtual({ nome, minutos, total, valor, onSalvar, onFechar, onOrdem, emGuerrilha, onGuerrilha, materia, notaLigada, onCampos, onTirar, onArquivar }: {
  nome: string; minutos: number; total: number; valor: number;
  onSalvar: (v: number, minutos: number) => void; onFechar: () => void; onOrdem: () => void;
  emGuerrilha: boolean; onGuerrilha: () => void;
  materia: Materia; notaLigada: boolean;
  onCampos: (c: { nome?: string; deConta?: boolean; questoesProva?: number; parteProva?: string }) => void;
  onTirar: () => void;
  onArquivar: () => void;
}) {
  const [v, setV] = useState(valor);
  const [nomeNovo, setNomeNovo] = useState(materia.nome);
  const [deConta, setDeConta] = useState(!!materia.deConta);
  const [questoes, setQuestoes] = useState(materia.questoesProva ? String(materia.questoesProva) : '');
  const [parte, setParte] = useState(materia.parteProva ?? '');
  const [confirmarTirar, setConfirmarTirar] = useState(false);
  const [confirmarArquivar, setConfirmarArquivar] = useState(false);
  const nomeValido = nomeNovo.trim() !== '';
  const mudouCampos = nomeNovo.trim() !== materia.nome || deConta !== !!materia.deConta
    || (notaLigada && (questoes !== (materia.questoesProva ? String(materia.questoesProva) : '') || parte.trim() !== (materia.parteProva ?? '')));
  const [confirmarGuerrilha, setConfirmarGuerrilha] = useState(false);
  const [min, setMin] = useState(String(minutos));
  const minN = Number(min);
  const minValido = min !== '' && minN >= 5 && minN <= 600;
  return (
    <div className="alerta" role="dialog" onClick={onFechar}>
      <div className="alerta-card form" onClick={(e) => e.stopPropagation()}>
        <p className="rotulo">Matéria</p>
        <h3>{nome}</h3>
        <label className="linha">Nome da matéria
          <input type="text" value={nomeNovo} onChange={(e) => setNomeNovo(e.target.value)} />
        </label>
        <label className="chave">
          <span>Matéria de conta<small>Se sobrar pouco tempo no bloco, ele conta como concluído no dia seguinte</small></span>
          <input type="checkbox" role="switch" checked={deConta} onChange={(e) => setDeConta(e.target.checked)} />
        </label>
        {notaLigada && (
          <div className="grid2">
            <label>Questões na prova<input inputMode="numeric" value={questoes} onChange={(e) => setQuestoes(e.target.value.replace(/\D/g, ''))} placeholder="ex.: 20" /></label>
            <label>Parte da prova (opcional)<input type="text" value={parte} onChange={(e) => setParte(e.target.value)} placeholder="ex.: P1" /></label>
          </div>
        )}
        {/* Sem aulas, o contador "0 de 0" não faz nada: no lugar dele vai o caminho para cadastrar. */}
        <p className="rotulo" style={{ marginTop: 12 }}>{total ? 'Em que aula você está' : 'Aulas'}</p>
        {total > 0 ? (
          <div className="contador">
            <button className="btn" onClick={() => setV(Math.max(0, v - 1))} aria-label="Menos uma">−</button>
            <span className="num">{v} <small>de {total}</small></span>
            <button className="btn" onClick={() => setV(Math.min(total, v + 1))} aria-label="Mais uma">+</button>
          </div>
        ) : emGuerrilha ? (
          <p className="vazio">Matéria em Guerrilha: ela usa assuntos, não aulas. Para adicionar, abra a aba Guerrilha.</p>
        ) : (
          <>
            <p className="vazio">Esta matéria ainda não tem aulas.</p>
            <div className="controles"><button className="btn btn-destaque" onClick={onOrdem}>Adicionar aulas</button></div>
          </>
        )}
        <label className="linha">Minutos por sessão
          <input inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ''))} />
        </label>
        {!minValido && <p className="aviso-baixa">Use de 5 a 600 minutos.</p>}
        <div className="controles">
          <button className="btn primario" disabled={!minValido || !nomeValido || (v === valor && minN === minutos && !mudouCampos)} onClick={() => {
            if (mudouCampos) onCampos({ nome: nomeNovo, deConta, ...(notaLigada ? { questoesProva: Number(questoes) || 0, parteProva: parte } : {}) });
            onSalvar(v, minN);
          }}>Salvar</button>
          <button className="btn" onClick={onFechar}>Cancelar</button>
        </div>
        {(total > 0 || emGuerrilha) && <div className="controles"><button className="btn btn-destaque" onClick={onOrdem}>Adicionar e organizar aulas</button></div>}
        {/* Colocar em guerrilha (17/11/2026): igual a Raciocínio Lógico. Só some quando a matéria já está em guerrilha. */}
        {!confirmarTirar && <div className="controles"><button className="btn" onClick={() => setConfirmarTirar(true)}>Tirar do ciclo</button></div>}
        {confirmarTirar && (
          <div className="aviso-baixa">
            <p>Tirar <strong>{nome}</strong> do ciclo? A matéria, as aulas e os registros continuam guardados; ela só deixa de ter vaga. Depois dá para pôr de volta em "Adicionar matéria ao ciclo".</p>
            <div className="controles">
              <button className="btn primario" onClick={onTirar}>Sim, tirar do ciclo</button>
              <button className="btn" onClick={() => setConfirmarTirar(false)}>Não</button>
            </div>
          </div>
        )}
        {!confirmarArquivar && <div className="controles"><button className="btn" onClick={() => setConfirmarArquivar(true)}>Arquivar matéria</button></div>}
        {confirmarArquivar && (
          <div className="aviso-baixa">
            <p>Arquivar <strong>{nome}</strong>? Ela sai do ciclo e das listas, mas nada é apagado. Para trazer de volta: aba Matérias, "Arquivadas", Desarquivar.</p>
            <div className="controles">
              <button className="btn primario" onClick={onArquivar}>Sim, arquivar</button>
              <button className="btn" onClick={() => setConfirmarArquivar(false)}>Não</button>
            </div>
          </div>
        )}
        {!emGuerrilha && !confirmarGuerrilha && (
          <div className="controles"><button className="btn" onClick={() => setConfirmarGuerrilha(true)}>Colocar em guerrilha</button></div>
        )}
        {!emGuerrilha && confirmarGuerrilha && (
          <div className="aviso-baixa">
            <p>Colocar <strong>{nome}</strong> em Tática de Guerrilha? O tempo no ciclo passa para <strong>45 min</strong>, a matéria aparece na aba Guerrilha e o Hoje deixa de mostrar as revisões de 4 grupos dela. As aulas e os registros não mudam.</p>
            <div className="controles">
              <button className="btn primario" onClick={onGuerrilha}>Sim, colocar em guerrilha</button>
              <button className="btn" onClick={() => setConfirmarGuerrilha(false)}>Não</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function NovaMateria({ notaLigada, onCriar, onFechar }: {
  notaLigada: boolean;
  onCriar: (c: { nome: string; minutos: number; modo: 'leitura' | 'guerrilha'; deConta: boolean; questoesProva?: number; parteProva?: string }) => void;
  onFechar: () => void;
}) {
  const [nome, setNome] = useState('');
  const [minutos, setMinutos] = useState('60');
  const [modo, setModo] = useState<'leitura' | 'guerrilha'>('leitura');
  const [deConta, setDeConta] = useState(false);
  const [questoes, setQuestoes] = useState('');
  const [parte, setParte] = useState('');
  const min = Number(minutos);
  const valido = nome.trim() !== '' && min >= 5 && min <= 600;
  return (
    <div className="alerta" role="dialog" onClick={onFechar}>
      <div className="alerta-card form" onClick={(e) => e.stopPropagation()}>
        <p className="rotulo">Matérias</p>
        <h3>Nova matéria</h3>
        <label className="linha">Nome
          <input type="text" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="ex.: Matemática" autoFocus />
        </label>
        <label className="linha">Minutos por sessão
          <input inputMode="numeric" value={minutos} onChange={(e) => setMinutos(e.target.value.replace(/\D/g, ''))} />
        </label>
        {minutos !== '' && !(min >= 5 && min <= 600) && <p className="aviso-baixa">Use de 5 a 600 minutos.</p>}
        <p className="rotulo" style={{ marginTop: 8 }}>Como você estuda</p>
        <div className="seg">
          {([['leitura', 'Lendo aulas'], ['guerrilha', 'Guerrilha']] as const).map(([v, n]) => (
            <button key={v} className="seg-btn" aria-pressed={modo === v} onClick={() => setModo(v)}>{n}</button>
          ))}
        </div>
        <p className="vazio">{modo === 'leitura' ? 'Você segue uma fila de aulas, com revisões em 4 grupos.' : 'Você estuda por assuntos soltos, sem fila de aulas (aba Guerrilha).'}</p>
        <label className="chave">
          <span>Matéria de conta<small>Se sobrar pouco tempo no bloco (matéria de cálculo, por exemplo), ele conta como concluído no dia seguinte</small></span>
          <input type="checkbox" role="switch" checked={deConta} onChange={(e) => setDeConta(e.target.checked)} />
        </label>
        {notaLigada && (
          <div className="grid2">
            <label>Questões na prova<input inputMode="numeric" value={questoes} onChange={(e) => setQuestoes(e.target.value.replace(/\D/g, ''))} placeholder="ex.: 20" /></label>
            <label>Parte da prova (opcional)<input type="text" value={parte} onChange={(e) => setParte(e.target.value)} placeholder="ex.: P1" /></label>
          </div>
        )}
        <div className="controles">
          <button className="btn primario" disabled={!valido}
            onClick={() => onCriar({ nome: nome.trim(), minutos: min, modo, deConta, ...(notaLigada && Number(questoes) > 0 ? { questoesProva: Number(questoes) } : {}), ...(notaLigada && parte.trim() ? { parteProva: parte.trim() } : {}) })}>Criar matéria</button>
          <button className="btn" onClick={onFechar}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

function AdicionarMateria({ opcoes, onAdicionar, onFechar }: {
  opcoes: { id: string; nome: string; total: number }[]; onAdicionar: (id: string, minutos: number) => void; onFechar: () => void;
}) {
  const [id, setId] = useState(opcoes[0]?.id);
  const [minutos, setMinutos] = useState('');
  const min = Number(minutos);
  return (
    <div className="alerta" role="dialog" onClick={onFechar}>
      <div className="alerta-card form" onClick={(e) => e.stopPropagation()}>
        <p className="rotulo">Adicionar matéria ao ciclo</p>
        <h3>Qual matéria entra?</h3>
        <select value={id} onChange={(e) => setId(e.target.value)}>
          {opcoes.map((o) => <option key={o.id} value={o.id}>{o.nome} ({o.total} aulas)</option>)}
        </select>
        <label className="linha">Minutos por sessão
          <input inputMode="numeric" placeholder="ex.: 60" value={minutos} onChange={(e) => setMinutos(e.target.value.replace(/\D/g, ''))} />
        </label>
        <p className="vazio">Ela entra no fim do ciclo.</p>
        <div className="controles">
          <button className="btn primario" disabled={!id || !(min > 0)} onClick={() => onAdicionar(id!, min)}>Adicionar</button>
          <button className="btn" onClick={onFechar}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

/** Tática de Guerrilha: assuntos por matéria, voltas e registro. SPEC §5.5 */
export function Guerrilha() {
  const { estado, agir } = useEstado();
  const ocultas = estado.config.abasOcultas ?? [];
  // Matéria em guerrilha ganha a aba mesmo sem assunto: é nela que fica o "+ Adicionar assunto".
  const todas = [...new Set([
    ...estado.temas.map((t) => t.aba),
    ...estado.materias.flatMap((m) => (m.modo === 'guerrilha' && m.abaGuerrilha ? [m.abaGuerrilha] : [])),
  ])];
  const abas = todas.filter((a) => !ocultas.includes(a));
  // Abre direto na matéria da vez no ciclo, se ela está em guerrilha (17/11/2026).
  const daVezNoCiclo = estado.materias.find((m) => m.id === slotAtual(estado.ciclo)?.materiaId);
  const abaDoCiclo = daVezNoCiclo?.modo === 'guerrilha' ? daVezNoCiclo.abaGuerrilha : undefined;
  const [escolhida, setAba] = useState(abaDoCiclo && abas.includes(abaDoCiclo) ? abaDoCiclo : abas[0]);
  const [dialogo, setDialogo] = useState<'adicionar' | 'ocultas' | 'excluidos' | null>(null);
  // Abinhas dentro da matéria (26/11/2026): "Assuntos" (a lista de sempre) e "Caderno de erros" (só leitura).
  const [parte, setParte] = useState<'assuntos' | 'caderno'>('assuntos');
  const aba = abas.includes(escolhida) ? escolhida : abas[0];
  const temasDaAba = temasAtivos(estado.temas).filter((t) => t.aba === aba);
  const ordem = porIncidencia(temasDaAba, estado.registrosGuerrilha);
  // Contorno azul: o assunto da vez (o mesmo do cartão do Hoje), só em matéria que está em guerrilha.
  const emGuerrilha = estado.materias.some((m) => m.modo === 'guerrilha' && m.abaGuerrilha === aba);
  const daVez = emGuerrilha && aba
    ? assuntoDaVez(temasDaAba, estado.registrosGuerrilha, estado.config.guerrilhaVolta ?? {}, estado.config.guerrilhaEscolha?.[aba])
    : null;
  const excluidos = estado.temas.filter((t) => t.aba === aba && t.apagado);
  const [temaAberto, setTemaAberto] = useState<string | null>(null);
  const tema = estado.temas.find((t) => t.id === temaAberto);
  // Ao abrir a aba na matéria do ciclo, rola até o assunto da vez (só uma vez, ao abrir).
  useEffect(() => {
    if (aba === abaDoCiclo) document.querySelector('.lista-temas li.da-vez')?.scrollIntoView({ block: 'center' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="tela">
      <div className="seg">{abas.map((a) => <button key={a} className="seg-btn" aria-pressed={a === aba} onClick={() => setAba(a)}>{a}</button>)}</div>
      {aba && RECURSOS_OCULTOS.cadernoErros && (
        <div className="seg seg-pequeno guerrilha-partes" role="tablist" aria-label={`${aba}: partes`}>
          {([['assuntos', 'Assuntos'], ['caderno', 'Caderno de erros']] as const).map(([v, n]) => (
            <button key={v} className="seg-btn" role="tab" aria-pressed={parte === v} aria-selected={parte === v} onClick={() => setParte(v)}>{n}</button>
          ))}
        </div>
      )}
      {aba && RECURSOS_OCULTOS.cadernoErros && parte === 'caderno' && (
        <CadernoErros key={aba} nomes={[aba, ...estado.materias.filter((m) => m.abaGuerrilha === aba).map((m) => m.nome)]} />
      )}
      {(parte === 'assuntos' || !RECURSOS_OCULTOS.cadernoErros) && <>
      <div className="controles barra-acoes">
        {aba && <button className="btn" onClick={() => setDialogo('adicionar')}>+ Adicionar assunto</button>}
        {aba && <button className="btn" onClick={() => agir({ tipo: 'ocultarAba', aba, ocultar: true })}>Ocultar {aba}</button>}
        {ocultas.length > 0 && <button className="btn" onClick={() => setDialogo('ocultas')}>Matérias ocultas ({ocultas.length})</button>}
        {excluidos.length > 0 && <button className="btn" onClick={() => setDialogo('excluidos')}>Assuntos excluídos ({excluidos.length})</button>}
      </div>
      {!aba && ocultas.length > 0 && <p className="vazio">Todas as matérias estão ocultas.</p>}
      {!aba && ocultas.length === 0 && (
        <section className="painel">
          <h3>Tática de Guerrilha</h3>
          <p className="vazio">Nenhuma matéria em guerrilha ainda. Para começar: na aba Matérias, toque em Nova matéria e escolha "Guerrilha" (ou toque numa matéria e em "Colocar em guerrilha"). Depois volte aqui e adicione os assuntos dela.</p>
        </section>
      )}
      {abas.length > 0 && (
        <section className="painel">
          <h3>Acerto na guerrilha</h3>
          <p className="vazio">Só as questões anotadas na Tática de Guerrilha (matérias que já têm registro). Toque numa matéria para abrir a lista dela.</p>
          <div className="pizzas">
            {abas.map((a) => ({ a, s: somaGuerrilha(a, estado.temas, estado.registrosGuerrilha) })).filter((x) => x.s.feitas > 0).map(({ a, s }) => {
              return (
                <Pizza key={a} nome={a} fracao={s.d} centro={pct(s.d)} cor={`f-${faixa(s.d, metaMateria(estado.config))}`}
                  legenda={s.feitas ? `${s.feitas} feitas · ${s.acertos} acertos` : 'sem questões'} onClick={() => setAba(a)} />
              );
            })}
          </div>
        </section>
      )}
      {dialogo === 'adicionar' && aba && (
        <AdicionarTema aba={aba} onSalvar={(t) => { agir({ tipo: 'adicionarTema', aba, ...t }); setDialogo(null); }} onFechar={() => setDialogo(null)} />
      )}
      {tema && <TemaDetalhe tema={tema} onFechar={() => setTemaAberto(null)} />}
      {dialogo === 'excluidos' && (
        <div className="alerta" role="dialog" onClick={() => setDialogo(null)}>
          <div className="alerta-card form" onClick={(e) => e.stopPropagation()}>
            <p className="rotulo">{aba} · assuntos excluídos</p>
            <h3>Toque para trazer de volta</h3>
            <ul className="lista-troca">
              {excluidos.map((t) => (
                <li key={t.id}>
                  <button className="item-troca" onClick={() => { agir({ tipo: 'marcarTemaApagado', id: t.id, apagado: false }); if (excluidos.length === 1) setDialogo(null); }}>
                    <span className="item-troca-pos">↩</span><span className="item-troca-nome">{t.nome}</span><span className="item-troca-min">trazer de volta</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="controles"><button className="btn" onClick={() => setDialogo(null)}>Fechar</button></div>
          </div>
        </div>
      )}
      {dialogo === 'ocultas' && (
        <div className="alerta" role="dialog" onClick={() => setDialogo(null)}>
          <div className="alerta-card form" onClick={(e) => e.stopPropagation()}>
            <p className="rotulo">Matérias ocultas</p>
            <h3>Toque para mostrar de novo</h3>
            <ul className="lista-troca">
              {ocultas.map((a) => (
                <li key={a}>
                  <button className="item-troca" onClick={() => { agir({ tipo: 'ocultarAba', aba: a, ocultar: false }); setAba(a); if (ocultas.length === 1) setDialogo(null); }}>
                    <span className="item-troca-pos">👁</span><span className="item-troca-nome">{a}</span><span className="item-troca-min">mostrar</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="controles"><button className="btn" onClick={() => setDialogo(null)}>Fechar</button></div>
          </div>
        </div>
      )}
      {aba && ordem.length === 0 && <p className="vazio">Nenhum assunto em {aba} ainda. Toque em "+ Adicionar assunto" para começar.</p>}
      {aba && <section className="painel">
        <ol className="lista-temas">
          {ordem.map((r) => (
            <li key={r.tema.id} className={`${r.tema.foraDoEdital ? 'fora' : ''}${r.tema.id === daVez?.id ? ' da-vez' : ''}`}>
              <button className="tema-linha" onClick={() => setTemaAberto(r.tema.id)}>
                <span className="nome">{r.tema.nome}{r.tema.id === daVez?.id && <b className="selo-da-vez">da vez</b>}</span>
                <span className="inc">{r.tema.incidencia === null ? (r.tema.foraDoEdital ? 'fora' : 'sem %') : `${r.tema.incidencia.toLocaleString('pt-BR')}%`}</span>
                <span className={`acerto t-${r.tendencia}`}>
                  {pct(r.d)}
                  {r.delta !== null && <sup>{r.delta > 0 ? '+' : ''}{r.delta}</sup>}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </section>}
      </>}
    </div>
  );
}

function AdicionarTema({ aba, onSalvar, onFechar }: {
  aba: string;
  onSalvar: (t: { nome: string; incidencia: number | null; baseQuestoes: number; foraDoEdital: boolean }) => void;
  onFechar: () => void;
}) {
  const [nome, setNome] = useState('');
  const [inc, setInc] = useState('');
  const [base, setBase] = useState('');
  const [fora, setFora] = useState(false);
  const incidencia = inc.trim() === '' ? null : Number(inc.replace(',', '.'));
  const valido = nome.trim() !== '' && (fora || incidencia === null || (incidencia >= 0 && incidencia <= 100));
  return (
    <div className="alerta" role="dialog" onClick={onFechar}>
      <div className="alerta-card form" onClick={(e) => e.stopPropagation()}>
        <p className="rotulo">{aba}</p>
        <h3>Adicionar assunto</h3>
        <label className="linha">Nome do assunto
          <input type="text" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="ex.: Porcentagem" autoFocus />
        </label>
        <div className="grid2">
          <label>Incidência (%)<input inputMode="decimal" disabled={fora} value={fora ? '' : inc} onChange={(e) => setInc(e.target.value.replace(/[^\d,.]/g, ''))} placeholder="ex.: 3,5" /></label>
          <label>Base de questões<input inputMode="numeric" value={base} onChange={(e) => setBase(e.target.value.replace(/\D/g, ''))} placeholder="ex.: 12" /></label>
        </div>
        <label className="chave">
          <span>Fora do edital<small>Vai para o fim da lista, apagado</small></span>
          <input type="checkbox" role="switch" checked={fora} onChange={(e) => setFora(e.target.checked)} />
        </label>
        <p className="vazio">O assunto fica só no app.</p>
        <div className="controles">
          <button className="btn primario" disabled={!valido}
            onClick={() => onSalvar({ nome, incidencia: fora ? null : incidencia, baseQuestoes: Number(base) || 0, foraDoEdital: fora })}>Adicionar</button>
          <button className="btn" onClick={onFechar}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

/**
 * Blocos já feitos hoje: saem da conta do cronômetro até o dia virar, às 3h.
 */
function BlocosFeitosHoje() {
  const { estado } = useEstado();
  const feitos = blocosFeitosNoDia(estado.sessoes, diaDeEstudo(new Date().toISOString()));
  const { blocos } = montarPorConfig(estado.ciclo, { blocosNoDia: estado.config.blocosNoDia, blocosEscolhido: estado.config.blocosEscolhido }, 0, feitos);
  return (
    <p className="vazio horas-previa">
      {feitos === 0
        ? <>Os blocos feitos hoje saem da conta até o dia virar, às {HORA_VIRADA_DIA}h da manhã.</>
        : feitos >= estado.config.blocosNoDia
          ? <>Hoje você já fez {feitos} {feitos === 1 ? 'bloco' : 'blocos'}: o dia acabou. Se abrir o cronômetro de novo, ele monta {blocos} blocos. Volta ao todo às {HORA_VIRADA_DIA}h da manhã.</>
          : <>Hoje você já fez {feitos} {feitos === 1 ? 'bloco' : 'blocos'}: o cronômetro monta <strong>{blocos === 1 ? 'o 1 que falta' : `os ${blocos} que faltam`}</strong>. Volta ao todo às {HORA_VIRADA_DIA}h da manhã.</>}
    </p>
  );
}

/**
 * "Montar o dia por horas": em vez de escolher quantos blocos, diz quantas horas.
 * Mostra quantos blocos dá e em qual matéria a meta cai (o que já estudou hoje conta).
 */
function HorasNoDia() {
  const { estado, agir } = useEstado();
  const porHoras = estado.config.diaPor === 'horas';
  const horas = estado.config.horasNoDia ?? 4;
  const jaHoje = minutosNoDia(estado.sessoes, diaDeEstudo(new Date().toISOString()));
  const { meta } = montarPorConfig(estado.ciclo, { ...estado.config, diaPor: 'horas', horasNoDia: horas }, jaHoje);
  const vagas = meta?.indiceBloco != null ? proximasVagas(estado.ciclo, meta.indiceBloco + 1) : [];
  const ondeCai = meta?.indiceBloco != null ? vagas[meta.indiceBloco] : undefined;
  return (
    <>
      <label className="chave">
        <span>Montar o dia por horas<small>Em vez do número de blocos, quantas horas quer estudar hoje</small></span>
        <input type="checkbox" role="switch" checked={porHoras}
          onChange={(e) => agir({ tipo: 'config', campos: { diaPor: e.target.checked ? 'horas' : 'blocos', horasNoDia: horas } })} />
      </label>
      {porHoras && (
        <>
          <label className="linha">Horas no dia
            <input type="number" min={0.5} max={16} step={0.5} value={horas}
              onChange={(e) => agir({ tipo: 'config', campos: { horasNoDia: Math.min(16, Math.max(0.5, Number(e.target.value) || 4)) } })} />
          </label>
          <p className="vazio horas-previa">
            {jaHoje > 0 && <>Hoje você já estudou {textoHoras(jaHoje)}. </>}
            {!meta || meta.faltaMin <= 0
              ? <>Meta de {textoHoras(horas * 60)} já batida hoje: o cronômetro volta aos {estado.config.blocosNoDia} blocos.</>
              : ondeCai
                ? <>Faltam {textoHoras(meta.faltaMin)} = <strong>{meta.blocos} {meta.blocos === 1 ? 'bloco' : 'blocos'}</strong>. {meta.noFim
                    ? <>A meta cai no fim de {ondeCai.slot.rotulo}.</>
                    : <>A meta cai no meio de <strong>{ondeCai.slot.rotulo}</strong> ({meta.minutosNoBloco} de {ondeCai.minutos} min): lá o cronômetro avisa e pergunta se você continua até o fim do bloco ou para.</>}</>
                : <>Não coube em 20 blocos.</>}
          </p>
        </>
      )}
    </>
  );
}

export function Ajustes() {
  const { estado, agir, nuvem } = useEstado();
  return (
    <div className="tela tela-estreita">
      <section className="painel">
        <h3>Ajustes</h3>
        <Conta />
        <PrimeirosPassos />
        <EscolherTema />
        <p className="rotulo" style={{ marginTop: 12 }}>Gráficos</p>
        <div className="seg">
          {([['barras', 'Barras'], ['pizza', 'Pizza']] as const).map(([v, n]) => (
            <button key={v} className="seg-btn" aria-pressed={(estado.config.formaGrafico ?? 'barras') === v}
              onClick={() => agir({ tipo: 'config', campos: { formaGrafico: v } })}>{n}</button>
          ))}
        </div>
        {RECURSOS_OCULTOS.prioridades && <label className="chave" style={{ marginTop: 10 }}>
          <span>Nota estimada em Desempenho &gt; Prioridades<small>Mostra "Se a prova fosse hoje": quantas questões você faria, pelo seu % de acerto. Ligado, cada matéria ganha o campo "questões na prova".</small></span>
          <input type="checkbox" role="switch" checked={!!estado.config.mostrarNotaEstimada}
            onChange={(e) => agir({ tipo: 'config', campos: { mostrarNotaEstimada: e.target.checked } })} />
        </label>}
        {RECURSOS_OCULTOS.prioridades && <TutorialNotaEstimada />}
        <label className="linha">Data da prova (opcional)
          <input type="date" value={estado.config.dataProva ?? ''}
            onChange={(e) => agir({ tipo: 'config', campos: { dataProva: e.target.value } })} />
        </label>
        {estado.config.dataProva && <div className="controles"><button className="btn pequeno" onClick={() => agir({ tipo: 'config', campos: { dataProva: '' } })}>Limpar data</button></div>}
        <p className="rotulo" style={{ marginTop: 12 }}>Nome do grupo no cartão do Hoje</p>
        <div className="seg">
          {([['letra', 'C'], ['revisao-grupo', 'Revisão Grupo C'], ['revisao', 'Revisão C']] as const).map(([v, n]) => (
            <button key={v} className="seg-btn" aria-pressed={(estado.config.rotuloGrupo ?? 'letra') === v}
              onClick={() => agir({ tipo: 'config', campos: { rotuloGrupo: v } })}>{n}</button>
          ))}
        </div>
        {RECURSOS_OCULTOS.recursosEmTeste && <>
        <p className="rotulo" style={{ marginTop: 12 }}>Recursos em teste</p>
        <label className="chave">
          <span>Substituir matéria<small>No Hoje: estudar outra matéria agora; a da vez troca de lugar só nesta volta</small></span>
          <input type="checkbox" role="switch" checked={!!estado.config.testeSubstituir} onChange={(e) => agir({ tipo: 'config', campos: { testeSubstituir: e.target.checked } })} />
        </label>
        </>}
        <p className="rotulo" style={{ marginTop: 12 }}>Tamanho da letra</p>
        <div className="seg">
          {([['p', 'Pequeno'], ['m', 'Médio'], ['g', 'Grande']] as const).map(([v, n]) => (
            <button key={v} className="seg-btn" aria-pressed={(estado.config.fonte ?? 'm') === v}
              onClick={() => agir({ tipo: 'config', campos: { fonte: v } })}>{n}</button>
          ))}
        </div>
        <label className="linha">Blocos no dia
          <input type="number" min={1} max={12} value={estado.config.blocosNoDia}
            onChange={(e) => agir({ tipo: 'config', campos: { blocosNoDia: Math.max(1, Number(e.target.value) || 1), blocosEscolhido: true } })} />
        </label>
        {estado.config.diaPor !== 'horas' && <BlocosFeitosHoje />}
        <HorasNoDia />
        <label className="linha">Bloco de revisão no cronômetro (min)
          <input type="number" min={1} max={180} value={estado.config.minutosRevisao ?? 45}
            onChange={(e) => agir({ tipo: 'config', campos: { minutosRevisao: Math.max(1, Number(e.target.value) || 45) } })} />
        </label>
        <p className="rotulo" style={{ marginTop: 12 }}>Finalizar bloco faltando pouco</p>
        <p className="vazio">Se faltar menos que isto ao apertar "Finalizar bloco", conta o bloco inteiro (ex.: 43 de 50 → 50).</p>
        <div className="seg">
          {([0, 5, 10, 15] as const).map((v) => (
            <button key={v} className="seg-btn" aria-pressed={(estado.config.toleranciaBloco ?? TOLERANCIA_PADRAO) === v}
              onClick={() => agir({ tipo: 'config', campos: { toleranciaBloco: v } })}>{v === 0 ? 'Desligado' : `${v} min`}</button>
          ))}
        </div>
        <label className="chave">
          <span>Som<small>Sirene no fim de cada bloco</small></span>
          <input type="checkbox" role="switch" checked={estado.config.som} onChange={(e) => agir({ tipo: 'config', campos: { som: e.target.checked } })} />
        </label>
        <label className="chave">
          <span>Voz<small>Avisa o bloco e a próxima matéria</small></span>
          <input type="checkbox" role="switch" checked={estado.config.voz} onChange={(e) => agir({ tipo: 'config', campos: { voz: e.target.checked } })} />
        </label>
        {estado.config.voz && <EscolherVoz />}
        {estado.config.som && <SomDoFim />}
      </section>
      <CopiaSeguranca />
      {nuvem.usuario && <EspacoNuvem />}
      <p className="vazio">
        <a href="./privacidade.html" target="_blank" rel="noopener" style={{ display: 'inline-block', padding: '10px 0' }}>Política de privacidade</a>
        {' · '}
        <a href="./sobre.html" target="_blank" rel="noopener" style={{ display: 'inline-block', padding: '10px 0' }}>Sobre o app</a>
      </p>
    </div>
  );
}

/** Passo a passo de como cadastrar a prova para a nota estimada (os campos ficam na janela de cada matéria). */
function TutorialNotaEstimada() {
  return (
    <details className="ajuda-detalhes">
      <summary>Como cadastrar a prova (nota estimada)</summary>
      <ol className="ajuda-lista">
        {TUTORIAL_NOTA_ESTIMADA.map((p) => <li key={p}>{p}</li>)}
      </ol>
    </details>
  );
}

/** Conta: quem está conectado (dados na nuvem) ou aviso de que os dados estão só neste aparelho. */
function Conta() {
  const { nuvem, agir } = useEstado();
  const [erroApagar, setErroApagar] = useState<string | null>(null);
  const apagarNuvem = async () => {
    if (!window.confirm('Isso apaga para sempre os seus dados da nuvem e o seu cadastro de login neste app (não apaga a sua conta Google). Não dá para desfazer. O Google vai pedir para você confirmar a conta. Continuar?')) return;
    setErroApagar(null);
    let cadastroApagado = true;
    try {
      ({ cadastroApagado } = await nuvem.apagarNuvem());
    } catch (e) {
      if (e instanceof Error && e.name === 'ErroIdentidade') setErroApagar('Não deu para confirmar a conta no Google. Nada foi apagado. Você continua conectado.');
      else setErroApagar(`Não deu para apagar: ${e instanceof Error ? e.message : String(e)}. Você continua conectado.`);
      return;
    }
    if (!cadastroApagado) window.alert('Os seus dados da nuvem foram apagados e você saiu da conta, mas o cadastro de login não foi apagado. O pedido para apagar o cadastro está explicado na Política de privacidade.');
    if (window.confirm('Apagar também os dados deste aparelho?')) agir({ tipo: 'zerarTudo' });
    else nuvem.usarLocal();
  };
  if (nuvem.usuario) {
    return (
      <div className="conta">
        <span>Conectado como <strong>{nuvem.usuario.email}</strong><small>Dados na nuvem: aparecem no PC e no celular.</small></span>
        <button className="btn pequeno" onClick={() => void sair()}>Sair</button>
        <button className="btn pequeno perigo" onClick={() => void apagarNuvem()}>Apagar meus dados da nuvem</button>
        {erroApagar && <small className="erro-apagar" role="alert">{erroApagar}</small>}
      </div>
    );
  }
  if (!firebaseConfigurado) {
    return (
      <div className="conta">
        <span>Dados só neste aparelho<small>Sincronização desligada: este app ainda não tem um Firebase configurado.</small></span>
      </div>
    );
  }
  return (
    <div className="conta">
      <span>Dados só neste aparelho<small>Entre para guardar na nuvem e ver no PC e no celular.</small></span>
      <button className="btn pequeno" onClick={() => void entrarComGoogle()}>Entrar com Google</button>
    </div>
  );
}

/** dd-mm-aaaa de hoje (nome dos arquivos de cópia de segurança). */
const hojeBr = () => new Date().toLocaleDateString('pt-BR').replace(/\//g, '-');

/** Conteúdo da cópia de segurança: todos os dados do app. */
// O identificador interno 'ciclo-caveira' NÃO muda: cópias antigas têm esse valor e precisam continuar abrindo.
const conteudoCopia = (e: EstadoApp) => JSON.stringify({ app: 'ciclo-caveira', em: new Date().toISOString(), estado: e }, null, 1);

/** Cópia de segurança: baixa TUDO num .json (nome com dd-mm-aaaa) e restaura a partir dele. */
function CopiaSeguranca() {
  const { estado, agir, nuvem } = useEstado();
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const baixar = (extra = '', texto = conteudoCopia(estado)) => {
    const blob = new Blob([texto], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ate-a-posse-copia-${hojeBr()}${extra}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const [restaurar, setRestaurar] = useState<{ em: string; estado: Partial<EstadoApp> } | null>(null);
  const abrirArquivo = async (f: File | undefined) => {
    if (!f) return;
    setMsg(null);
    try {
      const obj = JSON.parse(await f.text()) as { app?: string; em?: string; estado?: Partial<EstadoApp> };
      if (obj.app !== 'ciclo-caveira' || !obj.estado || !Array.isArray(obj.estado.materias) || !Array.isArray(obj.estado.registros)) {
        throw new Error(`esse arquivo não é uma cópia de segurança do ${NOME_APP}`);
      }
      setRestaurar({ em: obj.em ?? '', estado: obj.estado });
    } catch (e) {
      setMsg('Não deu para abrir: ' + String((e as Error).message ?? e));
    }
  };
  const confirmarRestaurar = async () => {
    if (!restaurar) return;
    setOcupado(true);
    // Antes de trocar: baixa os dados de AGORA.
    baixar('-antes-de-restaurar');
    const campos: Partial<EstadoApp> = {};
    // Partes que a cópia não tem (cópias antigas) voltam vazias, em vez de ficar com o que está agora.
    // `aberturas` vazia: as sessões abertas depois da cópia não podem acusar "matéria atrasada" nos dados restaurados.
    const vazio: Partial<Record<string, unknown>> = { lixeira: [], registrosAula: [], sessoes: [], sessoesDesfeitas: [], aberturas: [] };
    for (const parte of PARTES) {
      const v = parte in restaurar.estado ? restaurar.estado[parte] : vazio[parte];
      if (v !== undefined) (campos as Record<string, unknown>)[parte] = v;
    }
    agir({ tipo: 'restaurarCopia', campos });
    setRestaurar(null);
    setOcupado(false);
    setMsg('Cópia restaurada. Os dados de antes foram guardados em "...-antes-de-restaurar.json".');
  };
  return (
    <section className="painel">
      <h3>Cópia de segurança</h3>
      <p className="vazio">
        {nuvem.usuario ? 'Seus dados ficam salvos na sua conta Google (nuvem). ' : 'Seus dados estão só neste aparelho. '}
      </p>
      <p className="vazio">
        Agora: {estado.registros.length} registros de questões · {estado.sessoes.length} sessões · {estado.registrosGuerrilha.length} registros da guerrilha.
      </p>
      {msg && <p className="aviso-baixa">{msg}</p>}
      <div className="controles">
        <button className="btn" onClick={() => baixar()}>Baixar cópia neste aparelho</button>
        <label className="btn arquivo">
          Restaurar cópia…
          <input type="file" accept=".json,application/json,text/plain" onChange={(e) => { void abrirArquivo(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
      </div>
      {restaurar && (
        <div className="alerta" role="dialog">
          <div className="alerta-card form">
            <p className="rotulo">Restaurar cópia de segurança</p>
            <h3>Trocar os dados atuais por esta cópia?</h3>
            <ul className="resumo-import">
              <li>Cópia de <strong>{restaurar.em ? new Date(restaurar.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'data desconhecida'}</strong></li>
              <li><strong>{restaurar.estado.registros?.length ?? 0}</strong> registros de questões (agora: {estado.registros.length})</li>
              <li><strong>{restaurar.estado.sessoes?.length ?? 0}</strong> sessões (agora: {estado.sessoes.length})</li>
              <li><strong>{restaurar.estado.registrosGuerrilha?.length ?? 0}</strong> registros da guerrilha (agora: {estado.registrosGuerrilha.length})</li>
            </ul>
            <p className="vazio">Antes de trocar, o app guarda os dados de agora num arquivo "...-antes-de-restaurar.json" (no aparelho). Dá para voltar atrás.</p>
            <div className="controles">
              <button className="btn primario" disabled={ocupado} onClick={() => void confirmarRestaurar()}>{ocupado ? 'Restaurando…' : 'Restaurar'}</button>
              <button className="btn" onClick={() => setRestaurar(null)}>Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/** Espaço na nuvem: quanto cada parte usa do limite (1 MB por parte). Avisa no topo a partir de 80%. */
function EspacoNuvem() {
  const { estado } = useEstado();
  const uso = usoDaNuvem(estado as unknown as Record<string, unknown>).slice(0, 4);
  const kb = (b: number) => (b < 1024 ? `${b} B` : `${Math.round(b / 1024)} KB`);
  return (
    <section className="painel">
      <h3>Espaço na nuvem</h3>
      <p className="vazio">Cada parte cabe até {Math.round(LIMITE_DOC / 1024)} KB. A partir de {Math.round(LIMITE_AVISO * 100)}% aparece um aviso no topo, bem antes de faltar espaço.</p>
      <ul className="uso-lista">
        {uso.map((u) => (
          <li key={u.parte}>
            <span>{NOME_PARTE[u.parte]} <small className="vazio">({kb(u.bytes)})</small></span>
            <span className={`uso-barra${u.uso >= LIMITE_AVISO ? ' alto' : ''}`}><span style={{ width: `${Math.max(1, Math.min(100, u.uso * 100))}%` }} /></span>
            <span className="num">{(u.uso * 100).toFixed(u.uso < 0.1 ? 1 : 0)}%</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Voz do cronômetro: a voz do aparelho, com tom, velocidade e teste. */
function EscolherVoz() {
  const { estado, agir } = useEstado();
  const c = estado.config;
  const [vozes, setVozes] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => { void vozesPt().then(setVozes); }, []);
  const tom = c.vozTom ?? 1;
  const mudar = (campos: Partial<EstadoApp['config']>) => agir({ tipo: 'config', campos });
  const testar = () => {
    prepararAudio();
    configurarVoz({ nome: c.vozNome, tom, velocidade: c.vozVelocidade, somFim: c.somFim });
    falar('Bloco concluído. Próxima matéria: Português. Sessenta minutos.');
  };

  return (
    <div className="escolher-voz">
      <label className="linha">Voz do aparelho
        <select value={c.vozNome ?? ''} onChange={(e) => mudar({ vozNome: e.target.value || undefined })}>
          <option value="">Padrão do aparelho</option>
          {vozes.map((v) => <option key={v.name} value={v.name}>{v.name.replace(/^Microsoft |^Google /, '')} ({v.lang})</option>)}
        </select>
      </label>
      <label className="linha">Tom: {tom.toFixed(2).replace('.', ',')}
        <input type="range" min={0.5} max={1.5} step={0.05} value={tom} onChange={(e) => mudar({ vozTom: Number(e.target.value) })} />
      </label>
      <label className="linha">Velocidade: {(c.vozVelocidade ?? 1.05).toFixed(2).replace('.', ',')}
        <input type="range" min={0.7} max={1.4} step={0.05} value={c.vozVelocidade ?? 1.05} onChange={(e) => mudar({ vozVelocidade: Number(e.target.value) })} />
      </label>
      <div className="controles">
        <button className="btn primario" onClick={testar}>Ouvir teste</button>
        <button className="btn" onClick={() => mudar({ vozNome: undefined, vozTom: 1, vozVelocidade: 1.05 })}>Voltar ao padrão</button>
      </div>
    </div>
  );
}

/** Som do fim do bloco: a sirene ou uma música do próprio usuário (arquivo guardado neste aparelho). */
function SomDoFim() {
  const { estado, agir } = useEstado();
  const somFim = estado.config.somFim ?? 'sirene';
  const [nome, setNome] = useState<string | null>(null);
  const [tocando, setTocando] = useState(false);
  useEffect(() => { void lerMusica().then((m) => setNome(m?.nome ?? null)); }, []);
  const escolher = async (f?: File) => {
    if (!f) return;
    await salvarMusica(f);
    await prepararMusica();
    setNome(f.name);
    agir({ tipo: 'config', campos: { somFim: 'musica' } });
  };
  const ouvir = () => {
    if (tocando) { pararAlarme(); setTocando(false); return; }
    prepararAudio();
    tocarParte();
    setTocando(true);
  };
  return (
    <div className="escolher-voz">
      <p className="rotulo">Som no fim do bloco</p>
      <div className="seg seg-cheio">
        <button className="seg-btn" aria-pressed={somFim === 'sirene'} onClick={() => agir({ tipo: 'config', campos: { somFim: 'sirene' } })}>Sirene</button>
        <button className="seg-btn" aria-pressed={somFim === 'musica'} onClick={() => agir({ tipo: 'config', campos: { somFim: 'musica' } })}>Minha música</button>
      </div>
      {somFim === 'musica' && (
        <>
          <p className="vazio">{nome ? <>Música: <strong>{nome}</strong></> : 'Nenhuma música escolhida neste aparelho (toca a sirene).'}</p>
          <label className="btn arquivo">{nome ? 'Trocar música' : 'Escolher música (MP3 do seu aparelho)'}
            <input type="file" accept="audio/*" hidden onChange={(e) => void escolher(e.target.files?.[0])} />
          </label>
          <p className="vazio">Toca quando o bloco acaba e para ao tocar em "Ok" / "Calar a caveira". A voz fala por cima (a música abaixa). O app não traz música: use um arquivo seu. Fica guardada só neste aparelho.</p>
        </>
      )}
      <div className="controles">
        <button className="btn" onClick={ouvir}>{tocando ? 'Parar' : 'Ouvir o som do fim'}</button>
        {somFim === 'musica' && nome && <button className="btn" onClick={async () => { await apagarMusica(); await prepararMusica(); setNome(null); }}>Remover música</button>}
      </div>
    </div>
  );
}

/** Tema deste aparelho: Leve, Noite ou Caveira, e a troca sozinha para o Noite num horário (padrão 19:00 às 06:00). */
function EscolherTema() {
  const { estado } = useEstado();
  const tema = useTema(estado.config.tema);
  const a = useTemaAparelho();
  const inicio = a.inicio ?? INICIO_PADRAO;
  const fim = a.fim ?? FIM_PADRAO;
  return (
    <>
      <p className="rotulo">Tema (só neste aparelho)</p>
      <div className="seg">
        {(['leve', 'noite', 'caveira'] as const).map((t) => (
          <button key={t} className="seg-btn" aria-pressed={tema === t} onClick={() => escolherTema(t)}>
            {t === 'leve' ? 'Leve' : t === 'noite' ? 'Noite 🌙' : 'Caveira ☠'}
          </button>
        ))}
      </div>
      <label className="chave" style={{ marginTop: 10 }}>
        <span>Trocar sozinho para Noite<small>De {inicio} às {fim} fica escuro e de manhã volta ao Leve. A Caveira não troca.</small></span>
        <input type="checkbox" role="switch" checked={!!a.auto}
          onChange={(e) => {
            // Ligando: o tema do dia passa a ser o Leve (a Caveira continua Caveira). Desligando: fica o que está na tela.
            const on = e.target.checked;
            gravarTemaAparelho({ auto: on, mao: undefined, tema: on ? (tema === 'caveira' ? 'caveira' : 'leve') : tema });
          }} />
      </label>
      {a.auto && (
        <div className="grid2 horario-noite">
          <label>Começa às<input type="time" value={inicio} onChange={(e) => e.target.value && gravarTemaAparelho({ inicio: e.target.value, mao: undefined })} /></label>
          <label>Volta ao Leve às<input type="time" value={fim} onChange={(e) => e.target.value && gravarTemaAparelho({ fim: e.target.value, mao: undefined })} /></label>
        </div>
      )}
      {a.auto && a.mao && <p className="vazio">Você escolheu {a.mao.tema === 'noite' ? 'Noite' : 'Leve'} na mão: vale até {new Date(a.mao.ate).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}, depois volta a trocar sozinho.</p>}
    </>
  );
}
