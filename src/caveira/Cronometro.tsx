// Cronômetro Caveira dentro do app de ciclo.
//
// - Os blocos vêm do CICLO (montarDia): o 1º bloco é o que falta da matéria atual.
// - Ao fim de cada bloco: sirene + voz + aviso, e o app registra a sessão (o ciclo anda sozinho).
// - "Parar e salvar" no meio do bloco salva os minutos feitos (ex.: 30 de 70) e o ciclo NÃO anda.
// - O tempo é pelo relógio do sistema e fica salvo: fechar o app sem querer não perde nada.
// - App fechado (ou aparelho dormindo) por mais de 5 min com o relógio rodando: o tempo PARA no último
//   instante em que o app estava aberto (./ausencia.ts) e um aviso pergunta o que fazer.

import { useEffect, useMemo, useRef, useState } from 'react';
import { BlocoDoDia, planoDoDia } from '../motor/diaEmBlocos';
import { Ausencia, LIMITE_AUSENCIA_MS, pararNaAusencia } from './ausencia';
import { Caveira } from './Caveira';
import { fmtClock, fmtDur, partesVencidas, spokenDur } from './plano';
import { falar, pararAlarme, prepararAudio, tocarAlarme, tocarParte } from './som';

const CHAVE = 'ciclo-estudos:cronometro';
/** Último "sinal de vida" do app com o relógio rodando (ms). Fica só no aparelho. */
const CHAVE_VISTO = 'ciclo-estudos:cronometro-visto';
const SINAL_A_CADA_MS = 10000;

interface Salvo {
  blocos: BlocoDoDia[];
  antes: number; // ms acumulados antes da última retomada
  desde: number | null; // Date.now() da última retomada (null = pausado)
  inicioBloco: string; // ISO do começo do bloco atual (para o histórico)
  registrados: number; // quantos blocos já viraram sessão no histórico
  /** Horas no dia: onde a meta cai (ms desde o começo). Fica guardado na hora de abrir. */
  metaMs?: number | null;
  /** Já avisou "Carga horária BATIDA" (não avisa de novo ao recarregar). */
  avisouMeta?: boolean;
  /** O app ficou fechado com o relógio rodando: parou em `parouEm`. Fica até ele responder o aviso. */
  ausencia?: Ausencia | null;
}

/** Linha de informação do bloco: rótulo pequeno em cima (ex.: "Última anotação · Aula 02 · 05/11") e o texto. */
export interface InfoBloco { rotulo?: string; texto: string }

export interface CronometroProps {
  blocos: BlocoDoDia[];
  som: boolean;
  voz: boolean;
  tema?: 'leve' | 'caveira';
  /** Tempo de um bloco de revisão (padrão 45). */
  minutosRevisao?: number;
  /** "Finalizar bloco" faltando menos que isto (min) conta o bloco inteiro. 0 = desligado. */
  toleranciaBloco?: number;
  /** Chamado ao fim de cada bloco (completou) ou ao parar (parcial). */
  onSessao: (s: { inicio: string; minutos: number; encerrar: boolean; tipo: 'leitura' | 'revisao' }) => void;
  onFechar: () => void;
  /** Pede o registro da aula (PDF/vídeo, páginas, questões) de cada bloco que terminou ou foi parado. */
  onRegistrar?: (b: { bloco: BlocoDoDia; minutos: number; inicio: string }[]) => void;
  /** Muda (soma 1) quando o registro da aula foi salvo ou pulado: o próximo bloco começa a contar. */
  retomar?: number;
  /** Dentro da tela Hoje (true) ou em tela cheia por cima de tudo (false/ausente). */
  embutido?: boolean;
  onTelaCheia?: () => void;
  /** Informação do bloco (hoje: a Última anotação da matéria). */
  info?: (b: BlocoDoDia) => InfoBloco[] | undefined;
  /** Horas no dia (Ajustes): minutos desde o começo em que a meta cai. null = sem meta. */
  metaMin?: number | null;
  /** Texto da meta para o aviso (ex.: "4h"). */
  metaTexto?: string;
}

function ler(): Salvo | null {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) || 'null');
  } catch {
    return null;
  }
}
function lerVisto(): number | null {
  try {
    const v = Number(localStorage.getItem(CHAVE_VISTO));
    return v > 0 ? v : null;
  } catch {
    return null;
  }
}
function gravarVisto(quando: number | null) {
  try {
    if (quando) localStorage.setItem(CHAVE_VISTO, String(quando));
    else localStorage.removeItem(CHAVE_VISTO);
  } catch {
    /* sem armazenamento */
  }
}
/** Cronômetro salvo, já parado no último sinal se o app ficou fechado com o relógio rodando. */
function lerSemAusencia(): Salvo | null {
  const s = ler();
  if (!s) return null;
  const parado = pararNaAusencia(s, lerVisto(), Date.now());
  return parado ? { ...s, ...parado } : s;
}
const hora = (ms: number) => {
  const d = new Date(ms);
  const outroDia = d.toDateString() !== new Date().toDateString();
  return `${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}${outroDia ? ` de ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}` : ''}`;
};
function gravar(s: Salvo | null) {
  try {
    if (s) localStorage.setItem(CHAVE, JSON.stringify(s));
    else localStorage.removeItem(CHAVE);
  } catch {
    /* sem armazenamento */
  }
}

export function Cronometro({ blocos, som, voz, tema = 'caveira', onSessao, onFechar, onRegistrar, retomar = 0, embutido = false, onTelaCheia, info, toleranciaBloco = 0, metaMin = null, metaTexto }: CronometroProps) {
  const caveira = tema === 'caveira';
  const [s, setS] = useState<Salvo>(
    () => lerSemAusencia() ?? { blocos, antes: 0, desde: null, inicioBloco: new Date().toISOString(), registrados: 0, metaMs: metaMin != null ? metaMin * 60000 : null },
  );
  const [agora, setAgora] = useState(Date.now());
  const [aviso, setAviso] = useState<{ frac: string; texto: string; extra: string; final: boolean; proximo: number; meta?: boolean } | null>(null);
  const plano = useMemo(() => planoDoDia(s.blocos), [s.blocos]);
  const decorrido = Math.min(plano.totalMs, s.antes + (s.desde ? agora - s.desde : 0));
  const done = partesVencidas(plano, decorrido);
  const estado = done >= plano.parts ? 'done' : s.desde ? 'running' : decorrido > 0 ? 'paused' : 'idle';
  const atual = Math.min(done, plano.parts - 1);
  // Meta de horas: só vale se cai antes do fim do dia (finalizar um bloco antes encurta o dia).
  const metaMs = s.metaMs != null && s.metaMs <= plano.totalMs ? s.metaMs : null;
  const metaBatida = metaMs != null && decorrido >= metaMs;
  const ultimo = useRef(s.registrados);
  /** Blocos que terminaram e ainda não foram registrados (abre o registro quando o aviso fecha). */
  const aRegistrar = useRef<{ bloco: BlocoDoDia; minutos: number; inicio: string }[]>([]);
  const pausadoNoFim = useRef(false);

  // Registro fechado: o próximo bloco começa a contar agora.
  useEffect(() => {
    if (!retomar || !pausadoNoFim.current) return;
    pausadoNoFim.current = false;
    setS((x) => (x.desde ? x : { ...x, desde: Date.now(), inicioBloco: new Date().toISOString() }));
    setAgora(Date.now());
  }, [retomar]);

  useEffect(() => gravar(s), [s]);
  useEffect(() => {
    if (!s.desde) { gravarVisto(null); return; }
    // Sinal de vida: guardado de tempos em tempos e na hora em que a aba fecha.
    let sinal = Date.now();
    let guardado = sinal;
    gravarVisto(sinal);
    const t = window.setInterval(() => {
      const agora = Date.now();
      // A página ficou congelada (PC dormiu, aba suspensa) com o relógio rodando: para no último sinal.
      if (agora - sinal > LIMITE_AUSENCIA_MS) {
        const visto = sinal;
        setS((x) => { const parado = pararNaAusencia(x, visto, agora); return parado ? { ...x, ...parado } : x; });
        setAgora(agora);
        return;
      }
      sinal = agora;
      if (agora - guardado >= SINAL_A_CADA_MS) { guardado = agora; gravarVisto(agora); }
      setAgora(agora);
    }, 200);
    const aoSair = () => gravarVisto(Date.now());
    window.addEventListener('pagehide', aoSair);
    return () => { clearInterval(t); window.removeEventListener('pagehide', aoSair); };
  }, [s.desde]);

  // Fim de bloco: registra a sessão e avisa (se a tela ficou parada e passaram vários, registra todos).
  useEffect(() => {
    if (done <= ultimo.current) return;
    for (let k = ultimo.current; k < done; k++) {
      const min = Math.round(s.blocos[k].minutos); // bloco finalizado antes da hora pode ter minuto quebrado
      onSessao({ inicio: s.inicioBloco, minutos: min, encerrar: true, tipo: s.blocos[k].tipo });
      aRegistrar.current.push({ bloco: s.blocos[k], minutos: min, inicio: s.inicioBloco });
    }
    ultimo.current = done;
    const final = done >= plano.parts;
    // Com registro da aula: o relógio para no fim do bloco e só volta quando o registro fecha.
    const pausar = !final && !!onRegistrar;
    pausadoNoFim.current = pausar;
    setS((x) => ({
      ...x, registrados: done, inicioBloco: new Date().toISOString(),
      ...(pausar ? { antes: plano.marks[done - 1], desde: null } : {}),
    }));
    const falta = fmtClock(Math.round((plano.totalMs - plano.marks[done - 1]) / 1000), plano.hours);
    const prox = s.blocos[done];
    if (som) (final ? tocarAlarme : tocarParte)();
    const batidaNoFim = final && metaMs != null && !s.avisouMeta; // meta bem no fim do último bloco
    if (batidaNoFim) setS((x) => ({ ...x, avisouMeta: true }));
    if (voz) {
      falar(
        batidaNoFim
          ? 'Carga horária do dia batida. Parabéns!'
          : final
          ? 'Tempo esgotado'
          : `Bloco ${done} de ${plano.parts} concluído. Próximo: ${prox.rotulo}, ${spokenDur(prox.minutos * 60)}`,
        som ? 2500 : 0,
      );
    }
    setAviso({
      frac: `${done}/${plano.parts}`,
      texto: batidaNoFim ? 'Carga horária diária BATIDA!' : final ? 'Tempo esgotado!' : `Bloco ${done} de ${plano.parts} concluído`,
      extra: batidaNoFim ? `Parabéns! ${metaTexto ? `${metaTexto} de estudo hoje. ` : ''}Os blocos do dia acabaram.` : final ? (caveira ? 'A caveira te pegou.' : 'Os blocos do dia acabaram.') : `Próximo: ${prox.rotulo} · ${fmtDur(prox.minutos * 60)} · faltam ${falta}`,
      final,
      proximo: done,
    });
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  // Chegou na marca amarela no meio do bloco: para o relógio e pergunta se continua até o fim do bloco ou para.
  useEffect(() => {
    if (!metaBatida || s.avisouMeta || done >= plano.parts || aviso) return;
    setS((x) => ({ ...x, avisouMeta: true, antes: metaMs!, desde: null }));
    setAgora(Date.now());
    if (som) tocarParte();
    if (voz) falar('Carga horária do dia batida. Parabéns! Continua até o fim do bloco ou para aqui?', som ? 2500 : 0);
    setAviso({
      frac: metaTexto ?? 'Meta',
      texto: 'Carga horária diária BATIDA!',
      extra: `Parabéns! Quer continuar até terminar o bloco de ${s.blocos[atual].rotulo} ou parar aqui?`,
      final: false,
      proximo: done,
      meta: true,
    });
  }, [metaBatida, aviso]); // eslint-disable-line react-hooks/exhaustive-deps

  const continuarDepoisDaMeta = () => {
    setAviso(null);
    setS((x) => (x.desde ? x : { ...x, desde: Date.now() }));
    setAgora(Date.now());
  };

  /** Aviso da ausência: retomar daqui, continuar parado, ou contar o tempo fora (estava estudando sem o app na tela). */
  const responderAusencia = (r: 'retomar' | 'parado' | 'contar') => {
    prepararAudio();
    setS((x) => {
      const fora = x.ausencia ? Math.max(0, x.ausencia.voltouEm - x.ausencia.parouEm) : 0;
      return {
        ...x, ausencia: null,
        ...(r === 'contar' ? { antes: x.antes + fora } : {}),
        ...(r !== 'parado' && !x.desde ? { desde: Date.now() } : {}),
      };
    });
    setAgora(Date.now());
  };

  const iniciarOuPausar = () => {
    prepararAudio();
    setS((x) => (x.desde ? { ...x, antes: x.antes + (Date.now() - x.desde), desde: null } : { ...x, desde: Date.now() }));
    setAgora(Date.now());
  };

  const pedirRegistro = () => {
    if (aRegistrar.current.length && onRegistrar) onRegistrar(aRegistrar.current);
    aRegistrar.current = [];
  };

  /** Para no meio do bloco e salva o que foi feito (o ciclo não anda). */
  const pararESalvar = () => {
    const inicioDoBloco = done > 0 ? plano.marks[done - 1] : 0;
    const minutos = Math.floor((decorrido - inicioDoBloco) / 60000);
    if (minutos < 1 && estado !== 'done' && !window.confirm('Menos de 1 minuto estudado: esse tempo NÃO será salvo. Parar mesmo assim?')) return;
    if (minutos > 0 && estado !== 'done') {
      onSessao({ inicio: s.inicioBloco, minutos, encerrar: false, tipo: s.blocos[atual].tipo });
      aRegistrar.current.push({ bloco: s.blocos[atual], minutos, inicio: s.inicioBloco });
      window.alert(`Salvo: ${minutos} min de ${s.blocos[atual].rotulo}.`);
    }
    pedirRegistro();
    gravar(null);
    gravarVisto(null);
    pararAlarme();
    onFechar();
  };

  /**
   * "Finalizar bloco": encerra a matéria agora. O bloco fica com o tempo já estudado e acaba na hora:
   * a sessão vai para o histórico, o ciclo anda para a próxima matéria e abre o registro da aula.
   */
  const finalizarBloco = () => {
    if (estado !== 'running' && estado !== 'paused') return;
    const inicioDoBloco = done > 0 ? plano.marks[done - 1] : 0;
    const feitoMs = Math.max(0, decorrido - inicioDoBloco);
    const b = s.blocos[atual];
    const feitoMin = Math.round(feitoMs / 60000);
    const faltaMin = b.minutos - feitoMin;
    // Mesma conta do registro (motor/blocoInteiro.ts): faltando menos que a tolerância, conta o bloco inteiro.
    const inteiro = toleranciaBloco > 0 && faltaMin > 0 && faltaMin < toleranciaBloco;
    const conta = inteiro
      ? `${feitoMin} min feitos; faltavam ${faltaMin} (menos de ${toleranciaBloco}), então conta o bloco inteiro: ${Math.round(b.minutos)} min.`
      : `${feitoMin} min.`;
    if (!window.confirm(`Finalizar o bloco de ${b.rotulo} agora?
${conta}
O ciclo vai para a próxima matéria.`)) return;
    setS((x) => ({ ...x, blocos: x.blocos.map((bl, j) => (j === atual ? { ...bl, minutos: feitoMs / 60000 } : bl)) }));
    setAgora(Date.now());
  };

  const restanteBloco = Math.max(0, Math.ceil((plano.marks[atual] - decorrido) / 1000));
  const bloco = s.blocos[atual];

  return (
    <div className={`cronometro${embutido ? ' embutido' : ''}`} role={embutido ? 'region' : 'dialog'} aria-label="Cronômetro">
      <div className="painel palco" data-state={estado}>
        <p className="missao">{bloco?.rotulo ?? 'Missão sem nome'}</p>
        <p className="bloco-agora" data-type={bloco?.tipo}>
          Bloco {atual + 1}/{plano.parts} · {bloco?.tipo === 'revisao' ? 'Revisão' : 'Leitura'} {bloco && fmtDur(bloco.minutos * 60)}
        </p>
        {bloco && info?.(bloco)?.map((t) => (
          <div key={t.texto} className="cron-info ultima-anot">
            {t.rotulo && <p className="ultima-meta"><span className="parei-rotulo">{t.rotulo}</span></p>}
            <p className="ultima-texto">{t.texto}</p>
          </div>
        ))}
        <Caveira
          done={done}
          parts={plano.parts}
          progresso={decorrido / plano.totalMs}
          marcas={plano.marks.map((m) => m / plano.totalMs)}
          marcaMeta={metaMs != null ? metaMs / plano.totalMs : undefined}
          estado={estado}
          tremer={done}
          tema={tema}
          centro={`${Math.round(Math.min(1, (decorrido - (atual > 0 ? plano.marks[atual - 1] : 0)) / (plano.durations[atual] * 1000)) * 100)}%`}
          centroSub="do bloco"
        />
        <div className="tempo">{fmtClock(restanteBloco, restanteBloco >= 3600)}</div>
        <dl className="stats">
          <div><dt>Decorrido</dt><dd>{fmtClock(Math.floor(decorrido / 1000), plano.hours)}</dd></div>
          <div><dt>Blocos</dt><dd>{done}/{plano.parts}</dd></div>
          {metaMs != null && !metaBatida
            ? <div className="stat-meta"><dt>Falta p/ meta</dt><dd>{fmtClock(Math.ceil((metaMs - decorrido) / 1000), plano.hours)}</dd></div>
            : <div><dt>Falta no dia</dt><dd>{fmtClock(Math.ceil((plano.totalMs - decorrido) / 1000), plano.hours)}</dd></div>}
        </dl>
        <ol className="pips">
          {s.blocos.map((b, i) => (
            <li key={i} className={`pip bloco${i < done ? ' done' : ''}${i === done && estado !== 'idle' ? ' current' : ''}${b.tipo === 'revisao' ? ' revisao' : ''}`}>
              {/* Leitura/revisão não se troca mais à mão: só a matéria em guerrilha é revisão (automático). */}
              <div className="pip-btn" title={b.tipo === 'revisao' ? 'Revisão (Tática de Guerrilha)' : 'Leitura'}>
                <span>{i + 1}/{plano.parts}</span>
                <small>{b.tipo === 'revisao' ? '↻ ' : ''}{b.rotulo} · {fmtDur(b.minutos * 60)}</small>
              </div>
            </li>
          ))}
        </ol>
        <div className="controles">
          <button className="btn primario" onClick={iniciarOuPausar} disabled={estado === 'done'}>
            {estado === 'running' ? 'Pausar' : estado === 'paused' ? 'Retomar' : 'Iniciar'}
          </button>
          {(estado === 'running' || estado === 'paused') && (
            <button className="btn" onClick={finalizarBloco} title="Encerra esta matéria agora e o ciclo anda">Finalizar bloco</button>
          )}
          <button className="btn" onClick={pararESalvar}>{estado === 'done' ? 'Fechar' : 'Parar e salvar'}</button>
          {onTelaCheia && <button className="btn" onClick={onTelaCheia}>{embutido ? 'Tela cheia' : 'Sair da tela cheia'}</button>}
        </div>
      </div>

      {s.ausencia && !aviso && (
        <div className="alerta" data-kind="part" role="alertdialog">
          <div className="alerta-card">
            <div className="alerta-texto">Cronômetro parado às {hora(s.ausencia.parouEm)}</div>
            <p className="alerta-extra">
              O app ficou fechado (ou o aparelho dormiu) com o relógio rodando. O tempo parou de contar às {hora(s.ausencia.parouEm)}:
              os {fmtDur(Math.round((s.ausencia.voltouEm - s.ausencia.parouEm) / 1000))} fora não entraram.
            </p>
            <div className="alerta-botoes">
              <button className="btn primario" onClick={() => responderAusencia('retomar')}>Retomar agora</button>
              <button className="btn" onClick={() => responderAusencia('parado')}>Deixar parado</button>
              <button className="btn" onClick={() => responderAusencia('contar')}>Eu estava estudando: contar esse tempo</button>
            </div>
          </div>
        </div>
      )}

      {aviso && (
        <div className="alerta" data-kind={aviso.meta ? 'meta' : aviso.final ? 'final' : 'part'} role="alertdialog">
          <div className="alerta-card">
            {caveira && <div className="alerta-caveira" aria-hidden>💀</div>}
            <div className="alerta-frac">{aviso.frac}</div>
            <div className="alerta-texto">{aviso.texto}</div>
            <p className="alerta-extra">{aviso.extra}</p>
            {aviso.meta ? (
              <div className="alerta-botoes">
                <button className="btn primario" onClick={continuarDepoisDaMeta}>Continuar até o fim do bloco</button>
                <button className="btn" onClick={() => { setAviso(null); pararESalvar(); }}>Parar aqui</button>
              </div>
            ) : (
              <button className="btn primario" onClick={() => { pararAlarme(); setAviso(null); pedirRegistro(); }}>
                {aviso.final ? (caveira ? 'Calar a caveira' : 'Parar alarme') : caveira ? 'Beleza' : 'Ok'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
