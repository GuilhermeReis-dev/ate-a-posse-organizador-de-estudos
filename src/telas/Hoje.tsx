// Tela "Hoje": responde numa tela só "o que eu faço agora?".
// Tudo numa tela: matéria da vez, aula, questões, revisão e cronômetro.

import { PrimeirosPassos } from './Ajuda';
import { useEffect, useRef, useState } from 'react';
import { configurarVoz, prepararMusica } from '../caveira/som';
import { Cronometro, InfoBloco } from '../caveira/Cronometro';
import { fmtDur } from '../caveira/plano';
import { EstadoCiclo } from '../motor/ciclo';
import { EMOJI, faixa, metaMateria } from './faixas';
import { RegistroAula } from './RegistroAula';
import { AvisoLinkTec, RegistroTec } from './RegistroTec';
import { lerLinkTec } from '../motor/linkTec';
import { RECURSOS_OCULTOS } from '../recursosOcultos';
import { BlocoDoDia } from '../motor/diaEmBlocos';
import { useEstado } from '../dados/estado';
import { useTema } from '../dados/temaAparelho';
import { faltaNoAtual, slotAtual } from '../motor/ciclo';
import { montarDia } from '../motor/diaEmBlocos';
import { assuntoDaVez, resumir, TemaGuerrilha, temasAtivos, voltaGuerrilha } from '../motor/guerrilha';
import { Celula, emLeitura, pendentesParaHoje, proximaSessao, proximosPassos, sessaoAtualFechada, teoriaFinalizada } from '../motor/revisao';
import { Aula, Grupo, Materia, MINIMO_QUESTOES_A } from '../motor/tipos';
import { lerCadernoNotes, linkAbrirNotes } from '../motor/linkNotes';
import { EditarTema } from './GuerrilhaTema';
import { ondePareiDoApp } from './ondeParei';
import { diasAteProva, doApp, ultimaObservacao } from '../motor/analise';
import { pareiNoCartao, textoPareiCartao } from '../motor/pareiEm';
import { TOLERANCIA_PADRAO } from '../motor/blocoInteiro';
import { blocosFeitosNoDia, diaDeEstudo, minutosNoDia, montarPorConfig, textoHoras } from '../motor/metaHoras';
import { fraseDeHoje } from './frases';
import { etapaDaMateria } from '../motor/etapa';
import { EtapaLinha } from './EtapaLinha';


export function Hoje({ irParaRevisao, chegouLink, irParaMaterias }: { irParaRevisao?: (materiaId: string) => void; chegouLink?: () => void; irParaMaterias?: () => void } = {}) {
  const { estado, agir } = useEstado();
  // Abre sozinho se ficou um cronômetro em andamento (app recarregado ou fechado sem querer).
  const [cronometro, setCronometro] = useState(() => {
    try { return !!localStorage.getItem('ciclo-estudos:cronometro'); } catch { return false; }
  });
  const [registrando, setRegistrando] = useState<Celula | null>(null);
  const [trocando, setTrocando] = useState(false);
  const [telaCheia, setTelaCheia] = useState(false);
  const [substituindo, setSubstituindo] = useState(false);
  const [aRegistrar, setARegistrar] = useState<{ bloco: BlocoDoDia; minutos: number; inicio: string }[]>([]);
  const [retomar, setRetomar] = useState(0);
  // Link da extensão (#registrar?...): abre a tela de conferir e limpa o endereço, para F5 não abrir de novo.
  const [linkTec, setLinkTec] = useState(() => (RECURSOS_OCULTOS.tec ? lerLinkTec(window.location.hash) : null));
  useEffect(() => {
    const ler = () => {
      if (!RECURSOS_OCULTOS.tec) return;
      const l = lerLinkTec(window.location.hash);
      if (!l) return;
      setLinkTec(l);
      chegouLink?.(); // aba já aberta em outra tela: volta para o Hoje, senão o aviso fica escondido
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    };
    ler();
    window.addEventListener('hashchange', ler);
    return () => window.removeEventListener('hashchange', ler);
  }, []);
  const tinhaRegistro = useRef(false);
  // Voz do cronômetro escolhida em Ajustes.
  const { vozNome, vozTom, vozVelocidade, somFim } = estado.config;
  // Cronômetro: Caveira tem a caveira; Leve e Noite usam o anel com a porcentagem.
  const temaCrono = useTema(estado.config.tema) === 'caveira' ? 'caveira' : 'leve';
  useEffect(() => {
    configurarVoz({ nome: vozNome, tom: vozTom, velocidade: vozVelocidade, somFim });
  }, [vozNome, vozTom, vozVelocidade, somFim]);
  useEffect(() => { void prepararMusica(); }, []);
  useEffect(() => {
    if (aRegistrar.length) tinhaRegistro.current = true;
    else if (tinhaRegistro.current) { tinhaRegistro.current = false; setRetomar((n) => n + 1); }
  }, [aRegistrar.length]);

  const slot = slotAtual(estado.ciclo);
  const materia = estado.materias.find((m) => m.id === slot?.materiaId);
  const diasProva = diasAteProva(estado.config.dataProva, new Date().toLocaleDateString('sv-SE'));
  const textoProva = diasProva === null || diasProva < 0 ? null : diasProva === 0 ? 'A prova é hoje' : diasProva === 1 ? 'Falta 1 dia para a prova' : `Faltam ${diasProva} dias para a prova`;
  if (!slot || !materia) {
    return (
      <div className="tela tela-hoje">
        {textoProva && <p className="vazio faixa-prova">{textoProva}</p>}
        <p className="vazio">Cadastre suas matérias na aba Matérias.</p>
        {irParaMaterias && <button className="btn primario" onClick={irParaMaterias}>Ir para Matérias</button>}
        <PrimeirosPassos aberto />
      </div>
    );
  }

  const falta = faltaNoAtual(estado.ciclo);
  const todasPend = pendentesParaHoje(materia, estado.registros);
  // Lendo a teoria: as questões (A) e revisões da sessão atual só aparecem depois de "Teoria finalizada".
  // Atrasadas de sessões anteriores continuam aparecendo.
  // Grupo A da aula atual feito ou nulo = teoria finalizada, mesmo com "leitura" anotado.
  const lendo = emLeitura(materia, estado.registros);
  const fila = proximosPassos(materia, estado.registros);
  const escondidas = todasPend.length - fila.length;
  // Sequência (igual à Revisão): linha da tabela (vence) e, na linha, A → B → C → D. Só o próximo cartão aparece.
  const onde = ondePareiDoApp(materia); // o de fora do app não vale; some da tela, mas ainda guarda aula e fase
  const ultima = ultimaObservacao(materia.id, estado.sessoes, estado.registros);
  const aulaOnde = materia.aulas.find((a) => a.id === onde?.aulaId);
  // Lendo: depois das atrasadas, o próximo passo é a LEITURA da aula (não "Grupo A").
  // As questões (A) e as revisões da sessão aparecem quando a teoria terminar.
  const itemA = materia.fila[Math.max(0, materia.sessaoAtual - 1)];
  const aulaLeitura = aulaOnde ?? (itemA?.tipo === 'aula' ? materia.aulas.find((a) => a.id === itemA.aulaId) : undefined);
  const mostrarLeitura = lendo && fila.length === 0;
  const proximo = fila[0];
  const depois = (fila.length - (proximo ? 1 : 0)) + (lendo ? escondidas + (proximo ? 1 : 0) : 0);
  const restantes = fila.slice(1);
  const prox = proximaSessao(materia, estado.registros);
  const fechada = sessaoAtualFechada(materia, estado.registros);
  // Sessão atual fechada e nada mais a fazer: o próximo passo é a próxima sessão.
  // Só mostra; a sessão abre quando ele aperta o botão do cartão (nada muda nos dados antes disso).
  const proximaComoPasso = materia.modo !== 'guerrilha' && fechada && !proximo && !mostrarLeitura && prox.sessao !== null;
  // "Depois deste" em forma de lista: o que vem depois da leitura, item por item.
  // Em leitura: as questões (A) e revisões da sessão atual que esperam a teoria.
  const depoisDaTeoria = lendo ? todasPend.filter((c) => c.vence >= materia.sessaoAtual) : [];
  // Antes de abrir a próxima sessão: o A da aula nova e as revisões que ainda faltam.
  const revisoesProxima = proximaComoPasso ? prox.revisoes.filter((c) => c.status === 'pendente' || c.status === 'parcial' || c.status === 'futuro') : [];
  const depoisProxima = proximaComoPasso ? (prox.aulaNova ? 1 : 0) + revisoesProxima.length : 0;
  // Dia por blocos ou por horas (Ajustes; horas). O que já estudou hoje conta para as horas.
  // Desde 19/11/2026: os blocos já feitos hoje saem da conta; o dia vira às 3h (diaDeEstudo).
  const hojeEstudo = diaDeEstudo(new Date().toISOString());
  const diaCfg = montarPorConfig(estado.ciclo, estado.config, minutosNoDia(estado.sessoes, hojeEstudo), blocosFeitosNoDia(estado.sessoes, hojeEstudo));
  const dia = montarDia(estado.ciclo, estado.materias, diaCfg.blocos);
  const ocultarDepois = !!estado.config.ocultarDepois;
  const rotuloGrupo = estado.config.rotuloGrupo ?? 'letra';
  // Parei em dentro do cartão do próximo passo (05/11/2026). Sem cartão, aparece sozinho embaixo do título.
  // Desde 06/11/2026: só página e questão em destaque, a data embaixo; a aula só se não for a do cartão.
  // Desde 13/11/2026: no cartão, só aparece se o cartão for da aula em que foi salvo.
  const pe = materia.pareiEm;
  const parei = (aulaDoCartao?: string, semCartao = false) => pe && (semCartao || pareiNoCartao(pe, aulaDoCartao)) ? (
    <div className="parei-cartao">
      <div className="parei-texto">
        <span className="parei-rotulo">Parei em</span>
        <strong className="parei-onde">{textoPareiCartao(pe, aulaDoCartao, rotuloAulaDe(materia, pe.aulaId))}</strong>
        <small className="parei-data">anotado em {dataCurta(pe.data)}</small>
      </div>
      <button
        className="btn pequeno parei-tirar"
        title="Apaga este marcador da tela. O Histórico continua com ele."
        onClick={() => { if (window.confirm('Limpar o "Parei em"? O Histórico continua com ele.')) agir({ tipo: 'pareiEm', materiaId: materia.id, parei: null }); }}
      >Limpar</button>
    </div>
  ) : null;
  const mudarFase = (fase: 'leitura' | 'questoes') => {
    const aulaId = onde?.aulaId ?? (itemA?.tipo === 'aula' ? itemA.aulaId : undefined);
    agir({ tipo: 'ondeParei', materiaId: materia.id, ondeParei: { ...(onde ?? {}), aulaId, fase, data: new Date().toLocaleDateString('sv-SE') } });
  };

  return (
    <div className="tela tela-hoje">
      {textoProva && !cronometro && <p className="vazio faixa-prova">{textoProva}</p>}
      {cronometro ? (
        <Cronometro
            blocos={dia}
            som={estado.config.som}
            voz={estado.config.voz}
            tema={temaCrono}
            minutosRevisao={estado.config.minutosRevisao ?? 45}
            toleranciaBloco={estado.config.toleranciaBloco ?? TOLERANCIA_PADRAO}
            metaMin={diaCfg.meta?.marcaMin ?? null}
            metaTexto={estado.config.horasNoDia ? textoHoras(estado.config.horasNoDia * 60) : undefined}
            onSessao={({ inicio, minutos, encerrar, tipo }) =>
              agir({ tipo: 'terminarEstudo', inicio, minutos, encerrar, tipos: tipo === 'revisao' ? ['revisao'] : [], aulaId: onde?.aulaId })
            }
            onFechar={() => { setCronometro(false); setTelaCheia(false); }}
            onRegistrar={(b) => setARegistrar((x) => [...x, ...b])}
            retomar={retomar}
            embutido={!telaCheia}
            onTelaCheia={() => setTelaCheia(!telaCheia)}
            info={(b) => {
              const mb = estado.materias.find((x) => x.id === b.materiaId);
              if (!mb) return undefined;
              const u = ultimaObservacao(mb.id, estado.sessoes, estado.registros);
              const linhas: InfoBloco[] = [];
              // Parei em fica dentro do cartão da aula, no "O que fazer em".
              if (u) linhas.push({ rotulo: ['Última anotação', rotuloAulaDe(mb, u.aulaId), dataCurta(u.data)].filter(Boolean).join(' · '), texto: u.texto });
              else if (mb.modo === 'guerrilha') linhas.push({ texto: `${mb.nome}: Tática de Guerrilha` });
              return linhas;
            }}
          />
      ) : (
      <section className="painel agora">
        <p className="rotulo">Agora no ciclo</p>
        <h2 className="titulo-materia">{slot.rotulo}</h2>
        <p className="tempo-materia">
          <strong>{estado.ciclo.minutosFeitos}</strong> de {slot.minutos} min · faltam <strong>{falta} min</strong>
        </p>
        <div className="barra"><span style={{ width: `${(estado.ciclo.minutosFeitos / slot.minutos) * 100}%` }} /></div>
        {ultima && (
          <div className="ultima-anot">
            <p className="ultima-meta">
              <span className="parei-rotulo">Última anotação</span>
              {rotuloAulaDe(materia, ultima.aulaId) ? ` · ${rotuloAulaDe(materia, ultima.aulaId)}` : ''}
              {` · ${dataCurta(ultima.data)}`}
            </p>
            <p className="ultima-texto">{ultima.texto}</p>
          </div>
        )}
        {/* Teoria da aula atual já terminou (A feito, nulo ou começado): só questões/revisão, sem escolher fase. */}
        {materia.modo !== 'guerrilha' && !teoriaFinalizada(materia, estado.registros) && (
          <div className="fase-linha">
            <span className="vazio">Fase:</span>
            <div className="seg seg-pequeno">
              <button className="seg-btn" aria-pressed={lendo} onClick={() => mudarFase('leitura')}>Leitura</button>
              <button className="seg-btn" aria-pressed={!lendo} onClick={() => mudarFase('questoes')}>Questões</button>
            </div>
          </div>
        )}
        <div className="controles">
          <button className="btn primario" onClick={() => setCronometro(true)} title="Abre o cronômetro para marcar o tempo de estudo desta matéria">Estudar</button>
          <button className="btn" onClick={() => setTrocando(true)}>Trocar matéria</button>
        </div>
        <p className="vazio">Estudar abre o cronômetro e conta o tempo. Não muda a aula nem a sessão.</p>
        {estado.substituicao && <AvisoSubstituicao />}
        {RECURSOS_OCULTOS.recursosEmTeste && estado.config.testeSubstituir && !estado.substituicao && (
          <div className="controles"><button className="btn btn-teste" onClick={() => setSubstituindo(true)}>Substituir matéria (teste)</button></div>
        )}
        <blockquote className="frase-dia frase-hoje">
          <span className="frase-rotulo">Frase do dia</span>
          {fraseDeHoje()}
        </blockquote>
      </section>
      )}

      <section className="painel">
        <h3>O que fazer em {materia.nome}</h3>
        {/* Etapa da aula sempre à vista, também com o cronômetro aberto. */}
        <EtapaLinha etapa={etapaDaMateria(materia, estado.registros)} />
        {!proximo && !mostrarLeitura && !proximaComoPasso && materia.modo !== 'guerrilha' && <p className="vazio">Nada para fazer agora nesta matéria.</p>}
        {!proximo && !mostrarLeitura && !proximaComoPasso && parei(undefined, true)}
        {(proximo || mostrarLeitura || proximaComoPasso) && <p className="rotulo rotulo-secao">Próximo passo</p>}
        <ul className="tarefas">
          {proximo && <Tarefa key={`${proximo.posicao}${proximo.grupo}`} materiaId={materia.id} c={proximo} onRegistrar={() => setRegistrando(proximo)} parei={parei(proximo.aula?.id)} />}
          {mostrarLeitura && (
            <li className="tarefa leitura">
              <div className="tarefa-topo">
                <div className="tarefa-grupo extenso">Leitura</div>
                <p className="tarefa-titulo">
                  <strong>{aulaLeitura ? `${aulaLeitura.rotulo}${aulaLeitura.curso ? ` (${aulaLeitura.curso})` : ''}` : 'Aula nova'}</strong>
                  {aulaLeitura && <span>{aulaLeitura.tema}</span>}
                </p>
              </div>
              <p className="chips">
                <span className="chip">{aulaLeitura?.fonteA === 'site' ? 'Site' : 'PDF'}</span>
                {aulaLeitura && <ChipIncidencia a={aulaLeitura} />}
                {/* A página guardada pelo app só aparece se não houver Parei em (dois números de página confundiam). */}
                {onde?.paginaInicio && !pareiNoCartao(pe, aulaLeitura?.id) ? <span className="chip">parou na pág. {onde.paginaInicio}</span> : null}
              </p>
              {parei(aulaLeitura?.id)}
              <p className="vazio">As questões (Grupo A) aparecem quando terminar a teoria.</p>
              <div className="tarefa-acoes">
                <div className="botoes-tec">{aulaLeitura?.fonteA !== 'site' && <BotaoNotes a={aulaLeitura ?? undefined} materiaId={materia.id} />}</div>
                <button className="btn primario btn-registrar" onClick={() => mudarFase('questoes')}>Terminei a teoria</button>
              </div>
            </li>
          )}
          {proximaComoPasso && (
            <li className="tarefa leitura">
              <div className="tarefa-topo">
                <div className="tarefa-grupo extenso">{prox.aulaNova ? 'Leitura' : 'Revisão'}</div>
                <p className="tarefa-titulo">
                  {prox.aulaNova ? (
                    <>
                      <strong>{prox.aulaNova.rotulo}{prox.aulaNova.curso ? ` (${prox.aulaNova.curso})` : ''}</strong>
                      <span>{prox.aulaNova.tema}</span>
                    </>
                  ) : (
                    <strong>{prox.fantasma ? 'Sessão "—" (sem aula nova)' : 'Só revisão (cauda)'}</strong>
                  )}
                </p>
              </div>
              {prox.aulaNova && <p className="chips"><span className="chip">{prox.aulaNova.fonteA === 'site' ? 'Site' : 'PDF'}</span><ChipIncidencia a={prox.aulaNova} /></p>}
              {parei(prox.aulaNova?.id)}
              <p className="vazio">
                {prox.aulaNova
                  ? prox.revisoes.length ? 'As questões (Grupo A) e as revisões aparecem quando terminar a teoria.' : 'As questões (Grupo A) aparecem quando terminar a teoria.'
                  : 'As revisões aparecem ao começar a sessão.'}
                {' '}{prox.aulaNova ? 'Este botão só abre a sessão (sem cronômetro); o tempo você marca em Estudar.' : 'Este botão só abre a sessão (sem cronômetro).'}
              </p>
              <div className="tarefa-acoes">
                <div className="botoes-tec">{prox.aulaNova?.fonteA !== 'site' && <BotaoNotes a={prox.aulaNova ?? undefined} materiaId={materia.id} />}</div>
                <button className="btn primario btn-registrar" onClick={() => agir({ tipo: 'abrirProximaSessao', materiaId: materia.id })}>
                  {prox.aulaNova ? 'Começar leitura' : 'Começar revisões'}
                </button>
              </div>
            </li>
          )}
        </ul>
        <Observacoes m={materia} aulaId={proximo?.aula?.id ?? (mostrarLeitura ? aulaLeitura?.id : proximaComoPasso ? prox.aulaNova?.id : undefined)} semId={ultima?.id} />
        {materia.modo !== 'guerrilha' && (proximaComoPasso ? depoisProxima > 0 : depois > 0 || prox.sessao !== null) && (() => {
          const n = proximaComoPasso ? depoisProxima : depois;
          return (
            <button className="depois-toggle" aria-expanded={!ocultarDepois}
              onClick={() => agir({ tipo: 'config', campos: { ocultarDepois: !ocultarDepois } })}>
              <span>{n > 0 ? `Depois deste: mais ${n} ${n === 1 ? 'tarefa' : 'tarefas'} nesta matéria` : 'Próxima aparição no ciclo'}</span>
              <span className={`seta${ocultarDepois ? '' : ' aberta'}`} aria-hidden>▾</span>
            </button>
          );
        })()}
        {!ocultarDepois && (restantes.length > 0 || (lendo && (escondidas > 0 || !!proximo)) || depoisProxima > 0) && (
          <ul className="lista-depois">
            {restantes.map((c) => <ItemDepois key={`${c.posicao}${c.grupo}`} c={c} rotulo={rotuloGrupo} sessaoAtual={materia.sessaoAtual} />)}
            {lendo && proximo && <LinhaDepois grupo="leitura" rotulo="Leitura" aula={aulaLeitura} />}
            {depoisDaTeoria.map((c) => <ItemDepois key={`${c.posicao}${c.grupo}`} c={c} rotulo={rotuloGrupo} sessaoAtual={materia.sessaoAtual} />)}
            {proximaComoPasso && prox.aulaNova && (
              <LinhaDepois grupo="A" rotulo={nomeGrupo('A', rotuloGrupo)} aula={prox.aulaNova} atual />
            )}
            {revisoesProxima.map((c) => <ItemDepois key={`${c.posicao}${c.grupo}`} c={c} rotulo={rotuloGrupo} sessaoAtual={materia.sessaoAtual} />)}
          </ul>
        )}
        {materia.modo === 'guerrilha' && <ProximoTemaGuerrilha m={materia} />}
        {materia.modo === 'guerrilha' ? null : (
          <>
        {prox.sessao !== null && !proximaComoPasso && (!ocultarDepois || fechada) && (
          <div className={`proxima${fechada ? ' liberada' : ''}`}>
            <p className="rotulo">Próxima aparição no ciclo</p>
            <p className="proxima-aula">
              {prox.fantasma ? 'Sessão "—" (sem aula nova)' : prox.aulaNova ? <><strong>A</strong> · {prox.aulaNova.rotulo} — {prox.aulaNova.tema}</> : 'Só revisão (cauda)'}
            </p>
            <p className="chips">
              {prox.revisoes.length
                ? prox.revisoes.map((c) => <span key={c.grupo} className="chip">{nomeGrupo(c.grupo, rotuloGrupo)} · {c.aula?.rotulo ?? '—'}</span>)
                : <span className="vazio">sem revisões</span>}
            </p>
            {fechada && (
              <button className="btn" onClick={() => agir({ tipo: 'abrirProximaSessao', materiaId: materia.id })}>
                Começar próxima sessão
              </button>
            )}
          </div>
        )}
          </>
        )}
      </section>

      {substituindo && <SubstituirMateria onFechar={() => setSubstituindo(false)} />}
      {trocando && (
        <TrocarMateria
          onEscolher={(slotId) => {
            agir({ tipo: 'trocarMateria', slotId });
            setTrocando(false);
          }}
          onFechar={() => setTrocando(false)}
        />
      )}

      {registrando && (
        <FormRegistro
          m={materia}
          c={registrando}
          onFechar={() => setRegistrando(null)}
          onSalvar={(feitas, acertos, parte, obs, encerra, naoConcluir) => {
            agir({ tipo: 'registrarQuestoes', materiaId: materia.id, aulaId: registrando.aula!.id, grupo: registrando.grupo, feitas, acertos, parte, obs, encerra, naoConcluir });
            setRegistrando(null);
          }}
        />
      )}


      {linkTec?.ok && <RegistroTec key={`${linkTec.dados.sessao}-${linkTec.dados.feitas}-${linkTec.dados.acertos}`} dados={linkTec.dados} onFechar={() => setLinkTec(null)} />}
      {linkTec && !linkTec.ok && <AvisoLinkTec erro={linkTec.erro} onFechar={() => setLinkTec(null)} />}

      {/* Fim do bloco espera a tela do TEC/Notes fechar: o que vem do TEC aparece primeiro. */}
      {aRegistrar[0] && !linkTec && (
        <RegistroAula
          key={`${aRegistrar.length}-${aRegistrar[0].bloco.slotId}`}
          bloco={aRegistrar[0].bloco}
          minutos={aRegistrar[0].minutos}
          inicio={aRegistrar[0].inicio}
          restantes={aRegistrar.length - 1}
          onFechar={() => setARegistrar((x) => x.slice(1))}
          onIrRevisao={irParaRevisao}
        />
      )}
    </div>
  );
}

/** Nome do grupo como escolhido em Ajustes ("Nome do grupo no cartão do Hoje"): "C", "Revisão Grupo C" ou "Revisão C". */
/** Uma linha da lista "Depois deste": grupo, aula (curso) e tema. */
function ItemDepois({ c, rotulo, sessaoAtual }: { c: Celula; rotulo: 'letra' | 'revisao-grupo' | 'revisao'; sessaoAtual: number }) {
  return <LinhaDepois grupo={c.grupo} rotulo={nomeGrupo(c.grupo, rotulo)} aula={c.aula} atual={c.grupo === 'A' && c.posicao === sessaoAtual} />;
}

/** Linha da lista "Depois deste": etiqueta do grupo à esquerda; aula em destaque e tema embaixo. */
function LinhaDepois({ grupo, rotulo, aula, atual }: { grupo: Grupo | 'leitura'; rotulo: string; aula?: Materia['aulas'][number] | null; atual?: boolean }) {
  return (
    <li className={`depois-item grupo-${grupo}`}>
      <span className="depois-grupo">{rotulo}</span>
      <span className="depois-texto">
        <span className="depois-titulo">
          <strong>{aula?.rotulo ?? (grupo === 'leitura' ? 'Aula nova' : '—')}{aula?.curso ? ` (${aula.curso})` : ''}</strong>
          {/* Grupo A da aula que ele está lendo (ou vai ler ao apertar "Começar leitura"). */}
          {atual && <span className="depois-atual">Aula atual</span>}
        </span>
        {aula?.tema && <span className="depois-tema">{aula.tema}</span>}
      </span>
    </li>
  );
}

function nomeGrupo(g: Grupo, rotulo: 'letra' | 'revisao-grupo' | 'revisao'): string {
  if (rotulo === 'letra') return g;
  if (g === 'A') return rotulo === 'revisao-grupo' ? 'Questões Grupo A' : 'Questões A';
  return rotulo === 'revisao-grupo' ? `Revisão Grupo ${g}` : `Revisão ${g}`;
}

/** % de incidência da aula, com o nome do conjunto quando aulas juntas têm um % só. Sem % = "sem dado" (13/11/2026). */
function ChipIncidencia({ a }: { a: Materia['aulas'][number] }) {
  const titulo = a.incidencia === null ? 'Nenhum assunto com % cai nesta aula' : a.incidenciaConjunto ? `Aulas juntas, com % só: ${a.incidenciaConjunto}` : undefined;
  return (
    <span className="chip" title={titulo}>
      {a.incidencia === null ? 'sem dado' : `${a.incidencia.toLocaleString('pt-BR')}%${a.incidenciaConjunto ? ` (${a.incidenciaConjunto.split(' (')[0]})` : ''}`}
    </span>
  );
}

/** Abre o caderno da aula no Notes (ficha da aula > "Tem no Notes"). Sem ligação, mostra "Pôr link do caderno no Notes". */
function BotaoNotes({ a, grupo, materiaId }: { a?: Aula; grupo?: Grupo; materiaId: string }) {
  if (!RECURSOS_OCULTOS.notes) return null;
  const [pondo, setPondo] = useState(false);
  // No cartão de questões/revisão vai o grupo, para o Notes já abrir o contador nele (23/11/2026).
  const link = linkAbrirNotes(a?.notas?.cadernoId, grupo);
  if (!a) return null;
  if (link) return <a className="btn pequeno btn-tec" href={link} title={a.notas?.titulo ?? 'Caderno no Notes'}>Abrir no Notes ↗</a>;
  return (
    <>
      <button className="btn pequeno" onClick={() => setPondo(true)}>Pôr link do caderno no Notes</button>
      {pondo && <PorLinkNotes a={a} materiaId={materiaId} onFechar={() => setPondo(false)} />}
    </>
  );
}

/** Janelinha para colar o link do caderno no Notes (liga a aula ao Notes sem abrir a ficha). */
function PorLinkNotes({ a, materiaId, onFechar }: { a: Aula; materiaId: string; onFechar: () => void }) {
  const { agir } = useEstado();
  const [texto, setTexto] = useState('');
  const id = lerCadernoNotes(texto);
  const invalido = texto.trim() !== '' && id === null;
  const salvar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    agir({ tipo: 'editarAula', materiaId, aulaId: a.id, campos: { notas: { cadernoId: id } } });
    onFechar();
  };
  return (
    <div className="alerta" role="dialog" onClick={onFechar}>
      <form className="alerta-card form" onClick={(e) => e.stopPropagation()} onSubmit={salvar}>
        <h3>Caderno no Notes</h3>
        <p className="vazio">{a.rotulo}{a.curso ? ` (${a.curso})` : ''} — {a.tema}</p>
        <label className="linha">Link do caderno no Notes
          <input type="text" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="notesconcurseiro://abrir?caderno=..." autoFocus />
        </label>
        {invalido && <p className="aviso-baixa">Este não parece um link de caderno do Notes.</p>}
        <div className="controles">
          <button type="button" className="btn" onClick={onFechar}>Cancelar</button>
          <button type="submit" className="btn primario" disabled={!id}>Salvar</button>
        </div>
      </form>
    </div>
  );
}

function Tarefa({ c, materiaId, onRegistrar, parei }: { c: Celula; materiaId: string; onRegistrar: () => void; parei?: React.ReactNode }) {
  const { estado } = useEstado();
  const rotuloGrupo = estado.config.rotuloGrupo ?? 'letra';
  const a = c.aula!;
  const fonte = c.grupo === 'A' ? a.fonteA : a.fonteRevisao;
  // Link do caderno cadastrado na ficha da aula: botão claro, em qualquer grupo.
  const temLink = RECURSOS_OCULTOS.tec && a.caderno.existe && !!a.caderno.url;
  const extras = a.caderno.existe ? (a.caderno.outros ?? []).filter((o) => o.url) : [];
  const encurtar = (t: string) => (t.length > 34 ? `${t.slice(0, 32)}…` : t);
  return (
    <li className={`tarefa grupo-${c.grupo}${a.baixaPrioridade ? ' laranja' : ''}`}>
      <div className="tarefa-topo">
        <div className={`tarefa-grupo${rotuloGrupo === 'letra' ? '' : ' extenso'}`}>
          {nomeGrupo(c.grupo, rotuloGrupo)}
        </div>
        <p className="tarefa-titulo">
          <strong>{a.rotulo}{a.curso ? ` (${a.curso})` : ''}</strong>
          <span>{a.tema}</span>
        </p>
      </div>
      <p className="chips">
        <span className="chip">{fonte === 'pdf' ? 'PDF' : 'Site'}</span>
        {fonte === 'site' && !temLink && <span className="chip aviso">Sem caderno</span>}
        <ChipIncidencia a={a} />
        {c.status === 'parcial' && c.faltam.length > 0 && <span className="chip aviso">falta: {c.faltam.join(', ')}</span>}
        {c.faltamQuestoes !== undefined && <span className="chip aviso" title={`O Grupo A só conta como feito com ${MINIMO_QUESTOES_A} questões: é a amostra mínima para a revisão mostrar o quanto você realmente fixou.`}>{c.feitas} de {MINIMO_QUESTOES_A} questões · faltam {c.faltamQuestoes}</span>}
        {c.emAndamento && <span className="chip aviso">em andamento · {c.acertos}/{c.feitas}</span>}
      </p>
      {parei}
      <div className="tarefa-acoes">
        {temLink ? (
          <div className="botoes-tec">
            {fonte === 'pdf' && <BotaoNotes a={a} grupo={c.grupo} materiaId={materiaId} />}
            <a className="btn pequeno btn-tec" href={a.caderno.url} target="_blank" rel="noreferrer" title={a.caderno.nome ?? 'Caderno no TEC'}>
              {extras.length ? `${a.caderno.nome ? encurtar(a.caderno.nome) : 'Caderno 1'} ↗` : 'Ir para o caderno no TEC ↗'}
            </a>
            {extras.map((o, i) => (
              <a key={i} className="btn pequeno btn-tec" href={o.url} target="_blank" rel="noreferrer" title={o.nome ?? `Caderno ${i + 2}`}>
                {o.nome ? encurtar(o.nome) : `Caderno ${i + 2}`} ↗
              </a>
            ))}
          </div>
        ) : fonte === 'pdf' ? (
          <div className="botoes-tec"><BotaoNotes a={a} grupo={c.grupo} materiaId={materiaId} /></div>
        ) : <span />}
        <button className="btn primario btn-registrar" onClick={onRegistrar}>Registrar</button>
      </div>
    </li>
  );
}

function FormRegistro({ m, c, onSalvar, onFechar }: {
  m: Materia; c: Celula; onSalvar: (f: number, a: number, parte?: string, obs?: string, encerra?: boolean, naoConcluir?: boolean) => void; onFechar: () => void;
}) {
  const [naoConcluir, setNaoConcluir] = useState(false);
  const { agir } = useEstado();
  const [feitas, setFeitas] = useState('');
  const [acertos, setAcertos] = useState('');
  const [obs, setObs] = useState('');
  const o = obs.trim() || undefined;
  const partes = c.aula?.partesObrigatorias ?? [];
  const [parte, setParte] = useState(c.faltam[0] ?? partes[0]);
  const f = Number(feitas);
  const a = Number(acertos);
  const valido = feitas !== '' && acertos !== '' && a <= f && f >= 0;
  return (
    <div className="alerta" role="dialog">
      <div className="alerta-card form">
        <p className="rotulo">{m.nome} · grupo {c.grupo}</p>
        <h3>{c.aula?.rotulo} — {c.aula?.tema}</h3>
        {partes.length > 0 && (
          <select value={parte} onChange={(e) => setParte(e.target.value)}>
            {partes.map((p) => <option key={p}>{p}</option>)}
          </select>
        )}
        <div className="grid2">
          <label>Feitas<input inputMode="numeric" value={feitas} onChange={(e) => setFeitas(e.target.value.replace(/\D/g, ''))} /></label>
          <label>Acertos<input inputMode="numeric" value={acertos} onChange={(e) => setAcertos(e.target.value.replace(/\D/g, ''))} /></label>
        </div>
        {feitas !== '' && acertos !== '' && f > 0 && a <= f && (
          <p className="resumo-acerto"><strong>{Math.round((a / f) * 100)}%</strong> de acerto · {f - a} {f - a === 1 ? 'erro' : 'erros'}</p>
        )}
        {acertos !== '' && a > f && <p className="aviso-baixa">Acertos não pode ser maior que feitas.</p>}
        {c.faltamQuestoes !== undefined && (
          <p className="vazio">Já tem {c.feitas} de {MINIMO_QUESTOES_A} questões no Grupo A. Faltam {c.faltamQuestoes}. Dica: o mínimo de {MINIMO_QUESTOES_A} existe porque, com poucas questões, o percentual de acerto engana.</p>
        )}
        {c.emAndamento && <p className="vazio">Em andamento: já tem {c.acertos}/{c.feitas}. Salvar sem marcar abaixo conclui.</p>}
        <label className="chave">
          <span>Ainda não concluir<small>Os números somam, mas a tarefa continua pendente</small></span>
          <input type="checkbox" role="switch" checked={naoConcluir} onChange={(e) => setNaoConcluir(e.target.checked)} />
        </label>
        <label className="linha">Observações (opcional)
          <textarea rows={2} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Fica no Histórico e aparece no Hoje" />
        </label>
        <div className="controles">
          <button className="btn primario" disabled={!valido} onClick={() => onSalvar(f, a, parte, o, false, naoConcluir)}>Salvar</button>
          <button className="btn" onClick={() => onSalvar(0, 0, parte, o)}>Pular (0 e 0)</button>
          <button className="btn" onClick={onFechar}>Cancelar</button>
        </div>
        {c.emAndamento && (
          <button className="btn concluir" onClick={() => { agir({ tipo: 'marcarConclusao', materiaId: m.id, aulaId: c.aula!.id, grupo: c.grupo, concluir: true }); onFechar(); }}>
            ✓ Concluir agora
          </button>
        )}
        {!c.emAndamento && c.grupo === 'A' && c.faltamQuestoes !== undefined && (
          <button className="btn concluir" onClick={() => onSalvar(Number(feitas) || 0, Number(acertos) || 0, parte, o, true)}
            disabled={a > f}>
            ✓ Encerrar o Grupo A (não tem questão suficiente){feitas ? ' com estas questões' : ''}
          </button>
        )}
      </div>
    </div>
  );
}

/** Lista das vagas do ciclo, a partir da próxima. A escolhida passa para a vez de agora. */
function TrocarMateria({ onEscolher, onFechar }: { onEscolher: (slotId: string) => void; onFechar: () => void }) {
  const { estado } = useEstado();
  const c: EstadoCiclo = estado.ciclo;
  const n = c.slots.length;
  const atual = c.indice % n;
  const outras = Array.from({ length: n - 1 }, (_, i) => c.slots[(atual + 1 + i) % n]);
  return (
    <div className="alerta" role="dialog" onClick={onFechar}>
      <div className="alerta-card form" onClick={(e) => e.stopPropagation()}>
        <p className="rotulo">Trocar matéria</p>
        <h3>O que você quer estudar agora?</h3>
        <p className="vazio">{c.slots[atual].rotulo} vai para o lugar da matéria escolhida no ciclo. Nenhuma matéria é pulada.</p>
        {c.minutosFeitos > 0 && (
          <p className="aviso-baixa">Os {c.minutosFeitos} min já feitos em {c.slots[atual].rotulo} ficam no histórico; quando ela voltar, começa do zero.</p>
        )}
        <ul className="lista-troca">
          {outras.map((s, i) => (
            <li key={s.id}>
              <button className="item-troca" onClick={() => onEscolher(s.id)}>
                <span className="item-troca-pos">{i + 1}ª</span>
                <span className="item-troca-nome">{s.rotulo}</span>
                <span className="item-troca-min">{fmtDur(s.minutos * 60)}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="controles">
          <button className="btn" onClick={onFechar}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

function ProximoTemaGuerrilha({ m }: { m: Materia }) {
  const { estado, agir } = useEstado();
  const [trocando, setTrocando] = useState(false);
  const [verFora, setVerFora] = useState(false);
  const [pondoLink, setPondoLink] = useState(false);
  const aba = m.abaGuerrilha ?? '';
  const meta = metaMateria(estado.config);
  const cfgVolta = estado.config.guerrilhaVolta ?? {};
  const limite = cfgVolta.limite ?? 5;
  const temas = temasAtivos(estado.temas).filter((t) => t.aba === aba);
  const volta = voltaGuerrilha(temas, estado.registrosGuerrilha, cfgVolta);
  const resumo = new Map(resumir(temas, estado.registrosGuerrilha, meta).map((r) => [r.tema.id, r]));
  const escolhaId = estado.config.guerrilhaEscolha?.[aba];
  const escolhido = escolhaId === volta.proximo?.id ? undefined : temas.find((t) => t.id === escolhaId);
  const atual = assuntoDaVez(temas, estado.registrosGuerrilha, cfgVolta, escolhaId);
  if (!atual) return null;
  const escolher = (temaId: string | null) => {
    const resto = Object.fromEntries(Object.entries(estado.config.guerrilhaEscolha ?? {}).filter(([k]) => k !== aba));
    agir({ tipo: 'config', campos: { guerrilhaEscolha: temaId && temaId !== volta.proximo?.id ? { ...resto, [aba]: temaId } : resto } });
    setTrocando(false);
  };
  const mudarVolta = (campos: { limite?: number; incluir?: string[]; excluir?: string[] }) =>
    agir({ tipo: 'config', campos: { guerrilhaVolta: { ...cfgVolta, ...campos } } });
  const pct = (t: TemaGuerrilha) => (t.incidencia === null ? (t.foraDoEdital ? 'fora do edital' : 'sem %') : `${t.incidencia.toLocaleString('pt-BR')}%`);
  const info = (t: TemaGuerrilha) => {
    const r = resumo.get(t.id);
    return r?.feitas ? `${r.acertos}/${r.feitas}` : 'Nunca Feito';
  };
  const emoji = (t: TemaGuerrilha) => EMOJI[faixa(resumo.get(t.id)?.desempenho ?? null, meta)];
  const dataBr = (d: string) => d.split('-').reverse().slice(0, 2).join('/');
  const feitos = volta.feitos.size;
  const total = volta.temas.length;

  const Linha = ({ t, naVolta }: { t: TemaGuerrilha; naVolta: boolean }) => {
    const feito = volta.feitos.get(t.id);
    return (
      <li className={`volta-linha${feito ? ' feito' : ''}`}>
        <button className={`tema-opcao${t.id === atual.id ? ' atual' : ''}`} onClick={() => escolher(t.id)}>
          <span>{emoji(t)} {t.nome}</span>
          <small>
            {pct(t)} · {info(t)}
            {feito && <b className="selo selo-feito">✓ já passou nesta volta · {dataBr(feito)}</b>}
            {naVolta && t.id === volta.proximo?.id && <b className="selo">próximo da volta</b>}
          </small>
        </button>
      </li>
    );
  };

  return (
    <div className="proxima liberada">
      <p className="rotulo">Tática de Guerrilha · volta {volta.numero} · {feitos} de {total} assuntos{escolhido ? ' · escolhido por você' : ''}</p>
      <div className="barra barra-volta"><span style={{ width: `${total ? (feitos / total) * 100 : 0}%` }} /></div>
      <p>{emoji(atual)} {atual.nome} · {pct(atual)}</p>
      <p className="revisoes">{info(atual)}{volta.feitos.has(atual.id) ? ' · já passou nesta volta' : ''}</p>
      {RECURSOS_OCULTOS.tec && <div className="botoes-tec">
        {atual.cadernoUrl ? (
          <a className="btn pequeno btn-tec" href={atual.cadernoUrl} target="_blank" rel="noreferrer" title={`Caderno de ${atual.nome} no TEC`}>Ir para o caderno no TEC ↗</a>
        ) : (
          <button className="btn pequeno" onClick={() => setPondoLink(true)}>Pôr link do caderno no TEC</button>
        )}
      </div>}
      {RECURSOS_OCULTOS.tec && pondoLink && <EditarTema tema={atual} onFechar={() => setPondoLink(false)} />}
      <div className="controles">
        <button className="btn" onClick={() => setTrocando(true)}>Trocar assunto</button>
        {escolhido && <button className="btn" onClick={() => escolher(null)}>Voltar à sugestão do app</button>}
      </div>
      {trocando && (
        <div className="alerta" role="dialog" onClick={() => setTrocando(false)}>
          <div className="alerta-card form" onClick={(e) => e.stopPropagation()}>
            <p className="rotulo">{m.nome} · Tática de Guerrilha</p>
            <h3>Qual assunto agora?</h3>
            <p className="volta-resumo"><strong>Volta {volta.numero}:</strong> {feitos} de {total} assuntos feitos</p>
            <div className="barra barra-volta"><span style={{ width: `${total ? (feitos / total) * 100 : 0}%` }} /></div>
            <p className="vazio">A volta passa por todos os assuntos com {limite}% ou mais, do maior para o menor. Quando todos forem feitos, começa a próxima volta sozinha.</p>
            <ul className="lista-volta">
              {volta.temas.map((t) => <Linha key={t.id} t={t} naVolta />)}
              {volta.fora.length > 0 && (
                <li>
                  <button className="depois-toggle" aria-expanded={verFora} onClick={() => setVerFora(!verFora)}>
                    <span>Fora da volta ({volta.fora.length}): menos de {limite}%</span>
                    <span className={`seta${verFora ? ' aberta' : ''}`} aria-hidden>▾</span>
                  </button>
                </li>
              )}
              {verFora && volta.fora.map((t) => <Linha key={t.id} t={t} naVolta={false} />)}
            </ul>
            <label className="linha volta-limite">Entram na volta os assuntos com pelo menos
              <select value={limite} onChange={(e) => mudarVolta({ limite: Number(e.target.value) })}>
                {[0, 2, 3, 5, 7, 10].map((n) => <option key={n} value={n}>{n}%</option>)}
              </select>
            </label>
            <div className="controles"><button className="btn" onClick={() => setTrocando(false)}>Fechar</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Nome da aula para mostrar ao lado da anotação. */
function rotuloAulaDe(m: Materia, aulaId?: string): string | undefined {
  const a = m.aulas.find((x) => x.id === aulaId);
  return a ? `${a.rotulo}${a.curso ? ` (${a.curso})` : ''}` : undefined;
}

/** Ordem a partir da vez de agora, para mostrar na tela. */
function ordemDaVolta(slots: EstadoCiclo['slots'], indice: number) {
  const n = slots.length;
  return Array.from({ length: n }, (_, i) => slots[(indice + i) % n]);
}

/**
 * Substituir matéria (em teste): estuda agora outra matéria; a da vez vai para o lugar dela
 * só nesta volta. Depois de passar, a ordem volta ao normal sozinha. Mostra a nova ordem antes de confirmar.
 */
function SubstituirMateria({ onFechar }: { onFechar: () => void }) {
  const { estado, agir } = useEstado();
  const c = estado.ciclo;
  const n = c.slots.length;
  const atual = c.indice % n;
  const daVez = c.slots[atual];
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const outras = ordemDaVolta(c.slots, atual).slice(1);
  let previa: EstadoCiclo['slots'] = [];
  if (escolhida) {
    const alvo = c.slots.findIndex((s) => s.id === escolhida);
    const slots = [...c.slots];
    [slots[atual], slots[alvo]] = [slots[alvo], slots[atual]];
    previa = ordemDaVolta(slots, atual);
  }
  return (
    <div className="alerta" role="dialog" onClick={onFechar}>
      <div className="alerta-card form" onClick={(e) => e.stopPropagation()}>
        <p className="rotulo">Substituir matéria · em teste</p>
        <h3>Estudar outra matéria agora no lugar de {daVez.rotulo}?</h3>
        <p className="vazio">{daVez.rotulo} vai para o lugar da escolhida só nesta volta. Depois a ordem do ciclo volta ao normal sozinha.</p>
        <ul className="lista-troca">
          {outras.map((s, i) => (
            <li key={s.id}>
              <button className={`item-troca${escolhida === s.id ? ' escolhido' : ''}`} onClick={() => setEscolhida(s.id)}>
                <span className="item-troca-pos">{i + 2}ª</span>
                <span className="item-troca-nome">{s.rotulo}</span>
                <span className="item-troca-min">{fmtDur(s.minutos * 60)}</span>
              </button>
            </li>
          ))}
        </ul>
        {escolhida && (
          <div className="previa-ordem">
            <p className="rotulo">Como fica esta volta</p>
            <ol>
              {previa.map((s, i) => (
                <li key={s.id} className={s.id === escolhida || s.id === daVez.id ? 'trocada' : ''}>
                  {s.rotulo}{i === 0 ? ' · agora' : ''}{s.id === daVez.id ? ' · no lugar de ' + (c.slots.find((x) => x.id === escolhida)?.rotulo ?? '') : ''}
                </li>
              ))}
            </ol>
            <p className="vazio">Depois disso, volta à ordem normal.</p>
          </div>
        )}
        <div className="controles">
          <button className="btn primario" disabled={!escolhida} onClick={() => { agir({ tipo: 'substituirMateria', slotId: escolhida! }); onFechar(); }}>Substituir</button>
          <button className="btn" onClick={onFechar}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

/** Aviso da substituição ativa: por qual matéria trocou, como fica a ordem até voltar ao normal. */
function AvisoSubstituicao() {
  const { estado, agir } = useEstado();
  const sub = estado.substituicao!;
  const c = estado.ciclo;
  const nome = (id: string) => c.slots.find((s) => s.id === id)?.rotulo ?? '—';
  const atual = c.slots[c.indice % c.slots.length];
  const seq = ordemDaVolta(c.slots, c.indice % c.slots.length);
  const ate = seq.findIndex((s) => s.id === sub.trocadaSlotId);
  const resto = ate >= 0 ? seq.slice(0, ate + 1) : seq;
  return (
    <div className="aviso-substituicao">
      <p className="rotulo">Substituição ativa (teste)</p>
      <p><strong>{nome(sub.agoraSlotId)}</strong> no lugar de <strong>{nome(sub.trocadaSlotId)}</strong>.</p>
      <p className="vazio">Ordem até voltar ao normal: {resto.map((s) => s.rotulo).join(' → ')}. Depois de {nome(sub.trocadaSlotId)}, a ordem volta ao normal.</p>
      {atual.id === sub.agoraSlotId && (
        <button className="btn pequeno" onClick={() => agir({ tipo: 'desfazerSubstituicao' })}>Desfazer substituição</button>
      )}
    </div>
  );
}

/**
 * Observações desta matéria que ele escreveu (no fim do bloco, ao registrar questões ou depois, no Histórico),
 * da aula que está na tela agora. Sessões sem aula anotada também aparecem (são da matéria toda).
 */
function Observacoes({ m, aulaId, semId }: { m: Materia; aulaId?: string; semId?: string }) {
  const { estado } = useEstado();
  const rotulo = (id?: string) => {
    const a = m.aulas.find((x) => x.id === id);
    return a ? `${a.rotulo}${a.curso ? ` (${a.curso})` : ''}` : undefined;
  };
  const dataBr = (d: string) => d.slice(0, 10).split('-').reverse().slice(0, 2).join('/');
  const itens = [
    ...estado.sessoes
      .filter((s) => s.materiaId === m.id && s.obs && (!s.aulaId || s.aulaId === aulaId))
      .map((s) => ({ id: s.id, data: s.inicio.slice(0, 10), aula: rotulo(s.aulaId), texto: s.obs!, onde: 'ciclo' })),
    ...estado.registros
      .filter((r) => r.materiaId === m.id && r.obs && doApp(r.id) && !r.origem && r.aulaId === aulaId)
      .map((r) => ({ id: r.id, data: r.data, aula: rotulo(r.aulaId), texto: r.obs!, onde: `grupo ${r.grupo}` })),
  ].filter((i) => i.id !== semId).sort((x, y) => y.data.localeCompare(x.data)); // a última já aparece no "Agora no ciclo"
  if (!itens.length) return null;
  return (
    <div className="obs-hoje">
      <p className="rotulo">Outras observações desta aula</p>
      <ul>
        {itens.slice(0, 5).map((i) => (
          <li key={i.id}><span className="vazio">{dataBr(i.data)}{i.aula ? ` · ${i.aula}` : ''} · {i.onde}:</span> {i.texto}</li>
        ))}
      </ul>
    </div>
  );
}

/** "2026-11-05" → "05/11" (o ano só quando não é o deste ano). */
function dataCurta(d: string): string {
  const [a, m, dia] = d.split('-');
  return a === String(new Date().getFullYear()) ? `${dia}/${m}` : `${dia}/${m}/${a}`;
}
