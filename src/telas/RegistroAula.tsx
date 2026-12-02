// Registro da aula ao trocar/parar um bloco do cronômetro:
// PDF (página inicial e final) ou videoaula (até onde assistiu), questões feitas e acertos, teoria finalizada?
// O estado cuida do resto: questões na célula da aula, "onde parei" e fase (Q).

import { useState } from 'react';
import { useEstado } from '../dados/estado';
import { BlocoDoDia } from '../motor/diaEmBlocos';
import { fmtDur } from '../caveira/plano';
import { Grupo, GRUPOS, Materia, MINIMO_QUESTOES_A, RegistroQuestoes } from '../motor/tipos';
import { Celula, leituraDaProxima, proximosPassos } from '../motor/revisao';
import { etapaDaMateria, telaFimDoBloco } from '../motor/etapa';
import { EtapaLinha } from './EtapaLinha';
import { registradoNoDia } from '../motor/analise';
import { paginaParaContinuar, pareiDoRegistro } from '../motor/pareiEm';
import { temasAtivos, voltaGuerrilha } from '../motor/guerrilha';
import { ondePareiDoApp } from './ondeParei';
import { RECURSOS_OCULTOS } from '../recursosOcultos';

export function RegistroAula({ bloco, minutos, inicio, restantes, onFechar, onIrRevisao }: {
  bloco: BlocoDoDia; minutos: number; inicio: string; restantes: number; onFechar: () => void; onIrRevisao?: (materiaId: string) => void;
}) {
  const { estado, agir } = useEstado();
  const m = estado.materias.find((x) => x.id === bloco.materiaId);
  const naFila = m ? m.fila[Math.max(0, m.sessaoAtual - 1)] : undefined;
  // Aula que já vem marcada: a do "Próximo passo" do Hoje (o que o app mandou fazer);
  // sem próximo passo, a do "onde parei"; senão, a da sessão atual.
  const pend = m ? proximosPassos(m, estado.registros) : [];
  // Sessão atual fechada e nada pendente: o Hoje mostra a leitura da aula nova ("Começar leitura"). É essa a aula do bloco.
  const lerNova = m ? leituraDaProxima(m, estado.registros) : null;
  const padrao = pend[0]?.aula?.id ?? lerNova?.id ?? ondePareiDoApp(m)?.aulaId ?? (naFila?.tipo === 'aula' ? naFila.aulaId : m?.aulas[0]?.id);
  // Sessão do ciclo deste bloco (acabou de ser gravada): a observação fica nela, no Histórico.
  const sessao = [...estado.sessoes].reverse().find((s) => s.materiaId === bloco.materiaId && s.inicio === inicio && s.minutos === minutos);
  const [obs, setObs] = useState('');
  const salvarObs = (aula?: string) => { if (obs.trim() && sessao) agir({ tipo: 'anotar', alvo: 'sessao', id: sessao.id, obs: obs.trim(), aulaId: aula }); };
  // Etapa da aula: a mesma regra do Hoje decide qual tela abre (motor/etapa.ts).
  const etapa = m ? etapaDaMateria(m, estado.registros) : null;
  // Na tela de leitura, a aula que já vem marcada é a que ele está lendo (a da etapa), não a de uma revisão atrasada.
  const aulaInicial = etapa?.aula?.id ?? padrao ?? '';
  const [aulaId, setAulaId] = useState(aulaInicial);
  const [material, setMaterial] = useState<'pdf' | 'video'>('pdf');
  // Página inicial: onde ele parou nesta aula (Parei em); senão, a que o app anotou (12/11/2026).
  const [pagIni, setPagIni] = useState(paginaParaContinuar(m?.pareiEm, aulaInicial, !lerNova ? ondePareiDoApp(m)?.paginaInicio : undefined));
  const [pagFim, setPagFim] = useState('');
  const [video, setVideo] = useState('');
  // Questão do meio do PDF (só para o Parei em; não conta em nada).
  const [questaoPdf, setQuestaoPdf] = useState('');
  const [grupo, setGrupo] = useState<Grupo>(pend[0]?.grupo ?? (!lerNova && bloco.tipo === 'revisao' ? 'B' : 'A'));
  const [feitas, setFeitas] = useState('');
  const [acertos, setAcertos] = useState('');
  // "Terminou a teoria?": sem resposta pronta. Ele escolhe Sim ou Ainda não (10/11/2026).
  const [teoria, setTeoria] = useState<boolean | null>(null);
  const [naoConcluir, setNaoConcluir] = useState(false);
  const [tela, setTela] = useState(etapa ? telaFimDoBloco(etapa) : 'leitura');
  // Teoria da aula escolhida já terminou (fase Questões, ou Grupo A começado/feito): não pergunta de novo.
  const jaTerminada = !!etapa && (etapa.tipo === 'questoesA' || etapa.tipo === 'revisoes') && etapa.aula?.id === aulaId;
  // Questões feitas e acertos só com a teoria terminada. Lendo ainda: só a questão onde parou.
  const contaQuestoes = jaTerminada || teoria === true;
  const f = contaQuestoes ? Number(feitas) || 0 : 0;
  const a = contaQuestoes ? Number(acertos) || 0 : 0;
  // Parei em: sai das páginas e da questão daqui de cima (antes eram campos repetidos embaixo).
  const salvarParei = () => {
    const parei = pareiDoRegistro({ aulaId, material, pagIni, pagFim, video, questao: contaQuestoes ? '' : questaoPdf }, new Date().toLocaleDateString('sv-SE'));
    if (parei) agir({ tipo: 'pareiEm', materiaId: bloco.materiaId, sessaoId: sessao?.id, parei });
  };
  const valido = a <= f && (pagFim === '' || pagIni === '' || Number(pagFim) >= Number(pagIni)) && (jaTerminada || teoria !== null);
  const pct = f > 0 ? Math.round((a / f) * 100) : null;

  const salvar = () => {
    agir({
      tipo: 'registrarAula',
      r: {
        materiaId: bloco.materiaId, aulaId: aulaId || undefined, material,
        paginaInicio: pagIni ? Number(pagIni) : undefined, paginaFim: pagFim ? Number(pagFim) : undefined,
        video: video || undefined, grupo, feitas: f, acertos: a, teoriaFinalizada: jaTerminada || teoria === true, minutos, sessaoId: sessao?.id,
        ...(f > 0 && naoConcluir ? { naoConcluir: true } : {}),
      },
    });
    salvarObs(aulaId || undefined);
    salvarParei();
    onFechar();
  };

  if (!m) return null;
  if (m.modo === 'guerrilha') return <RegistroGuerrilha m={m} bloco={bloco} minutos={minutos} restantes={restantes} onFechar={onFechar} />;

  if (!etapa) return null;
  // Lendo, mas com revisão atrasada: o bloco pode ter sido leitura ou revisão. O app pergunta, não adivinha.
  if (tela === 'perguntar') {
    return (
      <div className="alerta registro-aula" role="dialog">
        <div className="alerta-card form">
          <p className="rotulo">Fim do bloco · {bloco.rotulo} · {fmtDur(minutos * 60)}{restantes > 0 ? ` · mais ${restantes} depois` : ''}</p>
          <h3>O que você fez neste bloco?</h3>
          <EtapaLinha etapa={etapa} />
          <div className="escolha-bloco">
            <button className="btn primario" onClick={() => setTela('leitura')}>
              Li a teoria{etapa.aula ? ` · ${etapa.aula.rotulo}` : ''}
            </button>
            <button className="btn" onClick={() => setTela('questoes')}>
              Fiz revisão atrasada{pend[0]?.aula ? ` · ${pend[0].grupo} · ${pend[0].aula.rotulo}` : ''}
            </button>
          </div>
          <div className="controles">
            <button className="btn" onClick={onFechar}>Pular</button>
          </div>
        </div>
      </div>
    );
  }
  // Questões do Grupo A ou revisão (B, C, D): só feitas, acertos e "Ainda não concluir". Sem página nem "teoria".
  if (tela === 'questoes') {
    return (
      <RegistroRevisao m={m} bloco={bloco} minutos={minutos} restantes={restantes} sessaoId={sessao?.id} pend={pend}
        onFechar={onFechar} onIrRevisao={onIrRevisao} onLeitura={() => setTela('leitura')} topo={<EtapaLinha etapa={etapa} />} />
    );
  }
  return (
    <div className="alerta registro-aula" role="dialog">
      <div className="alerta-card form">
        <p className="rotulo">Registrar aula · {bloco.rotulo} · {fmtDur(minutos * 60)}{restantes > 0 ? ` · mais ${restantes} depois` : ''}</p>
        <h3>O que você estudou?</h3>
        <EtapaLinha etapa={etapa} />

        <label className="linha">Aula
          <select value={aulaId} onChange={(e) => { setAulaId(e.target.value); setPagIni(paginaParaContinuar(m.pareiEm, e.target.value, undefined)); }}>
            {m.aulas.filter((x) => !x.apagado).map((x) => <option key={x.id} value={x.id}>{x.rotulo}{x.curso ? ` (${x.curso})` : ''} — {x.tema}</option>)}
          </select>
        </label>

        <div className="seg seg-cheio" style={{ marginTop: 10 }}>
          <button className="seg-btn" aria-pressed={material === 'pdf'} onClick={() => setMaterial('pdf')}>PDF</button>
          <button className="seg-btn" aria-pressed={material === 'video'} onClick={() => setMaterial('video')}>Videoaula</button>
        </div>

        {material === 'pdf' ? (
          <div className="grid2">
            <label>Página inicial<input inputMode="numeric" value={pagIni} onChange={(e) => setPagIni(e.target.value.replace(/\D/g, ''))} /></label>
            <label>Página final<input inputMode="numeric" value={pagFim} onChange={(e) => setPagFim(e.target.value.replace(/\D/g, ''))} /></label>
          </div>
        ) : (
          <label className="linha">Até onde assistiu
            <input type="text" value={video} onChange={(e) => setVideo(e.target.value)} placeholder="ex.: vídeo 3, 12 min" />
          </label>
        )}

        {jaTerminada ? (
          <p className="teoria-pronta">Teoria desta aula: <strong>já terminada</strong>. Continua na fase Questões.</p>
        ) : (
          <>
            <p className="rotulo" style={{ marginTop: 12 }}>Terminou a teoria desta aula?</p>
            <div className="seg seg-cheio">
              <button className="seg-btn" aria-pressed={teoria === false} onClick={() => setTeoria(false)}>Ainda não</button>
              <button className="seg-btn" aria-pressed={teoria === true} onClick={() => setTeoria(true)}>Sim, terminei</button>
            </div>
            <p className="vazio">{teoria === null ? 'Escolha uma das duas para salvar.' : teoria ? 'A aula passa para a fase Questões (Grupo A).' : 'A aula continua em Leitura.'}</p>
          </>
        )}

        {/* Lendo ainda: só a questão do meio do PDF, para saber onde voltar (12/11/2026). */}
        {teoria === false && !jaTerminada && (
          <>
            <label className="linha">Questão onde parou (opcional)
              <input inputMode="numeric" value={questaoPdf} onChange={(e) => setQuestaoPdf(e.target.value.replace(/\D/g, ''))} />
            </label>
            <p className="vazio">A página e a questão ficam no "Parei em" do Hoje. Não contam questão nem mudam a revisão.</p>
          </>
        )}

        {contaQuestoes && (
          <div className="grid2">
            <label>Questões feitas<input inputMode="numeric" value={feitas} onChange={(e) => setFeitas(e.target.value.replace(/\D/g, ''))} /></label>
            <label>Acertos<input inputMode="numeric" value={acertos} onChange={(e) => setAcertos(e.target.value.replace(/\D/g, ''))} /></label>
          </div>
        )}
        {f > 0 && (
          <>
            <p className="resumo-acerto"><strong>{pct}%</strong> de acerto · {f - a} {f - a === 1 ? 'erro' : 'erros'}</p>
            <p className="rotulo" style={{ marginTop: 12 }}>Contam em qual grupo da Revisão?</p>
            <div className="seg seg-cheio seg-4">
              {GRUPOS.map((g) => (
                <button key={g} className="seg-btn" aria-pressed={grupo === g} onClick={() => setGrupo(g)}>{g}</button>
              ))}
            </div>
            {/* Fez poucas questões e vai continuar depois. */}
            <label className="chave">
              <span>Ainda não concluir<small>Os números somam, mas a tarefa continua pendente</small></span>
              <input type="checkbox" role="switch" checked={naoConcluir} onChange={(e) => setNaoConcluir(e.target.checked)} />
            </label>
          </>
        )}
        {a > f && <p className="aviso-baixa">Acertos não pode ser maior que feitas.</p>}

        <label className="linha">Observações (opcional)
          <textarea rows={2} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Fica no Histórico e aparece no Hoje" />
        </label>

        <div className="controles">
          <button className="btn primario" disabled={!valido} onClick={salvar}>Salvar</button>
          <button className="btn" onClick={onFechar}>Pular</button>
        </div>
        {pend.length > 0 && <button className="link" onClick={() => setTela('questoes')}>Não é isso: fiz questões ou revisão neste bloco</button>}
      </div>
    </div>
  );
}

/**
 * Fim do bloco quando era revisão: já vem a revisão do próximo passo,
 * com questões feitas, acertos, "Ainda não concluir" e observação. Sem página nem questão do Parei em.
 * Em cima, o que já entrou hoje na matéria (ex.: pelo TEC), para ele não lançar duas vezes.
 */
function RegistroRevisao({ m, bloco, minutos, restantes, sessaoId, pend, onFechar, onIrRevisao, onLeitura, topo }: {
  m: Materia; bloco: BlocoDoDia; minutos: number; restantes: number; sessaoId?: string; pend: Celula[];
  onFechar: () => void; onIrRevisao?: (materiaId: string) => void; onLeitura: () => void; topo?: React.ReactNode;
}) {
  const { estado, agir } = useEstado();
  const [escolha, setEscolha] = useState(0);
  const c = pend[escolha] as Celula | undefined;
  const partes = c?.aula?.partesObrigatorias ?? [];
  const [parte, setParte] = useState<string | undefined>(c?.faltam[0] ?? partes[0]);
  const [feitas, setFeitas] = useState('');
  const [acertos, setAcertos] = useState('');
  const [naoConcluir, setNaoConcluir] = useState(false);
  const [obs, setObs] = useState('');
  const f = Number(feitas) || 0;
  const a = Number(acertos) || 0;
  const temNumeros = feitas !== '' && acertos !== '';
  const valido = !!c?.aula && temNumeros && a <= f;
  const jaHoje = registradoNoDia(m.id, estado.registros, new Date().toLocaleDateString('sv-SE'));
  const rotuloAula = (id: string) => m.aulas.find((x) => x.id === id)?.rotulo ?? id;
  const deOnde = (r: RegistroQuestoes) => (RECURSOS_OCULTOS.tec && r.tecSessao ? (r.tecSessao.startsWith('notes-') ? ' · Notes' : ' · TEC') : '');

  const escolher = (i: number) => {
    setEscolha(i);
    const nova = pend[i];
    setParte(nova?.faltam[0] ?? nova?.aula?.partesObrigatorias?.[0]);
  };
  // A observação fica na sessão do bloco (Histórico e "Última anotação"), como antes.
  const salvarObs = () => {
    if (obs.trim() && sessaoId) agir({ tipo: 'anotar', alvo: 'sessao', id: sessaoId, obs: obs.trim(), aulaId: c?.aula?.id });
  };
  const salvar = () => {
    if (valido && c?.aula) {
      agir({ tipo: 'registrarQuestoes', materiaId: m.id, aulaId: c.aula.id, grupo: c.grupo, feitas: f, acertos: a, parte: partes.length ? parte : undefined, sessaoEstudoId: sessaoId, naoConcluir });
    }
    salvarObs();
    onFechar();
  };

  return (
    <div className="alerta registro-aula" role="dialog">
      <div className="alerta-card form">
        <p className="rotulo">Fim do bloco · {bloco.rotulo} · {fmtDur(minutos * 60)}{restantes > 0 ? ` · mais ${restantes} depois` : ''}</p>
        <h3>{c?.grupo === 'A' ? 'Registrar as questões (Grupo A)' : 'Registrar a revisão'}</h3>
        {topo}

        {jaHoje.length > 0 && (
          <div className="ja-hoje">
            <p className="rotulo">Hoje você já registrou em {m.nome}:</p>
            <p className="chips">
              {jaHoje.map((r) => (
                <span key={r.id} className="chip">{r.grupo} · {rotuloAula(r.aulaId)} · {r.acertos}/{r.feitas}{deOnde(r)}</span>
              ))}
            </p>
            <p className="vazio">Se as questões deste bloco já estão aí, não lance de novo: aperte Pular.</p>
          </div>
        )}

        {c?.aula ? (
          <>
            {pend.length > 1 && (
              <>
                <p className="rotulo" style={{ marginTop: 12 }}>O que você fez?</p>
                <div className="seg revisao-opcoes">
                  {pend.map((x, i) => (
                    <button key={`${x.posicao}${x.grupo}`} className="seg-btn" aria-pressed={i === escolha} onClick={() => escolher(i)}>
                      {x.grupo} · {x.aula?.rotulo ?? '—'}
                    </button>
                  ))}
                </div>
              </>
            )}
            <p className="revisao-alvo"><strong>{c.grupo} · {c.aula.rotulo}{c.aula.curso ? ` (${c.aula.curso})` : ''}</strong> — {c.aula.tema}</p>
            {partes.length > 0 && (
              <select value={parte} onChange={(e) => setParte(e.target.value)}>
                {partes.map((p) => <option key={p}>{p}</option>)}
              </select>
            )}
            <div className="grid2">
              <label>Questões feitas<input inputMode="numeric" value={feitas} onChange={(e) => setFeitas(e.target.value.replace(/\D/g, ''))} /></label>
              <label>Acertos<input inputMode="numeric" value={acertos} onChange={(e) => setAcertos(e.target.value.replace(/\D/g, ''))} /></label>
            </div>
            {temNumeros && f > 0 && a <= f && (
              <p className="resumo-acerto"><strong>{Math.round((a / f) * 100)}%</strong> de acerto · {f - a} {f - a === 1 ? 'erro' : 'erros'}</p>
            )}
            {acertos !== '' && a > f && <p className="aviso-baixa">Acertos não pode ser maior que feitas.</p>}
            {c.faltamQuestoes !== undefined && <p className="vazio">Já tem {c.feitas} de {MINIMO_QUESTOES_A} questões no Grupo A. Faltam {c.faltamQuestoes}.</p>}
            {c.emAndamento && <p className="vazio">Em andamento: já tem {c.acertos}/{c.feitas}. Salvar sem marcar abaixo conclui.</p>}
            <label className="chave">
              <span>Ainda não concluir<small>Os números somam, mas {c.grupo === 'A' ? 'o Grupo A' : 'a revisão'} continua pendente</small></span>
              <input type="checkbox" role="switch" checked={naoConcluir} onChange={(e) => setNaoConcluir(e.target.checked)} />
            </label>
          </>
        ) : (
          <p className="vazio">Nenhuma revisão pendente em {m.nome} agora.</p>
        )}

        <label className="linha">Observações (opcional)
          <textarea rows={2} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Fica no Histórico e aparece no Hoje" />
        </label>
        <div className="controles">
          <button className="btn primario" disabled={!valido && !(obs.trim() && !feitas && !acertos)} onClick={salvar}>Salvar</button>
          <button className="btn" onClick={() => { salvarObs(); onFechar(); }}>Pular</button>
        </div>
        {c?.emAndamento && (
          <button className="btn concluir" onClick={() => { agir({ tipo: 'marcarConclusao', materiaId: m.id, aulaId: c.aula!.id, grupo: c.grupo, concluir: true }); salvarObs(); onFechar(); }}>
            ✓ Concluir agora (sem questões novas)
          </button>
        )}
        <button className="link" onClick={() => { salvarObs(); onFechar(); onIrRevisao?.(m.id); }}>Abrir a Revisão</button>
        <button className="link" onClick={onLeitura}>Não é isso: estudei aula (leitura) neste bloco</button>
      </div>
    </div>
  );
}

/** Fim do bloco de uma matéria em Tática de Guerrilha: assunto + questões (vai para o registro da guerrilha). */
function RegistroGuerrilha({ m, bloco, minutos, restantes, onFechar }: {
  m: Materia; bloco: BlocoDoDia; minutos: number; restantes: number; onFechar: () => void;
}) {
  const { estado, agir } = useEstado();
  const aba = m.abaGuerrilha ?? '';
  const temas = temasAtivos(estado.temas).filter((t) => t.aba === aba);
  const volta = voltaGuerrilha(temas, estado.registrosGuerrilha, estado.config.guerrilhaVolta);
  const padrao = estado.config.guerrilhaEscolha?.[aba] ?? volta.proximo?.id ?? volta.temas[0]?.id ?? '';
  const [temaId, setTemaId] = useState(padrao);
  const [feitas, setFeitas] = useState('');
  const [acertos, setAcertos] = useState('');
  const f = Number(feitas) || 0;
  const a = Number(acertos) || 0;
  const pct = f > 0 ? Math.round((a / f) * 100) : null;
  const pctTema = (inc: number | null) => (inc === null ? '' : ` · ${inc.toLocaleString('pt-BR')}%`);
  const dataBr = (d: string) => d.split('-').reverse().slice(0, 2).join('/');

  const salvar = () => {
    agir({ tipo: 'registrarGuerrilha', temaId, feitas: f, acertos: a });
    onFechar();
  };

  return (
    <div className="alerta registro-aula" role="dialog">
      <div className="alerta-card form">
        <p className="rotulo">Registrar Tática de Guerrilha · {bloco.rotulo} · {fmtDur(minutos * 60)}{restantes > 0 ? ` · mais ${restantes} depois` : ''}</p>
        <h3>Qual assunto você fez?</h3>
        <p className="volta-resumo"><strong>Volta {volta.numero}:</strong> {volta.feitos.size} de {volta.temas.length} assuntos feitos</p>

        <label className="linha">Assunto
          <select value={temaId} onChange={(e) => setTemaId(e.target.value)}>
            <optgroup label={`Volta ${volta.numero} (do maior % para o menor)`}>
              {volta.temas.map((t) => (
                <option key={t.id} value={t.id}>
                  {volta.feitos.has(t.id) ? '✓ ' : ''}{t.nome}{pctTema(t.incidencia)}{volta.feitos.has(t.id) ? ` · feito ${dataBr(volta.feitos.get(t.id)!)}` : ''}
                </option>
              ))}
            </optgroup>
            {volta.fora.length > 0 && (
              <optgroup label="Fora da volta">
                {volta.fora.map((t) => <option key={t.id} value={t.id}>{t.nome}{pctTema(t.incidencia)}</option>)}
              </optgroup>
            )}
          </select>
        </label>

        <div className="grid2">
          <label>Questões feitas<input inputMode="numeric" value={feitas} onChange={(e) => setFeitas(e.target.value.replace(/\D/g, ''))} /></label>
          <label>Acertos<input inputMode="numeric" value={acertos} onChange={(e) => setAcertos(e.target.value.replace(/\D/g, ''))} /></label>
        </div>
        {f > 0 && <p className="resumo-acerto"><strong>{pct}%</strong> de acerto · {f - a} {f - a === 1 ? 'erro' : 'erros'}</p>}
        {a > f && <p className="aviso-baixa">Acertos não pode ser maior que feitas.</p>}
        <p className="vazio">Vai para o registro da Tática de Guerrilha (com a data de hoje) e o assunto ganha o ✓ nesta volta.</p>

        <div className="controles">
          <button className="btn primario" disabled={!temaId || f === 0 || a > f} onClick={salvar}>Salvar</button>
          <button className="btn" onClick={onFechar}>Pular</button>
        </div>
      </div>
    </div>
  );
}
