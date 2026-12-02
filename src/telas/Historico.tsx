// Histórico (SPEC 5.6): mais novo primeiro, "última coisa que estudei" no topo, filtro por matéria e período.
// Cada sessão do cronômetro mostra o que foi registrado no bloco (PDF/vídeo, páginas, questões, teoria).

import { useState } from 'react';
import { RegistroAula, useEstado } from '../dados/estado';
import { SessaoEstudo } from '../motor/ciclo';
import { Observacao } from './Observacao';
import { diaLocal, doApp, registroDaSessao, resumoPeriodo, ResumoPeriodo, somarDias } from '../motor/analise';
import { pct } from './faixas';
import { textoParei } from '../motor/pareiEm';

const RESULTADO: Record<SessaoEstudo['resultado'], string> = {
  parcial: 'parcial', completou: 'completou', encerrou_antes: 'encerrou antes', pulou: 'pulou',
};
const PERIODOS = [{ id: 1, nome: 'Hoje' }, { id: 7, nome: '7 dias' }, { id: 30, nome: '30 dias' }, { id: 0, nome: 'Tudo' }] as const;

function textoRegistro(r: RegistroAula, rotuloAula?: string): string {
  const partes = [rotuloAula ?? 'aula'];
  if (r.material === 'pdf') {
    partes.push(r.paginaInicio || r.paginaFim ? `PDF pág. ${r.paginaInicio ?? '?'}–${r.paginaFim ?? '?'}` : 'PDF');
  } else partes.push(r.video ? `vídeo: ${r.video}` : 'vídeo');
  if (r.feitas > 0) partes.push(`${r.acertos}/${r.feitas} questões (${Math.round((r.acertos / r.feitas) * 100)}%) · grupo ${r.grupo}`);
  if (r.teoriaFinalizada) partes.push('teoria finalizada');
  return partes.join(' · ');
}

const horas = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}` : `${min} min`);

/** Diferença para o período anterior: só aparece quando há com o que comparar. */
function Variacao({ agora, antes, unidade }: { agora: number; antes?: number; unidade: (n: number) => string }) {
  if (!antes || agora === antes) return null;
  return <small className={agora > antes ? 'var-sobe' : 'var-desce'}>{agora > antes ? '▲' : '▼'} {unidade(Math.abs(agora - antes))}</small>;
}

function CartaoResumo({ titulo, r, antes }: { titulo: string; r: ResumoPeriodo; antes?: ResumoPeriodo }) {
  const taxa = r.feitas ? r.acertos / r.feitas : null;
  const taxaAntes = antes?.feitas ? antes.acertos / antes.feitas : null;
  return (
    <div className="resumo-cartao">
      <p className="rotulo">{titulo}</p>
      <dl>
        <div><dt>Tempo</dt><dd>{horas(r.minutos)}<Variacao agora={r.minutos} antes={antes?.minutos} unidade={horas} /></dd></div>
        {antes && <div><dt>Dias estudados</dt><dd>{r.dias}<Variacao agora={r.dias} antes={antes.dias} unidade={String} /></dd></div>}
        <div><dt>Questões</dt><dd>{r.feitas}<Variacao agora={r.feitas} antes={antes?.feitas} unidade={String} /></dd></div>
        <div><dt>Acerto</dt><dd>{pct(taxa)}{taxa !== null && taxaAntes !== null && <Variacao agora={Math.round(taxa * 100)} antes={Math.round(taxaAntes * 100)} unidade={(n) => `${n} pontos`} />}</dd></div>
      </dl>
      {antes && <small className="vazio">Setas: comparando com os 7 dias anteriores</small>}
    </div>
  );
}

export function Historico() {
  const { estado, agir } = useEstado();
  const [materia, setMateria] = useState('');
  const [periodo, setPeriodo] = useState<number>(30);
  const nome = (id: string) => estado.materias.find((m) => m.id === id)?.nome ?? id;
  const rotuloAula = (mId: string, aId?: string) => {
    const a = estado.materias.find((m) => m.id === mId)?.aulas.find((x) => x.id === aId);
    return a ? `${a.rotulo}${a.curso ? ` (${a.curso})` : ''}` : undefined;
  };
  // "Hoje" = desde a meia-noite; os outros contam dias para trás.
  const limite = periodo === 1 ? new Date(new Date().toDateString()).getTime() : periodo ? Date.now() - periodo * 86400000 : 0;
  const lista = [...estado.sessoes]
    .filter((s) => (!materia || s.materiaId === materia) && new Date(s.inicio).getTime() >= limite)
    .reverse();
  // Cronômetro aberto: os blocos dele foram montados com o ciclo de agora; mexer no ciclo deixaria os dois diferentes.
  const cronometroAberto = () => {
    let aberto = false;
    try { aberto = !!localStorage.getItem('ciclo-estudos:cronometro'); } catch { /* sem armazenamento */ }
    if (aberto) window.alert('O cronômetro está aberto. Feche ele primeiro (no Hoje: "Parar e salvar" ou "Fechar") e depois tente de novo.');
    return aberto;
  };
  /** Corrigir os minutos (ex.: o relógio contou 70, ele estudou 30). Na última sessão o ciclo é refeito. */
  const corrigir = (s: SessaoEstudo) => {
    if (cronometroAberto()) return;
    const ultimaDaLista = estado.sessoes[estado.sessoes.length - 1]?.id === s.id;
    const pergunta = [
      `Quantos minutos você estudou de verdade nesta sessão de ${nome(s.materiaId)}? (agora: ${s.minutos})`,
      ultimaDaLista
        ? 'É a sessão mais recente: o ciclo é refeito com o tempo novo (se não completar o bloco, a vez volta para ela).'
        : 'O ciclo NÃO muda: só a sessão mais recente mexe na vez.',
    ].join('\n');
    const resposta = window.prompt(pergunta, String(s.minutos));
    if (resposta === null) return;
    const minutos = Math.round(Number(resposta.replace(',', '.').trim()));
    if (!(minutos > 0)) { window.alert('Digite só o número de minutos (maior que zero). Para tirar a sessão inteira, use "Desfazer".'); return; }
    agir({ tipo: 'corrigirMinutosSessao', id: s.id, minutos });
  };
  // Desfeitas que ainda dá para trazer de volta (as já trazidas têm uma sessão com `restauradaDe`).
  const jaVoltaram = new Set(estado.sessoes.map((s) => s.restauradaDe));
  const desfeitas = [...(estado.sessoesDesfeitas ?? [])].filter((s) => !jaVoltaram.has(s.id)).reverse();
  /** Desfazer uma sessão (ex.: o cronômetro contou sozinho). Só a última devolve o ciclo. */
  const desfazer = (s: SessaoEstudo) => {
    if (cronometroAberto()) return;
    const ultimaDaLista =estado.sessoes[estado.sessoes.length - 1]?.id === s.id;
    const vaga = estado.ciclo.slots.find((x) => x.id === s.slotId);
    const ciclo = ultimaDaLista && vaga
      ? `O ciclo volta para ${vaga.rotulo}, como estava antes dela.`
      : 'O ciclo NÃO muda: só a sessão mais recente devolve a vez.';
    const pergunta = [
      `Desfazer esta sessão de ${nome(s.materiaId)} (${s.minutos} min)?`,
      'Ela sai do tempo estudado (hoje, semana e gráficos).',
      ciclo,
      'Questões registradas neste bloco continuam: para tirar, use a aba Revisão.',
    ].join('\n');
    if (!window.confirm(pergunta)) return;
    agir({ tipo: 'desfazerSessao', id: s.id });
  };
  const registroDa = (s: SessaoEstudo) => registroDaSessao(s, estado.registrosAula ?? []);
  const dataLimite = limite ? new Date(limite).toLocaleDateString('sv-SE') : '';
  // Questões registradas (cartões do Hoje, Revisão, fim do bloco). As que vieram de fora do app não entram.
  const questoes = [...estado.registros]
    .filter((r) => !r.origem && !r.id.startsWith('imp-') && (!materia || r.materiaId === materia) && r.data >= dataLimite)
    .reverse();
  const ultima = [...estado.sessoes].reverse().find((s) => s.minutos > 0);
  const ultimoReg = ultima ? registroDa(ultima) : undefined;
  const ids = [...new Set(estado.ciclo.slots.map((s) => s.materiaId))];

  const hoje = new Date().toLocaleDateString('sv-SE');
  const resumo = (de: string, ate: string) => resumoPeriodo(estado.sessoes, estado.registros, estado.registrosGuerrilha, de, ate);
  const semana = resumo(somarDias(hoje, -6), hoje);
  const anterior = resumo(somarDias(hoje, -13), somarDias(hoje, -7));
  // Caderno de observações: tudo o que ele anotou, por matéria e aula. Usa o filtro de matéria, não o de período.
  const anotacoes = [
    ...estado.sessoes.filter((s) => s.obs).map((s) => ({ alvo: 'sessao' as const, id: s.id, materiaId: s.materiaId, aulaId: s.aulaId, data: diaLocal(s.inicio), onde: 'ciclo', obs: s.obs })),
    ...estado.registros.filter((r) => r.obs && doApp(r.id) && !r.origem).map((r) => ({ alvo: 'questoes' as const, id: r.id, materiaId: r.materiaId, aulaId: r.aulaId as string | undefined, data: r.data, onde: `grupo ${r.grupo}`, obs: r.obs })),
  ].filter((o) => !materia || o.materiaId === materia).sort((a, b) => b.data.localeCompare(a.data));
  const grupos = new Map<string, typeof anotacoes>();
  for (const o of anotacoes) {
    const k = `${nome(o.materiaId)} · ${rotuloAula(o.materiaId, o.aulaId) ?? 'sem aula anotada'}`;
    grupos.set(k, [...(grupos.get(k) ?? []), o]);
  }

  return (
    <div className="tela tela-media">
      <section className="painel">
        <h3>Resumo</h3>
        <div className="resumo-grade">
          <CartaoResumo titulo="Hoje" r={resumo(hoje, hoje)} />
          <CartaoResumo titulo="Últimos 7 dias" r={semana} antes={anterior} />
        </div>
        <p className="vazio">Conta o que foi feito no app: questões que não têm o dia registrado não entram.</p>
      </section>
      {ultima && (
        <section className="painel">
          <p className="rotulo">Última coisa que estudei</p>
          <h3 style={{ margin: '4px 0' }}>{nome(ultima.materiaId)} · {ultima.minutos} min</h3>
          <p className="vazio">
            {new Date(ultima.inicio).toLocaleString('pt-BR', { dateStyle: 'full', timeStyle: 'short' })}
            {ultimoReg ? ` · ${textoRegistro(ultimoReg, rotuloAula(ultimoReg.materiaId, ultimoReg.aulaId))}` : ''}
          </p>
        </section>
      )}
      <section className="painel">
        <div className="filtros">
          <select value={materia} onChange={(e) => setMateria(e.target.value)} aria-label="Matéria">
            <option value="">Todas as matérias</option>
            {ids.map((id) => <option key={id} value={id}>{nome(id)}</option>)}
          </select>
          <div className="seg seg-pequeno">
            {PERIODOS.map((p) => (
              <button key={p.id} className="seg-btn" aria-pressed={periodo === p.id} onClick={() => setPeriodo(p.id)}>{p.nome}</button>
            ))}
          </div>
        </div>
        {lista.length === 0 && <p className="vazio">Nenhuma sessão neste filtro.</p>}
        {lista.length > 0 && <p className="vazio">Tempo errado? "Corrigir minutos" acerta o tempo; "Desfazer" tira a sessão inteira. Na sessão mais recente, o ciclo também é acertado.</p>}
        <ul className="historico">
          {lista.map((s) => {
            const r = registroDa(s);
            return (
              <li key={s.id}>
                <strong>{nome(s.materiaId)}</strong> · {new Date(s.inicio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                {!s.sobra && <span className="num"> {s.minutos} de {s.planejado} min</span>}
                {s.minutosAntes !== undefined && <span className="vazio" title="Minutos corrigidos à mão"> · corrigido (eram {s.minutosAntes})</span>}
                {s.minutosReais !== undefined && <span className="vazio" title="Finalizado faltando pouco: contou o bloco inteiro (Ajustes)"> · {s.minutosReais} no relógio</span>}
                {s.sobra
                  ? <span className="chip completou" title="Matéria de conta: sobravam menos minutos que a tolerância dos Ajustes, de um dia anterior">concluída (sobravam {s.planejado} min)</span>
                  : <span className={`chip ${s.resultado}`}>{RESULTADO[s.resultado]}</span>}
                {s.tipos.includes('revisao') && <span className="chip revisao">revisão</span>}
                {r && <small className="hist-reg">{textoRegistro(r, rotuloAula(r.materiaId, r.aulaId))}</small>}
                {s.parei && <small className="hist-reg">Parei em: {textoParei(s.parei, rotuloAula(s.materiaId, s.parei.aulaId))}</small>}
                <Observacao valor={s.obs} onSalvar={(obs) => agir({ tipo: 'anotar', alvo: 'sessao', id: s.id, obs, aulaId: s.aulaId ?? r?.aulaId })} />
                {s.resultado !== 'pulou' && <button className="btn pequeno" onClick={() => corrigir(s)}>Corrigir minutos</button>}
                {' '}
                <button className="btn pequeno" onClick={() => desfazer(s)}>Desfazer</button>
              </li>
            );
          })}
        </ul>
      </section>
      {desfeitas.length > 0 && (
        <section className="painel">
          <details>
            <summary>Sessões desfeitas ({desfeitas.length})</summary>
            <p className="vazio">"Trazer de volta" devolve a sessão ao tempo estudado. O ciclo não muda.</p>
            <ul className="historico">
              {desfeitas.map((s) => (
                <li key={s.id}>
                  <strong>{nome(s.materiaId)}</strong> · {new Date(s.inicio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                  <span className="num"> {s.minutos} min</span>
                  <small className="hist-reg">desfeita em {new Date(s.apagadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</small>
                  <button className="btn pequeno" onClick={() => agir({ tipo: 'restaurarSessao', id: s.id })}>Trazer de volta</button>
                </li>
              ))}
            </ul>
          </details>
        </section>
      )}
      <section className="painel">
        <h3>Questões registradas</h3>
        {questoes.length === 0 && <p className="vazio">Nenhum registro de questões neste filtro.</p>}
        <ul className="historico">
          {questoes.map((q) => (
            <li key={q.id}>
              <strong>{nome(q.materiaId)}</strong> · {q.data.split('-').reverse().join('/')} · {rotuloAula(q.materiaId, q.aulaId) ?? q.aulaId}
              <span className="chip">grupo {q.grupo}</span>
              <span className="num"> {q.encerra ? 'encerrou o A' : q.feitas === 0 ? 'nula (0 e 0)' : `${q.acertos}/${q.feitas} (${Math.round(((q.acertos ?? 0) / (q.feitas || 1)) * 100)}%)`}</span>
              {q.parte && <small className="hist-reg">{q.parte}</small>}
              <Observacao valor={q.obs} onSalvar={(obs) => agir({ tipo: 'anotar', alvo: 'questoes', id: q.id, obs })} />
            </li>
          ))}
        </ul>
      </section>
      <section className="painel">
        <h3>Caderno de observações</h3>
        <p className="vazio">Tudo o que você anotou, por aula, do mais novo para o mais antigo. O filtro de matéria lá em cima vale aqui.</p>
        {anotacoes.length === 0 && <p className="vazio">Nenhuma observação ainda.</p>}
        {[...grupos].map(([titulo, itens]) => (
          <div key={titulo} className="grupo-obs">
            <p className="grupo-obs-titulo">{titulo}</p>
            <ul className="historico">
              {itens.map((o) => (
                <li key={o.id}>
                  <small className="hist-reg">{o.data.split('-').reverse().join('/')} · {o.onde}</small>
                  <Observacao valor={o.obs} onSalvar={(obs) => agir({ tipo: 'anotar', alvo: o.alvo, id: o.id, obs })} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
