// Tela que abre quando a extensão (TEC) ou o Notes mandam questões para o Ciclo.
// NADA é salvo sem a pessoa apertar Salvar. Ela confere aula, grupo e números, e tudo segue pelas ações normais.

import { useState } from 'react';
import { useEstado } from '../dados/estado';
import { temasAtivos, voltaGuerrilha } from '../motor/guerrilha';
import { aulasDoCaderno, aulasDoCadernoNotes, DadosLinkTec, faltaRegistrar, grupoParaNotes, grupoPendenteDiferente, grupoSugerido } from '../motor/linkTec';
import { Grupo, GRUPOS, Materia } from '../motor/tipos';

export function RegistroTec({ dados, onFechar }: { dados: DadosLinkTec; onFechar: () => void }) {
  const { estado, agir } = useEstado();
  const ids = [...new Set(estado.ciclo.slots.map((s) => s.materiaId))];
  const noCiclo = ids.map((id) => estado.materias.find((m) => m.id === id)).filter((m): m is Materia => !!m);
  const doNotes = dados.origem === 'notes';
  const achadas = doNotes ? aulasDoCadernoNotes(estado.materias, dados.caderno) : aulasDoCaderno(estado.materias, dados.caderno);
  const falta = faltaRegistrar(dados.sessao, dados.feitas, dados.acertos, estado.registros, estado.registrosGuerrilha);

  const [materiaId, setMateriaId] = useState(achadas[0]?.materiaId ?? '');
  const m = estado.materias.find((x) => x.id === materiaId);
  // Duas aulas com o mesmo caderno: não chuta, ele escolhe.
  const [aulaId, setAulaId] = useState(achadas.length === 1 ? achadas[0].aulaId : '');
  const [temaId, setTemaId] = useState('');
  // Do TEC, é o que estiver pendente na aula. Do Notes vem o grupo da rodada, mas se ele já está feito (ou nem venceu)
  // e outro grupo da aula está pendente, já vem o pendente (grupoParaNotes, 12/11/2026).
  const grupoDaAula = (mat: Materia | undefined, aula: string): Grupo | null => {
    if (!mat || !aula) return dados.grupo ?? null;
    return dados.grupo ? grupoParaNotes(mat, aula, dados.grupo, estado.registros) : grupoSugerido(mat, aula, estado.registros);
  };
  const [grupo, setGrupo] = useState<Grupo | null>(grupoDaAula(m, achadas.length === 1 ? achadas[0].aulaId : ''));
  const [feitas, setFeitas] = useState(String(falta.feitas));
  const [acertos, setAcertos] = useState(String(falta.acertos));
  const [naoConcluir, setNaoConcluir] = useState(false);

  const f = Number(feitas) || 0;
  const a = Number(acertos) || 0;
  const emGuerrilha = m?.modo === 'guerrilha';
  const temas = m ? temasAtivos(estado.temas).filter((t) => t.aba === m.abaGuerrilha) : [];
  const volta = voltaGuerrilha(temas, estado.registrosGuerrilha, estado.config.guerrilhaVolta);
  const destinoOk = emGuerrilha ? !!temaId : !!(m && aulaId && grupo);
  const valido = destinoOk && f > 0 && a <= f;
  // Grupo escolhido não está pendente, mas outro da aula está: avisa e deixa trocar com um toque (12/11/2026).
  const outroPendente = doNotes && m && !emGuerrilha && aulaId && grupo ? grupoPendenteDiferente(m, aulaId, grupo, estado.registros) : null;
  // O app marcou outro grupo no lugar do que o Notes mandou: diz por quê.
  const trocouDoNotes = doNotes && m && !emGuerrilha && aulaId && dados.grupo && grupo !== dados.grupo && grupo === grupoParaNotes(m, aulaId, dados.grupo, estado.registros);

  const trocarMateria = (id: string) => {
    setMateriaId(id);
    const daMateria = achadas.filter((x) => x.materiaId === id);
    setAulaId(daMateria.length === 1 ? daMateria[0].aulaId : '');
    const nova = estado.materias.find((x) => x.id === id);
    setGrupo(grupoDaAula(nova, daMateria.length === 1 ? daMateria[0].aulaId : ''));
    setTemaId('');
  };
  const trocarAula = (id: string) => {
    setAulaId(id);
    setGrupo(grupoDaAula(m, id));
  };
  const salvar = () => {
    if (emGuerrilha) agir({ tipo: 'registrarGuerrilha', temaId, feitas: f, acertos: a, tecSessao: dados.sessao });
    else {
      agir({ tipo: 'registrarQuestoes', materiaId, aulaId, grupo: grupo!, feitas: f, acertos: a, naoConcluir, tecSessao: dados.sessao });
      // Lembra a aula deste caderno do Notes para as próximas vezes. Só no app.
      if (doNotes && m?.aulas.find((x) => x.id === aulaId)?.notas?.cadernoId !== dados.caderno) {
        agir({ tipo: 'editarAula', materiaId, aulaId, campos: { notas: { cadernoId: dados.caderno, titulo: dados.nome } } });
      }
    }
    onFechar();
  };
  const hora = (ms?: number) => (ms ? new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '');

  return (
    <div className="alerta registro-aula" role="dialog">
      <div className="alerta-card form">
        <p className="rotulo">Vindo do {doNotes ? 'Notes' : 'TEC'} · confira antes de salvar</p>
        <h3>{dados.nome ?? (doNotes ? 'Caderno do Notes' : `Caderno ${dados.caderno}`)}</h3>
        <p className="vazio">
          {doNotes ? `Rodada no Notes${dados.pasta ? ` (${dados.pasta})` : ''}` : 'Sessão no TEC'}: {dados.feitas} feitas e {dados.acertos} acertos
          {dados.total ? ` · ${dados.feitas} de ${dados.total}` : ''}{dados.inicio ? ` · ${hora(dados.inicio)}` : ''}
        </p>
        {doNotes && <p className="vazio">Conta só a primeira resposta de cada questão.</p>}
        {!!dados.semMarca && <p className="aviso-baixa">{dados.semMarca} {dados.semMarca === 1 ? 'questão ficou' : 'questões ficaram'} sem marca no Notes e não {dados.semMarca === 1 ? 'entra' : 'entram'} aqui.</p>}
        {falta.jaFeitas > 0 && (
          <p className="aviso-baixa">
            {falta.feitas > 0
              ? `Você já registrou ${falta.jaFeitas} questões desta ${doNotes ? 'rodada' : 'sessão'}. Abaixo está só o que falta.`
              : dados.feitas < falta.jaFeitas
                ? `Este envio tem menos questões (${dados.feitas}) do que já está registrado (${falta.jaFeitas}). Fica valendo o maior; nada muda.`
                : `Esta ${doNotes ? 'rodada' : 'sessão'} já foi toda registrada. Não precisa salvar de novo.`}
          </p>
        )}
        {achadas.length === 0 && <p className="aviso-baixa">{doNotes ? 'Primeira vez deste caderno: escolha a aula. Nas próximas, o app já lembra.' : 'Este caderno não está ligado a nenhuma aula. Escolha abaixo.'}</p>}
        {achadas.length > 1 && <p className="aviso-baixa">Este caderno está em {achadas.length} aulas. Escolha qual foi.</p>}

        <label className="linha">Matéria
          <select value={materiaId} onChange={(e) => trocarMateria(e.target.value)}>
            <option value="">Escolha...</option>
            {noCiclo.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </select>
        </label>

        {m && emGuerrilha && (
          <label className="linha">Assunto da Tática de Guerrilha
            <select value={temaId} onChange={(e) => setTemaId(e.target.value)}>
              <option value="">Escolha...</option>
              {[...volta.temas, ...volta.fora].map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </label>
        )}

        {m && !emGuerrilha && (
          <>
            <label className="linha">Aula
              <select value={aulaId} onChange={(e) => trocarAula(e.target.value)}>
                <option value="">Escolha...</option>
                {m.aulas.filter((x) => !x.apagado).map((x) => <option key={x.id} value={x.id}>{x.rotulo}{x.curso ? ` (${x.curso})` : ''} — {x.tema}</option>)}
              </select>
            </label>
            <p className="rotulo" style={{ marginTop: 12 }}>Grupo</p>
            <div className="seg seg-cheio seg-4">
              {GRUPOS.map((g) => <button key={g} className="seg-btn" aria-pressed={grupo === g} onClick={() => setGrupo(g)}>{g}</button>)}
            </div>
            {trocouDoNotes && (
              <p className="aviso-baixa">O Notes mandou <strong>{dados.grupo}</strong>, mas o {dados.grupo} desta aula não está pendente. Marquei o <strong>{grupo}</strong>, que é o que falta.</p>
            )}
            {outroPendente && (
              <div className="aviso-baixa aviso-grupo">
                <span>Você escolheu {grupo}, mas no Ciclo o pendente desta aula é o <strong>{outroPendente}</strong>.</span>
                <button className="btn btn-destaque" onClick={() => setGrupo(outroPendente)}>Usar o {outroPendente}</button>
              </div>
            )}
          </>
        )}

        <div className="grid2">
          <label>Questões feitas<input inputMode="numeric" value={feitas} onChange={(e) => setFeitas(e.target.value.replace(/\D/g, ''))} /></label>
          <label>Acertos<input inputMode="numeric" value={acertos} onChange={(e) => setAcertos(e.target.value.replace(/\D/g, ''))} /></label>
        </div>
        {f > 0 && a <= f && <p className="resumo-acerto"><strong>{Math.round((a / f) * 100)}%</strong> de acerto · {f - a} {f - a === 1 ? 'erro' : 'erros'}</p>}
        {a > f && <p className="aviso-baixa">Acertos não pode ser maior que feitas.</p>}

        {m && !emGuerrilha && (
          <label className="chave">
            <span>Ainda não concluir<small>Os números somam, mas a tarefa continua pendente</small></span>
            <input type="checkbox" role="switch" checked={naoConcluir} onChange={(e) => setNaoConcluir(e.target.checked)} />
          </label>
        )}

        <div className="controles">
          <button className="btn primario" disabled={!valido} onClick={salvar}>Salvar</button>
          <button className="btn" onClick={onFechar}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

/** Link com problema: avisa e não mexe em nada. */
export function AvisoLinkTec({ erro, onFechar }: { erro: string; onFechar: () => void }) {
  return (
    <div className="alerta registro-aula" role="dialog">
      <div className="alerta-card form">
        <h3>Não deu para abrir este registro</h3>
        <p className="vazio">{erro} Nada foi salvo.</p>
        <div className="controles"><button className="btn" onClick={onFechar}>Fechar</button></div>
      </div>
    </div>
  );
}
