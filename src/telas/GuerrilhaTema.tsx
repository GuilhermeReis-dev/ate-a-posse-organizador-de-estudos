// Guerrilha: lista sempre da maior para a menor incidência; cada assunto mostra o % de acerto
// e quanto ele mudou desde a última vez (verde subiu, vermelho desceu, cinza se mudou menos de 5 pontos).
// Tocar no assunto: cada vez que passou por ele (feitas, acertos, erros, %), o total e o botão de registrar.

import { useState } from 'react';
import { useEstado } from '../dados/estado';
import { RegistroGuerrilha, TemaGuerrilha } from '../motor/guerrilha';
import { faixa, metaMateria, pct } from './faixas';
import { RECURSOS_OCULTOS } from '../recursosOcultos';

/** Abaixo disso (em pontos de %) a mudança fica cinza. */
const VARIACAO_MINIMA = 5;

export interface LinhaTema {
  tema: TemaGuerrilha;
  regs: RegistroGuerrilha[];
  /** % total de acerto (0 a 1), ou null se nunca fez. */
  d: number | null;
  /** Mudança do % total por causa da última vez, em pontos. null se só tem uma vez (ou nenhuma). */
  delta: number | null;
  tendencia: 'sobe' | 'desce' | 'igual';
}

const taxa = (rs: RegistroGuerrilha[]) => {
  const f = rs.reduce((s, r) => s + r.feitas, 0);
  return f > 0 ? rs.reduce((s, r) => s + r.acertos, 0) / f : null;
};

export function linhaTema(tema: TemaGuerrilha, todos: RegistroGuerrilha[]): LinhaTema {
  const regs = todos.filter((r) => r.temaId === tema.id).sort((a, b) => a.data.localeCompare(b.data));
  const d = taxa(regs);
  const antes = taxa(regs.slice(0, -1));
  const delta = d !== null && antes !== null ? Math.round((d - antes) * 100) : null;
  const tendencia = delta === null || Math.abs(delta) < VARIACAO_MINIMA ? 'igual' : delta > 0 ? 'sobe' : 'desce';
  return { tema, regs, d, delta, tendencia };
}

/** Do edital por incidência (maior primeiro); fora do edital no fim, pela base de questões. */
export function porIncidencia(temas: TemaGuerrilha[], regs: RegistroGuerrilha[]): LinhaTema[] {
  return temas
    .map((t) => linhaTema(t, regs))
    .sort((a, b) => {
      if (a.tema.foraDoEdital !== b.tema.foraDoEdital) return a.tema.foraDoEdital ? 1 : -1;
      if (a.tema.foraDoEdital) return b.tema.baseQuestoes - a.tema.baseQuestoes;
      return (b.tema.incidencia ?? -1) - (a.tema.incidencia ?? -1) || a.tema.ordem - b.tema.ordem;
    });
}

export function TemaDetalhe({ tema, onFechar }: { tema: TemaGuerrilha; onFechar: () => void }) {
  const { estado, agir } = useEstado();
  const l = linhaTema(tema, estado.registrosGuerrilha);
  const feitas = l.regs.reduce((s, r) => s + r.feitas, 0);
  const acertos = l.regs.reduce((s, r) => s + r.acertos, 0);
  const [f, setF] = useState('');
  const [a, setA] = useState('');
  const [data, setData] = useState('');
  const fn = Number(f);
  const an = Number(a);
  const valido = f !== '' && a !== '' && fn > 0 && an <= fn;
  const [modo, setModo] = useState<'ver' | 'editar' | 'excluir'>('ver');

  if (modo === 'editar') {
    return <EditarTema tema={tema} onFechar={() => setModo('ver')} />;
  }
  if (modo === 'excluir') {
    return (
      <div className="alerta" role="dialog" onClick={() => setModo('ver')}>
        <div className="alerta-card form" onClick={(e) => e.stopPropagation()}>
          <p className="rotulo">{tema.aba}</p>
          <h3>Excluir "{tema.nome}"?</h3>
          {feitas > 0 && <p className="aviso-baixa">As {feitas} questões deste assunto saem do % da guerrilha e dos Gráficos.</p>}
          <p className="vazio">Nada é apagado de verdade: dá para trazer de volta em "Assuntos excluídos".</p>
          <div className="controles">
            <button className="btn primario" onClick={() => { agir({ tipo: 'marcarTemaApagado', id: tema.id, apagado: true }); onFechar(); }}>Sim, excluir</button>
            <button className="btn" onClick={() => setModo('ver')}>Cancelar</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="alerta" role="dialog" onClick={onFechar}>
      <div className="alerta-card form" onClick={(e) => e.stopPropagation()}>
        <p className="rotulo">{tema.aba} · {tema.incidencia === null ? (tema.foraDoEdital ? 'fora do edital' : 'edital, sem questão') : `${tema.incidencia.toLocaleString('pt-BR')}% de incidência`} · base de questões {tema.baseQuestoes}</p>
        <h3>{tema.nome}</h3>

        <div className={`destaque f-${faixa(l.d, metaMateria(estado.config))}`}>
          <span className="destaque-num">{pct(l.d)}</span>
          <span className="destaque-txt">
            Total no assunto
            <small>{feitas ? `${feitas} feitas · ${acertos} acertos · ${feitas - acertos} erros` : 'Nunca Feito'}</small>
          </span>
        </div>

        {l.regs.length > 0 && (
          <table className="tabela-vezes">
            <thead><tr><th>Vez</th><th>Data</th><th>Feitas</th><th>Acertos</th><th>Erros</th><th>%</th></tr></thead>
            <tbody>
              {[...l.regs].reverse().map((r, i) => (
                <tr key={r.id}>
                  <td>{l.regs.length - i}ª</td>
                  <td>{r.data.split('-').reverse().join('/')}</td>
                  <td>{r.feitas}</td>
                  <td>{r.acertos}</td>
                  <td>{r.feitas - r.acertos}</td>
                  <td><span className={`chip-pct f-${faixa(r.feitas ? r.acertos / r.feitas : null, metaMateria(estado.config))}`}>{pct(r.feitas ? r.acertos / r.feitas : null)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <p className="rotulo" style={{ marginTop: 14 }}>Registrar</p>
        <div className="grid2">
          <label>Feitas<input inputMode="numeric" value={f} onChange={(e) => setF(e.target.value.replace(/\D/g, ''))} /></label>
          <label>Acertos<input inputMode="numeric" value={a} onChange={(e) => setA(e.target.value.replace(/\D/g, ''))} /></label>
        </div>
        <label className="linha">Data (vazio = hoje)<input type="date" value={data} onChange={(e) => setData(e.target.value)} /></label>
        {f !== '' && a !== '' && an > fn && <p className="aviso-baixa">Acertos não pode ser maior que feitas.</p>}
        <div className="controles">
          <button className="btn primario" disabled={!valido} onClick={() => { agir({ tipo: 'registrarGuerrilha', temaId: tema.id, feitas: fn, acertos: an, data: data || undefined }); setF(''); setA(''); setData(''); }}>Registrar</button>
          <button className="btn" onClick={onFechar}>Fechar</button>
        </div>
        <div className="controles">
          <button className="btn" onClick={() => setModo('editar')}>Editar assunto</button>
          <button className="btn" onClick={() => setModo('excluir')}>Excluir assunto</button>
        </div>
      </div>
    </div>
  );
}

/** Editar nome, incidência, base de questões e "fora da lista". Só no app. */
export function EditarTema({ tema, onFechar }: { tema: TemaGuerrilha; onFechar: () => void }) {
  const { agir } = useEstado();
  const [nome, setNome] = useState(tema.nome);
  const [url, setUrl] = useState(tema.cadernoUrl ?? '');
  const [inc, setInc] = useState(tema.incidencia === null ? '' : String(tema.incidencia).replace('.', ','));
  const [base, setBase] = useState(String(tema.baseQuestoes));
  const [fora, setFora] = useState(tema.foraDoEdital);
  const incidencia = inc.trim() === '' ? null : Number(inc.replace(',', '.'));
  const valido = nome.trim() !== '' && (fora || incidencia === null || (incidencia >= 0 && incidencia <= 100));
  return (
    <div className="alerta" role="dialog" onClick={onFechar}>
      <div className="alerta-card form" onClick={(e) => e.stopPropagation()}>
        <p className="rotulo">{tema.aba}</p>
        <h3>Editar assunto</h3>
        <label className="linha">Nome do assunto
          <input type="text" value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <div className="grid2">
          <label>Incidência (%)<input inputMode="decimal" disabled={fora} value={fora ? '' : inc} onChange={(e) => setInc(e.target.value.replace(/[^\d,.]/g, ''))} /></label>
          <label>Base de questões<input inputMode="numeric" value={base} onChange={(e) => setBase(e.target.value.replace(/\D/g, ''))} /></label>
        </div>
        <label className="chave">
          <span>Fora do edital<small>Vai para o fim da lista e sai da volta</small></span>
          <input type="checkbox" role="switch" checked={fora} onChange={(e) => setFora(e.target.checked)} />
        </label>
        {RECURSOS_OCULTOS.tec && (
          <label className="linha">Link do caderno no TEC (opcional)
            <input type="text" value={url} onChange={(e) => setUrl(e.target.value.trim())} placeholder="https://www.tecconcursos.com.br/..." />
          </label>
        )}
        {incidencia !== null && incidencia > 100 && !fora && <p className="aviso-baixa">Incidência não pode passar de 100%.</p>}
        <p className="vazio">A mudança fica só no app.</p>
        <div className="controles">
          <button className="btn primario" disabled={!valido}
            onClick={() => { agir({ tipo: 'editarTema', id: tema.id, campos: { nome, incidencia: fora ? null : incidencia, baseQuestoes: Number(base) || 0, foraDoEdital: fora, cadernoUrl: url } }); onFechar(); }}>Salvar</button>
          <button className="btn" onClick={onFechar}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}
